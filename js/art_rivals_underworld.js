/* ROAD TO OLYMPUS: the rivals of the Underworld, their figures, mounts, weapons and effects (RIVALS.md D6). Loads after the other art files: G.ART.KIT, G.ART.FXKIT, G.ART_ROAD.SIGN.
 * Eight parts, each complete in itself: signs, Medusa, Achilles, Sisyphus, Persephone, Charon, weapons, two small pictures. They do nothing while the pack is not ready. */

/* ======================================================================== art_signs ======================================================================== */
/* RIVALS, Underworld: the colours and the signs of its five rivals, for the banner with the health bar on the road (art_road.js) and for the badges.
 * A sign is one closed path, about 34 x 30 round (0, 0): filled in gold with a dark edge, as on a painted vase. No holes: the path is filled "nonzero". */
(function (G) {
  'use strict';
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT, S = G.ART_ROAD && G.ART_ROAD.SIGN; if (!K || !S || !(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;
  const TAU = Math.PI * 2;
  const COL = { medusa: '#6A3E8C', achilles: '#2C5DA8', sisyphus: '#C98A3A', charon: '#1F3A40', persephone: '#5E9A4A' };
  for (const id in COL) { K.BANNER[id] = COL[id]; if (X && X.hero) X.hero(id, COL[id]); }

  /** A soft light of radius r. (K.glowCore itself is round now and has run out at its edge.) */
  K.haze = K.glowCore;

  /** A band of half width w(u) along the points P: one closed outline. */
  const band = (g, P, w) => {
    const n = P.length, L = [], R = [];
    for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = w(i / (n - 1)), x = -(b[1] - a[1]) / l * q, y = (b[0] - a[0]) / l * q; L.push([P[i][0] + x, P[i][1] + y]); R.push([P[i][0] - x, P[i][1] - y]); }
    g.moveTo(L[0][0], L[0][1]); for (let i = 1; i < n; i++) g.lineTo(L[i][0], L[i][1]); for (let i = n - 1; i >= 0; i--) g.lineTo(R[i][0], R[i][1]); g.closePath();
  };
  // the snake with a head at each end, in an S: thick in the middle, a wedge of a head at both ends
  S.medusa = (g) => {
    const P = []; for (let i = 0; i <= 28; i++) { const u = i / 28; P.push([9.6 * Math.sin((u * 1.5 - 0.75) * TAU), -12 + 24 * u]); }
    band(g, P, (u) => 2.2 + 1.5 * Math.sin(u * Math.PI));
    for (const q of [-1, 1]) { const x = q < 0 ? P[0][0] : P[28][0], y = q * 12.4; g.moveTo(x - q * 3.6, y - q * 3.4); g.quadraticCurveTo(x - q * 8.4, y - q * 1.2, x - q * 9.4, y + q * 2.6); g.quadraticCurveTo(x - q * 4.4, y + q * 5.4, x + q * 0.4, y + q * 3.6); g.quadraticCurveTo(x + q * 2.4, y - q * 0.4, x + q * 1.4, y - q * 3.2); g.closePath();   /* the same way round as the band, else the neck becomes a hole */ }
  };
  // his foot from the side, toes to the right, and the small wing of light at the heel
  S.achilles = (g) => {
    g.moveTo(-4.6, -15); g.lineTo(4.4, -15); g.quadraticCurveTo(3.6, -7, 6.4, -3); g.quadraticCurveTo(11, 1.4, 15.6, 4.2); g.quadraticCurveTo(18.4, 6.4, 17, 9.4); g.quadraticCurveTo(15.8, 11.6, 12.6, 11.6); g.quadraticCurveTo(8, 9.4, 3.6, 11.4); g.quadraticCurveTo(-1, 13.6, -4.6, 13); g.quadraticCurveTo(-8.6, 11.6, -8, 6.6); g.quadraticCurveTo(-4.4, -3, -4.6, -15); g.closePath();
    g.moveTo(-10, 8.6); g.quadraticCurveTo(-13.6, 7.6, -18, 9.4); g.quadraticCurveTo(-15.6, 5.6, -11.4, 5); g.quadraticCurveTo(-15, 2.6, -19, 2.8); g.quadraticCurveTo(-15, 0, -10.6, 1.2); g.quadraticCurveTo(-13, -2.6, -16.6, -4.6); g.quadraticCurveTo(-9.6, -4.6, -7.6, 1.4); g.quadraticCurveTo(-8.6, 4.6, -10, 8.6); g.closePath();
  };
  // the stone on its slope
  S.sisyphus = (g) => {
    g.moveTo(-18, 14); g.lineTo(18, -4.4); g.lineTo(18, 14); g.closePath();
    const x = -4, y = -4.4, r = 9.4; g.moveTo(x + r, y); g.quadraticCurveTo(x + r * 1.04, y - r * 0.6, x + r * 0.5, y - r * 0.92); g.quadraticCurveTo(x - r * 0.2, y - r * 1.16, x - r * 0.72, y - r * 0.7); g.quadraticCurveTo(x - r * 1.16, y - r * 0.2, x - r * 0.94, y + r * 0.42); g.quadraticCurveTo(x - r * 0.6, y + r * 1.02, x, y + r); g.quadraticCurveTo(x + r * 0.8, y + r * 0.86, x + r, y); g.closePath();
  };
  // the coin over two waves
  S.charon = (g) => {
    g.moveTo(8, -7); g.arc(0, -7, 8, 0, TAU); g.closePath();
    for (const y of [5, 12]) { const w = 2.1, f = (x) => y + 1.9 * Math.sin(x / 17 * TAU + (y > 8 ? 2 : 0)); g.moveTo(-17, f(-17) - w); for (let x = -15; x <= 17; x += 2) g.lineTo(x, f(x) - w); for (let x = 17; x >= -17; x -= 2) g.lineTo(x, f(x) + w); g.closePath(); }
  };
  // the blossom: three petals in full flower, two bare as twigs
  S.persephone = (g) => {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 0.5) / 5 * TAU, c = Math.cos(a), s = Math.sin(a), at = (r, q) => [c * r - s * q, s * r + c * q], P = (r, q) => { const p = at(r, q); return p; }, to = (p, q) => g.quadraticCurveTo(p[0], p[1], q[0], q[1]);
      if (i === 1 || i === 2 || i === 3) { let p = P(4, -1.6); g.moveTo(p[0], p[1]); to(P(8, -8.4), P(14, -4.4)); to(P(17.6, 0), P(14, 4.4)); to(P(8, 8.4), P(4, 1.6)); g.closePath(); }
      else for (const q of [-1, 1]) { const A = P(4, q * 0.4), B = P(9, q * 5.6), C = P(15, q * 1); const d = 1.1; g.moveTo(A[0] - s * d, A[1] + c * d); g.quadraticCurveTo(B[0] - s * d * 1.6, B[1] + c * d * 1.6, C[0] - s * d, C[1] + c * d); g.lineTo(C[0] + s * d, C[1] - c * d); g.quadraticCurveTo(B[0] + s * d * 1.6, B[1] - c * d * 1.6, A[0] + s * d, A[1] - c * d); g.closePath(); }
    }
    g.moveTo(3.6, 0); g.arc(0, 0, 3.6, 0, TAU); g.closePath();
  };
})(window.G);

/* ======================================================================== art_medusa ======================================================================== */
/* RIVALS, Underworld: MEDUSA. Her figure for the fight, the Two-Headed Snake that she rides, the man of stone, the light over the lanes, her betrayal and how she joins.
 * What stands on the road or hangs on her is drawn live and keeps its own beat: nine snakes, the ends of the cloth, the big viper that bites, the body of the mount. Cached pictures: her body, the heads. */
(function (G) {
  'use strict';
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X || !(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;   // she is a hero of Summon too: her new look comes with the pack
  const { TOON, FT, SDM, RIG, MOUNTS, toon, tLine, tInkLine, ell, circ, star, TINK, TEAL, mix, dk, rgba, lerp, clamp, num, ease, fract, hash, tc, celOf } = K, TAU = Math.PI * 2;

  // ------------------------------------------------------------------ tools (as in rivals_concept/concept_u1.js)
  const sway = (t, per, late) => Math.sin(((t || 0) - (late || 0)) / per * TAU), bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI));
  function shape(cc, L) { L.forEach((q, i) => { if (!i) cc.moveTo(q[0], q[1]); else if (q.length === 2) cc.lineTo(q[0], q[1]); else if (q.length === 4) cc.quadraticCurveTo(q[0], q[1], q[2], q[3]); else cc.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]); }); cc.closePath(); }
  function part(c, L, col, o, inner) {
    const p = typeof L === 'function' ? L : (cc) => shape(cc, L), lw = o && o.lw != null ? o.lw : null; toon(c, p, col, Object.assign({}, o, { lw: inner ? 0 : lw == null ? undefined : lw }));
    if (inner) { c.save(); c.beginPath(); p(c); c.clip(); inner(c); c.restore(); if (lw !== 0) { c.beginPath(); p(c); c.strokeStyle = TINK; c.lineWidth = lw == null ? 2.6 : lw; c.lineJoin = 'round'; c.stroke(); } }
  }
  const fill = (c, L, col) => { c.beginPath(); shape(c, L); c.fillStyle = tc(col); c.fill(); };
  function inHead(c, P, fn) { c.save(); c.translate(P.headDx || 0, -51 + (P.headDrop || 0)); c.rotate(P.headTilt || 0); c.translate(0, 51); fn(); c.restore(); }
  function inLegs(c, P, fn) { c.save(); if (P.bend) { c.translate(0, -27); c.rotate(-P.bend); c.translate(0, 27); } fn(); c.restore(); }
  /** A smooth curve through points of any number of dimensions: n steps from each to the next. */
  function curve(P, n) {
    const L = [], at = (i) => P[clamp(i, 0, P.length - 1)], d = P[0].length;
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) { const u = j / n, a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), q = [], u2 = u * u, u3 = u2 * u; for (let k = 0; k < d; k++) q.push(k < 2 ? 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u3) : lerp(b[k], c[k], u)); L.push(q); }
    L.push(P[P.length - 1].slice()); return L;
  }
  /** The two edges of a band R = [[x, y, half width]…], from lo to hi of its half width. */
  function edges(R, lo, hi) { const A = [], B = [], n = R.length; for (let i = 0; i < n; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * R[i][2], y = (b[0] - a[0]) / l * R[i][2]; A.push([R[i][0] + x * hi, R[i][1] + y * hi]); B.push([R[i][0] + x * lo, R[i][1] + y * lo]); } return [A, B]; }
  /** The outline of a snake through P = [[x, y, half width], …], both ends round: ONE path where a chain of circles and quads (K.mtChain) has eighty; same look, a fifth of the cost. k, grow, ox, oy as there. */
  function hull(c, P, k, grow, ox, oy) {
    const n = P.length, L = [], Q = []; if (n < 2) return; let a0 = 0, a1 = 0, x0 = 0, y0 = 0, r0 = 0, x1 = 0, y1 = 0, r1 = 0;
    for (let i = 0; i < n; i++) {
      const p = P[i], a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, h = p[2] * k + grow, x = p[0] + ox * p[2], y = p[1] + oy * p[2];
      if (!i) { a0 = Math.atan2(ty, tx); x0 = x; y0 = y; r0 = h; } if (i === n - 1) { a1 = Math.atan2(ty, tx); x1 = x; y1 = y; r1 = h; }
      for (const [M, sd] of [[L, 1], [Q, -1]]) { const X = x - ty * h * sd, Y = y + tx * h * sd, z = M[M.length - 1]; if (!z || (X - z[0]) * tx + (Y - z[1]) * ty > 0) M.push([X, Y]); }   // inside a tight bend the edge would run backwards: left out
    }
    const run = (M) => { const m = M.length; c.lineTo(M[0][0], M[0][1]); for (let i = 1; i < m - 1; i++) c.quadraticCurveTo(M[i][0], M[i][1], (M[i][0] + M[i + 1][0]) / 2, (M[i][1] + M[i + 1][1]) / 2); c.lineTo(M[m - 1][0], M[m - 1][1]); };
    c.moveTo(L[0][0], L[0][1]); run(L); c.arc(x1, y1, r1, a1 + Math.PI / 2, a1 - Math.PI / 2, true); run(Q.reverse()); c.arc(x0, y0, r0, a0 - Math.PI / 2, a0 - Math.PI * 1.5, true); c.closePath();
  }
  function polyBand(c, E) { const A = E[0], B = E[1]; c.moveTo(A[0][0], A[0][1]); for (let i = 1; i < A.length; i++) c.lineTo(A[i][0], A[i][1]); for (let i = B.length - 1; i >= 0; i--) c.lineTo(B[i][0], B[i][1]); c.closePath(); }
  function openHand(c, x, y, a, s, col, spread, side) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s * (side || 1)); const F = [[-0.62, 4.6], [-0.2, 5.6], [0.2, 5.4], [0.6, 4.4]].map((q) => [q[0] * (0.55 + 0.6 * (spread == null ? 0.5 : spread)), q[1]]);
    const go = (w, k) => { c.beginPath(); F.forEach((q, i) => { const r = 1.2, yy = (i - 1.5) * 1.5; c.moveTo(r, yy); c.lineTo(r + Math.cos(q[0]) * q[1], yy + Math.sin(q[0]) * q[1]); }); c.moveTo(-0.6, -1.6); c.lineTo(1.6, -5.2); c.strokeStyle = k; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };
    go(1.75 + 2.6, TINK); c.beginPath(); c.arc(0, 0, 3.5 + 1.3, 0, TAU); c.fillStyle = TINK; c.fill(); go(1.75, col); c.beginPath(); c.arc(0, 0, 3.5, 0, TAU); c.fillStyle = col; c.fill(); c.restore();
  }

  // ================================================================== her figure
  const MD = { SN: '#62B85E', SN2: '#3F8F4C', BEL: '#C6E08A', CLOTH: '#EFE6D2', LIT: '#F7EBA6' };
  /* Nine snakes: [angle of the head from straight up (+ right), its distance from the middle of her head, half width, side of the first bend, period in s, back row]. Every one has its own beat. */
  const CROWN = [[-1.98, 19, 2.0, 1, 0.9, 0], [-1.5, 25, 2.3, -1, 1.1, 1], [-1.06, 23, 2.3, 1, 0.8, 0], [-0.62, 28, 2.4, -1, 1.2, 1], [-0.2, 25.5, 2.5, 1, 0.75, 0], [0.23, 29.5, 2.4, -1, 1.0, 1], [0.66, 26, 2.4, 1, 1.3, 0], [1.1, 29, 2.3, -1, 0.85, 1], [1.62, 22, 2.1, 1, 0.95, 0]];
  /** Where snake i is now, round (0, 0) = the middle of her head: its curve and the turn of its head. up 0..1: it rises; sag 0..1: it lies down; lag: how far the head of the snake is behind hers. */
  function crownAt(q, i, t, up, sag, wind, lx, ly) {
    const w = sway(t, q[4], i * 0.21) * (1 - 0.6 * sag), sd = q[0] < 0 ? -1 : 1, a = q[0] * (1 - 0.16 * up) + sd * sag * (1.5 - Math.abs(q[0]) * 0.45) + (0.1 * w + 0.07 * wind) * (1 + 0.4 * up), R1 = q[1] * (1 + 0.16 * up - 0.2 * sag) + w * 0.9, r0 = 8.2, b = q[3] * (3.6 - 1.6 * up), ra = q[0] * 0.8;
    const at = (ang, r, lat, k) => [Math.sin(ang) * r + Math.cos(ang) * lat + lx * k, -Math.cos(ang) * r + Math.sin(ang) * lat + ly * k + sag * 5 * k];
    const J = [at(ra, r0 - 2, -b * 0.3, 0), at(lerp(ra, a, 0.3), lerp(r0, R1, 0.24), b * 0.75 + w * 0.6, 0.1), at(lerp(ra, a, 0.6), lerp(r0, R1, 0.5), b * 0.35 + w * 1.1, 0.35), at(a, lerp(r0, R1, 0.76), -b * 0.85 + w * 1.5, 0.7), at(a, R1, w * 1.2, 1)].map((p, k) => [p[0], p[1], q[2] * [1.1, 1.08, 1, 0.9, 0.74][k]]);
    return [J, clamp(a * 0.34 + 0.12 * w, -0.8, 0.8)];
  }
  /** The head of a crown snake: a blunt wedge, two lit eyes under a brow; it looks at you. */
  function crownHead(c, col) {
    part(c, [[-3.4, -0.9], [-3.4, -3.5, 0, -3.6], [3.4, -3.5, 3.4, -0.9], [3.1, 1.5, 1.6, 3], [0, 4.2, -1.6, 3], [-3.1, 1.5, -3.4, -0.9]], col, { sh: 1, lw: 1.45 });
    c.fillStyle = '#FBE96A'; c.beginPath(); for (const sd of [-1, 1]) { c.moveTo(sd * 0.6, 0); c.lineTo(sd * 2.8, -1.4); c.quadraticCurveTo(sd * 2.7, 0.9, sd * 0.9, 0.8); c.closePath(); } c.fill(); c.fillStyle = TINK; c.beginPath(); for (const sd of [-1, 1]) circ(c, sd * 1.6, -0.1, 0.45); c.fill();
  }
  /** The same head as a path, for the saddle: all heads of a row in ONE filling (nine small turned pictures cost three times as much). s: its size, dx, dy: moved, grow: the ink. It runs the same way round as hull(), else the neck would become a hole. */
  const WEDGE = [[3.4, -0.9], [3.4, -3.5, 0, -3.6], [-3.4, -3.5, -3.4, -0.9], [-3.1, 1.5, -1.6, 3], [0, 4.2, 1.6, 3], [3.1, 1.5, 3.4, -0.9]], SLITS = [[[-0.6, 0], [-2.8, -1.4], [-2.7, 0.9, -0.9, 0.8]], [[0.6, 0], [2.8, -1.4], [2.7, 0.9, 0.9, 0.8]]];
  function headPath(c, R, rot, k, L, dx, dy, grow) {
    const e = R[R.length - 1], ca = Math.cos(rot) * k, sa = Math.sin(rot) * k, gx = 1 + (grow || 0) / 3.4, gy = 1 + (grow || 0) / 3.7, X = (x, y) => e[0] + (x * gx + dx) * ca - (y * gy + dy) * sa, Y = (x, y) => e[1] + (x * gx + dx) * sa + (y * gy + dy) * ca;
    L.forEach((q, i) => { if (!i) c.moveTo(X(q[0], q[1]), Y(q[0], q[1])); else if (q.length === 2) c.lineTo(X(q[0], q[1]), Y(q[0], q[1])); else c.quadraticCurveTo(X(q[0], q[1]), Y(q[0], q[1]), X(q[2], q[3]), Y(q[2], q[3])); }); c.closePath();
  }
  /** The whole crown of a still picture (portrait, card). */
  function crownStill(c, t, up, wind) {
    for (const row of [1, 0]) CROWN.forEach((q, i) => {
      if (q[5] !== row) return; const [J, r] = crownAt(q, i, t, up, 0, wind, 0, 0), R = curve(J, 8), col = tc(row ? MD.SN2 : MD.SN); c.save(); c.translate(0, -62.4); c.lineJoin = 'round';
      c.beginPath(); polyBand(c, edges(R, -1, 1)); c.strokeStyle = TINK; c.lineWidth = 2.9; c.stroke(); c.fillStyle = celOf(col); c.fill(); c.save(); c.clip(); c.translate(-0.55, -0.75); c.beginPath(); polyBand(c, edges(R, -0.86, 0.86)); c.fillStyle = col; c.fill(); c.restore();
      if (!row) { c.beginPath(); for (let k = 9; k < 28; k += 5) circ(c, R[k][0] + 0.2, R[k][1] + 0.2, 0.55); c.fillStyle = celOf(celOf(col)); c.fill(); }
      c.translate(R[R.length - 1][0], R[R.length - 1][1]); c.rotate(r); c.scale(1.04, 1.04); crownHead(c, row ? MD.SN2 : MD.SN); c.restore();
    });
  }
  /** The skull from which the snakes grow: scales instead of hair, a point on the forehead; it hides all nine roots. */
  function scaleCap(c, D) {
    part(c, [[-11.2, -58.6], [-12.8, -68, -8, -71.8], [-4, -74.6, 0, -74.2], [4, -74.6, 8, -71.8], [12.8, -68, 11.2, -58.6], [10.4, -65.4, 5.4, -67.4], [2, -68, 0, -64.8], [-2, -68, -5.4, -67.4], [-10.4, -65.4, -11.2, -58.6]], D.hair, { sh: 1.8, lw: 2.2 }, (cc) => {
      if (K.TV.far) return; tLine(cc, (q) => { for (const [y, n, o] of [[-72, 3, 0], [-69.2, 4, 2.2], [-66.4, 5, 0]]) for (let i = -n; i <= n; i++) { const x = i * 4.2 + o * 0.95; q.moveTo(x - 2, y); q.quadraticCurveTo(x, y + 2.6, x + 2, y); } }, celOf(tc(D.hair)), 1, true); });
  }
  /** Her head from behind, while she turns: scales down to the neck, the cloth round it with its knot. */
  function scaleBack(c, D) {
    part(c, [[-11, -53], [-14, -62, -11, -69], [-6, -75, 0, -74.4], [6, -75, 11, -69], [14, -62, 11, -53], [6, -48.6, 0, -49], [-6, -48.6, -11, -53]], D.hair, { sh: 1.8, lw: 2.2 }, (cc) => tLine(cc, (q) => { for (let r = 0; r < 6; r++) for (let i = -4; i <= 4; i++) { const x = i * 4.2 + (r % 2) * 2.1, y = -72 + r * 3.6; q.moveTo(x - 2, y); q.quadraticCurveTo(x, y + 2.6, x + 2, y); } }, celOf(tc(D.hair)), 1, true));
    part(c, [[-12.4, -64.4], [0, -66.6, 12.4, -64.4], [12.4, -59.4], [0, -61, -12.4, -59.4]], MD.CLOTH, { sh: 1.4, lw: 1.7 }); part(c, (cc) => ell(cc, 0.6, -62.6, 2.8, 3.2, 0.2), MD.CLOTH, { sh: 0.8, lw: 1.5 });
  }
  function eyeRays(c, x, y, L) { c.fillStyle = '#FFF3A8'; c.beginPath(); for (const [a, r, w] of L) { const ca = Math.cos(a), sa = Math.sin(a); c.moveTo(x - sa * w, y + ca * w); c.lineTo(x + ca * r, y + sa * r); c.lineTo(x + sa * w, y - ca * w); c.closePath(); } c.fill(); }
  /** The two ends of the cloth that blow back from the knot at her left ear: [points, points], round (0, 0) = the knot. */
  const END = [[0, 27, 0], [2.6, 21, 0.18]];
  function endAt(e, t, lx, ly) { const w = sway(t, 0.9, e[2]) * 2.2, l = e[1], y = e[0]; return [[-1, y, 1.8], [5, -2 + y - w * 0.3 + ly * 0.2, 2.4], [l * 0.6 + lx * 0.5, 2 + y * 1.7 + w + ly * 0.6, 2.7], [l + lx, -3 + y * 2.6 - w * 1.3 + ly, 3.1]]; }
  function clothPath(cc, R) { const n = R.length - 1, e = R[n], b = R[n - 2], a = Math.atan2(e[1] - b[1], e[0] - b[0]), E = edges(R, -1, 1), A = E[0], B = E[1]; cc.moveTo(A[0][0], A[0][1]); for (let i = 1; i <= n; i++) cc.lineTo(A[i][0], A[i][1]); cc.lineTo(e[0] - Math.cos(a) * 2.4, e[1] - Math.sin(a) * 2.4); for (let i = n; i >= 0; i--) cc.lineTo(B[i][0], B[i][1]); cc.closePath(); }
  /** The pale cloth over her eyes. lift 0..1: pulled up at her right eye (screen left) and the light comes out. */
  function blindfold(c, t, lift) {
    const k = lift || 0, y = -60.6;
    if (k > 0) { eyeRays(c, -4.7, y + 1.1, [[2.9, 11.6, 2.3], [2.3, 9.6, 2.3], [1.75, 8.4, 2]]); toon(c, (cc) => ell(cc, -4.7, y + 1.1, 3.7, 3.4, 0), '#FFF08A', { sh: 0, lw: 1.3, raw: true }); c.fillStyle = '#FFFFFF'; c.beginPath(); ell(c, -4.7, y + 1.2, 2.3, 2, 0); c.fill(); }
    part(c, [[-11.6, y - 3.4 - 4 * k], [0, y - 4.8 - 1.6 * k, 11.4, y - 3.4], [12, y, 11.2, y + 2.8], [6, y + 4, 2, y + 3.2], [-0.6, y + 2.6 - 1.6 * k, -2.4, y + 3 - 3.6 * k], [-6, y + 3.6 - 4.4 * k, -11.6, y + 2.4 - 4.4 * k], [-12.4, y - 1 - 2 * k, -11.6, y - 3.4 - 4 * k]], MD.CLOTH, { sh: 1.5, lw: 1.7 }, (cc) => {
      cc.fillStyle = rgba('#FFF29A', 0.95); cc.beginPath(); ell(cc, 4.9, y + 0.1, 3.5, 2.4, 0); if (k < 0.3) ell(cc, -4.5, y + 0.1, 3.5, 2.4, 0); cc.fill(); cc.fillStyle = '#FFFFFF'; cc.beginPath(); ell(cc, 4.9, y + 0.1, 1.9, 1.2, 0); if (k < 0.3) ell(cc, -4.5, y + 0.1, 1.9, 1.2, 0); cc.fill();
      tLine(cc, (q) => { q.moveTo(11, y - 1.4); q.quadraticCurveTo(6, y - 3, 0, y - 3 - k); q.moveTo(-10, y - 2.6 - 2.6 * k); q.quadraticCurveTo(-5, y - 2.6 - 2.4 * k, -1, y - 1 - k); }, celOf(tc(MD.CLOTH)), 0.9, true); });
    part(c, (cc) => { ell(cc, 11.6, y - 0.3, 2.1, 2.6, 0.2); }, MD.CLOTH, { sh: 0.8, lw: 1.5 });
  }
  /** Her bare eyes. how: 'lit' (rides with them open), 'stare' (Stone Look: wide open, everything white), 'shut' (before the light, and when she is hurt). */
  function bareEyes(c, how) {
    const y = -60.4;
    if (how === 'shut') tLine(c, (q) => { for (const sd of [-1, 1]) { q.moveTo(sd * 1.8, y + 0.2); q.quadraticCurveTo(sd * 5, y + 3, sd * 8.4, y - 0.4); q.moveTo(sd * 7, y + 1.2); q.lineTo(sd * 9.4, y + 2.4); } }, TINK, 1.7, true);
    else {
      const k = how === 'stare' ? 1 : 0.72, r = 4.1 * (0.75 + 0.25 * k);
      for (const sd of [-1, 1]) eyeRays(c, sd * 4.8, y, (how === 'stare' ? [[-0.32, 15, 2.6], [0.12, 11.6, 2.4], [0.56, 15.6, 2.6], [1.04, 10.6, 2.2]] : [[-0.2, 8.6, 1.9], [0.42, 9, 1.9]]).map((q) => [sd > 0 ? q[0] : Math.PI - q[0], q[1], q[2]]));
      toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 4.8 + r, y); cc.arc(sd * 4.8, y, r, 0, TAU); } }, '#FFF08A', { sh: 0, lw: 1.5, raw: true }); c.fillStyle = '#FFFFFF'; c.beginPath(); for (const sd of [-1, 1]) circ(c, sd * 4.8, y, how === 'stare' ? 2.8 : 2.1); c.fill();
    }
    const u = how === 'shut' ? 1.6 : how === 'stare' ? -1.2 : 0; toon(c, (cc) => { for (const sd of [-1, 1]) shape(cc, [[sd * 1, -62.4 + u], [sd * 4, -66 + u, sd * 9.8, -67 + u], [sd * 10.4, -65.4 + u, sd * 9.4, -64.4 + u], [sd * 5, -64 + u, sd * 1.6, -60.6 + u]]); }, '#2A6A3A', { sh: 0, lw: 1 });
  }
  /** Calm mouth with one tooth, the cry with two, teeth set, a small round o; the nose. */
  function medusaMouth(c, m) {
    if (m === 'cry' || m === 'open') { toon(c, (cc) => shape(cc, [[-4.2, -55.4], [0, -56.6, 4.2, -55.4], [4.2, -50.6, 0, -50.4], [-4.2, -50.6, -4.2, -55.4]]), '#6A1230', { sh: 0, lw: 1.3 }); c.fillStyle = '#FFFFFF'; c.beginPath(); for (const sd of [-1, 1]) { c.moveTo(sd * 3.3, -55.3); c.lineTo(sd * 1.5, -55.6); c.lineTo(sd * 2.2, -52.6); c.closePath(); } c.fill(); return; }
    tLine(c, (cc) => { cc.moveTo(-0.2, -58); cc.quadraticCurveTo(1.4, -56.6, 0, -56); }, TINK, 1.1, true);
    if (m === 'o') { toon(c, (cc) => ell(cc, 0.4, -53, 2.2, 1.9, 0), '#6A1230', { sh: 0, lw: 1.2 }); return; }
    if (m === 'grit') { toon(c, (cc) => shape(cc, [[-4, -54.2], [0, -55.4, 4, -54.2], [3.6, -51.6, 0, -51.4], [-3.6, -51.6, -4, -54.2]]), '#FFFFFF', { sh: 0, lw: 1.2 }); tLine(c, (cc) => { cc.moveTo(-3.8, -53); cc.lineTo(3.8, -53); cc.moveTo(-1.6, -54.8); cc.lineTo(-1.6, -51.6); cc.moveTo(1.4, -54.8); cc.lineTo(1.4, -51.6); }, TINK, 0.7, true); return; }
    toon(c, (cc) => shape(cc, [[-3.6, -53.6], [-1.6, -54.8, -0.2, -54], [1.4, -55, 4.6, -54.8], [2.4, -51.4, -0.4, -51.8], [-2.6, -52, -3.6, -53.6]]), '#5A2A6E', { sh: 0, lw: 1.1 }); tLine(c, (cc) => { cc.moveTo(-3, -53.4); cc.quadraticCurveTo(1, -52.7, 4.9, -55.1); }, TINK, 0.9, true); c.fillStyle = '#FFFFFF'; c.beginPath(); c.moveTo(1.7, -53.2); c.lineTo(3.3, -53.8); c.lineTo(2.8, -51.4); c.closePath(); c.fill();
  }
  function bodice(c, D, P, bw) {
    part(c, [[-11.4 * bw + 4, -50.6], [-11.4 * bw - 1.6, -50.2, -11.8 * bw, -44], [-10.8 * bw, -38, -8.2 * bw, -32], [0, -29.6, 8.2 * bw, -32], [10.8 * bw, -38, 11.8 * bw, -44], [11.4 * bw + 1.6, -50.2, 11.4 * bw - 4, -50.6]], D.cloth, { sh: 2.6, hl: [-5.6 * bw, -45.4, 2.8, 1.6, -0.3] }, (cc) => { if (!K.TV.far) tLine(cc, (q) => { q.moveTo(-10, -46); q.quadraticCurveTo(-2, -40, 6, -33); q.moveTo(-9.6, -41); q.quadraticCurveTo(-4, -37, 0, -32.6); q.moveTo(9.6, -46); q.quadraticCurveTo(6, -40, 6.6, -35); }, celOf(tc(D.cloth)), 1.2, true); });
    if (!P.turned) toon(c, (cc) => { cc.moveTo(-4.4, -50.6); cc.quadraticCurveTo(0, -43.4, 4.4, -50.6); cc.closePath(); }, D.skin, { sh: 0, lw: 1.3 });
    const w = 2 * Math.sin((P.rk || 0) * TAU - 1.6) + num(P.sw, 0);
    if (!P.turned) tInkLine(c, (cc) => { cc.moveTo(5, -31.6); cc.quadraticCurveTo(10, -25, 9 + w, -18); cc.moveTo(5.4, -31.6); cc.quadraticCurveTo(14, -27, 16 + w, -21); }, D.belt, 1.7);
    toon(c, (cc) => shape(cc, [[-8.8 * bw, -35.2], [0, -32.6, 8.8 * bw, -35.2], [8.8 * bw, -31], [0, -28.4, -8.8 * bw, -31]]), D.belt, { sh: 1.2, lw: 1.6 }); if (!P.turned) toon(c, (cc) => { ell(cc, 4.4, -31.8, 2.5, 2.6, 0); }, '#FFE08A', { sh: 0.7, lw: 1.2 });
  }
  /** Her robe on foot. P.rk = the phase of the run: the knee that comes forward pushes the cloth and lifts the hem, the hem swings a beat later, the train another beat later. P.sp: how wide it falls (lunge, crouch). P.sw: thrown to one side. The hem always lies on the road, however low she sinks. */
  function robe(c, D, P, bw) {
    const run = P.rk != null, a = run ? Math.sin(P.rk * TAU) : -0.55, kl = Math.max(0, a), kr = Math.max(0, -a), s = (run ? 3 * Math.sin(P.rk * TAU - 1) : 0) + num(P.sw, 0), s2 = (run ? 4 * Math.sin(P.rk * TAU - 1.9) : 0) + num(P.sw, 0) * 1.6, sp = num(P.sp, 0), g = -(P.by || 0), W = 1 + sp, m = g - 1 - (g + 27) * 0.42;
    inLegs(c, P, () => {
      part(c, [[4, -26], [16, -20 + g * 0.3, 22 * W, g - 10], [29 * W + s2, g - 8, 38 * W + s2, g - 13 + s * 0.6], [36 * W + s2, g - 5, 27 * W + s, g - 1.6], [20 * W, g + 1.6, 12, g - 1.6], [4, g - 2]], dk(D.cloth2, 0.72), { sh: 1.4 });      // the train: the back of the skirt, seen from inside
      if (run) for (const [k, sd] of [[kl, -1], [kr, 1]]) if (k > 0.1) part(c, (cc) => ell(cc, sd * 5 + s * 0.4, g - 2.6 - 3.4 * k, 5, 3.4, sd * 0.2), D.boots ? D.boots[0] : '#3A2060', { sh: 1, lw: 1.8 });   // the foot that comes forward shows its sandal
      const hl = g - 1.8 - 7 * kl, hr = g - 2.6 - 7 * kr, x0 = -15.2 * W + s * 0.7, x5 = 27.4 * W + s2 * 0.8;
      part(c, [[-8.6 * bw, -34], [-14.6 * W, lerp(-34, m, 0.55), -13.4 * W - 2.4 * kl + s * 0.3, m], [-13 * W + s * 0.5, g - 8, x0, hl], [-11 * W + s, g + 0.6 - 6 * kl, -6.6 * W + s, hl + 0.6], [-3.4 + s, g + 0.4 - 3 * (kl + kr), 0.6 + s, g - 2.6 - 1.6 * (kl + kr)], [4.6 * W + s, g + 0.2 - 3 * kr, 8.6 * W + s, hr], [13.6 * W + s, g - 0.6 - 5 * kr, 19 * W + s * 1.2, g - 4 - 5 * kr], [24 * W + s2 * 0.6, g - 5.4, x5, g - 9.4], [20 * W, g - 12, 16 * W + 2 * kr, m], [12.6 * W, -27, 8.6 * bw, -34]], D.cloth2, { sh: 2.6 }, (cc) => {
        fill(cc, [[1.5 + 4 * kr, -29], [8 + 5 * kr, -20, 8.6 + 5 * kr, g - 2], [13, g + 2, 34 * W, g - 4], [22 * W, -16, 9, -34]], mix(D.cloth2, '#1A1020', 0.28));                                                       // the side away from the light
        for (const [k, sd] of [[kl, -1], [kr, 1]]) if (k > 0.12) { const x = sd * 4.4, e = 3 + 4.6 * k; fill(cc, [[x - 2, -29], [x + e * 0.5 + sd * 3, -23, x + sd * 4 * k + e * 0.8, m + 1], [x + sd * 5 * k + e * 0.7, m + 7 * k, x + sd * 3 + 2, g - 1 - 6 * k], [x + sd * 2 - e * 0.5, g - 1 - 6 * k, x + sd * 2 - e * 0.8, m + 3], [x - e * 0.6, -21, x - 2, -29]], mix(D.cloth2, D.cloth, 0.4 + 0.45 * k)); }   // the knee under the cloth catches the light
        if (K.TV.far) return;
        tLine(cc, (q) => { q.moveTo(-6, -31); q.quadraticCurveTo(-10.4 * W, m, -8.4 * W + s, g - 3 - 5 * kl); q.moveTo(-2.6, -30); q.quadraticCurveTo(-3.6, m, -2.4 + s, g - 4); q.moveTo(5, -30); q.quadraticCurveTo(13 * W, m, 19 * W + s, g - 7); q.moveTo(3, -29); q.quadraticCurveTo(10 * W, m, 12 * W + s, g - 4 - 4 * kr); }, dk(tc(D.cloth2), 0.62), 1.2, true);
        tLine(cc, (q) => { q.moveTo(x0, hl - 3); q.quadraticCurveTo(-11 * W + s, hl - 0.6, -6.6 * W + s, hl - 2.6); q.quadraticCurveTo(-3.4 + s, g - 3 - 3 * (kl + kr), 0.6 + s, g - 5.8 - 1.6 * (kl + kr)); q.quadraticCurveTo(4.6 * W + s, g - 3 - 3 * kr, 8.6 * W + s, hr - 3.2); q.quadraticCurveTo(13.6 * W + s, g - 4 - 5 * kr, 18.4 * W + s, g - 7.2 - 5 * kr); q.quadraticCurveTo(22 * W + s2 * 0.6, g - 8.6, x5 - 2, g - 11); }, tc(D.belt), 1.5, true);
      });
    });
    bodice(c, D, P, bw);
  }
  /** Her robe when she rides standing: the feet wide on the coil, the skirt torn open to the knee, the train flying back. */
  const train = (s, s2) => [[4, -31], [20, -30, 30, -20], [38 + s, -14, 50 + s2, -19 + s], [47 + s2, -12, 41 + s, -9], [44 + s, -7, 43 + s, -2], [32, -3, 22, -9], [12, -12, 6, -14]];
  /** The train of the standing rider, live: the wind of the ride beats in it from the knot to its two tips. (In her picture it was a third of the whole, most of it empty.) */
  function trainLive(ctx, N, D, A, v) {
    const c = D.cloth2, t = A.t, k = A.M === 'broken' ? 0.3 : 1, s = 0.6 + (2.2 * Math.sin(t * 7.5) + 1.2 * Math.sin(t * 4.1)) * k - v.tw * 9, s2 = 0.8 + 3.4 * Math.sin(t * 7.5 - 1.1) * k - v.tw * 16, L = train(s, s2); ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath(); shape(ctx, L); ctx.strokeStyle = TINK; ctx.lineWidth = 5.2; ctx.stroke(); ctx.fillStyle = K.ftCol(N, dk(c, 0.74)); ctx.fill(); if (N.far) return;
    ctx.beginPath(); ctx.moveTo(11, -26); ctx.quadraticCurveTo(24, -24, 34 + s * 0.6, -14 + s * 0.4); ctx.moveTo(12, -20); ctx.quadraticCurveTo(24, -16, 33 + s * 0.6, -7.4); ctx.strokeStyle = K.ftCol(N, dk(c, 0.52)); ctx.lineWidth = 1.5; ctx.stroke();
  }
  function robeStand(c, D, P, bw) {
    const s = num(P.sw, 0.6), s2 = num(P.sw, 0.6) * 1.4;
    inLegs(c, P, () => {
      if (!live(P)) part(c, train(s, s2), dk(D.cloth2, 0.74), { sh: 1.6 });
      part(c, [[-8.6 * bw, -34], [-14, -28, -17, -19], [-19, -14, -22 + s * 0.4, -10], [-16, -7.6, -12, -9.6], [-8, -7, -4, -9.4], [-1, -7.4, 3, -10], [8, -7.6, 12, -10.4], [17, -9, 22 + s * 0.6, -13], [16, -21, 8.6 * bw, -34]], D.cloth2, { sh: 2.6 }, (cc) => {
        fill(cc, [[-8, -36], [-15, -28, -17, -18], [-12, -14, -7, -17], [-4, -24, -1, -34]], mix(D.cloth2, D.cloth, 0.85)); fill(cc, [[4, -30], [8, -18, 5, -4], [24, -4, 28, -14], [20, -26, 7, -36]], mix(D.cloth2, '#1A1020', 0.3)); if (K.TV.far) return;
        tLine(cc, (q) => { q.moveTo(-7, -31); q.quadraticCurveTo(-12, -20, -15, -11); q.moveTo(-3.6, -30); q.quadraticCurveTo(-6.6, -20, -7, -9); q.moveTo(1, -30); q.quadraticCurveTo(2, -20, 0.6, -9); q.moveTo(5, -30); q.quadraticCurveTo(10, -20, 12, -11); }, dk(tc(D.cloth2), 0.62), 1.2, true);
        tLine(cc, (q) => { q.moveTo(-21.6, -12.8); q.quadraticCurveTo(-16, -10.6, -12, -12.8); q.quadraticCurveTo(-8, -10.2, -4, -12.6); q.quadraticCurveTo(-1, -10.6, 3, -13.2); q.quadraticCurveTo(8, -10.8, 12, -13.6); q.quadraticCurveTo(17, -12.4, 21, -16); }, tc(D.belt), 1.5, true); });
    });
    bodice(c, D, P, bw);
  }
  const bare = (P) => !!(P.m && P.m.cloth === 'off') , live = (P) => !P.closeup && !(P.arms && P.arms.length);   // live: a body for the fight, its snakes and arms are drawn over it every frame
  K.define('medusa', {
    prop: 'gaze', cloth: '#7444A0', cloth2: '#54307A', box: { x0: -46, y0: -80, w: 104, h: 88 },
    drawKey(c, D, id, layer, front, P) {
      if (!front) { K.base.key(c, D, id, layer, front, P); if (layer === 'over' && P.tied) { inHead(c, { headDx: 0 }, () => { part(c, [[-11.8, -64.6], [0, -66.6, 11.8, -64.6], [11.8, -60], [0, -61.4, -11.8, -60]], MD.CLOTH, { sh: 1.2, lw: 1.6 }); for (const e of END) part(c, (cc) => clothPath(cc, curve(endAt(e, P.t || 0, 0, 0).map((q) => [q[0] * 0.8 + 1, q[1] - 61, q[2]]), 6)), MD.CLOTH, { sh: 1, lw: 1.6 }); part(c, (cc) => ell(cc, 1, -62.4, 2.6, 3, 0.2), MD.CLOTH, { sh: 0.8, lw: 1.5 }); }); } return; }
      const o = P.m || {}, t = P.t != null ? P.t : (P.ph || 0) * 0.9;
      if (layer === 'back') { if (!live(P)) inHead(c, P, () => { if (o.cloth !== 'off') for (const e of END) part(c, (cc) => clothPath(cc, curve(endAt(e, t, 0, 0).map((q) => [q[0] + 9, q[1] - 61, q[2]]), 6)), MD.CLOTH, { sh: 1.4, lw: 1.7 }); crownStill(c, t, o.up || 0, 0.5); }); return; }
      if (P.turned) { scaleBack(c, D); return; } scaleCap(c, D); if (o.cloth !== 'off') blindfold(c, t, o.lift);
    },
    drawFace(c, D, P) { if (P.turned) return; if (bare(P)) bareEyes(c, P.eyes === 'shut' ? 'shut' : P.stare ? 'stare' : 'lit'); medusaMouth(c, P.mouth); },
    drawTorso(c, D, P, bw, front) { if (!front) { K.base.torso(c, D, P, bw, front); return; } (P.stand ? robeStand : robe)(c, D, P, bw); },
    overArm(c, D, g, A, bw, front, P, w) { if (!g.live || K.TV.far) return; const a = Math.atan2(g.ey - g.sy, g.ex - g.sx), x = lerp(g.sx, g.ex, 0.66), y = lerp(g.sy, g.ey, 0.66), q = w * 0.62; c.beginPath(); c.moveTo(x - Math.sin(a) * q, y + Math.cos(a) * q); c.lineTo(x + Math.sin(a) * q, y - Math.cos(a) * q); c.lineCap = 'butt'; c.strokeStyle = TINK; c.lineWidth = 3.6; c.stroke(); c.strokeStyle = tc('#E8B23A'); c.lineWidth = 1.8; c.stroke(); }
  }, 'medusa');
  K.CU_FACE.medusa = { ery: 3.1, tilt: 0.2, mouth: 'smirk', own: 1, slit: 1, lash: true };

  // ------------------------------------------------------------------ what is drawn live on her
  const PC = K.FT_PIECE;
  PC.med_snake = [{ x0: -5, y0: -6, w: 10, h: 12 }, (c) => crownHead(c, MD.SN)]; PC.med_snake2 = [{ x0: -5, y0: -6, w: 10, h: 12 }, (c) => crownHead(c, MD.SN2)];
  PC.med_bite = [{ x0: -13, y0: -13, w: 26, h: 34 }, (c) => { c.scale(0.27, 0.27); viperFront(c, 0.95, 0, MD.SN, MD.SN2, 1); }]; PC.med_shut = [{ x0: -13, y0: -13, w: 26, h: 26 }, (c) => { c.scale(0.27, 0.27); viperFront(c, 0.04, 0, MD.SN, MD.SN2, 1); }];
  PC.med_nape = [{ x0: -17, y0: -17, w: 34, h: 32 }, (c) => { c.translate(0, 61); scaleBack(c, TOON.medusa); }];
  /** A small snake through its few joints J: where each lies (pushed out a little, so that the soft line goes through the joint), across which way, how thick. Counted once, used by every layer of it. */
  const spine = (J) => J.map((p, i) => { const a = J[i ? i - 1 : 0], b = J[i < J.length - 1 ? i + 1 : i], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, o = i && i < J.length - 1 ? 1 / 6 : 0; return [p[0] + (2 * p[0] - a[0] - b[0]) * o, p[1] + (2 * p[1] - a[1] - b[1]) * o, p[2], -(b[1] - a[1]) / l, (b[0] - a[0]) / l]; });
  /** Its outline: k share of the width, grow wider, ox oy shifted. Open ends: one lies under her hair, the other under its head. */
  function snakePath(c, F, k, grow, ox, oy) {
    const n = F.length - 1, X = (i, s) => F[i][0] + ox * F[i][2] + F[i][3] * (F[i][2] * k + grow) * s, Y = (i, s) => F[i][1] + oy * F[i][2] + F[i][4] * (F[i][2] * k + grow) * s; c.moveTo(X(0, 1), Y(0, 1));
    for (let i = 1; i < n; i++) c.quadraticCurveTo(X(i, 1), Y(i, 1), (X(i, 1) + X(i + 1, 1)) / 2, (Y(i, 1) + Y(i + 1, 1)) / 2); c.lineTo(X(n, 1), Y(n, 1)); c.lineTo(X(n, -1), Y(n, -1));
    for (let i = n - 1; i > 0; i--) c.quadraticCurveTo(X(i, -1), Y(i, -1), (X(i, -1) + X(i - 1, -1)) / 2, (Y(i, -1) + Y(i - 1, -1)) / 2); c.lineTo(X(0, -1), Y(0, -1)); c.closePath();
  }
  /** Something of hers that is drawn once and remembered between frames. */
  const mem = (A) => A.md || (A.md = { x: 0, y: 0, up: 0, sag: 0, fl: 9, part: null, big: 0 });
  /** The crown on her head now. skip: the snake that is out biting. */
  function crownLive(ctx, N, A, v, M, skip) {
    const t = A.t, tw = N.sad ? num(v.tw, 0) : 0, hx = num(v.dx, 0) + N.head[0] + (v.tw || 0) * 61, hy = num(v.dy, 0) + N.head[1] * num(v.sq, 1), e = 1 - Math.exp(-A.dt / 0.09); void tw;
    if (A.first || !M.on) { M.x = hx; M.y = hy; M.on = 1; } M.x += (hx - M.x) * e; M.y += (hy - M.y) * e; const lx = clamp((M.x - hx) * 1.6, -9, 9), ly = clamp((M.y - hy) * 1.4, -8, 8), P = N.pose || {}, rot = (P.bend || 0) + (P.headTilt || 0);
    ctx.save(); ctx.translate(N.head[0], N.head[1]); if (rot) ctx.rotate(rot); ctx.translate(0, -1.4); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!M.bare) { ctx.save(); ctx.translate(11, 2); const Q = END.map((q) => curve(endAt(q, t, lx, ly), 3)); ctx.beginPath(); for (const R of Q) clothPath(ctx, R); ctx.strokeStyle = TINK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.fillStyle = K.ftCol(N, MD.CLOTH); ctx.fill(); if (!N.far) { ctx.beginPath(); for (const R of Q) { ctx.moveTo(R[2][0], R[2][1] + 0.6); for (let i = 3; i < R.length - 2; i++) ctx.lineTo(R[i][0], R[i][1] + 0.6); } ctx.strokeStyle = K.ftCol(N, celOf(MD.CLOTH)); ctx.lineWidth = 1.3; ctx.stroke(); } ctx.restore(); }
    const L = CROWN.map((q, i) => { const r = crownAt(q, i, t, M.up, M.sag, 0.5, lx, ly); return [spine(r[0]), r[1]]; });
    for (const row of [1, 0]) {
      const col = row ? MD.SN2 : MD.SN, ids = []; CROWN.forEach((q, i) => { if (q[5] === row && i !== skip) ids.push(i); });
      const k = 1.04 * (1 + 0.1 * M.up), path = !!N.sad, put = (c, fn) => { ctx.beginPath(); for (const i of ids) fn(L[i][0], L[i][1]); ctx.fillStyle = c; ctx.fill(); }, two = !N.far && !row;   // the row behind has one tone
      put(TINK, (R, a) => { snakePath(ctx, R, 1, 1.45, 0, 0); if (path) headPath(ctx, R, a, k, WEDGE, 0, 0, 1.4); }); put(K.ftCol(N, two ? celOf(col) : row ? mix(col, celOf(col), 0.5) : col), (R, a) => { snakePath(ctx, R, 1, 0, 0, 0); if (path) headPath(ctx, R, a, k, WEDGE, 0, 0); });
      if (two) put(K.ftCol(N, col), (R, a) => { snakePath(ctx, R, 0.6, 0, -0.2, -0.24); if (path) headPath(ctx, R, a, k * 0.84, WEDGE, -0.5, -0.7); });
      if (path) { put('#FBE96A', (R, a) => { for (const E of SLITS) headPath(ctx, R, a, k * 1.08, E, 0, 0); }); if (two) put(TINK, (R, a) => { for (const sd of [-1, 1]) headPath(ctx, R, a, k, [[sd * 1.1, -0.5], [sd * 2.1, -0.6], [sd * 1.6, 0.6]], 0, 0); }); } else for (const i of ids) { const R = L[i][0], e2 = R[R.length - 1]; K.ftPut(ctx, N, row ? 'med_snake2' : 'med_snake', e2[0], e2[1], L[i][1], k); }
    }
    ctx.restore();
  }
  /** The snake of her crown that bites: q 0..1 how far it is drawn back into its S, out 0..1 how far it has shot forward, sag 0..1 how it hangs afterwards. As thick as her arm; a swallow runs up its throat before it strikes. sd: from which side. */
  function viper(ctx, N, A, v, M, sd, to) {
    if (to) { viperLong(ctx, N, A, v, M, sd, to); return; } const q = clamp(v.q, 0, 1), out = clamp(v.q2, 0, 1), sag = M.part === 'f' || M.part === 'r' || M.part === 'w' && out > 0.05 ? clamp(num(A.since, 0) < 5 ? (A.since - 0.06) / 0.25 : 1, 0, 1) : 0; if (q < 0.04 && out < 0.04) return;
    const hx = N.head[0], hy = N.head[1] - 2, t = A.t, w = Math.sin(t * 9) * 1.4 * (1 - out), S = [[sd * 9, -10], [sd * 20, -9], [sd * 26, -20], [sd * 15, -28], [sd * 19, -39 + w], [sd * 32, -34 + w * 1.4]], T = [[sd * 9, -10], [sd * 12.4, 1], [sd * 9.6, 12], [sd * 6, 23], [sd * 2.6, 32], [0, 40]], k = clamp(q * 1.15, 0, 1);
    const J = S.map((p, i) => { const u = i / 5, o = [lerp(p[0], T[i][0], out) + Math.sin(u * Math.PI) * sag * sd * 9 * out, lerp(p[1], T[i][1], out) + Math.sin(u * Math.PI) * sag * 5 * out + u * sag * 7 * out]; return [hx + lerp(sd * 9, o[0], lerp(k, 1, out)), hy + lerp(-10, o[1], lerp(k, 1, out)), (i ? 3.1 + 0.4 * u : 1.7) * (1 + 1.3 * out * u * u) + 2.2 * (1 - out) * k * bump(u * 1.3 - fract(t * 2.4) * 1.1 + 0.35)]; });
    const R = curve(J, 8), n = R.length - 1; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (M.part === 'c' && A.since < 0.07 && !N.calm) { const g = ctx.globalAlpha; ctx.globalAlpha = g * 0.8; ctx.fillStyle = '#CFF5A0'; ctx.beginPath(); for (const [x, z, w2] of [[30, -40, 8], [38, -26, 4], [22, -34, 3]]) { ctx.moveTo(hx + sd * x, hy + z); ctx.quadraticCurveTo(hx + sd * (18 + w2), hy + 2, R[n][0] + sd * w2 * 1.5, R[n][1] + 2); ctx.lineTo(R[n][0] + sd * (w2 * 1.5 - w2 * 1.4), R[n][1]); ctx.quadraticCurveTo(hx + sd * (12 + w2 * 0.4), hy - 8, hx + sd * x, hy + z); } ctx.fill(); ctx.globalAlpha = g; }   // the one smeared picture
    ctx.beginPath(); polyBand(ctx, edges(R, -1, 1)); ctx.strokeStyle = TINK; ctx.lineWidth = 4.6; ctx.stroke(); ctx.fillStyle = K.ftCol(N, MD.SN); ctx.fill();
    ctx.beginPath(); polyBand(ctx, edges(R, sd > 0 ? -0.9 : 0.25, sd > 0 ? -0.25 : 0.9)); ctx.fillStyle = K.ftCol(N, MD.BEL); ctx.fill();
    if (!N.far) { const E = edges(R, -0.86, 0.86); ctx.beginPath(); for (let i = 4; i < n; i += 3) { const a = sd > 0 ? E[1][i] : E[0][i], b = R[i]; ctx.moveTo(a[0], a[1]); ctx.lineTo(lerp(a[0], b[0], 0.7), lerp(a[1], b[1], 0.7)); } ctx.strokeStyle = K.ftCol(N, celOf(MD.BEL)); ctx.lineWidth = 1; ctx.stroke(); ctx.beginPath(); for (let i = 6; i < n - 1; i += 5) circ(ctx, lerp(R[i][0], (sd > 0 ? E[0] : E[1])[i][0], 0.42), lerp(R[i][1], (sd > 0 ? E[0] : E[1])[i][1], 0.42), 1); ctx.fillStyle = K.ftCol(N, MD.SN2); ctx.fill(); }
    const b = R[n], jaw = M.part === 'w' ? num(A.u, 0) > 0.35 && out < 0.3 : M.part === 's' || (M.part === 'c' && A.since < 0.09); K.ftPut(ctx, N, jaw ? 'med_bite' : 'med_shut', b[0], b[1], sd * lerp(0.35, -0.1, out) + 0.5 * sag * out * Math.sin(t * 11), (0.55 + 0.45 * k) * (1 + 0.95 * out));
  }
  /** The same snake from the back of her mount. Before the bite it swells over her head, thick as her arm; then it shoots over the coils down into the marked lane (to: that place on the road), bites there and is pulled back. */
  function viperLong(ctx, N, A, v, M, sd, to) {
    const q = clamp(v.q, 0, 1), out = clamp(v.q2, 0, 1), k = clamp(q * 1.15, 0, 1), hx = N.head[0], hy = N.head[1] - 2, t = A.t, w = Math.sin(t * 9) * 2 * (1 - out); if (q < 0.04 && out < 0.04) return;
    const f = M.part === 'f' || M.part === 'r' ? clamp((num(A.since, 0) - 0.05) / 0.3, 0, 1) : 0, X = to[0] - hx, Y = to[1] - hy, S = [[sd * 8, -10], [sd * 23, -14], [sd * 27, -31], [sd * 9, -39], [sd * 13, -57 + w], [sd * 33, -50 + w * 1.4]], T = [[sd * 8, -10], [sd * 25, -17], [sd * 33 + X * 0.2, Y * 0.2], [sd * 27 + X * 0.5, Y * 0.46], [sd * 13 + X * 0.84, Y * 0.74], [X, Y - 8]], sag = bump(f) * 7;
    const J = S.map((p, i) => { const u = i / 5, m = lerp(k, 1, out), x = lerp(p[0], T[i][0], out) + sd * sag * bump(u) * out, y = lerp(p[1], T[i][1], out); return [hx + lerp(sd * 8, x, m), hy + lerp(-10, y, m), (i ? 3.9 + 1.1 * u : 2) * (0.4 + 0.6 * m) * (1 + (0.35 + 0.75 * (to[2] - 1)) * out * u) + 2.6 * (1 - out) * k * bump(u * 1.3 - fract(t * 2.4) * 1.1 + 0.35)]; });
    const R = curve(J, 8), n = R.length - 1, side = (a) => edges(R, sd > 0 ? -0.9 : a, sd > 0 ? -a : 0.9), z = (0.62 + 0.62 * k) * (1 + 0.55 * out); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (M.part === 'c' && A.since < 0.07 && !N.calm) { const g = ctx.globalAlpha; ctx.globalAlpha = g * 0.8; ctx.fillStyle = '#CFF5A0'; ctx.beginPath(); for (const o of [-1, 0, 1]) { const x0 = hx + sd * (30 + o * 7), y0 = hy - 44 - 6 * o, x1 = R[n][0] + o * 8, w2 = o ? 2.6 : 5; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(hx + sd * 40 + o * 5, hy + Y * 0.4, x1 + w2, R[n][1]); ctx.lineTo(x1 - w2, R[n][1]); ctx.quadraticCurveTo(hx + sd * 32 + o * 5, hy + Y * 0.36, x0, y0); } ctx.fill(); ctx.globalAlpha = g; }   // the one smeared picture
    if (out > 0.3) { ctx.fillStyle = 'rgba(18,8,48,' + (0.26 * out).toFixed(2) + ')'; ctx.beginPath(); ell(ctx, to[0], to[1] + 1, 17 * z * out, 5 * z * out, 0); ctx.fill(); }
    ctx.beginPath(); polyBand(ctx, edges(R, -1, 1)); ctx.strokeStyle = TINK; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = K.ftCol(N, MD.SN); ctx.fill(); ctx.beginPath(); polyBand(ctx, side(0.25)); ctx.fillStyle = K.ftCol(N, MD.BEL); ctx.fill();
    if (!N.far) { const E = edges(R, -0.86, 0.86), a = sd > 0 ? E[1] : E[0], b = sd > 0 ? E[0] : E[1]; ctx.beginPath(); for (let i = 4; i < n; i += 3) { ctx.moveTo(a[i][0], a[i][1]); ctx.lineTo(lerp(a[i][0], R[i][0], 0.7), lerp(a[i][1], R[i][1], 0.7)); } ctx.strokeStyle = K.ftCol(N, celOf(MD.BEL)); ctx.lineWidth = 1.2; ctx.stroke(); ctx.beginPath(); for (let i = 5; i < n - 1; i += 4) circ(ctx, lerp(R[i][0], b[i][0], 0.42), lerp(R[i][1], b[i][1], 0.42), 1.5); ctx.fillStyle = K.ftCol(N, MD.SN2); ctx.fill(); }
    const e = R[n], jaw = M.part === 'w' ? num(A.u, 0) > 0.3 && out < 0.3 : M.part === 's' || (M.part === 'c' && A.since < 0.1); K.ftPut(ctx, N, jaw ? 'med_bite' : 'med_shut', e[0], e[1], sd * lerp(0.35, 0.06, out) + 0.4 * f * (1 - f) * Math.sin(t * 30), z);
  }
  /** The cloth torn off, held at one end and streaming from her fist: dir 1 = to the right. */
  function clothLive(ctx, N, A, x, y, dir, up) {
    const Q = [[0, up ? 21 : 24, 0], [2, up ? 15 : 18, 0.16]].map(([dy, l, late]) => { const w = sway(A.t, 0.62, late) * 3; return curve([[x - dir, y + dy * 0.4, 1.6], [x + dir * 6, y - 3 + dy - w * 0.4, 2.3], [x + dir * l * 0.55, y + 4 - (up || 0) * 0.9 + dy * 1.8 + w, 2.7], [x + dir * l, y + 3 - (up || 0) * 1.6 + dy * 3 - w * 1.3, 3.1]], 3); });
    ctx.lineJoin = 'round'; ctx.beginPath(); for (const R of Q) clothPath(ctx, R); ctx.strokeStyle = TINK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.fillStyle = K.ftCol(N, MD.CLOTH); ctx.fill(); if (!N.far) { ctx.beginPath(); for (const R of Q) { ctx.moveTo(R[2][0], R[2][1] + 0.6); for (let i = 3; i < R.length - 2; i++) ctx.lineTo(R[i][0], R[i][1] + 0.6); } ctx.strokeStyle = K.ftCol(N, celOf(MD.CLOTH)); ctx.lineWidth = 1.3; ctx.stroke(); }
  }
  /** The light that bursts out of her eyes, a second long at most: long flat rays that shorten one after the other. u: seconds since the flash. */
  function flashRays(ctx, N, u) {
    if (u > 0.29) return; const x = N.head[0], y = N.head[1] + 0.6, k = u < 0.13 ? 1 : 1 - (u - 0.13) / 0.16, st = N.calm ? 0 : Math.floor(u / 0.05), g = ctx.globalAlpha; ctx.globalAlpha = g * clamp(k * 1.4, 0, 1); ctx.fillStyle = '#FFF3A8'; ctx.beginPath();
    for (let i = 0; i < 11; i++) { const a = -0.45 + i / 10 * (Math.PI + 0.9), r = (26 + 34 * hash(i * 3.1 + st)) * (0.35 + 0.65 * k), w = 2.2 + 1.8 * hash(i * 7.7 + st), s2 = a < Math.PI / 2 ? 4.8 : -4.8, ca = Math.cos(a), sa = Math.sin(a), m = 5 + r * 0.25; ctx.moveTo(x + s2 + ca * 4 - sa * w * 0.6, y + sa * 4 + ca * w * 0.6); ctx.lineTo(x + s2 + ca * m - sa * w, y + sa * m + ca * w); ctx.lineTo(x + s2 + ca * (r + 8), y + sa * (r + 8)); ctx.lineTo(x + s2 + ca * m + sa * w, y + sa * m - ca * w); ctx.lineTo(x + s2 + ca * 4 + sa * w * 0.6, y + sa * 4 - ca * w * 0.6); ctx.closePath(); }
    ctx.fill(); ctx.beginPath(); circ(ctx, x - 4.9, y, 3.6 + 1.2 * k); circ(ctx, x + 4.9, y, 3.6 + 1.2 * k); ctx.strokeStyle = TINK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = MD.LIT; ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); circ(ctx, x - 4.9, y, 2 + 0.8 * k); circ(ctx, x + 4.9, y, 2 + 0.8 * k); ctx.fill(); ctx.globalAlpha = g;
  }
  /** Robe Coil: the hem flies out and runs once round her. u 0..1. back: the half behind her. */
  function hemRing(ctx, N, D, u, back) {
    if (!(u > 0 && u < 1)) return; const o = (u < 0.2 ? ease(u / 0.2) : 1) * (u > 0.72 ? ease((1 - u) / 0.28) : 1), rx = 20 + 36 * o, ry = 5 + 8 * o, y = -7 - 5 * o, a0 = back ? Math.PI : 0, sp = u * TAU * 1.15, n = 14, P = [], T = [], W = [];
    for (let i = 0; i <= n; i++) { const a = a0 + i / n * Math.PI, f = Math.sin(a * 5 - sp * 5) * 2.6 * o, q = rx + f; P.push([Math.cos(a) * q, y + Math.sin(a) * ry + 2.4 * Math.sin(a * 3 - sp * 3) * o]); T.push([Math.cos(a - 0.5) * 9, -26 + Math.sin(a - 0.5) * 2.4]); W.push(a); }
    ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]); for (const p of P) ctx.lineTo(p[0], p[1]); for (let i = n; i >= 0; i--) ctx.lineTo(T[i][0], T[i][1]); ctx.closePath(); ctx.fillStyle = K.ftCol(N, back ? dk(D.cloth2, 0.72) : D.cloth2); ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); if (back) return;
    ctx.beginPath(); for (let i = 0; i < n; i++) { const m = fract(i / n * 3 - sp * 1.5 / Math.PI); if (m > 0.4) continue; ctx.moveTo(T[i][0], T[i][1]); ctx.lineTo(P[i][0], P[i][1]); ctx.lineTo(P[i + 1][0], P[i + 1][1]); ctx.closePath(); } ctx.fillStyle = K.ftCol(N, D.cloth); ctx.fill();
    ctx.beginPath(); P.forEach((p, i) => { const x = lerp(p[0], T[i][0], 0.09), z = lerp(p[1], T[i][1], 0.09); if (i) ctx.lineTo(x, z); else ctx.moveTo(x, z); }); ctx.strokeStyle = K.ftCol(N, D.belt); ctx.lineWidth = 1.8; ctx.stroke();
    if (u > 0.12 && u < 0.75 && !N.calm) { ctx.strokeStyle = '#E9D8FF'; ctx.lineWidth = 2.2; ctx.beginPath(); for (const j of [0, 1]) { const a = sp + j * Math.PI; if (Math.sin(a) > -0.2) { ctx.moveTo(Math.cos(a - 0.9) * (rx + 7), y + Math.sin(a - 0.9) * (ry + 3)); ctx.quadraticCurveTo(Math.cos(a - 0.4) * (rx + 10), y + Math.sin(a - 0.4) * (ry + 5), Math.cos(a) * (rx + 5), y + Math.sin(a) * (ry + 2)); } } ctx.stroke(); }
  }
  /** Fingers of a free hand, over the fist that the game draws. */
  function fingers(ctx, N, D, x, y, a, r) {
    const F = [0, 1, 2, 3].map((i) => { const q = a + (i - 1.5) * 0.36, l = r + (i === 1 || i === 2 ? 1 : 0); return [[x + Math.cos(q) * 2.4, y + Math.sin(q) * 2.4, 0.95], [x + Math.cos(q) * l, y + Math.sin(q) * l, 0.95]]; });
    for (const [c, g] of [[TINK, 1.15], [K.ftCol(N, D.skin), 0]]) { ctx.beginPath(); for (const P of F) hull(ctx, P, 1, g, 0, 0); ctx.fillStyle = c; ctx.fill(); }
  }

  // ------------------------------------------------------------------ on foot
  let SAD = false, LOOKF = 'med_lift', SDF = null; const off = { cloth: 'off', up: 0.8 };
  const viperW = (x) => (s, A) => { const f = K.ftOdd(s, A) ? -1 : 1, e = clamp(num(s.telegraph, 0), 0, 1); return Object.assign({ hx: -30, hy: -50, ox: 24, oy: -30, tw: (0.03 - 0.2 * e) * f, dx: -7 * e * f, dy: 3 * e, sq: 1.01 - 0.08 * e, q: 0.25 + 0.75 * e, q2: 0 }, x); };
  FT.medusa = {
    rest: { get hx() { return SAD ? -29 : -18; }, get hy() { return SAD ? -45 : -37; }, get ox() { return SAD ? 38 : 24; }, get oy() { return SAD ? -60 : -41; }, wr: 0, step: 1.6 },
    figs: {
      run: (k) => ({ rk: k / 16, bend: 0.05 + 0.025 * Math.sin(k / 16 * TAU * 2), headTilt: -0.07 - 0.02 * Math.sin(k / 16 * TAU), mouth: 'smirk', m: { lift: 0 } }),
      step: ['strike', 5, { legPose: 'lunge', by: 1, mouth: 'cry', sp: 0.18, bend: 0.1, sw: 3, m: { lift: 0 } }], low: ['strike', 4, { legPose: 'crouch', by: 6, mouth: 'cry', sp: 0.3, m: off }], wide: ['strike', 5, { legPose: 'wide', by: 1, mouth: 'cry', sp: 0.12, m: { lift: 0 } }],
      air: ['jump', 2, { mouth: 'cry', sw: -4, m: off, by: 0 }], rest: ['cast', 0, { legPose: 'plant', by: 1, mouth: 'o', headTilt: 0.12, bend: 0.12, m: { lift: 0 } }], call: ['pose', 1, { mouth: 'cry', headTilt: -0.05, m: off, stare: 0 }], reel: ['hurt', 0, { legPose: 'lift', mouth: 'cry', headTilt: -0.2, sw: -4, m: { lift: 0 } }], reel2: ['hurt', 1, { legPose: 'plant', mouth: 'o', headTilt: -0.08, m: { lift: 0 } }],
      knee: ['kneel', 0, { mouth: 'o', headDrop: 5, drop: true, sp: 0.35, headTilt: 0.16, m: { lift: 0 } }], up: ['kneel', 1, { mouth: 'grit', sp: 0.2, m: { lift: 0 } }], knock: ['knock', 0, { mouth: 'grit', sw: -3, m: { lift: 0 } }],
      med_back: ['strike', 4, { legPose: 'crouch', by: 1, mouth: 'grit', sp: 0.1, bend: -0.1, headTilt: 0.08, sw: -3, m: { lift: 0 } }],                  // the snake is drawn back: she leans away
      med_lift: ['cast', 0, { legPose: 'plant', by: 0, mouth: 'smirk', bend: 0.09, headTilt: -0.16, headDx: -0.6, sw: 2, m: { lift: 1 } }],                         // the picture of the plan: two fingers on the cloth, light at one eye
      med_shut: ['cast', 0, { legPose: 'plant', by: 1, mouth: 'grit', bend: 0.05, headTilt: 0.06, eyes: 'shut', m: off }],
      med_stare: ['strike', 5, { legPose: 'wide', by: 1, mouth: 'cry', bend: 0.03, headTilt: 0, sp: 0.14, sw: 4, stare: 1, m: off }],
      med_coil: ['strike', 4, { legPose: 'crouch', by: 12, mouth: 'grit', sp: 0.42, bend: -0.06, sw: -4, m: { lift: 0 } }], med_turn: ['strike', 4, { legPose: 'crouch', by: 9, sp: 0.1, turned: true, m: { lift: 0 } }], med_spun: ['strike', 4, { legPose: 'crouch', by: 8, mouth: 'cry', sp: 0.3, bend: 0.12, sw: 6, m: { lift: 0 } }],
      med_tie: ['kneel', 0, { mouth: 'o', sp: 0.35, headTilt: 0.1, eyes: 'shut', drop: true, headDrop: 3, m: { lift: 0 } }]
    },
    ride: { stand: true, legPose: 'plant', legPts: { '-1': [-5, -25, -16.5, -16, -17, -5.6, 0, false], '1': [4.6, -25, 13, -15.6, 16, -4.4, 0, false] }, bend: -0.06, headTilt: 0.08, mouth: 'cry', m: off },
    moves: {
      viper_reach: { fig: { w: 'med_back', s: 'step', c: 'step', f: 'step' }, fs: 0.22,
        w: viperW({}), s: (s, A) => { const f = K.ftOdd(s, A) ? -1 : 1; return { hx: -24, hy: -44, ox: 24, oy: -44, tw: 0, sq: 1.05, q: 1, q2: 0.45, dx: 2 * f }; },
        c: (s, A) => { const f = K.ftOdd(s, A) ? -1 : 1; return { hx: -30, hy: -34, ox: 30, oy: -36, tw: 0.13 * f, dx: 4 * f, dy: 3, sq: 1.04, q: 1, q2: 1 }; }, f: (s, A) => { const f = K.ftOdd(s, A) ? -1 : 1; return { hx: -28, hy: -28, ox: 27, oy: -29, tw: 0.15 * f, dx: 5 * f, dy: 3, sq: 0.96, q: 1, q2: 0.86 }; }, r: (s, A) => ({ hx: -21, hy: -27, ox: 21, oy: -28, sq: 0.95, tw: 0.05, q: clamp(1.1 - A.T * 2.2, 0, 1), q2: clamp(0.8 - A.T * 2.6, 0, 1) }) },
      robe_coil: { fs: 0.24, slam: 40, fig: { w: 'med_coil', s: 'med_turn', get c() { return LOOKF; }, get f() { return 'med_spun'; } },
        w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { hx: -8 - 6 * e, hy: -33 + 5 * e, hz: 0.4, ox: 17 - 5 * e, oy: -37 + 6 * e, oz: 0.3, tw: 0.03 - 0.27 * e, dx: -6 * e, sq: 0.98 - 0.1 * e, dy: 1 + 4 * e, q: 0, q2: 0 }; }, s: { hx: -14, hy: -40, ox: 14, oy: -40, tw: 0, sq: 1.02 }, c: (s, A) => { LOOKF = A.since < 0.08 ? 'med_turn' : 'med_spun'; return { hx: -29, hy: -42, ox: 29, oy: -42, tw: 0.08, sq: 0.98, dy: 0 }; }, f: { hx: -30, hy: -36, ox: 31, oy: -36, tw: 0.12, sq: 0.95 }, r: { hx: -21, hy: -26, ox: 21, oy: -27, sq: 0.94 } },
      stone_look: { fs: 0.2, fig: { get w() { return LOOKF; }, get s() { return LOOKF === 'med_lift' ? 'med_lift' : 'med_shut'; }, c: 'med_stare', f: 'med_stare' },
        w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1), n = num(s.hitI, 0); if (n > 0) { LOOKF = 'med_shut'; return { hx: -27, hy: -62, ox: 25, oy: -44, tw: 0.02, sq: 0.97 + 0.05 * e, dy: 1 }; } LOOKF = e < 0.3 ? 'rest' : 'med_lift'; return { hx: -14.6, hy: -63.6, ox: 25 + 8 * e, oy: -33 - 13 * e, oz: 0.1, tw: 0.03 - 0.1 * e, sq: 0.95 + 0.12 * e, dx: 2 - 5 * e, wu: 0 }; },
        s: { hx: -22, hy: -72, ox: 30, oy: -46, sq: 1.05 }, c: { hx: -28, hy: -66, ox: 31, oy: -50, tw: 0.02, sq: 1.06, dy: 0 }, f: { hx: -29, hy: -60, ox: 30, oy: -46, sq: 1.02 }, r: (s, A) => (A.T < 0.4 ? { hx: -15, hy: -62, ox: 16, oy: -61, sq: 0.98 } : { hx: -20, hy: -27, ox: 20, oy: -28, sq: 0.95 }) },
      med_scene: { fig: { get c() { return SC.fig; } }, c: () => SC.v }                                                                            // her betrayal and how she joins: below
    },
    off() { },   // (the free hand has its own place in the saddle too)
    under(ctx, N, D, s, A, v) {
      SAD = !!N.sad; const M = mem(A), P = N.pose || {}, mv = N.move, first = M.part !== N.part && N.part === 'c'; M.part = N.part; M.fl = mv === 'stone_look' && first ? 0 : M.fl + A.dt; M.bare = bare(P);
      const e = 1 - Math.exp(-A.dt / 0.08), up = mv === 'med_scene' ? SC.up : mv === 'stone_look' && N.part !== 'r' ? 1 : /^(call|air)$/.test(N.fig) || (N.sad && A.M === 'roar') ? 0.9 : N.sad ? 0.3 : 0.12, sag = mv === 'med_scene' ? SC.sag : A.M === 'broken' ? 0.75 : N.part === 'r' ? 0.3 : /reel/.test(N.fig || '') ? 0.35 : 0;
      M.up = A.first ? up : lerp(M.up, up, e); M.sag = A.first ? sag : lerp(M.sag, sag, e * 0.7); M.big = mv === 'viper_reach' && (v.q > 0.05 || v.q2 > 0.05) ? (K.ftOdd(s, A) ? -1 : 1) : 0;
      M.coil = mv === 'robe_coil' && N.part && N.part !== 'w' ? num(M.coil, 0) + A.dt : 0; if (M.coil > 0) hemRing(ctx, N, D, M.coil / 0.42, true); crownLive(ctx, N, A, v, M, M.big ? (M.big > 0 ? 6 : 2) : -1); if (N.sad) trainLive(ctx, N, D, A, v);
    },
    live: 1,
    over(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), mv = N.move, P = N.pose || {};
      if (N.fig === 'med_turn') { ctx.save(); ctx.translate(N.head[0], N.head[1]); K.ftPut(ctx, N, 'med_nape', 0, 0, (P.bend || 0) + (P.headTilt || 0), 1); ctx.restore(); }
      if (M.coil > 0) hemRing(ctx, N, D, M.coil / 0.42, false);
      if (mv === 'stone_look' && M.fl < 0.36) flashRays(ctx, N, M.fl);
      if (M.big && N.sad) { const m = ctx.getTransform(), sd = M.big, to = K.roadPt(ctx, s, num(s.roadX, 0) - 64, s.roadY); A.post = () => { ctx.save(); ctx.setTransform(m); viper(ctx, N, A, v, M, sd, to || [0, 40, 1.2]); ctx.restore(); }; }   // over the heads of her mount, for it strikes in front of them
      else if (M.big) viper(ctx, N, A, v, M, M.big);
      const lift = N.fig === 'med_lift', ends = !lift && M.bare && A.M !== 'broken';
      if (ends) { if (N.sad) clothLive(ctx, N, A, O[0], O[1], 1, 7); else if (mv === 'stone_look') clothLive(ctx, N, A, W[0], W[1], -1); else if (s.scene === 'mount') clothLive(ctx, N, A, O[0], O[1], 1); }
      if (lift) { ctx.beginPath(); ctx.moveTo(W[0] + 1, W[1] - 0.8); ctx.lineTo(W[0] + 5.6, W[1] - 0.6); ctx.moveTo(W[0] + 1, W[1] + 1.4); ctx.lineTo(W[0] + 5.2, W[1] + 1.5); ctx.lineCap = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 3.8; ctx.stroke(); ctx.strokeStyle = K.ftCol(N, D.skin); ctx.lineWidth = 1.7; ctx.stroke(); }
      if (N.far || N.fig === 'med_turn' || A.M === 'broken') return; const fa = (H, sx) => Math.atan2(H[1] + 41, H[0] - sx); void P;
      if (!(ends && (N.sad || s.scene === 'mount')) && (N.fig == null || O[0] > 20 || mv === 'med_scene')) fingers(ctx, N, D, O[0], O[1], mv === 'med_scene' && SC.hand != null ? SC.hand : fa(O, 14), 6.4); if (N.sad || (W[0] < -22 && !(ends && mv === 'stone_look'))) fingers(ctx, N, D, W[0], W[1], fa(W, -14), 6.4);
    }
  };
  // in the saddle she stands on its back, the cloth in her fist, her eyes bare
  Object.assign(K.SD_FACE, { med_shut: { eyes: 'shut', mouth: 'grit' }, med_stare: { mouth: 'cry', stare: 1 } });
  SDM.medusa = {
    viper_reach: Object.assign({ as: 'viper_reach' }, FT.medusa.moves.viper_reach, { w: viperW({ hx: -25, ox: 26, oy: -50 }), r: (s, A) => ({ hx: -24, hy: -34, ox: 24, oy: -44, sq: 0.96, q: clamp(1.1 - A.T * 2.2, 0, 1), q2: clamp(0.8 - A.T * 2.6, 0, 1) }) }),
    stone_look: { as: 'stone_look', get face() { return SDF; }, w: (s, A) => { SDF = 'med_shut'; const e = clamp(num(s.telegraph, 0), 0, 1); return { hx: -19 - 7 * e, hy: -46 - 24 * e, ox: 21 + 4 * e, oy: -50 - 17 * e, sq: 0.92 + 0.12 * e, tw: 0.05 - 0.1 * e + 0.03 * Math.sin(A.t * 5), dx: 3 - 6 * e }; }, s: () => { SDF = 'med_shut'; return { hx: -26, hy: -74, ox: 26, oy: -70, sq: 1.05 }; }, c: () => { SDF = 'med_stare'; return { hx: -31, hy: -56, ox: 29, oy: -62, sq: 1.07, tw: 0 }; }, f: () => { SDF = 'med_stare'; return { hx: -31, hy: -50, ox: 28, oy: -58, sq: 1.02 }; }, r: () => { SDF = 'hurt'; return { hx: -24, hy: -34, ox: 24, oy: -46, sq: 0.95, tw: 0.05 }; } },
    two_heads: { w: (s, A) => { const f = num(s.hitI, 0) % 2 ? 1 : -1, e = clamp(num(s.telegraph, 0), 0, 1); return { hx: -24 - 3 * e, hy: f < 0 ? -56 - 20 * e : -42, ox: f > 0 ? 21 + 5 * e : 26, oy: f > 0 ? -48 - 16 * e : -50, tw: (0.03 - 0.2 * e) * f, dx: -6 * e * f, sq: 1.01 - 0.07 * e }; }, c: (s) => { const f = num(s.hitI, 0) % 2 ? 1 : -1; return { hx: f < 0 ? -10 : -28, hy: f < 0 ? -34 : -46, hz: f < 0 ? 0.7 : 0, ox: f > 0 ? 9 : 27, oy: f > 0 ? -36 : -54, oz: f > 0 ? 0.7 : 0, tw: 0.13 * f, sq: 1.03 }; }, r: { hx: -26, hy: -38, ox: 25, oy: -48, sq: 0.96 } },   // she points: this head, then that one
    belly_wave: { w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { hx: -25, hy: -30 - 8 * e, ox: 25, oy: -34 - 8 * e, dy: 5 * e, sq: 1 - 0.12 * e }; }, s: { hx: -26, hy: -70, ox: 27, oy: -72, dy: -5, sq: 1.08 }, c: { hx: -30, hy: -52, ox: 30, oy: -56, dy: 5, sq: 0.9 }, f: { hx: -30, hy: -46, ox: 29, oy: -52, dy: 3, sq: 0.95 }, r: { hx: -26, hy: -38, ox: 25, oy: -48, sq: 0.97 } }
  };

  // ================================================================== the Two-Headed Snake
  const AM = { SKIN: '#3FA06A', DARK: '#1F6B4C', BEL: '#E9DDB4', HORN: '#E8B23A', EYE: '#FFE24A', MOUTH: '#7A1734' }, FARC = { SKIN: mix('#3FA06A', '#241A44', 0.34), DARK: mix('#1F6B4C', '#241A44', 0.34), BEL: mix('#E9DDB4', '#241A44', 0.34) };
  function viperEye(c, x, y, r, sd, look, lk) {
    toon(c, (cc) => { cc.moveTo(x - sd * r * 1.1, y + r * 0.55); cc.quadraticCurveTo(x - sd * r * 0.2, y - r * 1.05, x + sd * r * 1.15, y - r * 0.95); cc.quadraticCurveTo(x + sd * r * 1.2, y + r * 0.75, x, y + r * 0.95); cc.quadraticCurveTo(x - sd * r * 0.7, y + r * 0.95, x - sd * r * 1.1, y + r * 0.55); cc.closePath(); }, AM.EYE, { sh: 0, lw: 2.4 * lk });
    c.fillStyle = TINK; c.beginPath(); ell(c, x + look, y + r * 0.05, r * 0.24, r * 0.72, 0); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x + look - r * 0.42, y - r * 0.28, r * 0.17); c.fill();
  }
  /** A viper's head from the front, about 70 wide; (0, 0) = where the neck enters. open 0..1. S skin, DK its dark, plain: without horns (a snake of her crown), lk: ink. */
  function viperFront(c, open, look, S, DK, plain, lk) {
    const j = 10 + 30 * open, L = lk || 1.25; S = S || AM.SKIN; DK = DK || AM.DARK;
    part(c, [[-25, 0], [-26, j * 0.7, -16, j + 4], [0, j + 15, 16, j + 4], [26, j * 0.7, 25, 0]], AM.BEL, { sh: 3, lw: 4 * L }, (cc) => { fill(cc, [[-21, -6], [-21, j * 0.55, -12, j - 3], [0, j + 5, 12, j - 3], [21, j * 0.55, 21, -6]], AM.MOUTH); fill(cc, [[-13, -6], [-13, j * 0.35, 0, j * 0.42], [13, j * 0.35, 13, -6]], '#430A22'); if (open > 0.3) fill(cc, [[-9, j + 2], [-10, j * 0.52, 0, j * 0.5], [10, j * 0.52, 9, j + 2], [0, j + 8, -9, j + 2]], '#D65A74'); });
    if (open > 0.3) { toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 15, j - 2); cc.lineTo(sd * 13.6, j - 12); cc.lineTo(sd * 9.6, j + 1); cc.closePath(); } }, '#FFFBEA', { sh: 0, lw: 1.8 * L }); toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 15.4, 0); cc.quadraticCurveTo(sd * 15.6, 12, sd * 10.4, 22 + 3 * open); cc.quadraticCurveTo(sd * 8.4, 11, sd * 7.4, 0); cc.closePath(); } }, '#FFFBEA', { sh: 1.6, lw: 2.2 * L }); }
    else toon(c, (cc) => { for (const sd of [-1, 1]) { cc.moveTo(sd * 16, 0); cc.quadraticCurveTo(sd * 16, 10, sd * 11.6, 17); cc.quadraticCurveTo(sd * 9.4, 9, sd * 9, 0); cc.closePath(); } }, '#FFFBEA', { sh: 1, lw: 2 * L });
    if (!plain) for (const sd of [-1, 1]) part(c, [[sd * 14, -36], [sd * 20, -46, sd * 30, -58], [sd * 33, -44, sd * 27, -30]], AM.HORN, { sh: 2.4, lw: 3.4 * L });
    part(c, [[-25, 6], [-39, 2, -38, -12], [-37, -22, -29, -29], [-20, -43, 0, -44], [20, -43, 29, -29], [37, -22, 38, -12], [39, 2, 25, 6], [20, -1, 13, 3], [6, 7.6, 0, 6.6], [-6, 7.6, -13, 3], [-20, -1, -25, 6]], S, { sh: 5, lw: 4.2 * L, hl: [-13, -36, 7, 2.6, -0.4] }, (cc) => {
      fill(cc, [[0, -46], [9, -36, 6, -25], [2, -20, 0, -16], [-2, -20, -6, -25], [-9, -36, 0, -46]], DK);
      for (const sd of [-1, 1]) { fill(cc, [[sd * 40, -20], [sd * 30, -9, sd * 33, 6], [sd * 42, 4, sd * 44, -10]], DK); fill(cc, [[sd * 10, -48], [sd * 14, -38, sd * 24, -34], [sd * 20, -46, sd * 10, -48]], DK); }
      fill(cc, [[-26, 8], [-20, 0, -13, 1.4], [-6, 5, 0, 3.6], [6, 5, 13, 1.4], [20, 0, 26, 8], [0, 16, -26, 8]], mix(S, AM.BEL, 0.65)); fill(cc, [[-9, -13], [0, -19, 9, -13], [14, -6, 12, 0], [0, 6, -12, 0], [-14, -6, -9, -13]], mix(S, '#FFFFFF', 0.14));
    });
    c.fillStyle = TINK; c.beginPath(); for (const sd of [-1, 1]) ell(c, sd * 5.4, -6.4, 2.6, 1.6, sd * 0.6); c.fill();
    for (const sd of [-1, 1]) viperEye(c, sd * 19.4, -15.6, 8, sd, (look || 0) - sd * 1.4, L);
    toon(c, (cc) => { for (const sd of [-1, 1]) shape(cc, [[sd * 7, -14.4], [sd * 14, -26, sd * 32, -30], [sd * 35, -25, sd * 32.6, -21.4], [sd * 18, -22.6, sd * 9.4, -10.4], [sd * 6.6, -10.6, sd * 7, -14.4]]); }, DK, { sh: 0, lw: 2.8 * L });
  }
  /** Its head from the side, looking along +x. */
  function viperSide(c, o) {
    const S = AM.SKIN, L = 1.25; c.save(); c.translate(-2, 2); c.rotate(0.62 * o);
    part(c, [[-8, -2], [14, -3, 34, 3], [40, 5, 38, 9.6], [28, 15, 8, 13], [-6, 11, -8, -2]], AM.BEL, { sh: 2.6, lw: 3.6 * L }, (cc) => { fill(cc, [[-10, -4], [16, -3, 33, 3.6], [22, 7, 8, 5], [-4, 3, -10, -4]], AM.MOUTH); }); if (o > 0.3) toon(c, (cc) => { cc.moveTo(28, 3.4); cc.lineTo(31, -5); cc.lineTo(33.6, 4.4); cc.closePath(); }, '#FFFBEA', { sh: 0, lw: 1.8 * L }); c.restore();
    if (o > 0.3) { fill(c, [[-2, -6], [20, -4, 26, 2], [16, 10, 4, 12], [-4, 4, -2, -6]], AM.MOUTH); toon(c, (cc) => { cc.moveTo(23, -4); cc.quadraticCurveTo(24, 6, 29.6, 13); cc.quadraticCurveTo(33, 5, 32, -4); cc.closePath(); }, '#FFFBEA', { sh: 1.4, lw: 2.2 * L }); }
    part(c, [[-4, -26], [-8, -38, -20, -46], [-18, -30, -14, -20]], AM.HORN, { sh: 2, lw: 3.2 * L });
    part(c, [[-16, 8], [-26, -2, -22, -15], [-16, -29, 2, -30], [14, -30, 22, -21], [38, -18, 43, -9], [44.6, -3, 39, -0.6], [28, -4.6, 18, -2], [8, 1, 2, 6], [-6, 13, -16, 8]], S, { sh: 4.4, lw: 4 * L, hl: [0, -24, 6, 2.2, -0.15] }, (cc) => { fill(cc, [[-26, -20], [-10, -22, -4, -32], [-20, -36, -30, -20]], AM.DARK); fill(cc, [[-26, 0], [-14, -8, -6, 6], [-10, 14, -22, 14]], AM.DARK); fill(cc, [[4, 10], [14, -2, 40, -4], [44, -4, 42, 2], [24, 0, 4, 12]], mix(S, AM.BEL, 0.65)); });
    c.fillStyle = TINK; c.beginPath(); ell(c, 37, -9.4, 2.2, 1.4, 0.5); c.fill(); viperEye(c, 9.6, -14, 7, -1, 1.2, L); toon(c, (cc) => shape(cc, [[22.6, -12.6], [14, -24, -3, -25.6], [-6, -21, -3, -18.6], [10, -20, 19.6, -9.6], [23, -9.4, 22.6, -12.6]]), AM.DARK, { sh: 0, lw: 2.6 * L });
  }
  /** The same head from behind, for the flight. */
  function viperBack(c) {
    for (const sd of [-1, 1]) part(c, [[sd * 14, -30], [sd * 20, -44, sd * 30, -58], [sd * 34, -44, sd * 28, -26]], AM.HORN, { sh: 2.4, lw: 4.2 });
    part(c, [[-20, 10], [-38, 2, -38, -14], [-35, -34, 0, -44], [35, -34, 38, -14], [38, 2, 20, 10], [0, 16, -20, 10]], AM.SKIN, { sh: 5, lw: 5.2, hl: [-14, -32, 7, 2.6, -0.4] }, (cc) => { fill(cc, [[0, -46], [12, -24, 0, 14], [-12, -24, 0, -46]], AM.DARK); for (const sd of [-1, 1]) fill(cc, [[sd * 42, -20], [sd * 24, -14, sd * 22, 14], [sd * 40, 8, sd * 42, -20]], AM.DARK); });
  }
  /** A length of its body drawn live, from joint i0 to i1 of All: ink, shade, skin, patches on the back, belly with plates. All: [[x, y, half width, place of the belly -1..1, its share, place of the patches]…]; a / b: it goes on beyond that end (no ink across, and the skin runs over the joint so that nobody sees one). */
  const LEAD = 4;
  function tube(ctx, R, All, i0, i1, far, a, b, plain) {
    const C = far ? FARC : AM, fl = R.fl, s0 = a ? Math.max(0, i0 - LEAD) : i0, P = All.slice(s0, i1 + 1), n = P.length, k0 = i0 - s0, chain = (Q, k, g, ox, oy) => { ctx.beginPath(); hull(ctx, Q, k, g, ox, oy); ctx.fill(); };
    const thin = (L) => L.filter((q, i) => !(i & 1) || i === L.length - 1), PP = thin(P);   // every second point: the outline is a curve through them anyway
    ctx.fillStyle = TINK; chain(thin(P.slice(a ? k0 + 2 : 0, b ? n - 2 : n)), 1, 2.9, 0, 0); ctx.fillStyle = K.rigCol(far ? C.SKIN : celOf(C.SKIN), fl); chain(k0 ? thin(P.slice(k0)) : PP, 1, 0, 0, 0); if (!far && !R.far) { ctx.fillStyle = K.rigCol(C.SKIN, fl); chain(PP, 0.83, 0, -0.08, -0.15); } if (R.far || plain) return;
    let D = All.dist; if (!D) { D = All.dist = [0]; All.nrm = []; for (let i = 0; i < All.length; i++) { const p = All[Math.max(0, i - 1)], q = All[Math.min(All.length - 1, i + 1)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; All.nrm.push([-(q[1] - p[1]) / l, (q[0] - p[0]) / l]); if (i) D.push(D[i - 1] + Math.hypot(All[i][0] - All[i - 1][0], All[i][1] - All[i - 1][1])); } }
    const nr = All.nrm; let k = s0; const at = (d, v) => { while (k < All.length - 2 && D[k + 1] < d) k++; while (k > 0 && D[k] > d) k--; const u = clamp((d - D[k]) / Math.max(0.01, D[k + 1] - D[k]), 0, 1), p = All[k], q = All[k + 1], w = lerp(p[2], q[2], u); return [lerp(p[0], q[0], u) + lerp(nr[k][0], nr[k + 1][0], u) * w * v, lerp(p[1], q[1], u) + lerp(nr[k][1], nr[k + 1][1], u) * w * v]; };
    const gap = 17, S = [[], []], slip = num(R.slip, 0) * (All.dir || 1); for (let d = gap * fract(0.6 + slip); d < D[i1] - (b ? 0 : 9); d += gap) { if (d < (a ? D[s0] - 14 : 3)) continue; let i = s0; while (i < i1 && D[i + 1] < d) i++; const v = All[i][5], f = 0.5 * (1 - 0.35 * Math.abs(v)); for (const [z, h] of [[0, 6.6], [1, 2.8]]) S[z].push([at(d - h, v), at(d, v - f * h / 6.6), at(d + h, v), at(d, v + f * h / 6.6)]); }
        const B1 = [], B2 = [], E1 = [], E2 = [], BD = []; for (let i = a ? Math.max(0, s0 - 3) : s0; i <= i1; i++) { const p = All[i]; if (!(p[4] > 0.13)) continue; BD.push(D[i]); const lo = clamp(p[3] - p[4], -0.94, 0.94), hi = clamp(p[3] + p[4], -0.94, 0.94); for (const [B, w] of [[B1, p[2] * hi], [B2, p[2] * lo], [E1, p[2] * hi + 0.6], [E2, p[2] * lo - 0.6]]) B.push([p[0] + nr[i][0] * w, p[1] + nr[i][1] * w]); }
    for (const z of [0, 1]) { ctx.beginPath(); for (const q of S[z]) { ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); } if (!z && B1.length > 2) polyBand(ctx, [E1, E2]); ctx.fillStyle = K.rigCol(z ? mix(C.SKIN, AM.HORN, 0.55) : C.DARK, fl); ctx.fill(); }   // the dark marks and the edge of the belly in one filling
    if (B1.length > 2) { ctx.beginPath(); polyBand(ctx, [B1, B2]); ctx.fillStyle = K.rigCol(C.BEL, fl); ctx.fill(); ctx.beginPath(); for (let i = 0, d = BD[0] + 6 * fract(slip * gap / 6 - BD[0] / 6); i < B1.length - 1; i++) for (; d < BD[i + 1]; d += 6) { const u = (d - BD[i]) / Math.max(0.01, BD[i + 1] - BD[i]); ctx.moveTo(lerp(B1[i][0], B1[i + 1][0], u), lerp(B1[i][1], B1[i + 1][1], u)); ctx.lineTo(lerp(B2[i][0], B2[i + 1][0], u), lerp(B2[i][1], B2[i + 1][1], u)); } ctx.lineCap = 'butt'; ctx.strokeStyle = K.rigCol(celOf(C.BEL), fl); ctx.lineWidth = 1.1; ctx.stroke(); }
  }
  const HB = { x0: -23, y0: -35, w: 46, h: 68 }, HF = { x0: -23, y0: -33.8, w: 46, h: 48 }, HT = { x0: -23, y0: -33.8, w: 46, h: 62 }, half = (fn) => (c) => { c.scale(0.55, 0.55); fn(c); };
  const NEAR = [[-3, -45, 11, 0, 0, 0], [16, -44.5, 11.4, 0, 0, -0.1], [39, -37, 11.6, 0, 0, -0.25], [56, -24, 11.6, -0.8, 0, -0.2], [47, -11.5, 11.6, -0.75, 0.06, 0.15], [25, -10, 11.6, -0.6, 0.24, 0.3], [0, -10.6, 11.6, -0.6, 0.26, 0.3], [-30, -10.4, 11.6, -0.55, 0.28, 0.35], [-58, -17, 11.4, -0.4, 0.4, 0.55], [-68, -38, 11, -0.05, 0.5, 0.95], [-59, -60, 10.2, 0.1, 0.56, 0.95]];
  const FAR = [[6, -46, 10, 0, 0, 0], [-16, -46, 10, 0, 0, -0.15], [-33, -37, 9.6, 0, 0, 0], [-23, -26, 9.6, 0, 0, 0.15], [4, -26, 9.6, 0, 0, 0.1], [36, -30, 9.6, -0.6, 0.05, 0.2], [59, -34, 9.6, -0.5, 0.34, 0.4], [73, -52, 9.4, -0.25, 0.46, 0.85], [68, -76, 9, 0, 0.52, 0.95]];
  RIG.amphisbaena = {
    h: 96, seat: [4, -74], rear: true, tau: { step: 0.2, gait: 0.12, hb: 0.07, hf: 0.03, sl: 0.03, sp: 0.16, fs: 0.05, ts: 0.05 }, mode: K.mtMode, rider: K.mtRider,
    pieces: {
      front: { box: HF, draw: half((c) => { viperFront(c, 0.06, 0); return 0; }) }, bite: { box: HT, draw: half((c) => viperFront(c, 0.92, 0)) }, side: { box: { x0: -15, y0: -27.2, w: 41, h: 38.6 }, draw: half((c) => viperSide(c, 0.08)) }, hiss: { box: { x0: -15, y0: -27.2, w: 41, h: 45 }, draw: half((c) => viperSide(c, 0.8)) }, back: { box: HB, draw: half(viperBack) }
    },
    // front head: fx fy fz from its place, fr turned, fj jaw, fs 1 = from the side; the same with t for the head of the tail. hb: the crest under her humps up, hf: the front coil lifts (hp where), sp: laid out wide, sl: slapped flat on the road
    rest: K.mtRest({ step: 1.25, fx: 0, fy: 0, fz: 0, fr: 0, fj: 0.7, fs: 0, tx: 0, ty: 0, tz: 0, tr: 0, tj: 0.7, ts: 1, hb: 0, hf: 0, hp: 0.5, sp: 0, sl: 0 }),
    brake: { gait: 0.1, hb: -0.1 },
    moves: {
      two_heads: { fs: 0.2,   // the front head draws back and strikes; then the head of the tail comes over the top
        w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1); return num(s.hitI, 0) % 2 ? { tx: -12 - 18 * e, ty: -20 - 24 * e, tz: 6 + 14 * e, tr: 0.06 + 0.16 * e + 0.04 * Math.sin(A.t * 9), tj: 1, ts: 0, fx: 6, fy: 18 + 8 * e, fz: 14, fj: 0.2, gait: 0.35, hb: 0.04 + 0.12 * e }
          : { fx: -3 - 20 * e + 1.5 * Math.sin(A.t * 9), fy: -4 - 30 * e, fz: -12 - 36 * e, fr: -0.04 - 0.28 * e, fj: 0.6 + 0.4 * e, tx: 3 + 8 * e, ty: -2 - 12 * e, tj: 0.7, gait: 0.35, hb: 0.03 + 0.18 * e }; },
        s: (s) => (num(s.hitI, 0) % 2 ? { tx: -34, ty: -30, tz: 74, tj: 1, ts: 0, tr: 0.1, fy: 26, gait: 0 } : { fx: 12, fy: -14, fz: 56, fj: 1, fr: 0.05, ty: -6, gait: 0 }),
        c: (s) => (num(s.hitI, 0) % 2 ? { tx: -55, ty: 76, tz: 128, tj: 0, ts: 0, tr: -0.12, fx: -4, fy: 26, fj: 0.1, gait: 0, hb: -0.2 } : { fx: 47, fy: 58, fz: 128, fj: 0, fr: 0.12, tx: 4, ty: -14, tj: 0.8, gait: 0, hb: -0.2 }),
        f: (s) => (num(s.hitI, 0) % 2 ? { tx: -53, ty: 72, tz: 116, tj: 0, ts: 0, tr: -0.2, fy: 26, gait: 0.1 } : { fx: 45, fy: 54, fz: 116, fj: 0, fr: 0.2, ty: -14, tj: 0.8, gait: 0.1 }),
        r: (s, A) => ({ fx: 8, fy: 34, fz: 34, fr: 0.12 * Math.sin(A.t * 6), fj: 0.2, tx: -12, ty: 44, tz: 26, tr: 0.14 * Math.sin(A.t * 6 + 2), tj: 0.2, ts: 0, gait: 0.3 }) },
      belly_wave: { fs: 0.26,   // the whole body lifts in one hump that runs forward and slaps down
        w: (s, A) => { const u = clamp(num(A.u, 0), 0, 1), q = ease(clamp((u - 0.74) / 0.2, 0, 1)); return { hb: 0.35 + 0.8 * ease(clamp(u / 0.7, 0, 1)) - 0.55 * q, hf: 1.05 * q, hp: 0.1 + 0.3 * q, gait: 0.2, fx: -6 * u, fy: 14 - 8 * u, fz: -10, fj: 0.3, tx: 6 * u, ty: 10 - 10 * u, tj: 0.3 }; },
        s: { hb: 0.4, hf: 1.15, hp: 0.5, gait: 0, fx: -6, fy: -22, fj: 0.9, tx: 6, ty: -18, tj: 0.9 }, c: { hb: -0.3, hf: 0, hp: 0.7, sl: 1, gait: 0, fx: -10, fy: 18, fz: 16, fj: 0.7, tx: 8, ty: 20, tj: 0.6 },
        f: { hb: -0.25, sl: 0.7, gait: 0, fx: -9, fy: 20, fz: 14, tx: 7, ty: 20 }, r: { hb: -0.15, sl: 0.15, gait: 0.4, fy: 24, fz: 12, ty: 24, ts: 0 } },
      rider: { w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { fx: -4 - 9 * e, fy: 2 + 15 * e, fz: 6, tx: 4 + 9 * e, ty: 3 + 18 * e, gait: 0.55 }; }, c: { fx: -15, fy: 24, fz: 12, tx: 15, ty: 28, gait: 0.35, fj: 0 }, f: { fx: -15, fy: 22, fz: 10, tx: 14, ty: 26, gait: 0.5 }, r: { fy: 14, ty: 16, gait: 0.6 } }   // her own blows: both heads duck out of her way
    },
    aim(s, A, Q) {
      if (K.mtAim(this, s, A, Q)) ;
      else if (A.M === 'broken') Object.assign(Q, num(s.broken01, 0) > 0 && s.broken01 < 0.17 ? { gait: 0.2, fy: 20, ty: 22, hb: -0.1 } : { gait: 0, hb: -0.45, fx: -6 + 4 * Math.sin(A.t * 5.2), fy: 50 + 2 * Math.sin(A.t * 5), fz: 26, fr: 0.3 * Math.sin(A.t * 5.2), fj: 0.3, tx: 4 + 4 * Math.sin(A.t * 5.2 + 2), ty: 62, tz: 22, tr: 0.3 * Math.sin(A.t * 5.2 + 2), tj: 0.3, ts: 0 });
      else if (A.M === 'freed') Object.assign(Q, { gait: 1.2, step: 2.1 });
      else if (A.M === 'roar') { const w = Math.sin(A.t * 30) * A.slow; Object.assign(Q, { gait: 0.2, hb: 0.25, fx: -4, fy: -16 + w, fz: 14, fj: 1, fr: 0.06 * w, tx: 4, ty: -15 - w, tz: 8, tj: 1, ts: 0, tr: -0.06 * w }); }
      else if (s.come01 != null) Object.assign(Q, { sp: 1, fs: 1, ts: 1, fj: 0.1, tj: 0.1, fy: 6 * Math.sin(A.t * 7), ty: 6 * Math.sin(A.t * 7 + 2.4) });   // two heads that look at each other: only then one sees that it is one animal
      else { const p = A.t / 1.7 + A.seed, i = Math.floor(p) % 4, q = fract(p); if (q < 0.5) { const w = bump(q / 0.5); if (i === 0) { Q.fj = 0.7 - 1.6 * w; Q.fy = -5 * w; Q.fr = 0.1 * w; } else if (i === 1) { Q.tj = 0.7 - 1.6 * w; Q.tx = -4 * w; } else if (i === 2) { Q.fr = 0.3 * w; Q.fx = 6 * w; Q.fy = 5 * w; } else { Q.ts = w > 0.35 ? 0 : 1; Q.ty = 7 * w; Q.tr = -0.2 * w; } } }   // now one head, now the other hisses, tilts or looks at us
      K.mtLazy(this, s, A, Q); const f = clamp(num(s.form01, 1), 0, 1); if (s.scene === 'mount' && f < 1) { Q.sp = 1 - ease(clamp(f * 1.8, 0, 1)); Q.fs = Q.ts = f < 0.5 ? 1 : 0; Q.fj = Q.tj = f < 0.5 ? 0.1 : 0.8; Q.fy = Q.ty = 6 * Math.sin(A.t * 6); }   // still two heads that look at each other, one on each side of her; as she jumps the coils close under her
    },
    draw(ctx, id, s, A, R, o) {
      const v = A.v, g = A.gait, sl = A.slow, am = clamp(v.gait, 0, 1.2) * sl, big = s.come01 != null && s.come01 < 1 ? 2 : 1, W = (l) => Math.sin(TAU * (g - l)), lift = -26 * v.hb + v.by + A.hitK * 3, sp = v.sp, kick = A.hitK * 5 * A.hitS;
      const tongue = (x, y, a, k, sd) => { const q = fract(A.t / 1.15 + sd * 0.45); if (q > 0.24 || A.M === 'broken') return; const l = (7 + 9 * bump(q / 0.24)) * k, y2 = 2.4 * Math.sin(A.t * 46) * sl; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(l * 0.5, -y2, l * 0.74, y2 * 0.5); ctx.lineTo(l, y2 - 2.6 * k); ctx.moveTo(l * 0.74, y2 * 0.5); ctx.lineTo(l, y2 + 2.6 * k); ctx.strokeStyle = TINK; ctx.lineWidth = 3.6 * k; ctx.stroke(); ctx.strokeStyle = '#E0607A'; ctx.lineWidth = 1.7 * k; ctx.stroke(); ctx.restore(); };
      const head = (H, r, j, side, sd, back) => { const b0 = R.b; if (H[2] > 1.25) { const w = A.far || (A.far = {}), need = clamp(R.ps * H[2] / 1.08, 0.25, 4); if (!w.b || need > w.b || need < w.b / 2.9) w.b = Math.pow(2, Math.ceil(2 * Math.log2(need * 4) - 1e-6) / 2) / 4; R.b = w.b; }
        ctx.save(); ctx.translate(H[0], H[1]); ctx.rotate(r); ctx.scale(H[2] * (side && sd > 0 ? -1 : 1), H[2]); if (!back && j < 0.45) tongue(side ? 21 : 0, side ? 0 : 7, side ? 0.2 : 1.3, 1, sd); K.rigPut(ctx, R, back ? 'back' : side ? (j > 0.45 ? 'hiss' : 'side') : j > 0.45 ? 'bite' : 'front', 0, 0, 0, 1); if (!back && num(s.thrall, 1) > 0.02) K.glow2(ctx, side ? [5, -8] : [-10.7, -8.6, 10.7, -8.6], 1, 7, TEAL, 0.8 * num(s.thrall, 1)); if (!back && j >= 0.45) tongue(side ? 9 : 0.5, side ? 4 : 13, side ? 0.35 : 1.25, 1.15, sd); ctx.restore(); R.b = b0; };
      R.slip = A.slip = fract(num(A.slip, 0) + A.dt * 2.6 * am * big);   // the skin runs along the bends, from the tail to the front head: that is how a snake moves on
      A.rt = o.rear ? num(A.rt, 0) + A.dt : 0; const turn = o.rear ? clamp(A.rt / 0.2, 0, 1) : 0;   // first it turns on the spot: the heads swing round, the coils close, then one sees its back
      if (turn > 0 && turn < 1) ctx.scale(1 - 0.5 * ease(turn), 1);
      if (o.rear && turn >= 1) {   // it winds away up the road; the front head leads, the one on the tail looks back at us
        const open = ease(clamp((A.rt - 0.2) / 0.26, 0, 1)); ctx.scale(lerp(0.75, 1, open) * lerp(1.45, 1, open), lerp(1.45, 1, open)); const P = []; for (let i = 0; i <= 26; i++) { const k = i / 26, y = -8 - 74 * k * (1 - 0.18 * k); P.push([38 * Math.sin(TAU * (g - k * 0.95)) * (1 - 0.45 * k), y, 12 * (1 - 0.36 * k), 0, 0, 0]); } const e = P[26], b = P[0], n = curve([e, [e[0] * 0.7, e[1] - 12, 7.6, 0, 0, 0], [e[0] * 0.55, e[1] - 27, 7, 0, 0, 0]], 4), t = curve([[b[0], b[1], 12, 0, 0, 0], [b[0] + 13, b[1] - 13, 11, 0, 0.3, 0.8], [b[0] + 8, b[1] - 36 + 2 * W(0.3), 9.6, 0, 0.5, 0.95]], 5);
        head([n[n.length - 1][0], n[n.length - 1][1] - 3, 0.72], 0.1 * W(0.9), 0, 0, 0, true); { const Z = P.slice().reverse(); tube(ctx, R, n, 0, n.length - 1, false, 0, 0, true); tube(ctx, R, Z, 0, 26, false, 0, 0); } tube(ctx, R, t, 1, t.length - 1, false, 1, 0); const q = t[t.length - 1]; head([q[0], q[1] - 4, 0.95], 0.12 * W(0.5), 0.9, 0, 1);
        for (let i = 0; i < 2; i++) mtDustAt(ctx, P[4 + i * 9][0] * 1.2, P[4 + i * 9][1] + 9, 12, fract(g * 2 + i * 0.5), 2, i); K.mtScene(ctx, s, A, 50); K.rigOut(s, 0.7, 0); return;
      }
      // every joint of the body swings out of its place, each a little later than the one before it: the wave runs from the front head to the other one in 0.8 s
      const wide = (x) => x * (1 + 0.34 * sp), low = (y) => lerp(y, y > -30 ? y : -13 + (y + 30) * 0.12, sp), hump = (x) => v.hf * 40 * Math.exp(-Math.pow((x - lerp(52, -56, v.hp)) / 40, 2));
      const J1 = NEAR.map((q, i) => { const gr = i > 2 && i < 9, w = W((10 - i) * 0.17) * (gr ? 1.5 * big - 0.5 : big), h = gr ? hump(q[0]) : 0; return [wide(q[0]) + w * (i === 3 || i === 8 || i === 9 ? 4.6 : gr ? 2.4 : 3) * am + (i < 3 ? kick * 0.5 : 0) + v.sl * (gr ? q[0] * 0.1 : 0), (i < 3 ? low(q[1]) + lift : gr ? q[1] - h + v.sl * 3 : low(q[1]) + lift * 0.3) + w * (gr ? 4.6 : 1.8) * am, q[2] * (1 + 0.07 * w * am + 0.006 * h + 0.1 * v.sl * (gr ? 1 : 0)), q[3], q[4] && q[4] * (1 + 0.45 * Math.max(0, W((10 - i) * 0.17 + 0.2)) * am), q[5]]; });
      const J2 = FAR.map((q, i) => { const w = W(1.1 + i * 0.15) * big; return [wide(q[0]) + w * (i === 2 || i === 6 || i === 7 ? 4.6 : 3) * am, (i < 3 ? low(q[1]) + lift : i < 6 ? q[1] - 0.3 * v.hf * 20 : low(q[1]) + lift * 0.3) + w * 2.6 * am, q[2] * (1 + 0.05 * w * am), q[3], q[4] && q[4] * (1 + 0.45 * Math.max(0, W(1.3 + i * 0.15)) * am), q[5]]; });
      const h1 = [wide(-50) + v.fx + 3 * W(0) * am + kick, low(-80) + lift * 0.3 + v.fy + 2.4 * W(0.1) * am - 34 * sp, v.fz], h2 = [wide(63) + v.tx + 3 * W(0.62) * am + kick, low(-101) + lift * 0.3 + v.ty + 2.4 * W(0.72) * am - 28 * sp, v.tz];
      const neck = (J, h, x0, y0, sd) => { const n = J.length - 1, q = J[n], H = K.mtS(h), ex = H[0] - x0, ey = H[1] - y0, l = Math.hypot(ex, ey), f = clamp(l / 60, 0, 1), c = clamp(ey / 60, 0, 1); q[0] += ex * 0.42 - sd * (10 * f * (1 - c)); q[1] += ey * 0.36 - 16 * c; q[2] *= lerp(1, H[2], 0.5); if (ey > 24) { const z = clamp(ey / 50, 0, 1) * clamp(1 - Math.abs(ex) / 30, 0, 1), m = J[n - 1]; q[0] += sd * (5 + 9 * z); q[1] += ey * 0.42 * z; m[0] += sd * 13 * z; m[1] += ey * 0.3 * z; }   /* a head that lies on the road: the neck goes down outside it */ J.push([H[0] - Math.sin(sd * 0.12) * 4, H[1] + 2 - 5 * c, (sd < 0 ? 9.2 : 8.6) * H[2], 0.05, 0.56, 0.95]); return H; };
      const H1 = neck(J1, h1, -50, -80, -1), H2 = neck(J2, h2, 63, -101, 1), P1 = curve([J2[2], J2[1]].concat(J1), 4), P2 = curve(J2, 4), front = v.tz > 24, sf = turn > 0 ? 1 : v.fs, st = turn > 0 ? 1 : v.ts, tail = () => { tube(ctx, R, P2, front ? 27 : 19, P2.length - 1, false, 1, 0); trail('t', H2, v.tz > 40); head(H2, v.tr + 0.12, v.tj, st > 0.5, 1); }, trail = (k, H, on) => K.mtTrail(ctx, R, A, k, on && (A.part === 'c' || A.part === 's'), H[0], H[1] - 4, 15 * H[2], '#BFF0C8');
      P2.dir = -1; tube(ctx, R, P2, 0, 21, true, 0, 1); if (!front) tail(); else tube(ctx, R, P2, 19, 29, false, 1, 1);
      tube(ctx, R, P1, 8, 23, false, 1, 1); ctx.fillStyle = 'rgba(18,8,48,0.24)'; ctx.beginPath(); ell(ctx, J1[1][0] - 8, J1[1][1] - 5, 21, 4.4, 0.03); ctx.fill();
      const seat = [lerp(J1[0][0], J1[1][0], 0.4), lerp(J1[0][1], J1[1][1], 0.4) - 29]; A.rkx = 1;
      if (o.rider) K.mtSeat(ctx, id, s, A, R, [seat[0], seat[1], 0], 0.018 * W(0.4) * am + 0.02 * v.lean, 'front');
      tube(ctx, R, P1, 21, P1.length - 1, false, 1, 0); trail('f', H1, v.fz > 40); head(H1, v.fr - 0.06 + 0.03 * W(0.1) * am, v.fj, sf > 0.5, -1); if (front) tail();
      if (am > 0.2) for (let i = 0; i < 2; i++) mtDustAt(ctx, i ? wide(50) : wide(-54), 2, 9, fract(g * 2 + i * 0.5), 2, i * 3); else if (A.M === 'belly_wave:active' || (A.M === 'belly_wave:recover' && A.since < 0.5)) K.mtDust(ctx, 0, 4, 84, A.since / 0.5, 11, 6);
      K.mtScene(ctx, s, A, 66); K.rigOut(s, 0.95 + 0.15 * sp, 0);
    }
  };
  function mtDustAt(ctx, x, y, w, u, n, seed) { if (u < 0.55) K.mtDust(ctx, x, y, w, u / 0.55, n, seed); }
  K.MOUNT_OF.medusa = 'amphisbaena';
  MOUNTS.amphisbaena = { r() { }, box: { x0: -95, y0: -150, w: 190, h: 160 }, rate: 2.4, size: 230, fate: 'flee', body: [0, -30, 62, 26] };
  X.MOUNT.amphisbaena = ['medusa', (g) => { g.save(); g.translate(50, 56); K.withToon('n', 3.2, () => { g.lineJoin = 'round'; g.save(); g.translate(28, -14); g.scale(-0.62, 0.62); viperSide(g, 0.6); g.restore(); const P = curve([[29, -8, 8, 0, 0, 0], [33, 14, 9.4, 0, 0, 0], [12, 24, 9.8, 0, 0, 0], [-14, 24, 9.8, 0, 0, 0], [-33, 14, 9.4, 0, 0, 0], [-24, -6, 8.6, 0, 0, 0]], 6); g.beginPath(); K.mtChain(g, P, 1, 3, 0, 0); g.fillStyle = TINK; g.fill(); g.beginPath(); K.mtChain(g, P, 1, 0, 0, 0); g.fillStyle = AM.SKIN; g.fill(); g.beginPath(); K.mtChain(g, P.slice(3, -3), 0.42, 0, 0, 0.32); g.fillStyle = AM.BEL; g.fill(); g.translate(-23, -10); g.scale(0.66, 0.66); viperFront(g, 0.7, 0); }); g.restore(); }];

  // ================================================================== on the road: the man of stone, the light of her eyes
  const proj = (s, x, y, alt, q) => { const C = G.CAM; if (!C || !C.project || s.x == null) return null; const a = C.project(s.x, s.y, 0, {}), b = C.project(x, y, alt, {}); return a.k > 0.01 ? [(b.sx - a.sx) / a.k, (b.sy - a.sy) / a.k, b.k / a.k] : null; };
  K.define('u_stone_man', { skin: '#B4AB98', cloth: '#A9A08E', cloth2: '#968D7B', hair: '#A49A87', key: 'stone', cape: null, cuirass: '#A9A08E', boot: '#8F8674', eye: '#A9A08E', heel: 0, prop: null, offProp: null, belt: '#857C6A', boots: ['#8F8674', '#857C6A'], mask: null, wings: null,
    drawTorso(c, D, P, bw, front) {   // a coat of leather strips and bronze, all of one stone
      inLegs(c, P, () => { for (let i = -3; i <= 3; i++) { const x = i * 3.4; part(c, [[x - 2.2, -30], [x + 2.2, -30], [x * 1.3 + 2.4, -17], [x * 1.3 - 2.4, -17]], i % 2 ? '#968D7B' : '#A39A87', { sh: 1, lw: 1.6 }); } });
      part(c, [[-11, -50.6], [-13.4, -46, -11.6, -38], [-9.6, -31, -9.4, -29], [0, -27, 9.4, -29], [9.6, -31, 11.6, -38], [13.4, -46, 11, -50.6], [0, -52.4, -11, -50.6]], '#A9A08E', { sh: 2.6 }, (cc) => tLine(cc, (q) => { q.moveTo(0, -50); q.lineTo(0, -31); q.moveTo(-8, -46); q.quadraticCurveTo(-4, -40, -1.4, -43); q.moveTo(8, -46); q.quadraticCurveTo(4, -40, 1.4, -43); }, '#857C6A', 1.3, true));
    },
    drawKey(c, D, id, layer, front, P) {
      if (layer !== 'over') return; const w = 1.6 * Math.sin((P.ph || 0) * TAU);
      part(c, [[-11.4, -51], [-14.4, -60, -11.4, -69], [-6, -76.6, 0, -76.6], [6, -76.6, 11.4, -69], [14.4, -60, 11.4, -51], [0, -47.6, -11.4, -51]], '#A9A08E', { sh: 2.6 }, (cc) => tLine(cc, (q) => { q.moveTo(-12.6, -58); q.quadraticCurveTo(0, -61.4, 12.6, -58); }, '#857C6A', 1.5, true));
      part(c, [[-4.4, -73], [-7, -84, -4.6 + w, -88.6], [0 + w, -92, 4.6 + w, -88.6], [7, -84, 4.4, -73], [5.4, -60, 3.6 - w, -47], [0, -43.6, -3.6 - w, -47], [-5.4, -60, -4.4, -73]], '#8F8674', { sh: 1.6 }, (cc) => tLine(cc, (q) => { for (let y = -86; y < -48; y += 4.4) { q.moveTo(-6, y); q.quadraticCurveTo(0, y + 3, 6, y); } }, '#7C7362', 1.1, true));
    }, drawFace() { } }, 'achilles');
  const MAN = { x0: -46, y0: -98, w: 92, h: 108 }, RUN = {};
  function stoneFrame(b, k) { return K.sprite('med:man:' + k + ':' + b, MAN, b, (c) => K.withToon('n', K.TOL, () => { const P = RUN[k] || (RUN[k] = Object.assign(K.toonPose('u_stone_man', 'run', k, 'back', { onFoot: true }), { slung: false })), a = Math.sin(k / 16 * TAU); P.arms = [{ side: -1, a: 0.35 - 0.5 * a, e: 0.9 }, { side: 1, a: 0.5 + 0.2 * a, e: -1.1 }]; K.renderToon(c, 'u_stone_man', 'back', P); c.save(); c.translate(15 - 1.6 * a, -36 + 1.2 * a); part(c, (cc) => ell(cc, 0, 0, 8, 13.6, 0.12), '#9A917E', { sh: 2.4, lw: 2.4 }, (cc) => { cc.beginPath(); ell(cc, 0, 0, 5, 9.6, 0.12); cc.strokeStyle = '#7F7665'; cc.lineWidth = 1.7; cc.stroke(); cc.beginPath(); ell(cc, 0, 0, 1.8, 3, 0.12); cc.fillStyle = '#857C6A'; cc.fill(); }); c.restore(); })); }
  const CRACK = [[[-7, -48], [-2, -44], [-5, -39], [1, -35], [-1, -30]], [[4, -73], [8, -67], [4, -62], [9, -57]], [[8, -46], [4, -41], [8, -37], [5, -31], [8, -24]]], ZEROS = [0, 0];
  /* the five pieces he falls into: [outline in his own units, where it comes to lie, how it turns, when it goes] */
  const BITS = [[[[-20, -96], [20, -96], [16, -56], [6, -52], [-4, -56], [-16, -52]], [9, -7], 1.75, 0.02], [[[-34, -56], [-4, -56], [-1, -40], [-8, -28], [-34, -30]], [-19, -6], -1.5, 0.07], [[[-4, -56], [6, -52], [34, -60], [34, -26], [6, -30], [-1, -40]], [21, -7], 1.3, 0.1], [[[-34, -30], [-8, -28], [1, -34], [2, 8], [-34, 8]], [-7, -3], -0.5, 0.17], [[[1, -34], [6, -30], [34, -26], [34, 8], [2, 8]], [6, -2], 0.6, 0.2]];
  X.PJ.stone_man = X.road((ctx, x, y, ang, s) => {
    let M = s.man; if (!M) M = s.man = { c: 0, t: -9, k: 0, off: 0 }; const t = num(s.t, 0), cr = num(s.cracks, 0), gone = num(s.gone, 0), rise = clamp(num(s.rise, 1), 0, 1), ps = K.pxScale(ctx), sc = 1.02, b = Math.min(2 * Math.SQRT2, K.hob(ps * sc * 0.84)); if (cr > M.c) { M.t = t; M.c = cr; }
    ctx.save(); ctx.translate(x, y); const since = t - M.t, lit = since < 0.32 && cr > 0 ? (since < 0.15 ? 1 : 1 - (since - 0.15) / 0.17) : 0;
    if (lit > 0) {   // his shadow: long and cool down the free lane, as long as the light lasts; whoever runs in it is safe
      const n = proj(s, num(s.x, 354) - 150, s.y, 0), w = 17; ctx.save(); ctx.globalAlpha *= 0.5 * lit; ctx.fillStyle = '#26315A'; ctx.beginPath(); const e = n || [0, 90, 1.3]; ctx.moveTo(-w * 0.8, 0); ctx.lineTo(w * 0.8, 0); ctx.quadraticCurveTo(lerp(w, e[0] + w * e[2], 0.5) + 4, e[1] * 0.5, e[0] + w * 1.25 * e[2], e[1]); ctx.quadraticCurveTo(e[0], e[1] + 11 * e[2], e[0] - w * 1.25 * e[2], e[1]); ctx.quadraticCurveTo(lerp(-w, e[0] - w * e[2], 0.5) - 4, e[1] * 0.5, -w * 0.8, 0); ctx.fill(); ctx.restore();
    }
    ctx.scale(sc, sc); const step = t * 1.7, k = Math.floor(fract(step) * 8) * 2 % 16;
    if (gone <= 0) {
      const u = ease(rise), dy = 92 * (1 - u), bob = -Math.abs(Math.sin(step * TAU)) * 1.6;
      ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 0, 0, 17, 5, 0); ctx.fill();
      if (rise < 1) { ctx.fillStyle = TINK; ctx.beginPath(); ell(ctx, 0, 0, 22 * Math.min(1, rise * 4), 7 * Math.min(1, rise * 4), 0); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.rect(-60, -160, 120, 160); ctx.ellipse(0, 0, 21, 6, 0, 0, Math.PI); ctx.clip(); }
      K.blit(ctx, stoneFrame(b, rise < 1 ? 0 : k), 0, dy + (rise < 1 ? 0 : bob), 1);
      if (cr > 0 && rise >= 1) {   // one crack for every flash; the newest glows as long as the light lasts
        ctx.save(); ctx.translate(0, bob); ctx.lineJoin = 'miter'; for (let i = 0; i < Math.min(3, cr); i++) { const L = CRACK[i], hot = i === cr - 1 && since < 0.3, n = hot ? 1 + Math.floor((L.length - 1) * clamp(since / 0.1, 0, 1)) : L.length; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (let j = 1; j < n; j++) { ctx.lineTo(L[j][0], L[j][1]); if (j === 2) { ctx.lineTo(L[j][0] + 5, L[j][1] + 1.5); ctx.moveTo(L[j][0], L[j][1]); } } ctx.strokeStyle = TINK; ctx.lineWidth = 3; ctx.stroke(); if (hot) { ctx.strokeStyle = '#FFF3A8'; ctx.lineWidth = 1.5; ctx.stroke(); } }
        if (since < 0.45) for (let i = 0; i < 6; i++) { const L = CRACK[Math.min(2, cr - 1)][2], q = since / 0.45, dx = (hash(i * 3.3 + cr) - 0.5) * 34 * q; ctx.save(); ctx.translate(L[0] + dx, Math.min(0, L[1] - 12 * q + 80 * q * q)); ctx.rotate(q * 6 + i); ctx.fillStyle = TINK; ctx.fillRect(-2.5, -2.3, 5, 4.6); ctx.fillStyle = '#C4BBA6'; ctx.fillRect(-1.4, -1.3, 2.8, 2.6); ctx.restore(); }
        ctx.restore();
      }
      if (rise < 1) { ctx.restore(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, q = clamp(rise * 1.6 - 0.1 * i, 0, 1); if (q > 0 && q < 1) { ctx.fillStyle = TINK; ctx.beginPath(); circ(ctx, Math.cos(a) * (14 + 14 * q), Math.sin(a) * 6 - 20 * bump(q), 3.4); ctx.fill(); ctx.fillStyle = '#A9A08E'; ctx.beginPath(); circ(ctx, Math.cos(a) * (14 + 14 * q) - 0.4, Math.sin(a) * 6 - 20 * bump(q) - 0.5, 2.1); ctx.fill(); } } K.mtDust(ctx, 0, 4, 26, rise, 6, 2); }
      else if (fract(step * 2) < 0.4) K.mtDust(ctx, fract(step) < 0.5 ? -6 : 6, 3, 8, fract(step * 2) / 0.4, 2, 1);
    } else {   // he stands still, the cracks run together, and he falls into five pieces: they stay on the road and pass with it
      const e = stoneFrame(b, 0); ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, 1, 1, 30, 6, 0); ctx.fill();
      for (const i of [3, 4, 1, 2, 0]) { const B = BITS[i], q = clamp((gone - B[3]) / (0.24 + 0.05 * i), 0, 1), cx = B[0].reduce((a, p) => a + p[0], 0) / B[0].length, cy = B[0].reduce((a, p) => a + p[1], 0) / B[0].length, bn = gone - B[3] - 0.24 - 0.05 * i, hop = bn > 0 && bn < 0.16 ? 4 * bump(bn / 0.16) : 0; ctx.save(); ctx.translate(lerp(cx, B[1][0], q), lerp(cy, B[1][1] - 5, q * q) - hop); ctx.rotate(B[2] * q); ctx.translate(-cx, -cy); ctx.save(); ctx.beginPath(); poly2(ctx, B[0]); ctx.clip(); K.blit(ctx, e, 0, 0, 1); ctx.restore(); ctx.restore(); }
      if (gone < 0.6) { K.mtDust(ctx, 0, 4, 34, clamp((gone - 0.15) / 0.45, 0, 1), 8, 5); }
    }
    ctx.restore();
  }); X.RIB.stone_man = 0;
  function poly2(c, L) { L.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.closePath(); }
  /** One lit lane: pale light that lies on the road from her eyes to the runner and past him. Hard for half its life, then it goes out ray by ray. */
  X.lane('stone_look', (ctx, kind, u, s) => {
    const Q = s.q; if (!Q) return; const k = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5, at = (g, l) => { const a = lerp(Q[0], Q[2], l), b = lerp(Q[1], Q[3], l), c = lerp(Q[6], Q[4], l), d = lerp(Q[7], Q[5], l); return [lerp(a, c, g), lerp(b, d, g)]; }, ga = ctx.globalAlpha, F = at(0.5, 1), quad = (a, b, l0, l1, c, d) => { const p = at(a, l0), q = at(b, l0), r = at(d, l1), t = at(c, l1); ctx.moveTo(p[0], p[1]); ctx.lineTo(t[0], t[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(q[0], q[1]); ctx.closePath(); };
    ctx.save(); ctx.lineJoin = 'round';
    ctx.globalAlpha = ga * 0.5 * k; ctx.fillStyle = '#FFF0A0'; ctx.beginPath(); quad(0.02, 0.98, 0, 1, 0.3, 0.7); ctx.fill();   // the lit road: narrow where she stands, as wide as the lane at the runner
    ctx.beginPath(); for (let i = 0; i < 5; i++) { const g = 0.1 + i * 0.2 + 0.05 * (hash(i * 5.1 + num(s.lane, 0)) - 0.5), d = clamp((u - 0.42 - 0.09 * hash(i * 2.7 + num(s.lane, 0) * 3)) / 0.4, 0, 1), w = (0.075 + 0.05 * hash(i * 3.9)) * (1 - d); if (w < 0.01) continue; const l = 1 - 0.99 * clamp(u / 0.05 + 0.4, 0, 1) + d * 0.7; quad(g - w, g + w, l, 1, 0.5 - w * 0.35, 0.5 + w * 0.35); } ctx.globalAlpha = ga * 0.95 * Math.min(1, k * 1.4); ctx.fillStyle = '#FFFBDC'; ctx.fill();
    { const e = proj(s, num(s.x, 200) * 2, num(G.DATA && G.DATA.CHARIOT && G.DATA.CHARIOT.startY, 405), 112); if (e) { ctx.globalAlpha = ga * 0.55 * k; ctx.fillStyle = '#FFF6C0'; ctx.beginPath(); const a = at(0.3, 0.97), b = at(0.7, 0.97); ctx.moveTo(e[0] - 3, e[1]); ctx.lineTo(e[0] + 3, e[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(a[0], a[1]); ctx.closePath(); ctx.fill(); } }   // the beam from her eyes down to the road
    if (!s.reduced && u < 0.7) { ctx.globalAlpha = ga * k; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (let i = 0; i < 7; i++) { const p = at(0.12 + 0.76 * hash(i * 4.3 + num(s.lane, 0)), fract(hash(i * 7.9) - u * 0.5)), r = 1.4 + 1.8 * hash(i); ctx.moveTo(p[0], p[1] - 14 - r * 2.4); ctx.lineTo(p[0] + r * 0.7, p[1] - 14); ctx.lineTo(p[0], p[1] - 14 + r * 2.4); ctx.lineTo(p[0] - r * 0.7, p[1] - 14); ctx.closePath(); } ctx.fill(); }   // motes of dust that shine in it
    ctx.restore(); void F; void ZEROS;
  });

  // ================================================================== her scenes on foot, live: the hand held out and pulled away, the cloth lifted; how she kneels, ties it on and stands up again
  const SC = { fig: 'rest', v: {}, up: 0, sag: 0, hand: null }, seg = K.seg, mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };
  let TINTC = null;
  /** What draw paints, tinted towards the pale gold of the runners who have joined you: k 0..1. */
  function gilded(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(190 * z)), H = Math.min(1200, Math.ceil(170 * z));
    if (!TINTC || TINTC.width < W || TINTC.height < H) { TINTC = document.createElement('canvas'); TINTC.width = W; TINTC.height = H; } const g = TINTC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 22 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.62 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(TINTC, 0, 0, W, H, -W / 2, -(H - 22 * z), W, H); ctx.restore();
  }
  const run0 = (t) => ({ hx: -18, hy: -37 + 2 * Math.sin(t * 12), ox: 24, oy: -41 - 2 * Math.sin(t * 12), sq: 1, tw: 0, dy: 0 });
  function sceneMedusa(ctx, x, y, s, old) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), join = s.scene === 'join', Z = s._med || (s._med = { fl: 9 }); let thr = 0, tint = 0, back = false, mir = 1; SC.hand = null; SC.up = 0.1; SC.sag = 0;
    ctx.save(); ctx.translate(x, y);
    if (join) {
      const ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1); thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; tint = up;
      if (up > 0) { const a = Math.sin(up * Math.PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
      const tug = Math.sin(st * 26) * 1.6;
      if (st < 0.3) { SC.fig = 'med_fall'; SC.v = { hx: -30, hy: -58 - 10 * bump(st / 0.3), ox: 31, oy: -62, tw: -0.12 * (1 - st / 0.3), sq: 1.02 }; SC.up = 0.8; }
      else if (st < 0.62) { const u = ease(seg(st, 0.3, 0.62)); SC.fig = 'med_bow'; SC.v = mixv({ hx: -30, hy: -50, ox: 31, oy: -54, sq: 0.9, tw: 0 }, { hx: -13, hy: -50, ox: 14, oy: -50, sq: 1, tw: 0.02, dy: 0 }, u); SC.sag = u; }     // both hands bring the cloth up to her eyes
      else if (st < 1) { SC.fig = 'med_tie'; SC.v = { hx: -15.5 - tug, hy: -57, ox: 15.5 + tug, oy: -57, sq: 1, tw: 0.012 * tug }; SC.sag = 1; }                                                                                   // and tie it behind her head
      else if (st < 1.4) { const u = ease(seg(st, 1, 1.4)); SC.fig = 'up'; SC.v = mixv({ hx: -15, hy: -56, ox: 15, oy: -56, sq: 0.98 }, { hx: -20, hy: -34, ox: 28, oy: -40, sq: 1.01 }, u); SC.sag = 1 - 0.3 * u; }
      else { const u = ease(seg(st, 1.4, 1.58)); SC.fig = 'med_lead'; SC.v = mixv({ hx: -20, hy: -34, ox: 28, oy: -40, sq: 1.03 }, { hx: -19, hy: -29, ox: 34, oy: -43, sq: 1, tw: 0.03 }, u); SC.sag = 0.6; SC.hand = 0.05; }          // she holds out a hand to be led
    } else {
      const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9), W0 = turn + 0.3; mir = num(s.dirX, 1) > 0 ? -1 : 1;
      const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
      thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1);
      if (num(s.alt, 0) > 2) { SC.fig = 'air'; SC.v = { hx: -26, hy: -56, ox: 27, oy: -60, sq: 1.05 }; }
      else if (st < hand + 0.35) { SC.fig = String(Math.floor(fract(t * 1.7) * 8) * 2); SC.v = run0(t); }
      else if (st < turn) { const u = ease(seg(st, hand + 0.35, hand + 0.6)); SC.fig = st < take ? 'med_offer' : 'med_offer'; SC.v = mixv(run0(t), { hx: -19, hy: -29, ox: 34, oy: -42 + 1.2 * Math.sin(t * 5), sq: 1 + 0.008 * Math.sin(t * 5), tw: 0.03 }, u); SC.hand = 0.05; SC.sag = 0.35 * u; }
      else if (st < W0) { const u = ease(seg(st, turn, turn + 0.16)); SC.fig = u < 0.7 ? 'med_offer' : 'med_lift'; SC.v = mixv({ hx: -19, hy: -29, ox: 34, oy: -42, tw: 0.03, sq: 1 }, { hx: -14.6, hy: -63.6, ox: 15, oy: -40, tw: -0.07, sq: 1 }, u); SC.up = 0.9 * u; }   // the hand is pulled away; the other one goes to the cloth
      else if (st < hit) { const u = seg(st, W0, hit), w = Math.sin(t * 60) * 0.4 * u; SC.fig = u < 0.82 ? 'med_lift' : 'med_shut'; SC.v = u < 0.82 ? { hx: -14.6 + w, hy: -63.6, ox: 29, oy: -37 - 7 * u, tw: -0.05, sq: 1 + 0.04 * u } : { hx: -24, hy: -70, ox: 27, oy: -48, tw: -0.02, sq: 1.05 }; SC.up = 1; Z.fl = 9; }
      else if (st < away + 0.28) { SC.fig = 'med_stare'; const u = st - hit; SC.v = { hx: -29, hy: -60, ox: 31, oy: -49, tw: 0.05 * Math.exp(-6 * u), sq: 1 + 0.07 * Math.exp(-6 * u) * Math.cos(u * 20) }; SC.up = 1; Z.fl = u; }
      else back = true;
    }
    ctx.scale(mir, 1);
    if (back) {   // she is off up the road; half a second later she ties the cloth on again: both elbows up, then the knot and its two ends
      const u = st - 0.28 - num((G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray || {}).awayAt, 3.4), tie = u > 0.32 && u < 0.86, done = u >= 0.6, q = Math.floor(fract(t * 1.9) * 8) * 2 % 16, b = Math.min(2 * Math.SQRT2, K.hob(K.pxScale(ctx) * 0.84)), e = K.sprite('med:off:' + q + (tie ? 't' : 'r') + (done ? 'd' : 'o') + b, { x0: -48, y0: -108, w: 100, h: 118 }, b, (c) => K.withToon('n', K.TOL, () => { const P = Object.assign(K.toonPose('medusa', 'run', q, 'back', { onFoot: true }), { slung: false, tied: done, t: q / 16 * 0.9 }); if (tie) P.arms = [{ side: -1, a: 2.5, e: -2.2 }, { side: 1, a: 2.5, e: 2.2 }]; K.renderToon(c, 'medusa', 'back', P); })); ctx.save(); ctx.translate(0, -Math.abs(Math.sin(t * 1.9 * TAU)) * 1.5); K.blit(ctx, e, 0, 0, 1); ctx.restore(); ctx.restore(); return;
    }
    const F = Z.s || (Z.s = { uid: 77, view: 'front' }); F.t = t; F.attack = 'med_scene'; F.duelPose = 'active'; F.attackT = 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = st; F.reduced = s.reduced; F.speed = s.speed; F.lean = 0; F.uid = 77; void old;
    K.footShadow(ctx, 1, join ? 0 : 0.0001); gilded(ctx, tint, (c) => { K.ftFigure(c, 'medusa', F, 1, thr, num(s.flash, 0)); });
    if (Z.fl < 0.36) { const P = F.fid; void P; ctx.save(); flashRays(ctx, { head: [0, -61], calm: !!s.reduced }, Z.fl); ctx.restore(); }
    ctx.restore();
  }
  Object.assign(FT.medusa.figs, {
    med_fall: ['hurt', 0, { legPose: 'lift', by: 0, mouth: 'cry', eyes: 'shut', headTilt: -0.2, sw: -4, m: off }], med_bow: ['kneel', 0, { mouth: 'o', sp: 0.35, headTilt: 0.1, headDrop: 3, eyes: 'shut', drop: true, m: off }],
    med_offer: ['cast', 0, { legPose: 'plant', by: 0, mouth: 'smirk', bend: 0.06, headTilt: 0.05, sw: 1, m: { lift: 0 } }], med_lead: ['pose', 1, { legPose: 'plant', by: 0, mouth: 'smirk', bend: 0.05, headTilt: 0.08, m: { lift: 0 } }]
  });
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'medusa' || !s || (s.scene !== 'join' && s.scene !== 'betray')) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneMedusa(ctx, x, y, s, old); } catch (e) { K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }
  K.BETRAY_POSE.medusa = ['cast', 0, 'strike', 5];
  void star;
})(window.G);

/* ======================================================================== art_achilles ======================================================================== */
/* RIVALS, Underworld: ACHILLES. His figure for the fight: the ash spear twice his height, the star shield, the three tall feathers, the bare heel; the spear that sticks in the road,
 * the rage (helmet thrown away, golden fire over his head, a ring of flames), his betrayal and how he joins.
 * Live, each with its own beat: spear, shield, feathers, fire. Cached pictures: his body (with helmet; bareheaded; in rage; turned round). */
(function (G) {
  'use strict';
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X || !(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;   // he is a hero of Summon too: his new look comes with the pack
  const { TOON, FT, RIG, toon, tLine, ell, circ, star, TINK, mix, dk, lerp, clamp, num, ease, fract, hash, tc, celOf, seg } = K, TAU = Math.PI * 2;

  // ------------------------------------------------------------------ tools (as in rivals_concept/concept_u1.js)
  const sway = (t, per, late) => Math.sin(((t || 0) - (late || 0)) / per * TAU), bump = (u) => (u <= 0 || u >= 1 ? 0 : Math.sin(u * Math.PI));
  function shape(cc, L) { L.forEach((q, i) => { if (!i) cc.moveTo(q[0], q[1]); else if (q.length === 2) cc.lineTo(q[0], q[1]); else if (q.length === 4) cc.quadraticCurveTo(q[0], q[1], q[2], q[3]); else cc.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]); }); cc.closePath(); }
  function part(c, L, col, o, inner) {
    const p = typeof L === 'function' ? L : (cc) => shape(cc, L), lw = o && o.lw != null ? o.lw : null; toon(c, p, col, Object.assign({}, o, { lw: inner ? 0 : lw == null ? undefined : lw }));
    if (inner) { c.save(); c.beginPath(); p(c); c.clip(); inner(c); c.restore(); if (lw !== 0) { c.beginPath(); p(c); c.strokeStyle = TINK; c.lineWidth = lw == null ? 2.6 : lw; c.lineJoin = 'round'; c.stroke(); } }
  }
  const fill = (c, L, col) => { c.beginPath(); shape(c, L); c.fillStyle = tc(col); c.fill(); };
  function inHead(c, P, fn) { c.save(); c.translate(P.headDx || 0, -51 + (P.headDrop || 0)); c.rotate(P.headTilt || 0); c.translate(0, 51); fn(); c.restore(); }
  function inLegs(c, P, fn) { c.save(); if (P.bend) { c.translate(0, -27); c.rotate(-P.bend); c.translate(0, 27); } fn(); c.restore(); }
  function curve(P, n) {
    const L = [], at = (i) => P[clamp(i, 0, P.length - 1)], d = P[0].length;
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) { const u = j / n, a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), q = [], u2 = u * u, u3 = u2 * u; for (let k = 0; k < d; k++) q.push(k < 2 ? 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u2 + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u3) : lerp(b[k], c[k], u)); L.push(q); }
    L.push(P[P.length - 1].slice()); return L;
  }
  function edges(R, lo, hi) { const A = [], B = [], n = R.length; for (let i = 0; i < n; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / l * R[i][2], y = (b[0] - a[0]) / l * R[i][2]; A.push([R[i][0] + x * hi, R[i][1] + y * hi]); B.push([R[i][0] + x * lo, R[i][1] + y * lo]); } return [A, B]; }
  function polyBand(c, E) { const A = E[0], B = E[1]; c.moveTo(A[0][0], A[0][1]); for (let i = 1; i < A.length; i++) c.lineTo(A[i][0], A[i][1]); for (let i = B.length - 1; i >= 0; i--) c.lineTo(B[i][0], B[i][1]); c.closePath(); }
  const mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };

  // ================================================================== his figure
  const AC = { BR: '#C79B3B', BR2: '#E4BE5E', BLUE: '#2C5DA8', PLUME: '#F4F1EA', STEEL: '#E3D8B4', ASH: '#9A6A34', GOLD: '#FFC83D', FIRE: ['#F08A1E', '#FFC83D', '#FFF3B0'], HAIR2: '#CF9F3E', STONE: '#8E89A8' };
  /* Three tall feathers: [root x, y, angle from straight up, length, bend, half width, share of blue, how late]. */
  const FEATHER = [[3, -78, 0.62, 25, 0.75, 4.2, 0.5, 0.2], [-3, -78, -0.5, 25, 0.35, 4.2, 0.5, 0.1], [0, -79, 0.03, 32, 0.5, 4.6, 0.46, 0]];
  /** The spine of a feather: points [x, y, half width]. */
  function spine(q, wind, w1, w2, s) {
    const n = 7, L = q[3] * (s || 1), J = []; let x = q[0], y = q[1], d = q[2] + w1; const k = q[4] + wind + w2;
    for (let i = 0; i <= n; i++) { const u = i / n; J.push([x, y, q[5] * Math.sin(Math.PI * Math.min(1, 0.16 + u * 0.8)) * (u > 0.9 ? 0.62 : 1)]); d += k / n; x += Math.sin(d) * L / n; y -= Math.cos(d) * L / n; } return [J, [x, y]];
  }
  function featherStill(c, q, t, s, wind) {
    const [J, tip] = spine(q, wind, sway(t, 0.7, q[7]) * 0.08, sway(t, 0.7, q[7] + 0.1) * 0.08, s), R = curve(J, 5), n = R.length - 1, E = edges(R, -1, 1);
    part(c, (cc) => { cc.moveTo(E[0][0][0], E[0][0][1]); E[0].forEach((z) => cc.lineTo(z[0], z[1])); cc.quadraticCurveTo(tip[0], tip[1], E[1][n][0], E[1][n][1]); for (let i = n - 1; i >= 0; i--) cc.lineTo(E[1][i][0], E[1][i][1]); cc.closePath(); }, AC.PLUME, { sh: 1.4, lw: 1.9 }, (cc) => {
      const i0 = Math.round(n * (1 - q[6])), p = R[i0], m = R[Math.max(0, i0 - 3)], an = Math.atan2(p[1] - m[1], p[0] - m[0]);
      cc.save(); cc.translate(p[0], p[1]); cc.rotate(an); cc.fillStyle = tc(AC.BLUE); cc.beginPath(); cc.moveTo(0, -20); cc.lineTo(3.4, -4); cc.lineTo(-1.6, 0); cc.lineTo(3.4, 4); cc.lineTo(0, 20); cc.lineTo(80, 20); cc.lineTo(80, -20); cc.closePath(); cc.fill(); cc.restore();
      if (!K.TV.far) tLine(cc, (z) => { z.moveTo(R[1][0], R[1][1]); for (let i = 2; i < n - 2; i++) z.lineTo(R[i][0], R[i][1]); }, 'rgba(26,16,32,0.35)', 0.9, true); });
  }
  const socket = (c) => toon(c, (cc) => shape(cc, [[-4, -75.6], [-3.4, -81.4], [3.4, -81.4], [4, -75.6]]), AC.BR, { sh: 1, lw: 1.5 });
  function plumeStill(c, t, s, wind) { for (const q of FEATHER) featherStill(c, q, t, s, wind); socket(c); }
  /** The bronze helmet: brow ridge, cheek pieces, a blue band. */
  function helmFront(c) {
    part(c, [[-12.4, -50.4], [-13.6, -63], [-13.6, -77.4, 0, -78], [13.6, -77.4, 13.6, -63], [12.4, -50.4], [8.4, -52.6], [7.8, -57], [10.2, -59.6, 9.4, -63.4], [4.8, -66.6, 0, -63.6], [-4.8, -66.6, -9.4, -63.4], [-10.2, -59.6, -7.8, -57], [-8.4, -52.6]], AC.BR, { sh: 2.6, hl: [-6, -73, 3.4, 1.6, -0.5] }, (cc) => {
      fill(cc, [[-14, -69.4], [0, -73, 14, -69.4], [14, -66.4], [0, -70, -14, -66.4]], AC.BLUE); if (K.TV.far) return;
      tLine(cc, (q) => { q.moveTo(-9.8, -60); q.quadraticCurveTo(-11, -56, -10.4, -52.6); q.moveTo(9.8, -60); q.quadraticCurveTo(11, -56, 10.4, -52.6); q.moveTo(-10.6, -64.6); q.quadraticCurveTo(-5, -68.2, 0, -65.2); q.quadraticCurveTo(5, -68.2, 10.6, -64.6); }, celOf(AC.BR), 1.3, true);
    });
  }
  /** The same from behind: the neck guard, the curls under it. */
  function helmBack(c, D) {
    toon(c, (cc) => { for (let i = -2; i <= 2; i++) circ(cc, i * 4.4, -50 + Math.abs(i) * 0.5, 2.7); }, D.hair, { sh: 0.7, lw: 1.4 });
    part(c, [[-14.2, -51.6], [-13, -57, -13.8, -63], [-13.6, -77.4, 0, -78], [13.6, -77.4, 13.8, -63], [13, -57, 14.2, -51.6], [0, -48.2, -14.2, -51.6]], AC.BR, { sh: 2.6, hl: [-6, -72, 3.6, 1.7, -0.5] }, (cc) => {
      fill(cc, [[-15, -66.4], [0, -63.6, 15, -66.4], [15, -63.4], [0, -60.4, -15, -63.4]], AC.BLUE); if (K.TV.far) return;
      tLine(cc, (q) => { q.moveTo(-13, -56); q.quadraticCurveTo(0, -52.6, 13, -56); q.moveTo(0, -77); q.lineTo(0, -66); }, celOf(AC.BR), 1.3, true); });
  }
  /** Bronze shield with the gold star, seen a little from the side; (0, 0) = its boss. r its radius, lit 0..1: it glows. */
  function starShield(c, r, lit) {
    const k = 0.92;
    toon(c, (cc) => ell(cc, r * 0.16, r * 0.04, r * k, r, 0), mix(AC.BR, '#5A3A12', 0.35), { sh: 0, lw: 2.6 });
    part(c, (cc) => ell(cc, 0, 0, r * k, r, 0), lit ? mix(AC.BR2, '#FFE08A', lit) : AC.BR2, { sh: r * 0.16, lw: 2.4 }, (cc) => {
      const e = (f, col) => { cc.beginPath(); ell(cc, 0, 0, r * k * f, r * f, 0); cc.fillStyle = tc(col); cc.fill(); };
      e(0.83, AC.BLUE); cc.save(); cc.beginPath(); ell(cc, 0, 0, r * k * 0.83, r * 0.83, 0); cc.clip(); cc.beginPath(); ell(cc, -r * k * 0.1, -r * 0.13, r * k * 0.83, r * 0.83, 0); cc.fillStyle = tc(mix(AC.BLUE, '#FFFFFF', lit ? 0.35 : 0.14)); cc.fill(); cc.restore();
      e(0.62, celOf(AC.BR)); cc.save(); cc.translate(-r * 0.03, -r * 0.05); e(0.6, lit ? '#FFE9A0' : AC.BR2); cc.restore();
      cc.fillStyle = TINK; for (let i = 0; i < 12; i++) { const q = i / 12 * TAU + 0.2; cc.beginPath(); ell(cc, Math.cos(q) * r * k * 0.915, Math.sin(q) * r * 0.915, r * 0.032 * k, r * 0.032, 0); cc.fill(); }
      cc.fillStyle = 'rgba(255,255,255,0.55)'; cc.beginPath(); ell(cc, -r * k * 0.46, -r * 0.56, r * k * 0.2, r * 0.09, -0.75); cc.fill(); });
    c.save(); c.scale(k, 1); toon(c, (cc) => star(cc, 0, 0, r * 0.46, r * 0.2, 5), '#FFE45E', { sh: r * 0.05, lw: Math.max(1.2, r * 0.09) }); c.restore();
  }
  /** His face: wide open eyes under half-low lids, one brow up, a bored smile to one side. P.f: look, lit (rage), shout, sad, shut. */
  function face(c, D, P) {
    if (P.turned) return; const f = P.f || {}, ey = -60.2, shut = P.eyes === 'shut' || f.shut;
    for (const sd of [-1, 1]) {
      const x = sd * 4.3, lk = f.look || 0; if (shut) { tLine(c, (cc) => { cc.moveTo(x - 3.2, ey - 0.6); cc.quadraticCurveTo(x, ey + 2, x + 3.2, ey - 0.6); }, TINK, 1.7, true); tLine(c, (cc) => { cc.moveTo(sd * 1.6, ey - 3.6); cc.lineTo(sd * 8, ey - 5.6); }, mix(D.hair, '#7A4A10', 0.55), 2, true); continue; }
      toon(c, (cc) => ell(cc, x, ey, 3.2, 3.8, 0), f.lit ? '#FFF3A8' : '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
      if (f.lit) { c.fillStyle = '#FFFFFF'; c.beginPath(); ell(c, x, ey + 0.3, 1.9, 2.2, 0); c.fill(); c.fillStyle = '#C86A10'; c.beginPath(); circ(c, x + lk, ey + 0.6, 0.95); c.fill(); }
      else { c.fillStyle = D.eye; c.beginPath(); ell(c, x + lk, ey + 0.8, 2, 2.4, 0); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, x + lk, ey + 1, 1.1); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x + lk - 0.7, ey - 0.2, 0.65); c.fill(); }
      const drop = f.lit ? 1 : f.sad ? 0.5 : sd < 0 ? 1.12 : 0.9, yi = ey - 4.6 + (f.lit ? 4.4 : 3.9) * drop, yo = ey - 4.6 + (f.lit ? 0.9 : 1.8) * drop;
      c.save(); c.beginPath(); ell(c, x, ey, 3.9, 4.5, 0); c.clip(); c.beginPath(); c.moveTo(x - sd * 5, ey - 6); c.lineTo(x + sd * 5, ey - 6); c.lineTo(x + sd * 5, yo); c.lineTo(x - sd * 5, yi); c.closePath(); c.fillStyle = tc(D.skin); c.fill(); c.restore();
      tLine(c, (cc) => { cc.moveTo(x - sd * 3.6, yi); cc.lineTo(x + sd * 4, yo); }, TINK, 1.6, true); const br = mix(D.hair, '#7A4A10', 0.55);
      if (f.lit) tLine(c, (cc) => { cc.moveTo(sd * 1.6, -63.8); cc.lineTo(sd * 8.6, -67.8); }, br, 2.2, true);
      else if (f.sad) tLine(c, (cc) => { cc.moveTo(sd * 1.7, -67.2); cc.quadraticCurveTo(sd * 5, -66.4, sd * 8.2, -63.8); }, br, 2, true);
      else tLine(c, (cc) => { cc.moveTo(sd * 1.7, sd > 0 ? -63.8 : -62.8); cc.quadraticCurveTo(sd * 5, sd > 0 ? -66.8 : -64.6, sd * 8.2, sd > 0 ? -66 : -65.2); }, br, 2, true);
    }
    tLine(c, (cc) => { cc.moveTo(0.1, -58.4); cc.quadraticCurveTo(1.7, -56.6, 0, -56); }, TINK, 1.15, true);
    const m = P.mouth, big = m === 'cry' || m === 'open';
    if (f.lit && big || f.shout) { const o = f.shout ? 1.4 : 0; part(c, [[-4.8 - o * 0.4, -55.2 - o * 0.4], [0, -57 - o * 0.3, 4.8 + o * 0.4, -55.2 - o * 0.4], [5.2 + o * 0.4, -51 + o * 0.6, 0, -50 + o * 0.6], [-5.2 - o * 0.4, -51 + o * 0.6, -4.8 - o * 0.4, -55.2 - o * 0.4]], '#6A1230', { sh: 0, lw: 1.4 }, (cc) => { fill(cc, [[-6, -58], [0, -59, 6, -58], [5.4, -54.6], [0, -55.4, -5.4, -54.6]], '#FFFFFF'); fill(cc, [[-3, -49.6], [0, -53.6, 3, -49.6]], '#D65A74'); }); }
    else if (big) part(c, [[-3.8, -54.8], [0, -56, 3.8, -54.8], [4, -51, 0, -50.4], [-4, -51, -3.8, -54.8]], '#6A1230', { sh: 0, lw: 1.3 }, (cc) => fill(cc, [[-5, -57], [0, -58, 5, -57], [4.6, -54], [0, -54.8, -4.6, -54]], '#FFFFFF'));
    else if (m === 'grit' || f.lit) { toon(c, (cc) => shape(cc, [[-4.2, -54.6], [0, -55.4, 4.2, -54.6], [4.4, -52.4, 3.6, -51.4], [0, -52.2, -3.6, -51.4], [-4.4, -52.4, -4.2, -54.6]]), '#FFFFFF', { sh: 0, lw: 1.35 }); tLine(c, (cc) => { for (const x of [-2, 0, 2]) { cc.moveTo(x, -54.8); cc.lineTo(x, -52); } }, TINK, 0.7, true); }
    else if (m === 'o') toon(c, (cc) => ell(cc, 0.4, -53, 1.9, 2.1, 0), '#6A1230', { sh: 0, lw: 1.3 });
    else { toon(c, (cc) => shape(cc, [[-3, -53.4], [1, -53.6, 5.2, -56.2], [5, -51.4, 1.2, -51.2], [-1.4, -51.4, -3, -53.4]]), '#FFFFFF', { sh: 0, lw: 1.35 }); tLine(c, (cc) => { cc.moveTo(1.4, -53.4); cc.lineTo(1.6, -51.4); cc.moveTo(3.4, -54.6); cc.lineTo(3.6, -52.2); }, TINK, 0.7, true); }
  }
  /** Bronze breast (or back) over a blue skirt that swings with his step. */
  function torso(c, D, P, bw, front) {
    const s = num(P.f && P.f.swing, 0.6), back = !front || P.turned, tuck = num(P.f && P.f.tuck, 0), bw0 = bw; bw *= 1 + num(P.f && P.f.chest, 0);   // tuck: the breath draws the skirt in, chest: it fills the bronze
    inLegs(c, P, () => {
      if (tuck) c.scale(1 - tuck, 1);
      part(c, [[-8.6 * bw, -33], [-13, -26, -15.4 * bw + s * 0.4, -15.4], [-11, -12.6, -7.4 + s, -14.4], [-3.6 + s, -11.4, 0.6 + s, -13.8], [4.4 + s, -11, 8.6 + s, -13.8], [13 + s, -12.4, 17 * bw + s * 1.3, -17], [15, -26, 8.6 * bw, -33]], D.cloth, { sh: 2.6 }, (cc) => {
        fill(cc, [[4, -33], [9 + s, -22, 9 + s, -8], [22 + s, -10], [20, -34]], celOf(tc(D.cloth))); if (K.TV.far) return;
        tLine(cc, (q) => { for (const [x, b] of [[-5.6, -10.6], [-1.6, -3.4], [2.4, 4.6], [5.8, 11.6]]) { q.moveTo(x, -31); q.quadraticCurveTo(lerp(x, b, 0.4), -22, b + s, -12); } }, dk(tc(D.cloth), 0.55), 1.3, true);
        tLine(cc, (q) => { q.moveTo(-15.4 * bw + s * 0.4, -18.2); q.quadraticCurveTo(-11, -15.4, -7.4 + s, -17.2); q.quadraticCurveTo(-3.6 + s, -14.2, 0.6 + s, -16.6); q.quadraticCurveTo(4.4 + s, -13.8, 8.6 + s, -16.6); q.quadraticCurveTo(13 + s, -15.2, 17 * bw + s * 1.3, -19.8); }, AC.BR2, 1.6, true); });
    });
    part(c, [[-10.2 * bw, -50.4], [-12.6 * bw, -46, -11 * bw, -40], [-8.8 * bw, -35, -8.8 * bw, -31.6], [0, -29.8, 8.8 * bw, -31.6], [8.8 * bw, -35, 11 * bw, -40], [12.6 * bw, -46, 10.2 * bw, -50.4], [0, -52.6, -10.2 * bw, -50.4]], AC.BR, { sh: 2.6 }, (cc) => {
      fill(cc, [[4, -52], [8, -42, 5, -30], [16, -30], [18, -52]], celOf(tc(AC.BR))); if (K.TV.far) return;
      if (back) tLine(cc, (q) => { q.moveTo(0, -50); q.lineTo(0, -34); q.moveTo(-8.4 * bw, -46); q.quadraticCurveTo(-7.4, -40.6, -2.4, -41); q.moveTo(8.4 * bw, -46); q.quadraticCurveTo(7.4, -40.6, 2.4, -41); q.moveTo(-7.8, -36.4); q.lineTo(-3, -35.4); q.moveTo(7.8, -36.4); q.lineTo(3, -35.4); }, TINK, 1.2, true);
      else { tLine(cc, (q) => { q.moveTo(-10 * bw, -43.6); q.quadraticCurveTo(-4.6, -38.6, 0, -42.4); q.quadraticCurveTo(4.6, -38.6, 10 * bw, -43.6); q.moveTo(0, -42.4); q.lineTo(0, -34); q.moveTo(-4, -37.6); q.quadraticCurveTo(-2, -36.6, 0, -37.4); q.quadraticCurveTo(2, -36.6, 4, -37.6); }, TINK, 1.2, true); cc.fillStyle = 'rgba(255,255,255,0.5)'; cc.beginPath(); ell(cc, -5.6, -44.6, 3, 1.5, -0.2); cc.fill(); }
    });
    toon(c, (cc) => shape(cc, [[-8.8 * bw0, -35.4], [0, -32.8, 8.8 * bw0, -35.4], [8.9 * bw0, -31], [0, -28.4, -8.9 * bw0, -31]]), D.belt, { sh: 1.2, lw: 1.6 }); if (!back) toon(c, (cc) => circ(cc, 0, -31.8, 2.5), AC.BR2, { sh: 0.7, lw: 1.2 });
  }
  /** Bronze greave on the shin, sandal straps, and on the screen's right the bare golden heel (its colour comes from boots) under a white bandage. From behind the greave is only a strap: bare calf. */
  function legOver(c, D, L, side, w, back, P) {
    const dx = L[4] - L[2], dy = L[5] - L[3], l = Math.hypot(dx, dy) || 1, a = Math.atan2(dy, dx), e = l * (side > 0 ? 0.42 : 0.56), sole = L[6] > 0.5; if (l < 3) return;
    c.save(); c.translate(L[2], L[3]); c.rotate(a);
    if (back || P.turned) { tLine(c, (cc) => { for (const x of [0.16, 0.42]) { cc.moveTo(l * x, -w * 0.5); cc.lineTo(l * x, w * 0.5); } }, AC.BR, 2, true); }
    else if (!sole) part(c, [[-3, -w * 0.5], [-5.2, 0, -3, w * 0.5], [e * 0.4, w * 0.82, e, w * 0.52], [e + 1.4, 0, e, -w * 0.52], [e * 0.4, -w * 0.82, -3, -w * 0.5]], AC.BR, { sh: 0, lw: 1.7 }, (cc) => { cc.fillStyle = tc(celOf(AC.BR)); cc.fillRect(-6, -w, l + 8, w * 0.72); cc.fillStyle = 'rgba(255,255,255,0.45)'; cc.beginPath(); ell(cc, e * 0.35, w * 0.2, e * 0.26, 0.9, 0); cc.fill(); });
    if (side < 0) tLine(c, (cc) => { cc.moveTo(l * 0.74, -w * 0.46); cc.lineTo(l * 0.8, w * 0.46); }, D.boot, 1.5, true);
    else toon(c, (cc) => shape(cc, [[l * 0.56, -w * 0.62], [l * 0.66, 0, l * 0.56, w * 0.62], [l * 0.88, w * 0.62], [l * 0.98, 0, l * 0.88, -w * 0.62]]), '#FFFFFF', { sh: 0.8, lw: 1.2 });
    c.restore();
  }
  /** A long blond lock that streams up and back. */
  function lock(c, L, t, late, col) {
    const w = sway(t, 0.6, late) * 1.2, R = curve(L.map((q, i) => [q[0] + w * i * 0.4, q[1], q[2]]), 6), n = R.length - 1;
    part(c, (cc) => polyBand(cc, edges(R, -1, 1)), col, { sh: 1.3, lw: 2 }, (cc) => { if (!K.TV.far) tLine(cc, (q) => { q.moveTo(R[2][0], R[2][1]); for (let i = 3; i < n - 3; i++) q.lineTo(R[i][0], R[i][1]); }, celOf(tc(col)), 1, true); });
  }
  /** His long hair without the helmet, thrown up and back by the heat. up 1: on end; 0: it lies on his shoulders again. */
  function hairBehind(c, D, t, up) {
    const H = D.hair, H2 = AC.HAIR2, U = (a, b) => a.map((q, i) => [lerp(b[i][0], q[0], up), lerp(b[i][1], q[1], up), q[2]]);
    lock(c, U([[-7, -62, 4.6], [-15.4, -62, 4.4], [-20.6, -69, 3.4], [-19.4, -77, 1.8], [-23, -81, 0.3]], [[-7, -64, 4.6], [-13, -60, 4.6], [-15.4, -53, 4], [-14.6, -47, 2.6], [-17.4, -43, 0.4]]), t, 0.05, H2); lock(c, U([[7, -60, 4.6], [16, -58.6, 4.6], [23, -63.6, 3.6], [24, -72, 2.1], [30, -76, 0.3]], [[7, -64, 4.6], [13, -60, 4.6], [15.6, -53, 4], [15, -47, 2.6], [18.4, -43, 0.4]]), t, 0.15, H2);
    lock(c, U([[-6, -66, 5], [-13, -71, 4.4], [-13.4, -79.6, 3], [-18, -84, 0.3]], [[-6, -66, 5], [-12.6, -64, 4.6], [-13, -56, 3.8], [-11.4, -48, 0.6]]), t, 0.1, H); lock(c, U([[6, -66, 5], [14.6, -69.6, 4.6], [17.4, -78.6, 3.2], [23.4, -83, 0.3]], [[6, -66, 5], [12.6, -64, 4.6], [13, -56, 3.8], [12.4, -48, 0.6]]), t, 0.2, H);
  }
  function hairFront(c, D) {
    const H = D.hair; toon(c, (cc) => { circ(cc, -11.4, -57, 2.7); circ(cc, 11.4, -57, 2.7); }, H, { sh: 0.7, lw: 1.5 });
    part(c, [[-11.6, -58.6], [-14.6, -68, -8.4, -73], [-3, -77, 2, -75.4], [9.4, -76, 12, -69], [13.4, -64, 11.6, -58.6], [11.6, -63, 8.6, -64.2], [8.4, -61.8, 5.8, -62.8], [4.4, -66.6, 1, -66], [-0.4, -62.6, -3.6, -63.8], [-4.4, -66.4, -7, -65.4], [-10.6, -64.4, -11.6, -58.6]], H, { sh: 1.8, lw: 2.2 }, (cc) => {
      if (!K.TV.far) tLine(cc, (q) => { q.moveTo(-2, -74); q.quadraticCurveTo(-8, -71.6, -9.6, -65); q.moveTo(1, -74); q.quadraticCurveTo(-1.6, -70, -3, -66); q.moveTo(4, -74); q.quadraticCurveTo(8.6, -71, 9, -65); }, celOf(tc(H)), 1.3, true);
      cc.fillStyle = 'rgba(255,255,240,0.65)'; cc.beginPath(); ell(cc, -5, -70.6, 3, 1.1, -0.5); cc.fill(); });
  }
  /** His blond head from behind. */
  function hairNape(c, D, up) {
    part(c, [[-9, -50], [-14 - 2 * up, -56, -13.6, -64], [-13 - 5 * up, -72 - 4 * up, -9 - 4 * up, -74 - 7 * up], [-7, -76, -3.4, -75.4], [-2, -78 - 4 * up, 1, -78 - 8 * up], [2.6, -77, 5.4, -75], [9 + 3 * up, -76 - 3 * up, 12 + 4 * up, -78 - 5 * up], [13.6, -70, 13.6, -64], [14 + 2 * up, -56, 9, -50], [4, -45.6, 1.6, -49], [-3, -45, -9, -50]], D.hair, { sh: 2, lw: 2.2 }, (cc) => { if (!K.TV.far) tLine(cc, (q) => { for (const x of [-9, -4.6, 0, 4.6, 9]) { q.moveTo(x * 0.7, -74); q.quadraticCurveTo(x * 1.25, -62, x * 0.75, -50.6); } }, celOf(tc(D.hair)), 1.3, true); });
  }
  const live = (P) => !P.closeup && !(P.arms && P.arms.length);   // a body for the fight: feathers, fire, spear and shield are drawn round it every frame
  function key(c, D, id, layer, front, P) {
    const f = P.f || {}, t = P.t != null ? P.t : (P.ph || 0) * 0.7, bare = f.bare || f.rage || D.rageRow, up = f.rage || D.rageRow ? 1 : 0, back = !front || P.turned;
    if (layer === 'back') { if (!back && bare) inHead(c, P, () => { hairBehind(c, D, t, up); }); return; }
    if (back) { if (bare) hairNape(c, D, up); else { helmBack(c, D); if (!live(P)) plumeStill(c, t, 1, 0.45); else socket(c); } return; }
    if (bare) { hairFront(c, D); return; }
    toon(c, (cc) => { circ(cc, -11.6, -55.6, 2.6); circ(cc, 11.6, -55.6, 2.6); }, D.hair, { sh: 0.7, lw: 1.4 });
    if (!live(P)) plumeStill(c, t, P.closeup ? 0.9 : 1, 0.45); else socket(c); helmFront(c); if (P.closeup) for (const A of P.arms || []) if (A.side > 0) A.after = (cc) => rimTap(cc, D, P.closeup.look === 'down');   /* over his shoulder: the arms come after the head */
  }
  /** The stare-down: the rim of his shield in the lower corner, one finger on it. */
  function rimTap(c, D, low) {
    const R = 17.6; c.save(); if (low) c.translate(22.4, -39.4); else c.translate(23, -36.6); part(c, (cc) => circ(cc, 0, 0, R), AC.BR2, { sh: 1.2, lw: 1.5 }, (cc) => { cc.beginPath(); circ(cc, 0, 0, R - 3.4); cc.fillStyle = tc(AC.BLUE); cc.fill(); cc.strokeStyle = TINK; cc.lineWidth = 0.7; cc.stroke(); cc.fillStyle = TINK; for (let i = 0; i < 18; i++) { const q = i / 18 * TAU + 0.05; cc.beginPath(); circ(cc, Math.cos(q) * (R - 1.7), Math.sin(q) * (R - 1.7), 0.42); cc.fill(); } });
    c.lineCap = 'round'; const fing = (a, r0, r1, w, up) => { const p = (r, da) => [Math.cos(a + da) * r, Math.sin(a + da) * r], A = p(r0, 0), B = p(r1, up); for (const [col, lw] of [[TINK, w + 1.5], [tc(D.skin), w]]) { c.beginPath(); c.moveTo(A[0], A[1]); c.quadraticCurveTo(...p((r0 + r1) / 2 + 0.6, up * 0.2), B[0], B[1]); c.strokeStyle = col; c.lineWidth = lw; c.stroke(); } };
    fing(-2.42, R + 0.6, R - 3.6, 2.5, 0); fing(-2.24, R + 0.8, R - 4, 2.6, 0); fing(-2.06, R + 0.2, R + 5.4, 2.5, -0.1); c.restore();   // two fingers over the rim, the third one lifted to tap it again
  }
  const BOOTS = ['#7A4A22', '#FFD27A'], BOX = { x0: -46, y0: -94, w: 92, h: 104 };
  K.define('achilles', { eye: '#2F6FC4', boots: BOOTS, box: BOX, heel: 0, rage: 'achilles_fire', drawKey: key, drawFace: face, drawTorso: torso, overLeg: legOver }, 'achilles');
  K.define('achilles_fire', { rageRow: 1, rage: null, fury: null }, 'achilles');
  K.CU_FACE.achilles = { ery: 3.3, tilt: 0.12, mouth: 'smirk', own: 1 };

  // ------------------------------------------------------------------ what is drawn live on him
  const PC = K.FT_PIECE, SBOX = { x0: -16.2, y0: -17.4, w: 34.9, h: 35.4 };
  PC.ach_shield = [SBOX, (c) => starShield(c, 15.4, 0)]; PC.ach_shield_lit = [SBOX, (c) => starShield(c, 15.4, 0.6)];
  PC.ach_helm = [{ x0: -20, y0: -48, w: 58, h: 68 }, (c) => { c.translate(0, 64); plumeStill(c, 0.2, 0.9, 0.5); fill(c, [[-11, -52], [-10.6, -66, 0, -67], [10.6, -66, 11, -52]], '#3A2410'); helmFront(c); }];   // empty: seen in his hand and rolling away
  /** What is remembered of him between frames. */
  const mem = (A) => A.ac || (A.ac = { x: 0, y: 0, on: 0, flat: 0, fire: 0, big: 1, pull: 0, u: 0, heave: 0, helm: null, wild: 0, sr: 0, bare: false });
  /** From the frame the hooks draw in back to the one in which his feet stand still on (0, 0). */
  const rotOf = (A, v) => v.tw + clamp(v.lean, -1, 1) * (A.part ? 0.03 : 0.08) + A.hitK * 0.16 * A.hitS;
  const byOf = (N, D) => num(N.pose && N.pose.by, 0) / D.h;
  function raw(ctx, N, D, A, v) { const h = D.h; ctx.translate(0, -byOf(N, D)); ctx.scale(1 / (h * (2 - v.sq)), 1 / (h * v.sq)); ctx.rotate(-rotOf(A, v)); ctx.translate(-(v.dx + A.hitK * 5 * A.hitS), -v.dy); }
  function loc(N, D, A, v, x, y) { const h = D.h, r = -rotOf(A, v), X0 = x - v.dx - A.hitK * 5 * A.hitS, Y0 = y - v.dy, a = Math.cos(r), b = Math.sin(r); return [(X0 * a - Y0 * b) / (h * (2 - v.sq)), (X0 * b + Y0 * a) / (h * v.sq) - byOf(N, D)]; }
  /** The ash spear from butt (x0, y0) to tip (x1, y1): w0, w1 its thickness there, hd the length of the head. from: only from this share of the shaft on (the rest is behind him); bow: how far its middle is bent aside; sunk: the head is in the road. */
  function spear(ctx, N, x0, y0, x1, y1, w0, w1, hd, o) {
    o = o || {}; const a = Math.atan2(y1 - y0, x1 - x0), L = Math.max(4, Math.hypot(x1 - x0, y1 - y0) - hd), f = clamp(num(o.from, 0), 0, 0.95), b = num(o.bow, 0), xs = L * f, ws = lerp(w0, w1, f), h = hd * 0.23 + w1 * 0.5, m = (xs + L) / 2;
    const shaft = () => { ctx.moveTo(xs, -ws / 2); ctx.quadraticCurveTo(m, -(w0 + w1) / 4 + b * 2, L, -w1 / 2); ctx.lineTo(L, w1 / 2); ctx.quadraticCurveTo(m, (w0 + w1) / 4 + b * 2, xs, ws / 2); ctx.closePath(); };
    const head = () => { ctx.moveTo(L - hd * 0.16, -w1 * 0.62); ctx.lineTo(L + hd * 0.08, -w1 * 0.7); ctx.quadraticCurveTo(L + hd * 0.3, -h * 1.25, L + hd * 0.45, -h); ctx.quadraticCurveTo(L + hd * 0.8, -h * 0.5, L + hd, 0); ctx.quadraticCurveTo(L + hd * 0.8, h * 0.5, L + hd * 0.45, h); ctx.quadraticCurveTo(L + hd * 0.3, h * 1.25, L + hd * 0.08, w1 * 0.7); ctx.lineTo(L - hd * 0.16, w1 * 0.62); ctx.closePath(); };
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); shaft(); if (!o.sunk) head(); if (!f) { ctx.moveTo(-6, 0); ctx.lineTo(0, -w0 * 0.9); ctx.lineTo(2.4, -w0 * 0.9); ctx.lineTo(2.4, w0 * 0.9); ctx.lineTo(0, w0 * 0.9); ctx.closePath(); } ctx.strokeStyle = TINK; ctx.lineWidth = 4; ctx.stroke();
    if (!f) { ctx.fillStyle = K.ftCol(N, AC.BR); ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(0, -w0 * 0.9); ctx.lineTo(2.4, -w0 * 0.9); ctx.lineTo(2.4, w0 * 0.9); ctx.lineTo(0, w0 * 0.9); ctx.closePath(); ctx.fill(); }
    ctx.beginPath(); shaft(); ctx.fillStyle = K.ftCol(N, AC.ASH); ctx.fill();
    if (!N.far) { ctx.beginPath(); ctx.moveTo(xs, ws * 0.12); ctx.quadraticCurveTo(m, (w0 + w1) * 0.06 + b * 2, L, w1 * 0.12); ctx.lineTo(L, w1 / 2); ctx.quadraticCurveTo(m, (w0 + w1) / 4 + b * 2, xs, ws / 2); ctx.closePath(); ctx.fillStyle = K.ftCol(N, celOf(AC.ASH)); ctx.fill(); }
    if (!o.sunk) {
      ctx.beginPath(); head(); ctx.fillStyle = K.ftCol(N, o.lit ? '#FFF0B8' : AC.STEEL); ctx.fill();
      if (!N.far) { ctx.beginPath(); ctx.moveTo(L + hd * 0.1, 0); ctx.lineTo(L + hd, 0); ctx.quadraticCurveTo(L + hd * 0.8, h * 0.5, L + hd * 0.45, h); ctx.quadraticCurveTo(L + hd * 0.3, h * 1.25, L + hd * 0.08, w1 * 0.7); ctx.closePath(); ctx.fillStyle = K.ftCol(N, o.lit ? '#FFD66A' : celOf(AC.STEEL)); ctx.fill(); }
      ctx.fillStyle = K.ftCol(N, AC.BR); ctx.fillRect(L - hd * 0.14, -w1 * 0.7, hd * 0.24, w1 * 1.4);
    }
    ctx.restore();
  }
  /** Where the spear lies in his hand now: wr the way its tip points on the screen (0 up, clockwise), wk how much of it is in front of the hand (1 = half), q 0..1 how much the tip comes at us. */
  function shaftOf(v, W) {
    const q = clamp(v.q, 0, 1), g = clamp(v.wk, 0.35, 1.65), s = Math.sin(v.wr), c = -Math.cos(v.wr), f = 64 * g * (1 - 0.4 * q), b = 60 * (2 - g) * (1 - 0.45 * q);
    return [W[0] - s * b, W[1] - c * b, W[0] + s * f, W[1] + c * f, 3.1 * (1 - 0.25 * q), 3.4 * (1 + 1.2 * q), 19 * (1 + 0.8 * q), b / (b + f - 19 * (1 + 0.8 * q))];
  }
  /** The same in a lunge: from the contact on the point is in the middle of the lane that was marked, at the start of the crack, whatever lane that is and however he leans. */
  function shaftAt(ctx, s, N, v, W) {
    const S = shaftOf(v, W); if ((N.move !== 'ash_lunge' && N.move !== 'swift_feet') || (N.part !== 'c' && N.part !== 'f' && N.part !== 's')) return S; const m = clamp((v.q - 0.22) / 0.45, 0, 1), T = m > 0 && K.roadPt(ctx, s, num(s.roadX, 0) - 70, s.roadY); if (!T) return S;
    const x = lerp(S[2], T[0], m), y = lerp(S[3], T[1], m), l = Math.hypot(x - W[0], y - W[1]) || 1, b = Math.hypot(S[0] - W[0], S[1] - W[1]), hd = S[6]; return [W[0] - (x - W[0]) / l * b, W[1] - (y - W[1]) / l * b, x, y, S[4], S[5], hd, b / Math.max(b + 1, b + l - hd)];
  }
  /** Goes into the frame of his head: (0, 0) = its middle. */
  function atHead(ctx, N) { const P = N.pose || {}, r = (P.bend || 0) + (P.headTilt || 0); ctx.translate(N.head[0], N.head[1]); if (r) ctx.rotate(r); ctx.translate(0, 61); }
  /** Three feathers, each a beat later than the one before it; they lag behind his head and lie flat when he shoots forward. */
  function feathersLive(ctx, N, A, M) {
    ctx.save(); atHead(ctx, N); ctx.lineJoin = 'round';
    for (const q of FEATHER) {
      const [J, tip] = spine(q, 0.45 + M.flat * 1.1, sway(A.t, 0.6, q[7]) * 0.1 - M.lx * 0.022 + M.flat * 0.5 + M.sag * (q[2] < 0 ? -0.9 : 0.7), sway(A.t, 0.6, q[7] + 0.12) * 0.16 - M.lx * 0.05 + M.ly * 0.05 + M.sag * (q[2] < 0 ? -1.2 : 0.8), 1), R = curve(J, 3), n = R.length - 1, E = edges(R, -1, 1), i0 = Math.round(n * (1 - q[6]));
      const path = () => { ctx.beginPath(); ctx.moveTo(E[0][0][0], E[0][0][1]); for (let i = 1; i <= n; i++) ctx.lineTo(E[0][i][0], E[0][i][1]); ctx.quadraticCurveTo(tip[0], tip[1], E[1][n][0], E[1][n][1]); for (let i = n - 1; i >= 0; i--) ctx.lineTo(E[1][i][0], E[1][i][1]); ctx.closePath(); };
      path(); ctx.strokeStyle = TINK; ctx.lineWidth = 3.8; ctx.stroke(); ctx.fillStyle = K.ftCol(N, AC.PLUME); ctx.fill();
      ctx.beginPath(); ctx.moveTo(R[i0 + 2][0], R[i0 + 2][1]); ctx.lineTo(E[0][i0][0], E[0][i0][1]); for (let i = i0 + 1; i <= n; i++) ctx.lineTo(E[0][i][0], E[0][i][1]); ctx.quadraticCurveTo(tip[0], tip[1], E[1][n][0], E[1][n][1]); for (let i = n - 1; i >= i0; i--) ctx.lineTo(E[1][i][0], E[1][i][1]); ctx.closePath(); ctx.fillStyle = K.ftCol(N, AC.BLUE); ctx.fill();
      if (!N.far) { ctx.beginPath(); ctx.moveTo(R[1][0], R[1][1]); for (let i = 2; i < n - 2; i++) ctx.lineTo(R[i][0], R[i][1]); ctx.strokeStyle = 'rgba(26,16,32,0.4)'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    ctx.restore();
  }
  /* Six tongues of golden fire: [root x, y, height, half width, lean, seconds from one lick to the next, its start]. No two have the same beat. */
  const TONGUE = [[-12, -62, 21, 4.6, -9, 0.41, 0.2], [12.4, -61, 20, 4.6, 11, 0.37, 0.75], [-7.4, -67, 28, 5.4, -5.4, 0.47, 0], [8.4, -66.6, 27, 5.2, 7.6, 0.39, 0.35], [-2, -70, 35, 6, -1.6, 0.55, 0.12], [4, -69, 31, 5.4, 4, 0.34, 0.6]];
  /** One tongue. g: the ink round it, so much wider on both sides and longer at the tip. They all run the same way round: where two cross, no hole stays between them. */
  function tonguePath(c, x, y, h, w, lean, g) {
    g = g || 0; const m = lean < 0 ? -1 : 1, T = Math.abs(lean), ga = g * Math.hypot(1, T / Math.max(1, h)), k = 1 + g / Math.max(1, h) * 1.7, L = (dx) => x + m * (dx - ga), R = (dx) => x + m * (dx + ga), H = (u) => y - h * u, P = [[L(-w * 0.8), y, L(-w * 1.5), H(0.3), L(-w * 0.3 + T * 0.1), H(0.52)], [L(-w * 0.1 + T * 0.3), H(0.72), L(T * 0.55), H(0.9)], [x + m * T * k, H(k), R(T * 0.86), H(0.8), R(w * 1.1 + T * 0.42), H(0.62)], [R(w * 1.1 + T * 0.16), H(0.36), R(w * 1.15), H(0.12)], [R(w * 0.8), y, x, y + w * 0.5 + g]], n = P.length;
    c.moveTo(P[0][0], P[0][1]); for (let i = 0; i < n; i++) { const a = m > 0 ? P[i] : P[n - 1 - i], e = m > 0 ? P[(i + 1) % n] : a; if (a.length === 4) c.quadraticCurveTo(a[2], a[3], e[0], e[1]); else if (m > 0) c.bezierCurveTo(a[2], a[3], a[4], a[5], e[0], e[1]); else c.bezierCurveTo(a[4], a[5], a[2], a[3], e[0], e[1]); } c.closePath();
  }
  /** His crown of fire: every tongue climbs, its tip tears off as a spark, it sinks back. They lean back against the way he moves. k 0..1 how much it burns, big 1..2. */
  function fireLive(ctx, A, M, k, big) {
    if (k < 0.03) return; const wind = clamp(3.5 - M.lx * 1.1, -14, 16), T = [], S = [];
    TONGUE.forEach((q, i) => {
      const f = fract(A.t / q[5] + q[6]), life = f < 0.78 ? 0.74 + 0.42 * ease(f / 0.78) : lerp(1.16, 0.74, ease((f - 0.78) / 0.22)), h = q[2] * life * k * big, ln = (q[4] + wind) * (0.7 + 0.5 * f) * (0.6 + 0.4 * k) + 1.6 * Math.sin(A.t * 13 + i * 2); T.push([q[0], q[1], h, q[3] * (0.75 + 0.25 * k) * (1 + 0.55 * (big - 1)), ln]);
      const g = fract(f + 0.22); if (g < 0.72) { const u = g / 0.72, top = q[2] * 1.12 * k * big; S.push([q[0] + (q[4] + wind) * (1 + 1.1 * u) + 2 * Math.sin(u * 7 + i), q[1] - top - 24 * u * big, 2.7 * (1 - u) * k * (0.8 + 0.2 * big)]); }
    });
    const bed = (z) => { ctx.moveTo(-14.4 * z, -62); ctx.quadraticCurveTo(-14 * z, -64 - 20 * k * big * z, 0, -66 - 21 * k * big * z); ctx.quadraticCurveTo(14.6 * z, -64 - 20 * k * big * z, 14.8 * z, -61); ctx.closePath(); };   /* it burns on one bed: no holes between the tongues */
    for (const g of [2.3, 0]) { ctx.beginPath(); bed(1 + g / 13.4); for (const q of T) tonguePath(ctx, q[0], q[1], q[2], q[3], q[4], g); for (const p of S) if (p[2] > 0.5) { const r = p[2] + g * 1.15, z = p[2] * 1.8 + g * 1.7, d = p[2] * 1.4 + g * 1.6; ctx.moveTo(p[0], p[1] - z); ctx.lineTo(p[0] + r, p[1]); ctx.lineTo(p[0], p[1] + d); ctx.lineTo(p[0] - r, p[1]); ctx.closePath(); } ctx.fillStyle = g ? TINK : AC.FIRE[0]; ctx.fill(); }   // the ink first: the same flames, wider (a stroke round them costs three times as much)
    ctx.beginPath(); bed(0.86); for (const q of T) tonguePath(ctx, q[0], q[1], q[2] * 0.78, q[3] * 0.8, q[4] * 0.78); for (const p of S) if (p[2] > 0.5) { ctx.moveTo(p[0], p[1] - p[2] * 1.4); ctx.lineTo(p[0] + p[2] * 0.8, p[1]); ctx.lineTo(p[0], p[1] + p[2]); ctx.lineTo(p[0] - p[2] * 0.8, p[1]); ctx.closePath(); } ctx.fillStyle = AC.FIRE[1]; ctx.fill();
    ctx.beginPath(); bed(0.62); for (const q of T) tonguePath(ctx, q[0], q[1], q[2] * 0.46, q[3] * 0.51, q[4] * 0.46); ctx.fillStyle = AC.FIRE[2]; ctx.fill();
  }
  /** A low wall of flames through pts = [[x, y, height]…]: one shape with ink. */
  function fireWall(c, pts, t, lean, seed) {
    const N = pts.length, go = (k, col, ink) => {
      c.beginPath(); c.moveTo(pts[0][0], pts[0][1] + 2.4);
      for (let i = 1; i < N - 1; i++) { const a = pts[i - 1], b = pts[i], d = pts[i + 1], lx = (a[0] + b[0]) / 2, rx = (b[0] + d[0]) / 2, h = b[2] * k * (0.86 + 0.26 * Math.sin(t * (13 + 5 * hash(i + seed)) + i * 2.1)), W = (rx - lx) / 2, tx = b[0] + lean * (h / 30) + 2 * Math.sin(t * 15 + i * 1.3), by = b[1] + 2, z = i < N - 2 ? Math.min(h, d[2] * k) * 0.26 : 0; c.bezierCurveTo(lx - W * 0.35, by - h * 0.5, b[0] - W * 0.1, by - h * 0.6, tx, by - h); c.bezierCurveTo(tx - lean * 0.45, by - h * 0.7, rx + W * 0.5, by - h * 0.62, rx, (b[1] + d[1]) / 2 + 2 - z); }
      c.lineTo(pts[N - 1][0], pts[N - 1][1] + 2.4); for (let i = N - 2; i > 0; i--) c.quadraticCurveTo((pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2 + 4.6, pts[i][0], pts[i][1] + 3.6); c.closePath(); if (ink) { c.strokeStyle = TINK; c.lineWidth = 4.4; c.lineJoin = 'round'; c.stroke(); } c.fillStyle = col; c.fill(); };
    go(1, AC.FIRE[0], true); go(0.66, AC.FIRE[1]); go(0.3, AC.FIRE[2]);
  }
  /** The ring of flames of the Great Shout. It lies on the road and runs out to r; layer 'back': the half that is farther away than he is. k: how high it still burns. */
  /** On the road: the crescent of the Shield Rim runs the way the shield swings (up to the right, then back down to the left); the Great Shout leaves scorched road behind its ring of fire (the ring itself is flameRing). */
  { const wave = X.FX.venom_wave, blow = X.FX.blow;
    X.FX.blow = function (ctx, x, y, s, p, sd) { if (s.move === 'shield_rim' && s.pal === 'achilles' && !s.turnedOnce) { s.turnedOnce = 1; s.n = num(s.n, 0) + 1; } return blow.apply(this, arguments); };
    X.FX.venom_wave = function (ctx, x, y, s, p, sd) { return X.onRoad && s.pal === 'achilles' ? scorched(ctx, x, y, s, p, sd) : wave.apply(this, arguments); }; }
  const SHOUT = { sec: 0.26, r0: 40, r1: 200 }, shoutR = (t) => lerp(SHOUT.r0, SHOUT.r1, 1 - Math.pow(1 - clamp(t / SHOUT.sec, 0, 1), 2.2));
  function scorched(ctx, x, y, s, p, sd) {
    X.warpOn(s); const T = p * num(s.life, 0.55), ga = ctx.globalAlpha, R = shoutR(T) * num(s.r, 200) / 200, k = 1 - clamp((T - 0.25) / 0.3, 0, 1), rnd = X.rnd, y0 = num(s.ry0, y - R), y1 = num(s.ry1, y + R); if (k <= 0) return;
    const at = (a, d, mv) => { const q = X.onRoad(x + Math.cos(a) * d, clamp(y + Math.sin(a) * d, y0, y1)); if (mv) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); };
    const blot = (f, j) => { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU; at(a, R * f * (1 - j * rnd(sd + 3, i % 40)), !i); } ctx.closePath(); };
    blot(0.98, 0.12); ctx.globalAlpha = ga * 0.42 * k; ctx.fillStyle = '#2A1714'; ctx.fill(); blot(0.9, 0.2); ctx.globalAlpha = ga * 0.5 * k * k; ctx.fillStyle = '#E8641E'; ctx.fill(); blot(0.72, 0.3); ctx.globalAlpha = ga * 0.6 * k; ctx.fillStyle = '#2A1714'; ctx.fill();
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = (i + 0.7 * rnd(sd + 5, i)) / 9 * TAU, b = a + 0.16 * (rnd(sd + 6, i) - 0.5); at(a, R * 0.2, true); at(b, R * 0.5); at(a, R * (0.74 + 0.2 * rnd(sd + 7, i))); }   // the cracks still glow
    ctx.globalAlpha = ga * k; ctx.lineJoin = ctx.lineCap = 'round'; ctx.strokeStyle = '#2A1714'; ctx.lineWidth = 4.4; ctx.stroke(); ctx.strokeStyle = '#FFC23A'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.globalAlpha = ga;
  }
  function flameRing(ctx, s, r, k, t, layer) {
    const C = G.CAM; if (!C || !C.project || s.roadX == null || k < 0.04) return; const X0 = s.roadX, Y0 = s.roadY, o = C.project(X0, Y0, 0, {}), n = 18, L = [], mid = 405; if (!(o.k > 0.01)) return;
    for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * Math.PI, wy = Y0 + Math.sin(a) * r, wx = X0 + (layer === 'back' ? 1 : -1) * Math.cos(a) * r, p = C.project(wx, wy, 0, {}), on = clamp((128 - Math.abs(wy - mid)) / 16, 0, 1); L.push([(p.sx - o.sx) / o.k, (p.sy - o.sy) / o.k, on * k * (i === 0 || i === n ? 0 : 1) * 25 * (0.62 + 0.76 * hash(i * 3.7 + (layer === 'back' ? 5 : 0))) * p.k / o.k]); }
    let a = 0, b = n; while (a < n && L[a + 1][2] <= 0) a++; while (b > 0 && L[b - 1][2] <= 0) b--; if (b - a < 2) return; if (L[a][0] > L[b][0]) L.reverse(), [a, b] = [n - b, n - a]; const P = L.slice(a, b + 1); P[0][2] = P[P.length - 1][2] = 0; fireWall(ctx, P, t, 8, layer === 'back' ? 3 : 0);
  }
  function spark(c, x, y, r, col, a0) { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU - Math.PI / 2 + (a0 || 0), q = i % 2 ? r * 0.3 : r; if (i) c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); else c.moveTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.lineJoin = 'round'; c.strokeStyle = TINK; c.lineWidth = 2.4; c.stroke(); c.fillStyle = col; c.fill(); }
  /** Where the open heel is now, in the frame of the hooks. */
  function heelAt(N) { const L = N.pose && N.pose.legPts && N.pose.legPts[1]; return L ? [L[4] + 1, L[5] + 0.4] : null; }
  function heelLight(ctx, N, A, k, front) {
    const h = heelAt(N); if (!h || k < 0.02) return; const p = 0.5 + 0.5 * Math.sin(A.t * 9);
    if (!front) { K.haze(ctx, h[0], h[1], 25 + 3 * p, '#FFA91E', 0.95 * k); K.glow(ctx, h[0], h[1], 14, '#FFC83D', 0.9 * k); return; }
    ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = '#FFC62E'; ctx.beginPath(); ell(ctx, h[0] - 0.4, h[1] + 0.2, 5, 4.2, 0.2); ctx.fill(); ctx.fillStyle = '#FFF3B4'; ctx.beginPath(); ell(ctx, h[0] - 1, h[1] - 0.4, 2.7 + 0.5 * p, 2.1 + 0.4 * p, 0.2); ctx.fill(); ctx.restore();
    spark(ctx, h[0] + 9.6, h[1] - 10.4, (7.4 + 1.8 * p) * k, '#FFE45E', 0.2 * Math.sin(A.t * 3)); if (k > 0.6) spark(ctx, h[0] - 9.4, h[1] - 3.4, 3.2 + 1.8 * (1 - p), '#FFF1A0', 0.3);
  }
  /** The road where the spear stands in it, on (x, y) of his feet's frame: three slabs that it has broken up and pushes along, chips that fly, the furrow behind it. m 0..1 how hard he pulls, gone 0..1: the spear is out, they fall back. */
  const SLAB = [[-9, 0, 9, 7, -0.35, 0.6], [6.4, 1.6, 9.4, 6.4, 0.42, 0.2], [-1.4, 4.8, 8.4, 5, 0.06, 0.85]];
  function brokenRoad(ctx, N, A, x, y, m, gone, front) {
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
    if (!front) { ctx.beginPath(); ctx.moveTo(-4, -1); ctx.quadraticCurveTo(-5, 10, -10, 26); ctx.lineTo(-3, 26); ctx.quadraticCurveTo(1, 12, 4, 0); ctx.closePath(); ctx.globalAlpha *= 0.75 * (1 - gone); ctx.fillStyle = TINK; ctx.fill(); ctx.restore(); return; }   // the furrow: it runs back towards us, for both of them are running
    for (const q of SLAB) { const b = Math.abs(Math.sin(A.t * 15 + q[5] * 7)) * (1.2 + 1.6 * m) * (1 - gone), r = q[4] * (1 + 0.25 * m) * (1 - gone); ctx.save(); ctx.translate(q[0], q[1] - b - 3 * bump(gone)); ctx.rotate(r); ctx.beginPath(); ctx.moveTo(-q[2] * 0.6, 0); ctx.lineTo(-q[2] * 0.45, -q[3]); ctx.lineTo(q[2] * 0.5, -q[3] * 0.86); ctx.lineTo(q[2] * 0.62, 0.6); ctx.closePath(); ctx.strokeStyle = TINK; ctx.lineWidth = 3.8; ctx.stroke(); ctx.fillStyle = '#A9A5C2'; ctx.fill(); ctx.beginPath(); ctx.moveTo(-q[2] * 0.57, -q[3] * 0.34); ctx.lineTo(q[2] * 0.59, -q[3] * 0.26); ctx.lineTo(q[2] * 0.62, 0.6); ctx.lineTo(-q[2] * 0.6, 0); ctx.closePath(); ctx.fillStyle = '#6E6A8C'; ctx.fill(); ctx.restore(); }
    if (!N.calm) for (let i = 0; i < 4; i++) { const u = gone > 0 ? clamp(gone * 1.1, 0, 1) : fract(A.t * 2.3 + i * 0.27), sd = i % 2 ? 1 : -1, d = (gone > 0 ? 34 : 15) * (0.6 + 0.6 * hash(i * 3.1)), h = (gone > 0 ? 34 : 12) * (0.5 + 0.8 * hash(i * 5.7)); if (u >= 1) continue; ctx.save(); ctx.translate(sd * (3 + d * u), -4 - 4 * h * u * (1 - u)); ctx.rotate(u * 7 + i); ctx.fillStyle = TINK; ctx.fillRect(-2.7, -2.5, 5.4, 5); ctx.fillStyle = '#A9A5C2'; ctx.fillRect(-1.5, -1.4, 3, 2.8); ctx.restore(); }
    ctx.restore();
  }
  const BASE = [-9, 7], SL = [Math.sin(0.12), -Math.cos(0.12)];   // where the point goes into the road, the way the shaft stands
  function limb(ctx, N, D, L, w) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath(); L.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.strokeStyle = TINK; ctx.lineWidth = w + 5; ctx.stroke(); ctx.strokeStyle = K.ftCol(N, D.skin); ctx.lineWidth = w; ctx.stroke(); }
  function fist(ctx, N, D, x, y, a) { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ell(ctx, 0, 0, 4.3, 4, 0); ctx.strokeStyle = TINK; ctx.lineWidth = 4.4; ctx.stroke(); ctx.fillStyle = K.ftCol(N, D.skin); ctx.fill(); if (!N.far) { ctx.beginPath(); for (const x2 of [-1.7, 0, 1.7]) { ctx.moveTo(x2, -2.8); ctx.lineTo(x2, 1); } ctx.strokeStyle = TINK; ctx.lineWidth = 0.9; ctx.stroke(); } ctx.restore(); }

  // ------------------------------------------------------------------ his poses
  const LOWLEG = { '-1': [-5, -25, -14.5, -17.5, -12.6, -5, 0, false], '1': [4.8, -25, 15.6, -15.6, 25.6, -5.8, 0.35, false] };   // the approved picture: one knee forward, the other foot far back, its heel up
  const LUNGELEG = { '-1': [-5, -25, -16.4, -24, -15.6, -12.4, 0, false, 1.3], '1': [4.8, -25, 17.6, -21.6, 30.6, -19, 0.35, false, 0.85] };
  const PULLLEG = { '-1': [-5, -25, -16, -20.6, -18.4, -9.4, 0, false], '1': [4.8, -25, 13.4, -14.6, 20.4, -4.6, 0.4, false, 1.2] };
  const SLIDE = (L) => ({ '-1': [-5, -25, -12, -18.6, -4.4, -16.4, 0.3, false], '1': L });
  let LEGF = 'ach_leg0', INF = 'ach_in0'; const SC = { fig: 'rest', v: {}, on: false, fire: 0, spear: false, shield: true, stand: null };
  const FIGS = {
    run: (k) => { const a = Math.sin(k / 16 * TAU); return { bend: 0.03 * a, headTilt: 0.07 - 0.03 * a, f: { look: -0.5, swing: 1 + 3 * a }, by: 0 }; },
    step: ['strike', 5, { legPose: 'lunge', by: 1, mouth: 'grit', f: { look: -0.5, swing: 3 } }], low: ['strike', 4, { legPts: LOWLEG, by: 4, bend: -0.12, headTilt: 0.2, mouth: 'smirk', f: { look: -0.5, swing: 2.4 } }],
    wide: ['strike', 5, { legPose: 'wide', by: 1, mouth: 'grit', f: { swing: 2 } }], air: ['jump', 2, { mouth: 'open', by: 0, f: { swing: -3 } }], rest: ['cast', 0, { legPose: 'plant', by: 1, mouth: 'o', headTilt: 0.1, f: { look: -0.6, swing: 1 } }],
    call: ['pose', 1, { legPts: { '-1': [-5.2, -25, -14, -16, -15.6, -3, 0, false], '1': [5.2, -25, 14, -14.6, 17.6, -3, 0, false] }, by: 1, bend: 0.05, headTilt: -0.1, headDrop: -1.4, mouth: 'cry', f: { lit: 0, shout: 1, swing: 3 } }],
    reel: ['hurt', 0, { legPose: 'lift', mouth: 'open', headTilt: -0.2, bend: 0.1, f: { shut: 1, swing: -4 } }], reel2: ['hurt', 1, { legPose: 'plant', mouth: 'grit', headTilt: -0.08, f: { swing: -1 } }],
    knee: ['kneel', 0, { legPts: { '-1': [-5, -25, -15.4, -26.4, -15.6, -11.6, 0, true, 1.1], '1': [4.8, -25, 12, -12.4, 25, -11.6, 0.35, false] }, by: 9, drop: false, mouth: 'o', headDrop: 4, headTilt: 0.16, f: { shut: 1, swing: 2 } }], up: ['kneel', 1, { mouth: 'grit', f: { swing: 1 } }], knock: ['knock', 0, { mouth: 'grit', f: { swing: -3 } }],
    ach_lunge: ['strike', 5, { legPts: LUNGELEG, by: 10, bend: -0.2, headTilt: 0.24, headDrop: 4, mouth: 'cry', f: { look: -0.6, swing: 6 } }],                                      // the body almost level, one long line from the back foot to the point
    ach_plant: ['strike', 5, { legPts: { '-1': [-5, -25, -13.6, -16, -15, -4.4, 0, false], '1': [4.8, -25, 13.6, -16, 17.4, -4.4, 0, false] }, by: 3, bend: -0.06, headTilt: 0.12, mouth: 'smirk', f: { look: -0.5, swing: -2 } }],
    ach_dash: ['strike', 4, { legPts: { '-1': [-5, -25, -11, -28, -9.6, -14.6, 0.3, true], '1': [4.8, -25, 13, -15.4, 21, -5.4, 0.35, false] }, by: 2, bend: -0.1, headTilt: 0.16, mouth: 'smirk', f: { look: -0.5, swing: 3 } }],   // on his toes like a runner before the start
    ach_pull: ['strike', 4, { legPts: PULLLEG, by: 3, turned: true, headTilt: 0.1, bend: 0.03, eyes: 'shut', f: { swing: 2 } }],
    ach_tl: ['strike', 5, { legPose: 'lunge', by: 2, bend: -0.12, headTilt: 0.16, mouth: 'grit', f: { look: -0.6, swing: -3 } }], ach_tr: ['strike', 5, { legPose: 'wide', by: 1, bend: 0.12, headTilt: -0.06, mouth: 'open', f: { look: -0.5, swing: 5 } }],
    ach_leg0: ['strike', 4, { legPts: SLIDE([4.8, -25, 17.6, -23.4, 30, -18, 0, false]), by: 14, bend: 0.06, headTilt: 0.1, mouth: 'smirk', f: { look: -0.5, swing: -4 } }],
    ach_leg1: ['strike', 4, { legPts: SLIDE([4.8, -25, 9, -20.4, 11, -9.4, 1, true, 1.45]), by: 14, bend: 0.02, headTilt: 0.06, mouth: 'open', f: { look: -0.4, swing: 1 } }],
    ach_leg2: ['strike', 4, { legPts: SLIDE([4.8, -25, -8, -17.6, -25, -13, 0.6, true, 1.1]), by: 14, bend: -0.1, headTilt: 0.14, mouth: 'grit', f: { look: -0.5, swing: 6 } }],
    ach_breath: ['pose', 1, { legPose: 'wide', by: 1, bend: 0.05, headTilt: -0.1, headDrop: -1.8, mouth: 'o', f: { shut: 1, swing: 1 } }],
    // the breath before the Great Shout: all the air goes out and he sinks together; then he fills himself from the knees up; then it is held
    ach_in0: ['pose', 1, { legPts: { '-1': [-5.2, -25, -15.6, -15.4, -13.6, -3, 0, false], '1': [5.2, -25, 15.6, -15.4, 15, -3, 0, false] }, by: 5, bend: -0.1, headTilt: 0.14, headDrop: 3, mouth: 'o', f: { swing: 3 } }],
    ach_in1: ['pose', 1, { legPts: { '-1': [-5.2, -25, -16, -18, -17, -4, 0, false], '1': [5.2, -25, 15.6, -17, 18.6, -4, 0, false] }, by: 2, bend: 0.03, headTilt: -0.05, headDrop: 0, mouth: 'open', f: { shut: 1, swing: -2, tuck: 0.12, chest: 0.12 } }],
    ach_in2: ['pose', 1, { legPts: { '-1': [-5.2, -25, -17.6, -21, -19.6, -6.4, 0, false], '1': [5.2, -25, 16.6, -18, 23.6, -6.4, 0, false] }, by: 4, bend: 0.1, headTilt: -0.17, headDrop: -2.4, mouth: 'open', f: { shut: 1, swing: -4, tuck: 0.22, chest: 0.26 } }],
    ach_shout: ['pose', 1, { legPts: { '-1': [-5.2, -25, -16.6, -19, -18.6, -6.4, 0, false], '1': [5.2, -25, 15, -15.4, 22.6, -6.4, 0, false] }, by: 4, bend: 0.07, headTilt: -0.1, headDrop: -1.4, mouth: 'cry', f: { shout: 1, lit: 1, swing: 4 } }],
    ach_bare: ['strike', 5, { legPose: 'wide', by: 1, mouth: 'grit', headTilt: -0.1, f: { bare: 1, swing: 3 } }],
    // how he joins, and the betrayal
    ach_fall: ['hurt', 0, { legPose: 'lift', by: 0, mouth: 'open', headTilt: -0.2, f: { bare: 1, shut: 1, swing: -4 } }],
    ach_sit: ['kneel', 0, { legPts: { '-1': [-5, -25, -15, -25.6, -7.4, -18.6, 0, false], '1': [4.8, -25, 13.6, -29, 9.6, -17, 0.4, true, 1.1] }, by: 15, drop: false, headTilt: 0.14, headDrop: 2, mouth: 'grit', f: { bare: 1, sad: 1, look: 0.5, swing: 0 } }],
    ach_rise: ['kneel', 1, { by: 0, mouth: 'grit', headTilt: 0.06, f: { bare: 1, swing: 1 } }], ach_stand: ['cast', 0, { legPose: 'plant', by: 0, mouth: 'smirk', headTilt: 0.1, f: { bare: 1, look: -0.6, swing: 1 } }],
    ach_offer: ['cast', 0, { legPose: 'plant', by: 0, mouth: 'smirk', bend: 0.05, headTilt: 0.16, f: { look: 0.7, swing: 1 } }]
  };
  const FIRES = {}; for (const n in FIGS) { const q = FIGS[n]; if (typeof q === 'function') { FIRES[n] = (k) => { const P = q(k); P.f = Object.assign({ lit: 1 }, P.f); P.mouth = 'cry'; return P; }; continue; } const P = Object.assign({}, q[2], { f: Object.assign({}, q[2].f, q[2].f && (q[2].f.shut || q[2].f.sad) ? {} : { lit: 1 }) }); if (P.mouth === 'smirk') P.mouth = 'grit'; FIRES[n] = [q[0], q[1], P]; }

  /* Which blow of a string he swings through: while the next one is already announced, still the last one. */
  const odd = (s, A) => (num(s.hitI, 0) - (/:windup$/.test(A.M || '') ? 1 : 0)) & 1;
  const LUNGE = {
    w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { hx: -19 + 3 * e, hy: -62 - 4 * e, wr: -2.24 - 0.1 * e, wk: 1 - 0.36 * e, ox: 21 + 4 * e, oy: -40 - 2 * e, q: 0.12, tw: 0.03 * e, dx: 3 * e, dy: 2 * e, sq: 1 - 0.05 * e }; },
    s: { hx: -30, hy: -47, wr: -2.5, wk: 1.15, ox: 27, oy: -46, q: 0.5, tw: -0.06, dx: -3, dy: 4, sq: 0.95 }, c: { hx: -17, hy: -34, wr: -2.96, wk: 1.45, ox: 31, oy: -47, q: 1, tw: -0.08, dx: -6, dy: 8, sq: 0.92 },
    f: { hx: -17, hy: -32, wr: -2.96, wk: 1.45, ox: 30, oy: -44, q: 0.95, tw: -0.08, dx: -6, dy: 8, sq: 0.9 }, r: { hx: -19, hy: -61, wr: -2.3, ox: 20, oy: -34, sq: 0.96 }
  };
  const MOVES = {
    ash_lunge: Object.assign({ fs: 0.16, slam: 24, fig: { w: 'low', s: 'low', c: 'ach_lunge', f: 'ach_lunge' } }, LUNGE),
    swift_feet: Object.assign({ fs: 0.12, slam: 24, fig: { w: 'ach_dash', s: 'ach_dash', c: 'ach_lunge', f: 'ach_lunge' } }, LUNGE),
    shield_rim: { fs: 0.2, fig: { w: K.FT_BOTH ? 'ach_tl' : 'ach_tl', get s() { return LEGF; }, get c() { return LEGF; }, get f() { return LEGF; } },
      w: (s, A) => { const b = num(s.hitI, 0) % 2, e = clamp(num(s.telegraph, 0), 0, 1); LEGF = b ? 'ach_tr' : 'ach_tl'; return b ? { hx: -23, hy: -61, wr: -2.24, ox: 30, oy: -62 - 3 * e, oz: 0.1, q2: 0.15, tw: 0.1 + 0.05 * e } : { hx: -22, hy: -62, wr: -2.2, ox: -4 - 5 * e, oy: -30, oz: 0.3, q2: 0.4, tw: -0.08 - 0.07 * e, sq: 0.96 }; },
      s: (s) => { const b = num(s.hitI, 0) % 2; return { ox: b ? 24 : 6, oy: b ? -62 : -28, oz: 0.5, q2: 0.3, tw: 0 }; },
      c: (s) => { const b = num(s.hitI, 0) % 2; LEGF = b ? 'ach_tl' : 'ach_tr'; return b ? { hx: -27, hy: -44, wr: -2.6, ox: -6, oy: -27, oz: 0.6, q2: 0.1, tw: -0.15, dy: 3, sq: 0.95 } : { hx: -23, hy: -60, wr: -2.3, ox: 31, oy: -61, oz: 0.5, q2: 0, tw: 0.16, dy: 0, sq: 1.05 }; },
      f: (s, A) => { const b = odd(s, A); return b ? { hx: -27, hy: -42, wr: -2.6, ox: -9, oy: -27, oz: 0.4, q2: 0.3, tw: -0.17 } : { hx: -22, hy: -60, wr: -2.3, ox: 33, oy: -64, oz: 0.2, q2: 0.2, tw: 0.18 }; }, r: { hx: -19, hy: -61, wr: -2.24, ox: 19, oy: -33, sq: 0.96 } },
    greave_sweep: { fs: 0.26, slam: 34, fig: { w: 'ach_leg0', s: 'ach_leg0', get c() { return LEGF; }, f: 'ach_leg2' },
      w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { hx: -20 - 8 * e, hy: -49 - 14 * e, wr: -1.4 + 0.32 * e, wk: 0.9, ox: 20 + 9 * e, oy: -37 - 15 * e, tw: -0.05 + 0.21 * e, dx: -3 + 12 * e, dy: 1 + 3 * e, sq: 1 - 0.1 * e }; }, s: { hx: -26, hy: -60, wr: -1.1, wk: 0.9, ox: 28, oy: -49, tw: 0.1, dx: 5, sq: 0.95 },
      c: (s, A) => { LEGF = A.since < 0.05 ? 'ach_leg1' : 'ach_leg2'; return { hx: -27, hy: -62, wr: -1.0, wk: 0.9, ox: 28, oy: -56, tw: A.since < 0.05 ? 0 : -0.13, dx: A.since < 0.05 ? 0 : -5, dy: 3, sq: 0.94 }; }, f: { hx: -26, hy: -60, wr: -1.05, wk: 0.9, ox: 28, oy: -52, tw: -0.15, dx: -6, dy: 3, sq: 0.95 }, r: { hx: -19, hy: -61, wr: -2.1, ox: 20, oy: -34, sq: 0.95 } },
    great_shout: { fs: 0.45, slam: 40, fig: { get w() { return INF; }, s: 'ach_in2', c: 'ach_shout', f: 'ach_shout' },
      w: (s, A) => {   // first out: he sinks over his shield; then in, slow and deep: chest up, shoulders, spear and shield drawn back, head back; at the end he trembles with it
        const e = clamp(num(s.telegraph, 0), 0, 1), d = ease(clamp(e / 0.2, 0, 1)), u = ease(clamp((e - 0.2) / 0.62, 0, 1)), z = Math.sin(A.t * 34) * clamp((e - 0.72) / 0.2, 0, 1); INF = u < 0.2 ? 'ach_in0' : u < 0.62 ? 'ach_in1' : 'ach_in2';
        return { hx: lerp(-22 + 5 * d, -31, u) + 0.7 * z, hy: lerp(-60 + 14 * d, -72, u), wr: lerp(-0.7 + 0.5 * d, -1.02, u), wk: lerp(0.95, 0.8, u), ox: lerp(20 - 9 * d, 33, u) - 0.7 * z, oy: lerp(-44 + 6 * d, -57, u), oz: 0.35 * (1 - u), q2: 0.3 * u, dy: lerp(5 * d, -4, u), dx: 3 * u, tw: 0.05 * u, sq: lerp(1 - 0.12 * d, 1.13, u) + 0.008 * z }; },
      s: { hx: -20, hy: -58, wr: -0.5, ox: 16, oy: -44, oz: 0.3, dy: 4, dx: -2, tw: -0.03, sq: 0.9 },
      c: (s, A) => ({ hx: -27, hy: -66, wr: -0.74, wk: 1, ox: 33, oy: -54 + Math.sin(A.t * 44), oz: 0.1, dy: 0, sq: 1.07, tw: 0.016 * Math.sin(A.t * 40) }), f: (s, A) => ({ hx: -27, hy: -65, wr: -0.76, ox: 33, oy: -53 + Math.sin(A.t * 40), oz: 0.1, sq: 1.04, tw: 0.014 * Math.sin(A.t * 36) }), r: { hx: -23, hy: -62, wr: -0.9, ox: 24, oy: -38, sq: 0.95 } },
    ach_scene: { fig: { get c() { return SC.fig; } }, c: () => SC.v }
  };
  const ROW = {
    rest: { hx: -19, hy: -63, wr: -2.24, wk: 1, ox: 20, oy: -36, step: 1.8 }, figs: FIGS, moves: MOVES, live: 1,
    off() { },
    under(ctx, N, D, s, A, v, W, O) {
      if ((N.pose || {}).turned) { const b = K.ftBody(D.rageRow ? 'achilles_fire' : 'achilles', N.fig, N.b, N.mode); if (b && b.extra) b.extra.eyes = null; }   // no eyes through the back of his head
      const M = mem(A), P = N.pose || {}, f = P.f || {}, fire = !!D.rageRow, e = 1 - Math.exp(-A.dt / 0.08), hx = v.dx + N.head[0] + v.tw * 61, hy = v.dy + N.head[1] * v.sq; if (A.first || !M.on) { M.x = hx; M.y = hy; M.on = 1; } M.x += (hx - M.x) * e; M.y += (hy - M.y) * e; M.lx = clamp((hx - M.x) * 1.5, -8, 8); M.ly = clamp((hy - M.y) * 1.3, -7, 7);
      const fl = N.fig === 'ach_lunge' ? 1 : (N.move === 'ash_lunge' || N.move === 'swift_feet') && N.part === 'w' ? 0.75 * clamp(num(A.u, 0) * 1.5, 0, 1) : 0, sg = A.M === 'broken' ? 1 : 0; M.flat = A.first ? fl : lerp(M.flat, fl, 1 - Math.exp(-A.dt / 0.05)); M.sag = A.first ? sg : lerp(num(M.sag, 0), sg, e); M.bare = !!f.bare;
      if (fire && !SC.on) { ctx.save(); raw(ctx, N, D, A, v); feetFire(ctx, A, feetK(s, N, A)); ctx.restore(); }
      const big = N.move === 'great_shout' && N.part !== 'r' ? (N.part === 'w' ? 1.1 - 0.55 * ease(clamp((num(s.telegraph, 0) - 0.15) / 0.6, 0, 1)) : 2) : s.scene === 'enrage' ? 1 + 0.9 * bump((num(s.sceneT, 0) - 1.25) / 0.9) : A.M === 'broken' ? 0.62 : 1; M.big = A.first ? big : lerp(M.big, big, 1 - Math.exp(-A.dt / 0.07));
      if (s._acM && N.move === 'great_shout' && num(A.since, 9) < 0.65) { ctx.save(); ctx.setTransform(s._acM); flameRing(ctx, s, shoutR(A.since), A.since < 0.36 ? 1 : 1 - (A.since - 0.36) / 0.29, A.t, 'back'); ctx.restore(); }
      if (SC.on ? SC.fire > 0.03 : fire) { ctx.save(); atHead(ctx, N); fireLive(ctx, A, M, SC.on ? SC.fire : s.scene === 'enrage' ? ease(clamp((num(s.form01, 1) - 0.45) / 0.5, 0, 1)) : 1, SC.on ? 1 : M.big); ctx.restore(); }
      else if (!M.bare && !D.rageRow) feathersLive(ctx, N, A, M);
      if (M.pull) {   // he has turned his back: the arm on the far side reaches round him to the shaft
        const a = loc(N, D, A, v, BASE[0] + SL[0] * 37, BASE[1] + SL[1] * 37); heelLight(ctx, N, A, M.heel, false); O[0] = 3; O[1] = -38; limb(ctx, N, D, [[8, -45], [-6, -36], [a[0], a[1]]], 5.6);
        ctx.save(); raw(ctx, N, D, A, v); brokenRoad(ctx, N, A, BASE[0], BASE[1], M.heave, 0, false); ctx.restore(); return;
      }
      if (A.M === 'broken' || M.stand || SC.on) return; if (v.wf <= 0.5) { const q = shaftAt(ctx, s, N, v, W); spear(ctx, N, q[0], q[1], q[2], q[3], q[4], q[5], q[6], { lit: fire }); }
    },
    put(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), fire = !!D.rageRow;
      if (M.pull) {
        if (v.ou < 0.5) { void O; } K.ftPut(ctx, N, fire ? 'ach_shield_lit' : 'ach_shield', 3.4, -38.6, 0.1, 0.8, 0.9);   // the shield hangs on his back
        const h = M.heave, w = Math.sin(A.t * 47) * 0.6 * h, B = [BASE[0], BASE[1]], T = [B[0] + SL[0] * 104 + 5 * h + w, B[1] + SL[1] * 104 + 1.5 * h], g1 = [B[0] + SL[0] * 50 + 2.2 * h, B[1] + SL[1] * 50], g2 = [B[0] + SL[0] * 37 + 1.8 * h, B[1] + SL[1] * 37];
        ctx.save(); raw(ctx, N, D, A, v); spear(ctx, N, T[0], T[1], B[0], B[1], 3, 3.8, 4, { sunk: true, bow: -2.4 * h - w }); brokenRoad(ctx, N, A, B[0], B[1], h, 0, true); fist(ctx, N, D, g2[0], g2[1], 0.12); ctx.restore(); const a = loc(N, D, A, v, g1[0], g1[1]); W[0] = a[0]; W[1] = a[1]; return;
      }
      if (M.stand) {   // it stands beside him in the road, by itself or in his hand
        const q = M.stand; ctx.save(); raw(ctx, N, D, A, v); spear(ctx, N, q[0], q[1], q[0] + q[2] * 104 * Math.sin(q[3]), q[1] - 104 * Math.cos(q[3]), 3.2, 3.2, 19, { lit: fire }); ctx.restore(); if (q[4]) { const a = loc(N, D, A, v, q[0] + q[4] * Math.sin(q[3]), q[1] - q[4] * Math.cos(q[3])); W[0] = a[0]; W[1] = a[1]; } return;
      }
      if (SC.on && !SC.spear) return; const q = shaftAt(ctx, s, N, v, W), all = v.wf > 0.5; if ((N.move === 'ash_lunge' || N.move === 'swift_feet') && s.scene !== 'enrage' && N.part === 'c' && A.since < 0.075 && !N.calm) thrustSmear(ctx, [W[0], W[1], q[2], q[3]]);
      spear(ctx, N, q[0], q[1], q[2], q[3], q[4], q[5], q[6], { lit: fire, from: all ? 0 : q[7] });
    },
    over(ctx, N, D, s, A, v, W, O) {
      const M = mem(A), fire = !!D.rageRow;
      if (N.move === 'great_shout' && N.part === 'w' && !N.calm) airIn(ctx, N, A, clamp((num(s.telegraph, 0) - 0.16) / 0.7, 0, 1));
      if (M.pull) heelLight(ctx, N, A, M.heel, true);
      else if (!SC.on || SC.shield) {
        const mv = s.scene === 'enrage' ? '' : N.move, k = (0.98 + 0.32 * clamp(v.oz, 0, 1)) * 1, kx = 1 - 0.62 * clamp(v.q2, 0, 1), x = O[0] + (O[0] > 0 ? 3 : 1), y = O[1] + 0.6, nm = fire ? 'ach_shield_lit' : 'ach_shield', rr = 0.14 + (O[0] - 20) * 0.008 + v.tw * 0.6;
        if (fire) K.haze(ctx, x, y, 25, '#FFE07A', 0.55 + 0.1 * Math.sin(A.t * 7));
        if (mv === 'shield_rim' && (N.part === 'c' || N.part === 'f') && A.since < 0.24) { const b = num(s.hitI, 0) % 2; if (A.since < 0.075 && !N.calm) discSmear(ctx, N, b ? [32, -62] : [-7, -29], [x, y], b ? [22, -30] : [20, -26], fire); else K.ftArc(ctx, N, 11, -47, 29, b ? -0.75 : 2.55, b ? 2.6 : -0.7, (A.since - 0.05) / 0.19, 9, '#FFE9A0', 0.86); }
        K.ftPut(ctx, N, nm, x, y, rr, k, kx);
      }
      if (N.move === 'greave_sweep' && s.scene !== 'enrage' && num(A.since, 9) < 0.2 && N.part !== 'w') { K.ftArc(ctx, N, 2, -11, 29, -0.15, 3.1, 0.12 + 0.88 * A.since / 0.2, 13, '#FFF1D0', 0.4); }
      if ((N.move === 'ash_lunge' || N.move === 'swift_feet') && s.scene !== 'enrage' && (N.part === 'c' || N.part === 'f') && !N.calm) speedLines(ctx, A.since);
      if (M.loose > 0) { ctx.save(); raw(ctx, N, D, A, v); ctx.translate(-14 * M.loose, 70 * M.loose + 190 * M.loose * M.loose); brokenRoad(ctx, N, A, BASE[0], BASE[1], 0, clamp(M.loose / 0.36, 0, 1), true); if (M.loose < 0.4) K.mtDust(ctx, BASE[0], BASE[1] + 2, 24, M.loose / 0.4, 6, 3); ctx.restore(); }
      if (s._acM && N.move === 'great_shout' && num(A.since, 9) < 0.65) { ctx.save(); ctx.setTransform(s._acM); flameRing(ctx, s, shoutR(A.since), A.since < 0.36 ? 1 : 1 - (A.since - 0.36) / 0.29, A.t, 'front'); ctx.restore(); }
      if (M.helm != null) helmetGoes(ctx, N, D, A, v, M, W);
    }
  };
  /** The air he draws in: streaks and small flames of his own that bend towards his mouth, faster and faster. */
  function airIn(ctx, N, A, k) {
    if (k <= 0.02 || k >= 0.99) return; const x = N.head[0], y = N.head[1] + 7; for (const fl of [0, 1]) { ctx.beginPath(); for (let i = fl; i < 12; i += 2) { const u = fract(A.t * (1.5 + 0.5 * hash(i)) + hash(i * 3.3)), e = u * u, a = i / 12 * TAU + 0.5 * hash(i * 1.7), r = lerp(54, 9, e), b = a - 0.5 * (1 - e), l = (fl ? 5 : 12) * bump(u), w = (fl ? 2.6 : 1.3) * bump(u); if (w < 0.2) continue; const px = x + Math.cos(b) * r, py = y + Math.sin(b) * r * 0.8, d = Math.atan2(y - py, x - px), c = Math.cos(d), s2 = Math.sin(d); ctx.moveTo(px + c * l, py + s2 * l); ctx.lineTo(px - s2 * w, py + c * w); ctx.lineTo(px - c * l * 0.7, py - s2 * l * 0.7); ctx.lineTo(px + s2 * w, py - c * w); ctx.closePath(); } if (fl) { ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); } ctx.fillStyle = fl ? AC.FIRE[1] : '#FFFFFF'; ctx.fill(); }
  }
  /** The golden fire on the road round his feet, as long as he rages: high on both sides, low behind him, open towards us (the approved picture). k: how high it burns. */
  const feetK = (s, N, A) => (s.scene === 'enrage' ? ease(clamp((num(s.form01, 1) - 0.55) / 0.4, 0, 1)) : 1) * (A.M === 'broken' ? 0.5 : N.move === 'great_shout' ? (N.part === 'w' ? 1 - 0.6 * clamp(num(s.telegraph, 0), 0, 1) : N.part === 'r' ? 0.7 : 1.7) : N.part === 'c' || N.part === 'f' ? 0.75 : 1);
  function feetFire(ctx, A, k) {
    if (k < 0.05) return; const n = 12, P = []; for (let i = 0; i <= n; i++) { const a = lerp(-0.42, Math.PI + 0.42, i / n), c = Math.cos(a), l = 0.72 + 0.3 * Math.sin(A.t * 8 + i * 2.3); P.push([-c * 47, 3 - Math.sin(a) * 9, i === 0 || i === n ? 0 : lerp(11, 31, c * c) * l * k]); } fireWall(ctx, P, A.t, 6, 3);
  }
  /** The one smeared picture of the lunge: the whole way of the point, wide where it is now, thin where it came from. */
  function thrustSmear(ctx, q) {
    const a = Math.atan2(q[3] - q[1], q[2] - q[0]), nx = -Math.sin(a), ny = Math.cos(a), x = q[2], y = q[3], ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.85; ctx.fillStyle = '#FFF6D8'; ctx.beginPath();
    for (const [o, w, bk] of [[0, 11, 1.12], [-12, 3, 0.7], [13, 3.4, 0.8]]) { const x0 = lerp(x, q[0], bk) + nx * o * 0.4, y0 = lerp(y, q[1], bk) + ny * o * 0.4, x1 = x + nx * o - Math.cos(a) * 6, y1 = y + ny * o - Math.sin(a) * 6; ctx.moveTo(x0, y0); ctx.quadraticCurveTo(lerp(x0, x1, 0.6) + nx * w * 0.6, lerp(y0, y1, 0.6) + ny * w * 0.6, x1 + nx * w, y1 + ny * w); ctx.lineTo(x1 + Math.cos(a) * 9, y1 + Math.sin(a) * 9); ctx.lineTo(x1 - nx * w, y1 - ny * w); ctx.quadraticCurveTo(lerp(x0, x1, 0.6) - nx * w * 0.6, lerp(y0, y1, 0.6) - ny * w * 0.6, x0, y0); } ctx.fill(); ctx.globalAlpha = ga;
  }
  /** The disc on its way from p to q through m, as one picture: the whole path in its own rings, thin where it came from. */
  function discSmear(ctx, N, p, q, m, lit) {
    const R = [], n = 9; for (let i = 0; i <= n; i++) { const u = i / n, a = 1 - u; R.push([a * a * p[0] + 2 * a * u * m[0] + u * u * q[0], a * a * p[1] + 2 * a * u * m[1] + u * u * q[1]]); }
    const band = (k, col, ink) => { const L = [], Q = []; for (let i = 0; i <= n; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (2 + 13.4 * Math.pow(i / n, 0.8)) * k; L.push([R[i][0] - (b[1] - a[1]) / l * w, R[i][1] + (b[0] - a[0]) / l * w]); Q.push([R[i][0] + (b[1] - a[1]) / l * w, R[i][1] - (b[0] - a[0]) / l * w]); } ctx.beginPath(); ctx.moveTo(p[0] - (R[1][0] - p[0]) * 0.6, p[1] - (R[1][1] - p[1]) * 0.6); L.forEach((z) => ctx.lineTo(z[0], z[1])); Q.reverse().forEach((z) => ctx.lineTo(z[0], z[1])); ctx.closePath(); if (ink) { ctx.lineJoin = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 4; ctx.stroke(); } ctx.fillStyle = K.ftCol(N, col); ctx.fill(); };
    band(1, lit ? '#FFE07A' : AC.BR, true); band(0.8, AC.BLUE); band(0.5, lit ? '#FFF0B0' : AC.BR2); band(0.16, '#FFF6D8');
  }
  /** Air that he tears open: short lines that run up and back from his shoulders, gone in 0.16 s. */
  function speedLines(ctx, u) { if (u > 0.16) return; const k = 1 - u / 0.16; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (const [x, y, l] of [[21, -76, 27], [33, -64, 32], [9, -87, 19], [38, -30, 27], [-23, -78, 16]]) { const g = 9 * (1 - k), x0 = x + g, y0 = y - g * 1.15, w = 1.5 * k + 0.2; ctx.moveTo(x0 - w * 0.76, y0 - w * 0.65); ctx.lineTo(x0 + l * 0.66 * k, y0 - l * 0.76 * k); ctx.lineTo(x0 + w * 0.76, y0 + w * 0.65); ctx.closePath(); } ctx.fill(); }
  /** The helmet after he has torn it off: in his hand, through the air, two hops, and off along the road behind them. u = seconds since it left his hand (below 0: still in it). */
  function helmetGoes(ctx, N, D, A, v, M, W) {
    const u = M.helm; if (u < 0) { K.ftPut(ctx, N, 'ach_helm', W[0] + 3, W[1] + 10, lerp(0.05, -0.5, clamp(1 + u / 0.12, 0, 1)), 1); return; }
    ctx.save(); raw(ctx, N, D, A, v); let x, y, r; const H = D.h;
    if (u < 0.34) { const q = u / 0.34; x = lerp(-30, -62, q); y = -70 + 62 * q * q - 26 * bump(q) * (1 - q); r = -0.5 - 2.6 * q; } else { const w = u - 0.34, roll = Math.max(0, w); x = -62 - 26 * Math.min(1, w / 0.5) - 58 * roll * roll; y = -8 + 26 * w + 70 * w * w - (w < 0.2 ? 15 * bump(w / 0.2) : w < 0.34 ? 6 * bump((w - 0.2) / 0.14) : 0); r = -3.1 - 7.4 * w; }
    const k = H * (1 + 0.5 * Math.max(0, u - 0.34)); if (u > 0.3) { ctx.fillStyle = 'rgba(26,16,32,0.28)'; ctx.beginPath(); ell(ctx, x, (u < 0.34 ? 4 : 4 + 26 * (u - 0.34) + 70 * (u - 0.34) * (u - 0.34)) + 2, 14 * k, 3.6 * k, 0); ctx.fill(); }
    K.ftPut(ctx, N, 'ach_helm', x, y, r, k); if (u > 0.34 && u < 0.66) K.mtDust(ctx, -62, 4, 13, (u - 0.34) / 0.32, 3, 9); ctx.restore();
  }
  FT.achilles = ROW; FT.achilles_fire = Object.assign({}, ROW, { figs: FIRES, rest: { hx: -24, hy: -64, wr: -0.8, wk: 0.95, ox: 25, oy: -42, step: 1.9 } });
  TOON.achilles_fire.fury = (ctx, t, H, s) => { s._acM = ctx.getTransform ? ctx.getTransform() : null; if (s.scene === 'enrage' && num(s.form01, 1) < 0.5) return; K.haze(ctx, 0, -H * 1.02, H * 0.52, '#FFB03A', 0.46 + 0.06 * Math.sin(t * 11)); };

  /** What no move says: the spear that is stuck, his knee on the road, the rage. Runs after the game's own aim. */
  { const aim0 = RIG.afoot.aim; RIG.afoot.aim = function (s, A, Q) { aim0.call(this, s, A, Q); if (s.fid === 'achilles' || s.fid === 'achilles_fire') tune(s, A, Q); }; }
  const heave = (u) => (u <= 0 || u >= 1 ? 0 : u < 0.3 ? ease(u / 0.3) : u < 0.78 ? 1 : 1 - ease((u - 0.78) / 0.22));
  function tune(s, A, Q) {
    const M = mem(A), a = s.art || {}, heel = num(a.heel01, 0), u = num(a.stuck01, 0), g = A.slow, fire = s.fid === 'achilles_fire', rec = A.M && A.M.indexOf(':recover') > 0; M.stand = null; M.heel = heel; M.loose = M.loose > 0 ? (M.loose + A.dt > 0.5 ? 0 : M.loose + A.dt) : 0;
    if (M.helm != null && s.scene !== 'enrage') { M.helm += A.dt; if (M.helm > 2.4) M.helm = null; }
    const jerk = heel > 0 && u > 0.5 && heel < 0.999, was = M.pull; M.pull = heel > 0 && rec && A.T > 0.05 && !jerk ? 1 : 0;
    if (M.pull) {   // two pulls, each with his whole weight, a breath between them
      const h = Math.max(heave((u - 0.14) / 0.3), heave((u - 0.5) / 0.3)); M.heave = h; const z = h * g; A.fig = 'ach_pull'; Object.assign(Q, { dx: 15 + 4.5 * h, dy: 1.5 * h, tw: 0.03 + 0.15 * h + 0.012 * Math.sin(A.t * 43) * z, sq: 1 - 0.05 * h + 0.012 * Math.sin(A.t * 31) * z, ou: 1, wu: 0, hx: -18, hy: -44, wr: -2.96, wk: 1.45, q: 0.3, ox: 3, oy: -38, oz: 0, q2: 0 }); Q.fast = true; return;
    }
    if (was && jerk) M.loose = 0.001;
    if (jerk) { const j = 1 - heel; Q.fast = true; if (j < 0.45) { A.fig = 'reel'; Object.assign(Q, { hx: -22, hy: -66, wr: -1.7, wk: 0.9, q: 0, ox: 24, oy: -50, tw: 0.2, dx: 7, dy: -3, sq: 1.04, ou: 0 }); } else A.fig = null; return; }   // out it comes: he stumbles back a step with it
    if (A.M === 'broken') { const e = num(s.broken01, 0), end = e > 0 && e < 0.17; if (!end) { M.stand = [-27, 3, 1, 0.05 + 0.03 * Math.sin(A.t * 5), 31]; Object.assign(Q, { hx: -25, hy: -28, hz: 0, ox: 29, oy: -24, oz: 0, q2: 0.5 }); } else Object.assign(Q, { hx: -21, hy: -62, wr: fire ? -0.8 : -2.24 }); return; }
    if (A.M === 'hit') { Object.assign(Q, A.T < 0.1 ? { hx: -25, hy: -62, wr: -1.9, ox: 26, oy: -52 } : { hx: -22, hy: -60, wr: -2.1, ox: 22, oy: -40 }); return; }
    if (A.M === 'clash') { Object.assign(Q, { hx: -23, hy: -64, wr: -1.9, ox: 13, oy: -52, oz: 0.7, q2: 0 }); return; }
    if (SC.on) { M.stand = SC.stand; Q.fast = true; return; }
    if (s.scene === 'enrage') { rage(s, A, Q, M); return; } M.helmOff = false;
    if (A.fig === 'call') { if (fire) A.fig = 'ach_shout'; Object.assign(Q, { hx: -27, hy: -66, wr: -0.74, ox: 32, oy: -54, sq: 1.05 }); return; }
    if (num(s.hitI, 0) > 0 && A.M === 'swift_feet:windup' && A.T > 0.035) { const e = clamp((A.T - 0.035) / 0.2, 0, 1); if (e < 1) { A.fig = 'ach_plant'; A.part = 'w'; Object.assign(Q, { hx: -24, hy: -61, wr: -2.3, wk: 0.9, q: 0.1, ox: 25, oy: -39, oz: 0.2, q2: 0, tw: -0.05, dx: 0, dy: 3 * (1 - e), sq: 0.88 + 0.1 * e }); } Q.fast = true; }   // the planted stop between two lunges: both feet down, he looks at you, and is off again
    if (A.fig == null && A.part === 'w') A.fig = 'low';
  }
  /** Half health: he rams the spear into the road, tears the helmet off and throws it away, and the fire breaks out over his hair. */
  function rage(s, A, Q, M) {
    const t = num(s.sceneT, 0), f = s.fid === 'achilles_fire'; Q.fast = true; Q.dx = 0;
    if (t < 0.45) { M.helm = null; return; }
    if (t < 0.66) { const u = ease(seg(t, 0.45, 0.66)); A.fig = 'up'; M.stand = null; Object.assign(Q, { hx: -20, hy: -58 - 20 * u, wr: 0.02, wk: 0.85, wf: 1, ox: 21, oy: -34, tw: 0.02, sq: 0.94 + 0.08 * u, dy: 0 }); return; }
    if (t < 0.8) { A.fig = 'ach_breath'; Object.assign(Q, { hx: -21, hy: -82, wr: 0, wk: 0.7, wf: 1, ox: 24, oy: -44, sq: 1.07, dy: -3, tw: 0.04 }); return; }
    const S = [-25, 2, 1, -0.04 + 0.05 * Math.exp(-(t - 0.8) * 9) * Math.sin((t - 0.8) * 60), t < 0.92 ? 37 : 0];
    if (t < 0.92) { M.stand = S; A.fig = 'ach_plant'; Object.assign(Q, { hx: -25, hy: -35, ox: 26, oy: -36, sq: 0.88, dy: 4, tw: -0.04, wf: 1 }); M.helm = null; return; }
    if (t < 1.32) {   // the spear stands by itself; the free hand goes to the helmet
      M.stand = S; if (t < 1.06) { A.fig = 'ach_plant'; const u = ease(seg(t, 0.92, 1.03)); Object.assign(Q, { hx: lerp(-26, -13, u), hy: lerp(-42, -76, u), ox: 25, oy: -38, sq: 0.97, tw: 0.03, dy: 1, wf: 1 }); M.helm = null; return; }
      A.fig = 'ach_bare'; M.helm = t - 1.2; Object.assign(Q, t < 1.2 ? { hx: -23, hy: -84, tw: -0.06, sq: 1.06 } : { hx: -31, hy: -56, tw: -0.16, sq: 1, dx: -3 }, { ox: 27, oy: -46, wf: 1 }); if (f) { A.fig = 'ach_shout'; } return;
    }
    M.helm = t - 1.2; if (t < 1.98) { A.fig = f ? 'ach_shout' : 'ach_bare';   /* until the game changes the row he is the bare head without the fire, never the helmet */ Object.assign(Q, { hx: -27, hy: -66, wr: -0.74, wk: 1, wf: 0, ox: 33, oy: -54 + Math.sin(A.t * 40), sq: 1.06 - 0.05 * seg(t, 1.5, 2), tw: 0.016 * Math.sin(A.t * 38) * (1 - seg(t, 1.6, 1.98)), dy: 0 }); } else { A.fig = null; Object.assign(Q, FT.achilles_fire.rest, { dy: -2.2 * Math.abs(Math.sin(A.gait * TAU)) }); }
  }
  // ------------------------------------------------------------------ how he joins: the fire goes out, he holds his heel, needs nobody's hand
  let TINTC = null;
  /** What draw paints, tinted towards the pale gold of the runners who have joined you: k 0..1. */
  function gilded(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(210 * z)), H = Math.min(1200, Math.ceil(170 * z));
    if (!TINTC || TINTC.width < W || TINTC.height < H) { TINTC = document.createElement('canvas'); TINTC.width = W; TINTC.height = H; } const g = TINTC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 22 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.62 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(TINTC, 0, 0, W, H, -W / 2, -(H - 22 * z), W, H); ctx.restore();
  }
  function smoke(ctx, x, y, u) { if (u <= 0 || u >= 1) return; const a = ctx.globalAlpha; ctx.globalAlpha = a * (1 - u * u); ctx.beginPath(); for (const [dx, dy, r] of [[-3, 0, 4.4], [3.4, -1.6, 5], [0, -6, 4.2]]) { const k = r * (0.8 + 0.9 * u); ctx.moveTo(x + dx * (1 + u) + k, y + dy * (1 + u) - 34 * u); ctx.arc(x + dx * (1 + u), y + dy * (1 + u) - 34 * u, k, 0, TAU); } ctx.strokeStyle = TINK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.fillStyle = '#B9B4C8'; ctx.fill(); ctx.globalAlpha = a; }
  function sceneJoin(ctx, x, y, s) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), Z = s._ach || (s._ach = {}), ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1), thr = st < ri ? 1 - seg(st, 0.4, ri) : 0, mix2 = (a, b, u) => { const o = {}; for (const k in b) o[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return o; };
    ctx.save(); ctx.translate(x, y); SC.on = true; SC.spear = false; SC.shield = st < 0.24 || st > 1.36; SC.stand = null; SC.fire = st < 0.62 ? (1 - 0.75 * seg(st, 0.05, 0.4)) * (1 - seg(st, 0.42, 0.62)) : 0;
    if (up > 0) { const a = Math.sin(up * Math.PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
    const sit = { hx: 4 + 0.5 * Math.sin(t * 9), hy: -17.6, ox: 14 + 0.5 * Math.sin(t * 9), oy: -15.4, sq: 0.98 + 0.02 * Math.sin(t * 9), tw: 0.07 + 0.05 * Math.sin(t * 5.5), dy: 0, dx: 0 };
    if (st < 0.26) { const u = st / 0.26; SC.fig = 'ach_fall'; SC.v = { hx: -29, hy: -58 - 8 * bump(u), ox: 30, oy: -60, tw: -0.16 * (1 - u), dy: -5 * bump(u), sq: 1.02 }; }
    else if (st < 0.98) { const u = ease(seg(st, 0.26, 0.42)); SC.fig = 'ach_sit'; SC.v = mix2({ hx: -24, hy: -30, ox: 24, oy: -30, sq: 0.86, tw: -0.04 }, sit, u); }                                                     // down he sits, both hands on the heel, rocking
    else if (st < 1.24) { const u = seg(st, 0.98, 1.24); SC.fig = 'ach_sit'; SC.v = mix2(sit, { hx: 5, hy: -18, ox: 29 + 5 * Math.sin(u * TAU * 1.6), oy: -48 - 3 * Math.cos(u * TAU * 1.6), sq: 1.02, tw: -0.03 }, ease(clamp(u * 3, 0, 1))); }   // no hand, thank you
    else if (st < 1.4) { const u = ease(seg(st, 1.24, 1.4)); SC.fig = u < 0.5 ? 'ach_rise' : 'ach_stand'; SC.v = mix2({ hx: -17, hy: -30, ox: 24, oy: -36, sq: 0.93, tw: 0.04 }, { hx: -25, hy: -42, ox: 22, oy: -36, sq: 1.05, tw: 0 }, u); }
    else { const u = ease(seg(st, 1.4, 1.52)); SC.fig = 'ach_stand'; SC.v = mix2({ hx: -25, hy: -42, ox: 22, oy: -36, sq: 1.05 }, { hx: -25, hy: -43, ox: 20, oy: -37, sq: 1, tw: 0.02 }, u); }
    const F = Z.s || (Z.s = { uid: 78, view: 'front' }); F.t = t; F.attack = 'ach_scene'; F.duelPose = 'active'; F.attackT = 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = st; F.reduced = s.reduced; F.speed = s.speed; F.lean = 0;
    const N0 = { far: false }, lies = st < 1.24, q = seg(st, 0, 0.24), lift = ease(seg(st, 1.24, 1.42));
    if (lies) { const a = lerp(-1.1, -1.5, q), h = 16 * bump(q); spear(ctx, N0, 20 + 22 * q, 4 - h, 20 + 22 * q + 100 * Math.sin(a), 4 - h - 100 * Math.cos(a) * (1 - q * 0.6), 3, 3.4, 18); }   // the spear has fallen on the road behind him
    K.footShadow(ctx, 1.1, 1); gilded(ctx, up, (c) => {
      K.ftFigure(c, st < 0.26 ? 'achilles_fire' : 'achilles', F, 1, thr, num(s.flash, 0));
      if (st >= 0.24 && !SC.shield) K.ftPut(c, N0, 'ach_shield', 26, -4, 0.3, 1.02, 1);   // the shield leans on the road beside him
      if (!lies) { const a = lerp(-1.2, 0.06, lift); spear(c, N0, -26 + 10 * (1 - lift), 3, -26 + 10 * (1 - lift) + 104 * Math.sin(a), 3 - 104 * Math.cos(a), 3.2, 3.2, 19); fist(c, N0, TOON.achilles, -26 + 10 * (1 - lift) + 45 * Math.sin(a), 3 - 45 * Math.cos(a), 0); }
    });
    if (st > 0.4 && st < 1.3) for (let i = 0; i < 2; i++) smoke(ctx, -4 + i * 8, -62 + 12, clamp((st - 0.44 - i * 0.2) / 0.62, 0, 1)); if (st > 0.26 && st < 0.66) K.mtDust(ctx, 0, 3, 20, (st - 0.26) / 0.4, 5, 4);
    SC.on = false; SC.stand = null; SC.fire = 0; SC.spear = false; ctx.restore();
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'achilles' || !s || s.scene !== 'join') return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneJoin(ctx, x, y, s); } catch (e) { K.report(e); } SC.on = false; ctx.restore(); ctx.globalAlpha = ga; }; }
})(window.G);

/* ======================================================================== art_sisyphus ======================================================================== */
/* ==== RIVALS, THE UNDERWORLD: SISYPHUS ==== his figure from the front and from behind, the stone, the Great Stone he runs on, his finisher, his ultimate. From the approved pictures of rivals_concept/concept_u2.js.
 * The stone is a ball everywhere: its marks sit at fixed places of a sphere and turn by the way it has rolled. For other parts (the weapons):
 *   K.stoneBall(ctx, x, y, r, roll, {yaw, lw, w, flash, k})   live and cheap: the shaded ball is a cached picture, the marks lie live on it. roll in radians: + = it rolls towards us; yaw: the way it rolls on the screen (0 = to us, PI / 2 = to the right);
 *                                                            w = its speed in radians a second (a fast ball smears), flash 0..1 white, lw = its outline
 *   K.stoneBaked(c, x, y, r, roll, {yaw, lw})                 the same drawn once in full, for a sprite or an icon
 *   K.stoneChips(ctx, [[x, y, size, turn], …], colour, lw)    broken stone, all in one drawing;   K.actProp(name, draw): a prop of its own in the hand of a hero who attacks (see there) */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;
  const K = G.ART.KIT, X = G.ART.FXKIT, { TOON, FT, FT_PIECE, SDM, RIG, MOUNTS, KILL_X, CU_FACE, BETRAY_POSE, toon, tLine, tLimb, ell, circ, poly, smooth, lerp, clamp, num, fract, ease, seg, hash, mix, dk, celOf, tc, TAU, TINK, TV } = K;
  const STONE = '#E6DEC6', STONE_D = '#B8AE92', STONE_DD = '#93886E', CRACK = '#6E6656', MOSS = '#7E9A5A', LINEN = '#EFE6D2', DUST = '#D8D0DA', SKIN = '#D79A6B';
  const puff = (ctx, x, y, r, seed, u, col) => { if (u > 0 && u < 1 && G.ART.puff) G.ART.puff(ctx, x, y, r, seed, u, col || 'dust'); };

  /* ---- a prop of his own in the hand of a hero who attacks. The game draws there only the props it knows (art_chars.js, actProp: toonProp with an empty key), so the row of ACT_OF gets K.actProp(name, draw) for its prop: an object that
   * reads as its name and, whenever the game asks for the name, puts the picture into the cache under the key the game is about to look up. If actProp ever asks K.ACT_PROP[name] itself, the plain name is enough. */
  if (!K.actProp) {
    const B = K.ACT_SIZES = [], BOX = { x0: -32, y0: -32, w: 72, h: 64 }; K.ACT_PROP = {};
    /** Called from a hero's drawKey: remembers at which sizes his figure is drawn, for the prop in his hand is drawn at the same. */
    K.actSize = (c, D, P) => { if (!c.getTransform) return; const b = K.hob(Math.abs(c.getTransform().d) / (D.h * (P.sy || 1) * ((P.fit && P.fit.s) || 1))); if (B.indexOf(b) < 0) { B.push(b); if (B.length > 3) B.shift(); } };
    K.actProp = (name, draw) => { K.ACT_PROP[name] = draw; return { toString() {
      for (const b of B) for (const m of ['n', 'f']) for (const f of [0]) { const pic = (c) => { K.withToon(m, K.TOL, () => { c.lineJoin = 'round'; c.lineCap = 'round'; draw(c); }); return { own: 1 }; }, e = K.sprite('toon:act:' + name + '::/:' + f + ':' + b + ':' + m, BOX, b, pic);
        if (!e.extra && e.cv.width) { const c = e.cv.getContext('2d'); c.setTransform(b, 0, 0, b, -BOX.x0 * b + 1, -BOX.y0 * b + 1); e.extra = pic(c); } }
      return name; } }; };
  }

  // ==== the parts of the approved picture ======================================================================
  /** A closed cloud / beard / moss outline: outward bows between the points [[x, y], …]; k = how far they bulge. */
  function scallop(cc, p, k) {
    cc.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], f = (a[2] == null ? 1 : a[2]) * (k == null ? 0.45 : k), dx = b[0] - a[0], dy = b[1] - a[1]; cc.bezierCurveTo(a[0] + dy * f + dx * 0.1, a[1] - dx * f + dy * 0.1, b[0] + dy * f - dx * 0.1, b[1] - dx * f - dy * 0.1, b[0], b[1]); }
    cc.closePath();
  }
  const poly2 = (cc, p) => { for (let i = 0; i < p.length; i += 2) cc.lineTo(p[i], p[i + 1]); };
  /** A limb with muscle: half widths along two bones [shoulder, biceps, elbow, forearm, wrist]. */
  const musclePts = (x0, y0, x1, y1, x2, y2, w) => [[x0, y0, w[0]], [lerp(x0, x1, 0.5), lerp(y0, y1, 0.5), w[1]], [lerp(x0, x1, 0.92), lerp(y0, y1, 0.92), w[2]], [lerp(x1, x2, 0.1), lerp(y1, y2, 0.1), w[2]], [lerp(x1, x2, 0.4), lerp(y1, y2, 0.4), w[3]], [x2, y2, w[4]]];
  function muscle(c, x0, y0, x1, y1, x2, y2, w, col) {
    const p = musclePts(x0, y0, x1, y1, x2, y2, w); c.save(); c.lineJoin = 'round'; c.beginPath(); K.rigBand(c, p, 1, 0, 0); c.strokeStyle = TINK; c.lineWidth = 5.2; c.stroke(); c.restore(); K.band(c, p, col, { lw: 0.01 });
  }
  /** Loose stones, all in one drawing. L: [[x, y, size, turn], …] */
  function chips(c, L, col, lw) {
    if (!L.length) return; const path = (k, dx, dy) => { c.beginPath(); for (const [x, y, s0, a] of L) { const s = s0 * k, C = Math.cos(a), S = Math.sin(a), P = [-1, -0.2, -0.3, -0.8, 0.7, -0.6, 1, 0.2, 0.2, 0.8, -0.8, 0.5]; for (let i = 0; i < 12; i += 2) { const u = P[i] * s, v = P[i + 1] * s, X0 = x + dx * s + u * C - v * S, Y0 = y + dy * s + u * S + v * C; if (i) c.lineTo(X0, Y0); else c.moveTo(X0, Y0); } c.closePath(); } };
    c.lineJoin = 'round'; path(1, 0, 0); c.strokeStyle = TINK; c.lineWidth = (lw || 2) * 2; c.stroke(); c.fillStyle = celOf(col); c.fill(); path(0.7, -0.12, -0.16); c.fillStyle = col; c.fill();
  }

  /* The marks sit at fixed places on the ball, [round, up] in radians. */
  const MARKS = {
    cracks: [[[-0.75, 0.62], [-0.5, 0.42], [-0.52, 0.2], [-0.24, 0.05], [-0.3, -0.18], [-0.12, -0.36]], [[-0.24, 0.05], [0.0, 0.12], [0.1, 0.02]], [[0.86, -0.3], [0.62, -0.46], [0.66, -0.66], [0.36, -0.84]], [[2.4, 0.5], [2.6, 0.2], [2.5, -0.1], [2.8, -0.3]], [[3.6, 0.7], [3.9, 0.5], [3.8, 0.2]],
      [[0.1, 1.24], [0.6, 1.02], [0.5, 0.82], [0.74, 0.7]], [[-1.2, -0.1], [-0.96, -0.24], [-1.0, -0.46]], [[-0.62, 1.1], [-1.1, 0.92], [-1.0, 0.72]], [[3.1, 0.1], [3.3, -0.05], [3.2, -0.2], [3.5, -0.3]], [[4.6, 0.6], [4.4, 0.36], [4.7, 0.2], [4.6, 0.04]], [[2.0, -0.5], [2.3, -0.66], [2.2, -0.9]], [[4.4, -0.7], [4.9, -0.84], [4.7, -1.05]]],
    cuts: [[0.42, 0.34, 0.5], [0.58, 0.28, 0.5], [0.74, 0.22, 0.5], [-0.78, -0.44, -0.4], [-0.6, -0.52, -0.4], [2.0, 0.3, 0.3], [2.2, 0.26, 0.3], [4.4, -0.2, 0.5], [4.56, -0.26, 0.5], [-0.1, 0.86, 0.6], [0.1, 0.84, 0.6], [3.0, 0.8, 0.4], [3.24, 0.78, 0.4], [3.0, -0.75, -0.4], [2.76, -0.7, -0.4]],
    dents: [[0.16, 0.56, 0.1], [0.34, -0.16, 0.13], [-1.04, 0.24, 0.12], [-0.4, -0.72, 0.1], [2.9, 0.5, 0.12], [4.0, -0.4, 0.13], [1.0, 0.02, 0.09], [-0.7, 0.86, 0.09]],
    moss: [[0.98, 0.62, 0.27], [3.3, -0.5, 0.28], [-0.5, -1.05, 0.2]]
  };
  const on = (lo, la) => [Math.cos(la) * Math.sin(lo), -Math.sin(la), Math.cos(la) * Math.cos(lo)];
  const M3 = { cracks: [], cuts: MARKS.cuts.map(([lo, la, t]) => [on(lo - 0.1 * t, la + 0.11), on(lo + 0.1 * t, la - 0.11)]), dents: MARKS.dents.map(([lo, la, s]) => [on(lo, la), s]), moss: [] };
  for (const L of MARKS.cracks) for (let i = 0; i < L.length - 1; i++) M3.cracks.push([on(L[i][0], L[i][1]), on(L[i + 1][0], L[i + 1][1])]);
  for (const [lo, la, s] of MARKS.moss) { const q = []; for (let i = 0; i < 9; i++) { const a = -i / 9 * TAU, k = s * (0.8 + 0.4 * hash(i + lo * 9)); q.push(on(lo + Math.cos(a) * k / Math.max(0.4, Math.cos(la)), la + Math.sin(a) * k)); } M3.moss.push([on(lo, la), q, [[-0.42, 0.3, 1.2], [0.05, 0.5, 0.9], [0.36, 0.05, 1.1], [-0.12, -0.2, 0.8]].map(([u, v, k]) => [on(lo + u * s, la + v * s), k])]); }
  const RIM = []; for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, h = hash(i * 7.3 + 2), k = 1 - 0.013 * h - (h > 0.88 ? 0.016 : 0); RIM.push(Math.cos(a) * k, Math.sin(a) * k); }   // a ball worked with a hammer, never a perfect circle
  /** The ball without its marks: light from the upper left, two tones of shade, the bright edge. */
  function bareBall(c, r, lw) {
    const path = (cc) => smooth(cc, RIM.map((q) => q * r), true, 0.8), disc = (dx, dy, k, col) => { c.fillStyle = col; c.beginPath(); c.rect(-r * 1.2, -r * 1.2, r * 2.4, r * 2.4); circ(c, dx * r, dy * r, r * k); c.fill('evenodd'); };
    toon(c, path, STONE, { sh: 0, lw: 0 }); c.save(); c.beginPath(); path(c); c.clip(); disc(-0.17, -0.2, 0.99, tc(STONE_D)); disc(-0.12, -0.15, 1.1, tc(STONE_DD)); c.fillStyle = '#F7F2E2'; c.beginPath(); circ(c, 0, 0, r * 1.2); circ(c, 0.13 * r, 0.16 * r, r); c.fill('evenodd'); c.restore();
    c.beginPath(); path(c); c.strokeStyle = TINK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke();
  }
  /** The marks as they lie now, on a ball round (0, 0): few drawings, many lines. */
  function ballMarks(c, r, roll, yaw, w, plain) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cr = Math.cos(roll), sr = Math.sin(roll), W = r * 0.045, at = (v) => { const y = v[1] * cr + v[2] * sr; return [(v[0] * cy + y * sy) * r, (y * cy - v[0] * sy) * r, v[2] * cr - v[1] * sr]; };
    c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
    for (const [v, s] of M3.dents) { const m = at(v); if (m[2] < 0.14) continue; const a = Math.atan2(m[1], m[0]), rx = Math.max(0.25, m[2]) * s * r; c.moveTo(m[0] + Math.cos(a) * rx, m[1] + Math.sin(a) * rx); c.ellipse(m[0], m[1], rx, s * r, a, 0, TAU); } c.fillStyle = '#CFC5A8'; c.fill();
    const smear = Math.abs(w || 0) > 9 ? clamp((Math.abs(w) - 9) * 0.03, 0.12, 0.6) * Math.sign(w) : 0, near = [], far = [], add = (L, z, a, b) => { (z > 0.55 ? near : far).push(a[0], a[1], b[0], b[1]); };
    for (const [p, q] of M3.cracks) { const a = at(p), b = at(q), z = (a[2] + b[2]) / 2; if (z > 0.07 && Math.min(a[2], b[2]) > -0.02) add(0, z, a, b); }
    const lines = (L, dx, dy) => { c.beginPath(); for (let i = 0; i < L.length; i += 4) { c.moveTo(L[i] + dx, L[i + 1] + dy); c.lineTo(L[i + 2] + dx, L[i + 3] + dy); } c.stroke(); };
    if (!plain) { c.strokeStyle = 'rgba(255,252,238,0.75)'; c.lineWidth = W * 0.7; lines(near, W * 0.6, W * 0.8); }
    for (const [p, q] of M3.cuts) { const a = at(p), b = at(q), z = (a[2] + b[2]) / 2; if (z > 0.12) add(0, z + 0.25, a, b); }
    c.strokeStyle = CRACK; c.lineWidth = W * 1.2; lines(near, 0, 0); c.lineWidth = W * 0.75; lines(far, 0, 0);
    if (smear) {   // a fast ball: every mark drags a stroke behind it
      const c2 = Math.cos(roll - smear), s2 = Math.sin(roll - smear), cm = Math.cos(roll - smear / 2), sm = Math.sin(roll - smear / 2), pt = (v, C, S) => { const y = v[1] * C + v[2] * S; return [(v[0] * cy + y * sy) * r, (y * cy - v[0] * sy) * r, v[2] * C - v[1] * S]; };
      c.beginPath(); for (const L of [M3.dents, M3.cuts]) for (const q of L) { const v = q[0], a = pt(v, cr, sr), m = pt(v, cm, sm), b = pt(v, c2, s2); if (a[2] < 0.1 || b[2] < 0.1) continue; c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0] * 1.02, m[1] * 1.02, b[0], b[1]); } c.strokeStyle = 'rgba(110,102,86,0.5)'; c.lineWidth = W * 1.5; c.stroke();
    }
    for (const [v, rim, dots] of M3.moss) {
      if (at(v)[2] < 0.08) continue; const q = rim.map(at); if (!q.every((e) => e[2] > -0.05)) continue; c.beginPath(); scallop(c, q, 0.34); c.fillStyle = MOSS; c.fill(); c.strokeStyle = '#4C5C36'; c.lineWidth = W * 0.55; c.stroke();
      c.beginPath(); for (const [d, k] of dots) { const e = at(d); c.moveTo(e[0], e[1]); ell(c, e[0], e[1], r * 0.034 * k, r * 0.024 * k, -0.3); } c.fillStyle = '#B8C889'; c.fill();
    }
  }
  function stoneBaked(c, x, y, r, roll, o) { o = o || {}; c.save(); c.translate(x, y); bareBall(c, r, o.lw || 2.6); ballMarks(c, r * 0.985, roll, o.yaw || 0, 0, r < 14); c.restore(); }
  /** The rolling stone. */
  function stoneBall(ctx, x, y, r, roll, o) {
    o = o || {}; if (!(r > 0.5)) return; const b = clamp(K.hob(K.pxScale(ctx) * r / 32), 0.25, 4), lw = Math.round(clamp((o.lw || 2.6) * 32 / r, 1, 6) * 2) / 2;
    const e = K.sprite('toon:stoneball:' + lw + ':' + b + ':n', { x0: -36, y0: -36, w: 72, h: 72 }, b, (c) => K.withToon('n', 2.6, () => { bareBall(c, 32, lw); return null; }));
    K.blit(ctx, e, x, y, r / 32); ctx.save(); ctx.translate(x, y); ballMarks(ctx, r * 0.985 - (o.lw || 2.6) * 0.3, roll, o.yaw || 0, o.w || 0, r * K.pxScale(ctx) < 26);
    if (o.flash > 0.01) { ctx.globalAlpha *= clamp(o.flash, 0, 1) * 0.8; ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); circ(ctx, 0, 0, r * 0.98); ctx.fill(); }
    ctx.restore();
  }
  K.stoneBall = stoneBall; K.stoneBaked = stoneBaked; K.stoneChips = chips;

  // ---- his head -----------------------------------------------------------------------------------------------
  function beard(c, D, P) {
    const a = Math.sin((P.ph || 0) * TAU + 0.8) * 1.2 + (P.wind || -1) * 1.2;
    toon(c, (cc) => { scallop(cc, [[-11.8, -62, 0.3], [-9, -58.6, 0.2], [-7.4, -53.6, 0.1], [0, -56.6, 0.1], [7.4, -53.6, 0.2], [9, -58.6, 0.3], [11.8, -62], [14.2, -56], [13.4, -49.6], [9.6 + a * 0.5, -44], [5 + a, -39.4], [-1 + a, -37.6], [-6.4 + a, -40], [-10.4 + a * 0.5, -44.4], [-13.6, -50], [-14.2, -56.4]], 0.42); }, D.hair, { sh: 2.2 });
    tLine(c, (cc) => { for (const [x, y] of [[-9, -51], [-3.6, -46], [3.4, -45], [9, -50], [0, -41]]) { cc.moveTo(x + 1.8, y - 0.6); cc.quadraticCurveTo(x + 1.6, y + 2.4, x - 1, y + 1.8); cc.quadraticCurveTo(x - 3, y + 0.6, x - 1.2, y - 1.6); } }, dk(D.hair, 0.35), 1.2);
    if (P.mouth === 'open' || P.mouth === 'o' || P.mouth === 'roar') {
      const m = (cc) => { cc.moveTo(-5.4, -55.4); cc.quadraticCurveTo(0, -53.8, 6, -56.2); cc.quadraticCurveTo(6.6, -47.4, 0.6, -46.4); cc.quadraticCurveTo(-5.2, -47, -5.4, -55.4); cc.closePath(); };
      toon(c, m, '#7A1E28', { sh: 0, lw: 0 }); c.save(); c.beginPath(); m(c); c.clip(); c.fillStyle = tc('#E07A6E'); c.beginPath(); ell(c, 0.6, -46.6, 3.6, 2.6, 0); c.fill(); c.fillStyle = tc('#FFFFFF'); c.beginPath(); c.moveTo(-6, -56); c.lineTo(7, -57); c.lineTo(6.4, -52.6); c.quadraticCurveTo(0, -50.8, -5.6, -52.2); c.closePath(); c.fill(); tLine(c, (cc) => { for (const x of [-2.4, 0.4, 3.2]) { cc.moveTo(x, -55); cc.lineTo(x, -51.6); } }, TINK, 0.8); c.restore(); tLine(c, m, TINK, 1.4);
      toon(c, (cc) => K.stache(cc, -56, 8), D.hair, { sh: 0.8, lw: 1.3 }); return;
    }
    toon(c, (cc) => { cc.moveTo(-5, -55.2); cc.quadraticCurveTo(0, -54, 5.6, -56); cc.quadraticCurveTo(5.4, -51, 0.4, -50.6); cc.quadraticCurveTo(-4.6, -50.8, -5, -55.2); cc.closePath(); }, '#FFFFFF', { sh: 0, lw: 1.3 });   // a stubborn grin, teeth on teeth
    tLine(c, (cc) => { cc.moveTo(-4.4, -53); cc.quadraticCurveTo(0, -52, 5, -53.6); for (const x of [-2, 0.6, 3]) { cc.moveTo(x, -54.2); cc.lineTo(x, -51); } }, TINK, 0.8);
    toon(c, (cc) => K.stache(cc, -56, 7.6), D.hair, { sh: 0.8, lw: 1.3 });
  }
  function faceTop(c, D, P) {
    toon(c, (cc) => { cc.moveTo(-1.6, -60); cc.quadraticCurveTo(-3.6, -56.4, 0.2, -56); cc.quadraticCurveTo(4, -56.4, 2, -60); cc.quadraticCurveTo(0.2, -61.4, -1.6, -60); cc.closePath(); }, mix(D.skin, '#C2603E', 0.3), { sh: 0.8, lw: 1.2 });   // the nose of a man who has met many stones
    tLine(c, (cc) => { cc.moveTo(5.8, -72); cc.lineTo(6.6, -70); cc.lineTo(5, -69); cc.lineTo(5.6, -67.2); }, dk(D.skin, 0.36), 1.2);
    toon(c, (cc) => { cc.moveTo(-9.4, -65); cc.quadraticCurveTo(-6, -67.4, -1, -62.8); cc.quadraticCurveTo(-1.4, -61.4, -3, -62); cc.quadraticCurveTo(-6, -63.6, -9, -62.4); cc.closePath(); }, D.hair, { sh: 0, lw: 1.2 });   // brows: one down, one up
    toon(c, (cc) => { cc.moveTo(1.6, -65.6); cc.quadraticCurveTo(5.6, -70.2, 10.2, -66); cc.quadraticCurveTo(10, -64.4, 8.6, -64.8); cc.quadraticCurveTo(5.6, -67, 2.4, -63.8); cc.closePath(); }, D.hair, { sh: 0, lw: 1.2 });
  }
  /** The bent bronze crown on a bald head. */
  function crown(c, x, y, a, s) {
    c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
    toon(c, (cc) => { cc.moveTo(-10.6, 1.4); poly2(cc, [-12.4, -9.4, -7.2, -4.4, -5, -13.4, -1.2, -5.4, 2.4, -13.8, 4.4, -5, 9, -9.6, 15.4, -6.4, 9.8, -3.4, 10.2, 1.4]); cc.quadraticCurveTo(0, 5.4, -10.6, 1.4); cc.closePath(); }, '#D08A34', { sh: 1.8, lw: 1.9 });
    tLine(c, (cc) => { cc.moveTo(-10, -1.6); cc.quadraticCurveTo(0, 2, 9.8, -1.6); }, '#8A5418', 1.3); tLine(c, (cc) => { cc.moveTo(-9.6, -5.4); cc.lineTo(-9, -2.6); cc.moveTo(-4.2, -9); cc.lineTo(-4.6, -5); }, '#FFE2A0', 1.3);
    toon(c, (cc) => { circ(cc, 0.6, 1, 1.7); }, '#5E9A8A', { sh: 0, lw: 1 }); c.restore();
  }
  // ---- his body -----------------------------------------------------------------------------------------------
  function linen(c, g, hw) {
    const q = (u, o) => { const dx = g.hx - g.ex, dy = g.hy - g.ey, l = Math.hypot(dx, dy) || 1; return [g.ex + dx * u - dy / l * o, g.ey + dy * u + dx / l * o]; };
    toon(c, (cc) => { const p = [q(0.5, -hw), q(1.02, -hw * 0.82), q(1.02, hw * 0.82), q(0.5, hw)]; cc.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) cc.lineTo(p[i][0], p[i][1]); cc.closePath(); }, LINEN, { sh: 1.6, lw: 1.8 });
    tLine(c, (cc) => { for (const u of [0.64, 0.8]) { const s = q(u, -4.6), e = q(u + 0.1, 4.6); cc.moveTo(s[0], s[1]); cc.lineTo(e[0], e[1]); } }, celOf(LINEN), 1.3);
  }
  function chest(c, D, P) {
    const skin = D.skin, line = dk(skin, 0.42);
    toon(c, (cc) => { cc.moveTo(-8, -52.6); cc.quadraticCurveTo(-19, -53, -19.4, -45); cc.quadraticCurveTo(-18.6, -38, -14, -30); cc.lineTo(14, -30); cc.quadraticCurveTo(18.6, -38, 19.4, -45); cc.quadraticCurveTo(19, -53, 8, -52.6); cc.closePath(); }, skin, { sh: 3.4, hl: [-11, -47, 3.4, 1.8, -0.3] });   // the widest in the game, one shoulder bare
    tLine(c, (cc) => { cc.moveTo(-15.4, -41.4); cc.quadraticCurveTo(-9, -36.6, -1.4, -40.6); cc.moveTo(-1, -47); cc.lineTo(-1.2, -40); }, line, 1.5);
    skirt(c, D, P);
    toon(c, (cc) => { cc.moveTo(8.4, -53.2); cc.quadraticCurveTo(19.6, -53.6, 19.8, -45); cc.quadraticCurveTo(19, -37, 15.2, -30.4); cc.lineTo(-15.2, -30.4); cc.quadraticCurveTo(-16.6, -33.6, -17.6, -36.4); cc.quadraticCurveTo(-6, -36.4, 1, -43.4); cc.quadraticCurveTo(5, -47.6, 8.4, -53.2); cc.closePath(); }, D.cloth, { sh: 3 });
    tLine(c, (cc) => { cc.moveTo(12.6, -49); cc.quadraticCurveTo(8, -40, -4, -34.4); cc.moveTo(16, -44); cc.quadraticCurveTo(12, -37, 5, -33.4); }, dk(D.cloth, 0.3), 1.5);
    rope(c, D);
  }
  function skirt(c, D, P) {   // the tunic, torn at the edge; its rags swing a beat late
    const a = Math.sin((P.ph || 0) * TAU) * 1.4, w = (P.wind || -1) * -1;
    toon(c, (cc) => { cc.moveTo(-15.6, -33); poly2(cc, [-18.6 - w * 3, -17 + a, -13 - w * 3, -19, -11 - w * 3, -12.6 + a, -5 - w * 3, -17, -1 - w * 3, -11.4, 4 - w * 3, -16, 9 - w * 3, -11.6 - a, 12 - w * 3, -17, 18 - w * 2, -14 - a, 15.6, -33]); cc.closePath(); }, D.cloth2, { sh: 2.6 });
    tLine(c, (cc) => { for (const x of [-8, 0, 8]) { cc.moveTo(x, -29); cc.lineTo(x * 1.2 - w * 2.4, -19); } }, dk(D.cloth2, 0.3), 1.5);
  }
  function rope(c, D) { toon(c, (cc) => cc.roundRect(-16, -34.4, 32, 5.6, 2), D.belt, { sh: 1.2, lw: 1.8 }); tLine(c, (cc) => { for (let x = -13; x < 15; x += 4.4) { cc.moveTo(x, -33); cc.lineTo(x + 2, -30.2); } }, dk(D.belt, 0.35), 1.2); }
  /** From behind: the widest back in the game, bare over one shoulder blade, the tunic slung over the other, the torn cloak on its pin. It also covers the short cape the game gives everybody from behind. */
  function backSide(c, D, P) {
    const f = Math.sin((P.ph || 0) * TAU - 0.9), g = Math.sin((P.ph || 0) * TAU - 1.7), line = dk(D.skin, 0.42);
    toon(c, (cc) => { cc.moveTo(-6, -53.4); cc.quadraticCurveTo(-12, -54, -17, -52); cc.quadraticCurveTo(-21.4, -48, -19.6, -42); cc.quadraticCurveTo(-18, -35, -14.6, -29); cc.lineTo(14.6, -29); cc.quadraticCurveTo(18, -35, 19.6, -42); cc.quadraticCurveTo(21.4, -48, 17, -52); cc.quadraticCurveTo(12, -54, 6, -53.4); cc.quadraticCurveTo(0, -51.4, -6, -53.4); cc.closePath(); }, D.skin, { sh: 3.2, hl: [9, -47, 3.6, 1.8, 0.3] });
    tLine(c, (cc) => { cc.moveTo(0, -49); cc.quadraticCurveTo(-1, -40, 0, -32); cc.moveTo(14.6, -46); cc.quadraticCurveTo(8, -41, 5.4, -47); cc.moveTo(13, -38.4); cc.quadraticCurveTo(9, -36, 5, -37.4); }, line, 1.5);
    toon(c, (cc) => { cc.moveTo(-7, -53.6); cc.quadraticCurveTo(-13, -54.4, -18, -52); cc.quadraticCurveTo(-22, -47, -19.8, -41); cc.quadraticCurveTo(-18, -34, -15, -29); cc.lineTo(15, -29); cc.lineTo(16.6, -33); cc.quadraticCurveTo(2, -34, -7, -53.6); cc.closePath(); }, D.cloth, { sh: 2.8 });
    toon(c, (cc) => { cc.moveTo(-5, -53); cc.quadraticCurveTo(-13, -57, -19, -52); cc.quadraticCurveTo(-24, -44, -25 - f, -32); poly2(cc, [-29 - f * 2, -17 + f, -23.6 - f, -19.6, -23 - f * 2, -9 + g, -17 - g, -14, -13.4 - g * 2, -5.6 + g, -9.6 - g, -13.4, -5 - g * 2, -9.4, -3.4, -18]); cc.quadraticCurveTo(-1.6, -38, -5, -53); cc.closePath(); }, mix(D.cloth, '#7A4A1A', 0.28), { sh: 2.8, hl: [-15, -46, 3, 1.6, -0.3] });
    tLine(c, (cc) => { cc.moveTo(-9, -48); cc.quadraticCurveTo(-13, -32, -14 - g, -18); cc.moveTo(-15.4, -47); cc.quadraticCurveTo(-20, -34, -20.6 - f, -23); }, dk(D.cloth, 0.45), 1.5);
    toon(c, (cc) => circ(cc, -11, -51.4, 2.6), '#D08A34', { sh: 0.6, lw: 1.3 }); rope(c, D);
  }
  const row = {
    skin: SKIN, hair: '#8D8A86', cloth: '#C98A3A', cloth2: '#8C5E22', belt: '#6E6A72', boot: '#6E6A72', eye: '#4A3420', build: 1.36, h: 0.98, dress: 0, key: 'bent_crown', prop: 'small_stone', cuirass: SKIN, box: { x0: -50, y0: -100, w: 100, h: 108 },
    drawKey(c, D, id, layer, front, P) {
      const sw = Math.sin((P.ph || 0) * TAU), hero = P.fly == null, f = hero ? 0.25 : P.fly, sd = P.wind || -1; if (!front) K.actSize(c, D, P);
      if (layer === 'back' && !front) { if (!P.ghost) backSide(c, D, P); return; }
      if (layer === 'back') {   // the torn cloak: pinned on one shoulder, streaming away, its rags late
        if (P.closeup) { stoneBaked(c, 33, -50, 27, 0.5, { lw: 1 }); return; }   // the stare-down: the curve of the stone beside his face
        const x = (v) => sd * v * (hero ? 0.86 : 1), a = sw * 2;   // (as a hero, on the cards, his picture is 80 wide)
        toon(c, (cc) => { cc.moveTo(x(-14), -49); cc.quadraticCurveTo(x(6), -56, x(17), -49); cc.quadraticCurveTo(x(30), -50 - 4 * f, x(33 + 10 * f), -43 - 8 * f + a);
          poly2(cc, [x(29 + 8 * f), -37 - 5 * f + a, x(38 + 9 * f), -31 - 4 * f + a, x(28 + 6 * f), -28 - 2 * f + a, x(34 + 7 * f), -18 + a, x(24 + 3 * f), -20 + a, x(24 + 4 * f), -9 + a, x(15), -15]); cc.quadraticCurveTo(x(2), -18, x(-12), -26); cc.closePath(); }, mix(D.cloth, '#7A4A1A', 0.28), { sh: 3 });
        tLine(c, (cc) => { cc.moveTo(x(16), -44); cc.quadraticCurveTo(x(26), -42, x(32 + 5 * f), -40 - 4 * f + a); cc.moveTo(x(15), -36); cc.quadraticCurveTo(x(24), -32, x(28 + 4 * f), -25 + a); }, dk(D.cloth, 0.45), 1.5); return;
      }
      if (front) { beard(c, D, P); faceTop(c, D, P); if (P.closeup) strain(c, D); crown(c, 1.6, -72.6, P.crownTilt == null ? -0.2 : P.crownTilt, 0.86); return; }
      // the back of a bald head: a wreath of grey hair from ear to ear, the beard to both sides, the crown
      tLine(c, (cc) => { cc.moveTo(-3, -66); cc.quadraticCurveTo(0, -64.6, 3.4, -66.2); cc.moveTo(-3.6, -57.6); cc.quadraticCurveTo(0, -56.4, 3.6, -57.6); }, dk(D.skin, 0.36), 1.2);
      toon(c, (cc) => scallop(cc, [[-11.6, -63.4, 0.3], [-7, -61.6, 0.1], [0, -60.6, 0.1], [7, -61.6, 0.2], [11.6, -63.4], [13, -57.6], [9, -52.6], [3.4, -50.6], [-3.4, -50.6], [-9, -52.6], [-13, -57.6]], 0.36), D.hair, { sh: 1.8 });
      tLine(c, (cc) => { for (const [x, y] of [[-7, -56], [0, -54.6], [7, -56.4]]) { cc.moveTo(x + 1.8, y - 0.6); cc.quadraticCurveTo(x + 1.6, y + 2.4, x - 1, y + 1.8); cc.quadraticCurveTo(x - 3, y + 0.6, x - 1.2, y - 1.6); } }, dk(D.hair, 0.35), 1.2);
      crown(c, 0.6, -72.4, 0.16, 0.86);
    },
    drawTorso(c, D, P, bw, front) { if (front === false) { skirt(c, D, P); return; } chest(c, D, P); },   // from behind: the back itself is drawn after the head (backSide), over the game's cape
    drawProp(c, D, g, front, P) {   // the small stone: under his arm while he runs, on the open hand when he raises it
      const up = g.hy < -52; smallStone(c, up ? g.hx + Math.cos(g.ang) * 4 : g.hx * 0.86, up ? g.hy - 7 : g.hy - 5.4, 9.4, 0.5 + (up ? 0.8 : 0), P);
    },
    overArm(c, D, g, A) {   // arms like trunks, the forearm wrapped in linen
      if (A && A.live) return;   // on the road his arms are drawn below (arms)
      muscle(c, g.sx, g.sy, g.ex, g.ey, g.hx, g.hy, [5.4, 6.2, 4.6, 5.4, 3.9], D.skin); linen(c, g, 5.6);
    },
    overLeg(c, D, L) {   // short thick legs, grey foot cloths tied over the ankle
      muscle(c, L[0], L[1], L[2], L[3], L[4], L[5], [5.6, 6.2, 4.8, 5.4, 3.8], D.skin);
      const x = lerp(L[2], L[4], 0.72), y = lerp(L[3], L[5], 0.72), a = Math.atan2(L[5] - L[3], L[4] - L[2]);
      c.save(); c.translate(x, y); c.rotate(a); toon(c, (cc) => cc.roundRect(-3, -5.2, 7.4, 10.4, 1.4), D.boot, { sh: 1.2, lw: 1.8 }); tLine(c, (cc) => { cc.moveTo(-1.4, -4); cc.lineTo(2.6, 4); }, dk(D.boot, 0.4), 1.2); c.restore();
    }
  };
  function smallStone(c, x, y, r, roll, P) { if (TV.white || TV.shade || TV.ghost) { toon(c, (cc) => circ(cc, x, y, r), STONE, { sh: 2, lw: 2.2 }); return; } stoneBaked(c, x, y, r, roll, { lw: 2.2, yaw: 0.4 }); void P; }
  /** In the close-up: sweat on the brow, a thick vein. */
  function strain(c, D) {
    tLine(c, (cc) => { cc.moveTo(-7.4, -71); cc.lineTo(-6, -69.4); cc.lineTo(-6.8, -68.2); cc.lineTo(-5, -66.6); cc.moveTo(-6, -69.4); cc.lineTo(-4.4, -69.6); }, dk(D.skin, 0.4), 0.7);
    for (const [x, y, s] of [[-9.8, -60.4, 1.1], [8.9, -64.6, 1.3], [3.4, -69.8, 0.9]]) toon(c, (cc) => { cc.moveTo(x, y - s * 1.7); cc.quadraticCurveTo(x + s * 1.1, y, x, y + s * 0.9); cc.quadraticCurveTo(x - s * 1.1, y, x, y - s * 1.7); cc.closePath(); }, '#E4F4F4', { sh: 0, lw: 0.4 });
  }
  K.define('sisyphus', row);

  // ---- hands and shoulders of the live arms, as cached pieces --------------------------------------------------
  const thin = (c, x0, y0, x1, y1, w, col) => { col = tc(col); c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = TINK; c.lineWidth = w + 2.6; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); };
  const wrist = (c) => { toon(c, (cc) => cc.roundRect(-3.4 - 2, -5.2, 5.4, 10.4, 1.8), LINEN, { sh: 1.2, lw: 1.5 }); tLine(c, (cc) => { cc.moveTo(-3.6, -4); cc.lineTo(-1.4, 4); }, celOf(LINEN), 1.2); };
  const hand = (fan) => (c) => { for (let i = 0; i < 4; i++) { const a = (i - 1.5) * fan; thin(c, Math.cos(a) * 3, (i - 1.5) * 2.4, Math.cos(a) * (i === 0 || i === 3 ? 9 : 10.4), (i - 1.5) * 2.5 + Math.sin(a) * 9, 2.7, SKIN); } thin(c, 0, 3, 4.4, 8.4, 3, SKIN); toon(c, (cc) => circ(cc, 1, 0, 5), SKIN, { sh: 1.2, lw: 1.6 }); wrist(c); };
  Object.assign(FT_PIECE, {
    sisy_flat: [{ x0: -9, y0: -13, w: 26, h: 27 }, hand(0.2)], sisy_open: [{ x0: -9, y0: -14, w: 26, h: 28 }, hand(0.34)], sisy_fist: [{ x0: -9, y0: -9, w: 20, h: 18 }, (c) => { toon(c, (cc) => cc.roundRect(-4.4, -5, 9.6, 10, 3.6), SKIN, { sh: 1.4 }); tLine(c, (cc) => { for (const y of [-2.4, 0, 2.4]) { cc.moveTo(2.6, y); cc.lineTo(4.6, y); } }, dk(SKIN, 0.4), 1); wrist(c); }],
    sisy_cap: [{ x0: -10, y0: -10, w: 20, h: 20 }, (c) => { toon(c, (cc) => circ(cc, 0, 0, 6.8), SKIN, { sh: 1.6, lw: 2.2, hl: [-2.4, -3, 2.3, 1.3, -0.5] }); }],
    sisy_rag: [{ x0: -10, y0: -10, w: 26, h: 20 }, (c) => { toon(c, (cc) => { cc.moveTo(-4, 7); cc.quadraticCurveTo(-8.6, 0, -4, -7); cc.quadraticCurveTo(2, -8.2, 7, -6.8); cc.lineTo(12.4, -7); cc.lineTo(9.4, -3.4); cc.lineTo(13.6, -0.8); cc.lineTo(9, 1.6); cc.lineTo(12.2, 5.4); cc.lineTo(6, 6.8); cc.quadraticCurveTo(1, 8, -4, 7); cc.closePath(); }, '#C98A3A', { sh: 1.8 }); tLine(c, (cc) => { cc.moveTo(-2.6, -3); cc.quadraticCurveTo(2, -4, 6.4, -3.2); cc.moveTo(-2, 2); cc.quadraticCurveTo(2, 1.6, 5.4, 2.6); }, dk('#C98A3A', 0.34), 1.4); }]
  });
  const KN = [0, 0, 0, 0, 0, 0];
  /** One live arm of his: side -1 (the bare shoulder, screen left) or 1, the hand on (hx, hy), z how much it comes at us, kind 'flat' | 'open' | 'fist', dir = the way the fingers point (null: with the forearm), up: the elbow lies above the arm. */
  function arm(ctx, N, side, hx, hy, z, kind, dir, up) {
    const b = (N.pose && N.pose.bend) || 0, x0 = side * 15.2, y0 = -46.5 + 27, sx = x0 * Math.cos(b) - y0 * Math.sin(b), sy = x0 * Math.sin(b) + y0 * Math.cos(b) - 27; z = clamp(z, 0, 1);
    const l = lerp(1, 0.66, z), d = Math.hypot(hx - sx, hy - sy), st = clamp(d / (26 * l), 1, 1.45), bend = (up == null ? hy < -58 : !up) ? side : -side, q = K.rigKnee(sx, sy, hx, hy, 14 * l * st, 13 * l * st, bend, KN), g = { ex: q[0], ey: q[1], hx: q[4], hy: q[5] }, k = 1 + 0.2 * z;
    const P = musclePts(sx, sy, g.ex, g.ey, g.hx, g.hy, [5.4, 6.2, 4.7, 5.4 * k, 3.9 * k]), skin = K.ftCol(N, SKIN), dark = K.ftCol(N, '#A8784F'), fill = (col, share, off, grow) => { ctx.beginPath(); K.rigBand(ctx, P, share, off, grow); ctx.fillStyle = col; ctx.fill(); };
    fill(TINK, 1, 0, 2.5); fill(N.far ? skin : dark, 1, 0, 0); if (!N.far) { ctx.save(); ctx.translate(-0.8, -1.1); fill(skin, 0.8, 0, 0); ctx.restore(); }
    const dx = g.hx - g.ex, dy = g.hy - g.ey, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, w = 5.5 * k, pt = (u, o) => [g.ex + dx * u + nx * o, g.ey + dy * u + ny * o], A = pt(0.48, -w), B = pt(0.94, -w * 0.84), C = pt(0.94, w * 0.84), E = pt(0.48, w);   // the linen
    ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); ctx.lineTo(E[0], E[1]); ctx.closePath(); ctx.strokeStyle = TINK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = K.ftCol(N, LINEN); ctx.fill();
    if (!N.far) { ctx.beginPath(); for (const u of [0.6, 0.76]) { const s = pt(u, -w * 0.9), e = pt(u + 0.1, w * 0.9); ctx.moveTo(s[0], s[1]); ctx.lineTo(e[0], e[1]); } ctx.strokeStyle = K.ftCol(N, '#BAB4A4'); ctx.lineWidth = 1.3; ctx.stroke(); }
    if (side < 0) K.ftPut(ctx, N, 'sisy_cap', sx, sy + 0.4, 0, 1); else K.ftPut(ctx, N, 'sisy_rag', sx, sy + 0.4, Math.atan2(g.ey - sy, g.ex - sx), 1);
    const a = dir == null ? Math.atan2(dy, dx) : dir; if (side < 0) K.ftPut(ctx, N, 'sisy_' + kind, g.hx, g.hy, a + Math.PI, k, -1); else K.ftPut(ctx, N, 'sisy_' + kind, g.hx, g.hy, a, k);
  }

  // ==== ON FOOT ================================================================================================
  const RF = 30, ROAD = 260 / (RF * 1.7 * 0.98);   // the stone he pushes, in units of his figure (50 u on the road), and how fast the road turns it, radians a second
  const HOLD = { X: 0, Y: 0, k: 1, t: -9, ride: false }, SHOT = { X: 0, Y: 0, t: -9, near: 0 }, HAND = { X: 0, Y: 0, R: 0, wx: 0, t: -9 }, HR = 19, HY = -98;   // where the stone in his hands and the rolling one are on the canvas: the one becomes the other without a jump
  const toLocal = (ctx, X0, Y0) => { const m = ctx.getTransform(), d = m.a * m.d - m.b * m.c || 1, x = X0 - m.e, y = Y0 - m.f; return [(m.d * x - m.c * y) / d, (m.a * y - m.b * x) / d]; };
  /** HAND: the place where he takes the next stone (canvas px) while his hands are empty: (0, y) of his figure, r its size there. */
  const handAt = (ctx, s, A, y, r) => { if (!ctx.getTransform) return; const m = ctx.getTransform(); HAND.X = m.c * y + m.e; HAND.Y = m.d * y + m.f; HAND.R = r * Math.hypot(m.a, m.b); HAND.wx = num(s.roadX, 0); HAND.t = A.t; };
  /** A leg that digs in: the foot finds the road beside the stone, stays on it while the road pulls it back, then the knee comes up again. side -1 | 1, p: its own phase 0..1, by: how high the body is lifted. */
  function digLeg(side, p, by) {
    p = fract(p); const hx = side * 6, hy = -25, s = p < 0.56, u = s ? p / 0.56 : (p - 0.56) / 0.44, e = ease(u), fx = s ? lerp(side * 5 + 11, side * 5 - 21, u) : lerp(side * 5 - 21, side * 5 + 11, e), fy = (s ? lerp(-5.5, -2.4, u) : lerp(-2.4, -5.5, e) - 10 * Math.sin(u * Math.PI)) - by;
    const q = K.rigKnee(hx, hy, fx, fy, 14, 13.4, -1, []); return [hx, hy, q[0], q[1], q[4], q[5], !s && u < 0.6 ? 0.34 : 0, false, 1.25];
  }
  const legs = (l, r) => ({ '-1': l, 1: r });
  const FACE = { eyes: 'open', mouth: 'smile', lid: 0.4, brow: 0, look: 0.5, wind: -1 };
  FT.sisyphus = {
    live: 1, rest: { hx: 13, hy: -24, ox: 42, oy: -42, q: 0, q2: 0, wr: 0 },
    ride: { legPose: 'none', fly: 0.7, wind: -1, mouth: 'smile', crownTilt: -0.16 },
    figs: {
      run: (k) => { const p = k / 16, by = -1.5 * Math.abs(Math.sin(p * TAU)); return Object.assign({}, FACE, { by, bend: 0.3 + 0.03 * Math.sin(p * TAU * 2), headTilt: -0.2, headDx: 1, headDrop: 0, fly: -0.3 + 0.14 * Math.sin(p * TAU * 2 - 1), crownTilt: -0.24, legPts: legs(digLeg(-1, p, by), digLeg(1, p + 0.5, by)) }); },
      rest: ['cast', 0, Object.assign({}, FACE, { mouth: 'open', bend: 0.05, headTilt: -0.05, fly: -0.3, by: 0, legPose: null, legPts: legs([-6, -25, -11.5, -14, -12, -2.6, 0, false, 1.25], [6, -25, 11, -14.6, 13, -2.6, 0, false, 1.25]) })],
      low: ['strike', 4, Object.assign({}, FACE, { bend: 0.16, headTilt: -0.1, fly: 0, by: 3, mouth: 'smile', legPts: legs([-6, -25, -15, -17, -15, -5.6, 0, false, 1.25], [6, -25, 15, -17, 15, -5.6, 0, false, 1.25]) })],
      lean: ['strike', 5, Object.assign({}, FACE, { bend: 0.1, headTilt: -0.04, fly: 0.2, by: 1, legPts: legs([-6, -25, -13, -17, -17, -3.6, 0, false, 1.25], [6, -25, 12, -16, 9, -3.6, 0, false, 1.25]) })],
      push: ['strike', 5, Object.assign({}, FACE, { bend: 0.02, headTilt: 0.04, headDx: 0, fly: 0.6, mouth: 'open', by: 2, legPts: legs([-6, -25, -14, -16, -23, -4.6, 0.3, false, 1.25], [6, -25, 13, -18, 11, -4.6, 0, false, 1.25]) })],
      scrape: ['strike', 4, Object.assign({}, FACE, { bend: 0.24, headTilt: -0.16, fly: -0.2, by: 1, legPts: legs([-6, -25, -14, -19, -21, -10, 0.34, false, 1.25], [6, -25, 11, -14, 9, -3.6, 0, false, 1.25]) })],
      kick: ['strike', 5, Object.assign({}, FACE, { bend: 0.16, headTilt: -0.1, fly: 0.5, mouth: 'open', by: 0, legPts: legs([-6, -25, -11, -26, -17, -12, 1, true, 1.5], [6, -25, 12, -14, 10, -2.6, 0, false, 1.25]) })]
    },
    moves: {
      // two quick steps back, the shoulder in, one shove: the stone goes ahead of him and stops
      stone_shove: { fig: { w: 'lean', s: 'push', c: 'push', f: 'push' }, slam: 34, fs: 0.26,
        w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), b = Math.sin(clamp((e - 0.2) / 0.5, 0, 1) * Math.PI); return { q: 1, hx: -15 - 5 * b, hy: -44 - 6 * b, ox: 15 + 5 * b, oy: -44 - 6 * b, dy: -3 - 9 * clamp((e - 0.15) / 0.3, 0, 1), tw: 0.02 + 0.05 * e, sq: 1 - 0.05 * e, wf: 2 }; },
        s: { q: 1, q2: 0.35, hx: -14, hy: -40, hz: 0.5, ox: 14, oy: -40, oz: 0.5, tw: 0, dy: 0, sq: 1.04, wf: 1 }, c: { q: 1, q2: 1, hx: -13, hy: -30, hz: 0.9, ox: 13, oy: -30, oz: 0.9, tw: 0, dy: 5, sq: 0.95, wf: 1 }, f: { q: 1, q2: 1, hx: -14, hy: -33, hz: 0.8, ox: 14, oy: -33, oz: 0.8, dy: 4, sq: 0.97, wf: 1 }, r: { q: 1, q2: 0.1, hx: -15, hy: -46, ox: 15, oy: -46, dy: 0, sq: 0.94, wf: 2 } },
      // the heel scrapes back, then the foot sends the gravel low over the road; one hand stays on the stone
      grit_kick: { fig: { w: 'scrape', s: 'kick', c: 'kick', f: 'kick' }, fs: 0.3, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), k = Math.pow(e, 0.6), q = Math.sin(e * TAU * 2); return { hx: -16 - 15 * k - 8 * q, hy: -30 - 25 * k - 10 * q, ox: 43, oy: -40, tw: 0.06 - 0.24 * k - 0.15 * q, dx: 12 * k + 11 * q, dy: 5 * k + 3 * q, sq: 1.02 - 0.16 * k - 0.07 * q }; }   /* he scrapes the road twice, as a bull does */, s: { hx: -26, hy: -54, tw: 0.02 }, c: { hx: -29, hy: -58, ox: 42, oy: -41, tw: -0.1, dx: -3, sq: 1.04 }, f: { hx: -26, hy: -52, tw: -0.07, dx: -2 }, r: { hx: 12, hy: -26, sq: 0.96 } },
      // lets go with both hands and has nothing to hold until it comes back
      there_and_back: { fig: { w: 'lean', s: 'push', c: 'push', f: 'push' }, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { q: 1, hx: -15, hy: -45 + 3 * e, ox: 15, oy: -45 + 3 * e, dy: -7 * e, sq: 1 - 0.07 * e, wf: 1 }; }, s: { q: 1, q2: 0.5, hx: -13, hy: -36, hz: 0.7, ox: 13, oy: -36, oz: 0.7, dy: 2, sq: 1.04, wf: 1 }, c: { q: 1, hx: -13, hy: -34, hz: 0.8, ox: 13, oy: -34, oz: 0.8, wf: 1 }, r: emptyHands }
    },
    put(ctx, N) { this._a = ctx.globalAlpha; ctx.globalAlpha = 0; void N; },   // the game's own arms stay unseen: over() draws his, which are twice as thick and stand on his bent shoulders
    under(ctx, N, D, s, A, v) { if (N.sad) { overHead(ctx, s, A); return; } const S = step(s, A, v); if (N.move === 'sis_scene') { sceneStone(ctx, false); return; } if (S.lack) handAt(ctx, s, A, -19, RF * 1.05); if (S.show && !S.front) drawHeld(ctx, S, s, A); },
    over(ctx, N, D, s, A, v, W, O) {
      if (this._a != null) { ctx.globalAlpha = this._a; this._a = null; }
      if (N.sad) { saddleArms(ctx, N, s, A, v, W, O); return; }
      if (N.move === 'sis_scene') { sceneStone(ctx, true); const B = SCN.both; arm(ctx, N, 1, O[0], O[1], v.oz, B || SCN.st ? 'flat' : 'open', B ? -Math.PI / 2 + 0.3 : SCN.st ? 0.5 : null, B ? O[1] < -58 : null); arm(ctx, N, -1, W[0], W[1], v.hz, B ? 'flat' : 'open', B ? -Math.PI / 2 - 0.3 : null, null); return; }
      const S = A.sis || step(s, A, v); if (S.show && S.front) drawHeld(ctx, S, s, A);
      if (N.move === 'grit_kick') grit(ctx, N, s, A);
      if (S.k > 0.01) {   // running: one flat hand on the stone after the other, each goes up with the stone and finds a new hold
        const p = fract(A.gait), a = Math.sin(p * TAU), b = Math.sin(p * TAU + Math.PI), x = S.x - 31, y = S.y + 29; W[0] = lerp(W[0], 12.5 + x + 1.6 * a, S.k); W[1] = lerp(W[1], -24 + y - 4.5 * a, S.k); O[0] = lerp(O[0], 43 + x + 1.4 * b, S.k); O[1] = lerp(O[1], -42 + y - 4 * b, S.k);
      }
      if (s.scene === 'catchup' && S.away > 0) { const u = ease(clamp(S.away * 3, 0, 1)); W[0] = lerp(W[0], -8, u); W[1] = lerp(W[1], -34, u); O[0] = lerp(O[0], 34, u); O[1] = lerp(O[1], -46, u); }
      if (s.scene === 'mount' && S.away > 0 && A.M !== 'air' && num(s.leap01, 0) <= 0) { const u = ease(clamp(S.away * 2, 0, 1)), q = num(s.sceneT, 0); if (q < 1.36) { const sh = Math.sin(clamp((q - 0.75) / 0.5, 0, 1) * Math.PI); W[0] = lerp(W[0], -30, u); W[1] = lerp(W[1], -40 - 9 * sh, u); O[0] = lerp(O[0], 30, u); O[1] = lerp(O[1], -40 - 9 * sh, u); } }   // it slips away: empty hands, and he shrugs
      const held = S.show && !S.away, grip = held && N.part !== 'r' || (held && S.q > 0.5), knee = N.fig === 'knee', free = N.fig === 'reel' || N.fig === 'reel2' || N.fig === 'knock' || N.fig === 'call' || N.fig === 'up', lh = knee ? 'flat' : free || !held || N.move === 'grit_kick' ? 'open' : 'flat', rh = free && N.fig !== 'reel2' ? 'open' : held ? 'flat' : 'open';
      const beardHand = N.move === 'there_and_back' && !held && S.scratch; void grip;
      arm(ctx, N, 1, O[0], O[1], v.oz, beardHand ? 'fist' : rh, held && !free ? (S.front ? -Math.PI / 2 + 0.5 : 0.3) : null, held && !free && !S.front ? true : beardHand ? false : null);
      arm(ctx, N, -1, W[0], W[1], v.hz, lh, held && lh === 'flat' && !knee ? (S.front ? -Math.PI / 2 - 0.5 : -0.45) : null, null);
      if (S.puff > 0 && S.puff < 1) K.mtDust(ctx, S.x * 0.5, 6, 20, S.puff, 5, 3);
    }
  };
  /** After the throw: his hands are empty. He follows it with both arms, opens them, waits with his weight on one leg, scratches his beard once, holds his hands ready, and is pushed back a step when it comes. */
  function emptyHands(s, A) {
    const T = A.T, art = s.art || {}, b = Math.sin(A.t * 24); if (!num(art.empty, 0) && A.sis && A.sis.was && A.sis.back < 0.42) { const w = Math.sin(clamp(A.sis.back / 0.42, 0, 1) * Math.PI); return { q: 1, q2: 0.42 * w, hx: -15 - 2 * w, hy: -40 + 9 * w, hz: 0.6 * w, ox: 15 + 2 * w, oy: -40 + 9 * w, oz: 0.6 * w, dy: 7 * w, tw: -0.07 * w, sq: 1 - 0.15 * w }; }   // caught: the weight goes into his knees and pushes him back
    if (!num(art.empty, 0)) return T < 0.2 && !(A.sis && A.sis.was) ? { q: 1, hx: -13, hy: -34, hz: 0.7, ox: 13, oy: -34, oz: 0.7, dy: 3 } : { q: 1, hx: -15, hy: -42, ox: 15, oy: -42, dy: -5, sq: 0.94, tw: -0.03 };
    if (T < 0.3) return { hx: -12, hy: -35, hz: 0.9, ox: 12, oy: -35, oz: 0.9, dy: 4, sq: 0.97 };
    if (T < 1.0) return { hx: -31, hy: -47, ox: 31, oy: -50, dx: 1, tw: 0.02, sq: 1.02 };
    if (T < 1.25) return { hx: -23, hy: -27, ox: 24, oy: -28, dx: 3, tw: 0.05, sq: 0.99 };
    if (T < 2.0) return { hx: -21, hy: -26, ox: 6 + 1.6 * b, oy: -44 - 1.2 * b, oz: 0.5, dx: 4, tw: 0.07, sq: 0.98 };   // the beard
    return { hx: -20, hy: -30, hz: 0.5, ox: 20, oy: -30, oz: 0.5, dx: 0, tw: 0, sq: 0.92 };
  }
  /** Moves the stone in his hands on: where it is, whether he has it, how far it has rolled. Once a frame. */
  function step(s, A, v) {
    const S = A.sis || (A.sis = { roll: 0.4, w: -ROAD, k: 1, show: true, front: false, x: 31, y: -29, r: RF, q: 0, lack: false, back: 9, away: 0, puff: 0, scratch: false }), dt = A.dt, art = s.art || {}, spd = num(s.speed, 260) / 260, part = A.part, M = (A.M || '').split(':')[0];
    const none = num(art.empty, 0) > 0; if (none) { S.lack = true; S.was = true; v.q = 1; v.q2 = 0; } else if (S.lack) { S.lack = false; S.back = 0; S.puff = 0.001; const m = SHOT.t > A.t - 0.2 || SHOT.t > 0 ? 1 : 0; S.from = m ? [SHOT.X, SHOT.Y, SHOT.R] : null; } if (M !== 'there_and_back') S.was = false;
    S.back += dt; if (S.puff > 0) S.puff = S.puff < 1 ? S.puff + dt / 0.45 : 0; S.scratch = none && A.T > 1.2 && A.T < 2.05;
    const run = A.M === 'run' ? 1 : 0; S.k += (run - S.k) * (1 - Math.exp(-dt / 0.07)); if (A.first) S.k = run;
    // half health: it slips out of his hands, rolls off up the road, turns, and comes back down as the Great Stone (RIG.great_stone)
    S.away = s.scene === 'mount' ? clamp((num(s.sceneT, 0) - 0.12) / 0.7, 0, 1) : s.scene === 'catchup' ? clamp((2.35 - num(s.sceneT, 9)) / 0.6, 0, 1) : 0;   // catching up: he turns, and it comes rolling down the road into his hands
    const q = clamp(v.q, 0, 1), u = q < 0.5 ? ease(q * 2) : ease(q * 2 - 1), dy = part === 'w' || A.M === 'run' ? -v.dy : 0; S.q = q; S.front = q >= 0.5;
    S.x = q < 0.5 ? lerp(31, 38, u) : lerp(38, 0, u); S.y = q < 0.5 ? lerp(-29, -24, u) : lerp(-24, -19, u); S.r = RF * (1 + 0.05 * q); if (q >= 0.5) S.y += dy * 0.8;
    if (v.q2 > 0.001) { S.y += 24 * v.q2; S.r *= 1 + 0.17 * v.q2; }
    const still = A.M === 'broken' || s.duelPose === 'broken', w = still ? 0 : S.away > 0 ? (s.scene === 'mount' ? -9 : 9) : part === 'c' || (part === 'f' && M === 'stone_shove') ? 9 : part === 's' ? 5 : part === 'r' ? -ROAD * 0.75 : -ROAD * spd; S.w += (w - S.w) * (1 - Math.exp(-dt / 0.05)); S.roll += S.w * dt;
    S.show = !none; return S;
  }
  function drawHeld(ctx, S, s, A) {
    let x = S.x, y = S.y, r = S.r; const h = Math.max(0, 1 - S.back / 0.16);
    if (S.away > 0) { const u = S.away; const k = 1 / (1 + 7 * u * u * (1.4 - 0.4 * u)); r = RF * k; x = 31 * k + 25 * (1 - k); y = -58 * (1 - k) - r; if (u >= 1) return; }
    else if (h > 0 && S.from && ctx.getTransform) { const q = toLocal(ctx, S.from[0], S.from[1]); if (Math.hypot(q[0] - x, q[1] - y) < 120) { x = lerp(x, q[0], h); y = lerp(y, q[1], h); const m = ctx.getTransform(); r = lerp(r, num(S.from[2], 0) / (Math.hypot(m.a, m.b) || 1) || r, h); } }
    ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, x, y + r - 1, r * 0.8, r * 0.17, 0); ctx.fill();
    if (S.front && (A.part === 'c' || A.part === 's')) wake(ctx, x, y, r, clamp(1 - num(A.since, 0) / 0.13, 0, 1));
    stoneBall(ctx, x, y, r, S.roll, { yaw: S.front ? 0.06 : 0.3 * (1 - S.q * 2), lw: 2.6, w: S.w, flash: 0 });
    if (ctx.getTransform) { const m = ctx.getTransform(); HOLD.X = m.a * x + m.c * y + m.e; HOLD.Y = m.b * x + m.d * y + m.f; HOLD.R = r * Math.hypot(m.a, m.b); HOLD.t = A.t; HOLD.ride = false; }
    if (S.k > 0.5 && !s.reduced) for (let i = 0; i < 2; i++) { const u = fract(A.t * 1.7 + i * 0.5); puff(ctx, x + (i ? 1 : -0.6) * (10 + 16 * u), y + r - 1 - 3 * u, 5.4 * Math.sin(Math.PI * Math.min(1, 0.25 + u * 0.75)), i + Math.floor(A.t * 1.7 + i * 0.5), u, DUST); }
  }
  /** The blow in one picture: behind the stone, the way it has just come, in torn streaks. */
  function wake(ctx, x, y, r, u) {
    if (!(u > 0)) return; ctx.fillStyle = 'rgba(230,222,198,0.55)'; ctx.beginPath(); ctx.moveTo(x - r * 0.96, y); ctx.quadraticCurveTo(x - r * 0.8, y - r * (0.9 + 0.85 * u), x - r * 0.5, y - r * (1 + u)); ctx.lineTo(x - r * 0.2, y - r * (1 + 0.46 * u)); ctx.lineTo(x + r * 0.1, y - r * (1 + 1.1 * u)); ctx.lineTo(x + r * 0.36, y - r * (1 + 0.4 * u));
    ctx.lineTo(x + r * 0.62, y - r * (1 + 0.8 * u)); ctx.quadraticCurveTo(x + r * 0.86, y - r * 0.8, x + r * 0.96, y); ctx.closePath(); ctx.fill();
  }
  /** The gravel of the kick: dust while the heel scrapes, then a fan of stones that hops low over the road towards us. */
  function grit(ctx, N, s, A) {
    if (N.part === 'w') { const u = fract(A.t * 2.6), e = clamp(num(s.telegraph, 0), 0, 1); if (e > 0.2) puff(ctx, -23 - 5 * u, -3 - 3 * u, 6 * Math.sin(Math.PI * Math.min(1, 0.3 + 0.7 * u)), 3, u, DUST); return; }
    gravel(ctx, -16, -6, num(A.since, 9) / 0.4, 7, 34, 18, 0.9);   // only what leaves his foot; the stones on the road are gritFan's
  }
  function gravel(ctx, x, y, u, n, w, len, k) {   // from (x, y): n stones that fly out low, w to each side, len towards us, bounce once and lie down one after the other
    if (!(u >= 0) || u >= 1) return; const L = [], M = [];
    for (let i = 0; i < n; i++) {
      const q = hash(i * 3.1 + 5), f = hash(i * 9.7 + 2), a = ((i + q) / n * 2 - 1), T = clamp(u * (0.95 + 0.7 * f), 0, 1), e = 1 - Math.pow(1 - T, 2.2), far = 0.45 + 0.75 * f, d = len * e * far * (1.05 - 0.45 * a * a); if (T >= 1) continue;
      const hop = T < 0.5 ? Math.sin(T * 2 * Math.PI) * (10 + 22 * q) : Math.sin((T - 0.5) * 2 * Math.PI) * 6 * q, s = k * (1.8 + 5 * q * hash(i * 1.7)) * (T > 0.86 ? (1 - T) / 0.14 : 1); (i % 4 ? L : M).push([x + a * w * e * (0.7 + 0.5 * f), y + d - hop, s, T * 11 * (i % 2 ? 1 : -1) * (1 - T * 0.4) + i]);
    }
    for (let i = 0; i < 6; i++) { const a = i / 5 * 2 - 1, q = clamp(u * (1.35 + 0.3 * hash(i)) - 0.05 * i, 0, 1); puff(ctx, x + a * w * 0.85 * ease(q), y + len * 0.55 * ease(q) * (1 - 0.4 * a * a) - 6 * q, 10 * k * (0.8 + 0.5 * hash(i * 2.2)) * Math.sin(Math.PI * Math.min(1, 0.25 + q * 0.75)), i, q, DUST); }
    chips(ctx, L, STONE_D, 1.8); chips(ctx, M, '#8F8AA8', 1.8);
  }

  // ==== IN THE SADDLE: he runs on top of the Great Stone =======================================================
  /** There and Back up there: the stone over his head. It leaps out of the road beside the Great Stone, he catches it, holds it up and hurls it; the one that comes back he catches as well and drops behind him. A.gs: up 0..1 its flight to his hands, got 1 = held, 2 = caught again. */
  function overHead(ctx, s, A) {
    handAt(ctx, s, A, HY, HR); const S = A.gs; if (!S || !S.got) return; S.dip = num(S.dip, 0) * Math.exp(-A.dt * 11); stoneBall(ctx, 0, HY + S.dip, HR, num(S.sr, 0), { yaw: 0.2, lw: 2.6, w: 0 });
    if (ctx.getTransform) { const m = ctx.getTransform(); HOLD.X = m.c * (HY + S.dip) + m.e; HOLD.Y = m.d * (HY + S.dip) + m.f; HOLD.R = HR * Math.hypot(m.a, m.b); HOLD.t = A.t; HOLD.ride = true; }
  }
  /** The stones of There and Back round the Great Stone, once a frame; n: how many of his are on the road. Drawn before the Great Stone: they fly up and fall behind it. */
  function stones(ctx, s, A, S, n, cx, ground, r, k) {
    const tb = (A.M || '').indexOf('there_and_back') === 0, dt = A.dt, back = n < num(S.stones, 0), out = n > num(S.stones, 0); S.stones = n; S.burst += dt;
    if (!tb) { S.thr = 0; if (S.up != null || S.got) { S.toss = S.got ? 0 : 9; S.got = 0; S.up = null; } }
    if (out) { S.thr = num(S.thr, 0) + 1; S.got = 0; S.up = null; if (S.thr === 1 && n === 1) { S.up = 0; S.side = 1; } }
    if (tb && A.part === 'w' && !num(S.thr, 0) && S.up == null && !S.got && num(s.telegraph, 0) >= 0.32) { S.up = 0; S.side = -1; }
    if (S.up != null) { if (S.up === 0) { S.burst = 0; S.bx = S.side * r * 1.02; } S.up += dt / (S.side < 0 ? 0.27 : 0.2); if (S.up >= 1) { S.up = null; S.got = 1; S.gotT = 0; S.dip = 7; } }
    if (back) { if (tb && SHOT.near > 0.6 && Math.abs(SHOT.c - A.t) < 0.2) { S.got = 2; S.gotT = 0; S.dip = 12; } else if (s.mounted !== false) { S.burst = 0; S.bx = n ? 27 : -27; } }
    if (S.got) { S.gotT += dt; S.sr = num(S.sr, 0) + 0.8 * dt; if (S.got === 2 && S.gotT > 0.34) { S.got = 0; S.toss = 0; } } S.toss = num(S.toss, 9) + dt / 0.42; if (!ctx.getTransform || HAND.t < A.t - 0.3) return;
    const h = toLocal(ctx, HAND.X, HAND.Y), z = Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1, R1 = HAND.R / z;
    if (S.up != null) { const u = S.up, e = 1 - (1 - u) * (1 - u); S.sr = u * 5 * S.side; stoneBall(ctx, lerp(cx + S.side * r * 1.02, h[0], u * u * (3 - 2 * u)), lerp(ground - 6 * k, h[1], e) - 30 * k * Math.sin(u * Math.PI) * u, R1 * (0.86 + 0.14 * u), S.sr, { yaw: 0.2, lw: 2.6, w: 0 }); }
    if (S.toss < 1) { const u = S.toss; stoneBall(ctx, h[0] + 20 * k * u, h[1] - 26 * k * Math.sin(Math.min(1, u * 1.6) * Math.PI) * (u < 0.625 ? 1 : 0) + (u > 0.4 ? (ground - h[1] - 20 * k) * Math.pow((u - 0.4) / 0.6, 2) : 0), R1 * (1 - 0.3 * u), num(S.sr, 0) - 6 * u, { yaw: 0.2, lw: 2.6, w: 0 }); if (u > 0.9) S.bx = 24; }
  }
  /** Both hands up under a stone: waiting for it or holding it. */
  const HOLDUP = { hx: -17, hy: -86, ox: 17, oy: -86, sq: 0.97, tw: 0 };
  /** His arms up there: wide open, never quite in balance. */
  function saddleArms(ctx, N, s, A, v, W, O) {
    const S = A.gs || {}, w = num(S.wob, 0), b = A.M === 'broken'; const free = !N.part && !b && A.M !== 'roar' && s.duelPose !== 'hit' && s.duelPose !== 'clash' ? 1 : 0; S.arms = S.arms == null ? free : S.arms + (free - S.arms) * (1 - Math.exp(-A.dt / 0.08));
    if (S.arms > 0.01) { const p = num(S.gait, 0) * TAU, u = S.arms; W[0] = lerp(W[0], -31 + 2 * Math.cos(p), u); W[1] = lerp(W[1], -54 + 5 * Math.sin(p) + 16 * w, u); O[0] = lerp(O[0], 31 - 2 * Math.cos(p), u); O[1] = lerp(O[1], -56 - 5 * Math.sin(p) - 18 * w, u); }
    arm(ctx, N, 1, O[0], O[1], v.oz, b ? 'flat' : 'open', b ? 1.9 : null, null); arm(ctx, N, -1, W[0], W[1], v.hz, b ? 'flat' : 'open', b ? 1.3 : null, null);
  }
  SDM.sisyphus = {
    hill_drop: { as: 'hill_drop', w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return e < 0.5 ? { hx: -22, hy: -28, ox: 22, oy: -28, sq: 0.9 } : { hx: -30, hy: -74, ox: 30, oy: -74, sq: 1.08 }; }, s: { hx: -31, hy: -78, ox: 31, oy: -78, sq: 1.1 }, c: { hx: -28, hy: -26, ox: 28, oy: -26, sq: 0.84, dy: 4 }, f: { hx: -32, hy: -44, ox: 32, oy: -44, sq: 0.94 }, r: { hx: -29, hy: -40, ox: 29, oy: -42, sq: 0.96 } },
    barrel_run: { as: 'barrel_run', w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1), a = A.t * (10 + 8 * e); return { hx: -29 + 3 * Math.cos(a), hy: -46 + 8 * Math.sin(a), ox: 29 + 3 * Math.cos(a), oy: -46 - 8 * Math.sin(a), tw: -0.1 * e, sq: 0.95 }; }, s: { hx: -27, hy: -66, ox: 27, oy: -66, tw: 0.05 }, c: (s, A) => { const a = A.t * 30; return { hx: -29 + 4 * Math.cos(a), hy: -52 + 15 * Math.sin(a), ox: 29 + 4 * Math.cos(a), oy: -52 - 15 * Math.sin(a), tw: 0.08, sq: 1.02 }; }, f: (s, A) => { const a = A.t * 24; return { hx: -30 + 3 * Math.cos(a), hy: -50 + 12 * Math.sin(a), ox: 30, oy: -50 - 12 * Math.sin(a), tw: 0.05 }; }, r: { hx: -25, hy: -32, ox: 25, oy: -33, sq: 0.94 } },
    grit_kick: { as: 'grit_kick', w: (s, A) => { const a = A.t * 20; return { hx: -30, hy: -52 + 9 * Math.sin(a), ox: 30, oy: -52 - 9 * Math.sin(a), tw: -0.05 }; }, c: { hx: -31, hy: -66, ox: 31, oy: -62, tw: 0.08, sq: 1.04 }, f: { hx: -31, hy: -58, ox: 31, oy: -58, tw: 0.05 }, r: { hx: -28, hy: -42, ox: 28, oy: -43, sq: 0.97 } },
    there_and_back: { as: 'there_and_back',
      w: (s, A) => { const S = A.gs || {}, e = clamp(num(s.telegraph, 0), 0, 0.999), u = fract(e * 3), h = Math.sin(u * Math.PI); if (S.got || S.up != null || S.thr) return Object.assign({}, HOLDUP, { sq: S.got ? 0.95 - 0.012 * num(S.dip, 0) : 1.04, tw: S.got ? 0.03 * Math.sin(A.t * 34) - 0.05 * e : 0.06 * num(S.side, 1), hy: -86 + 0.8 * num(S.dip, 0), oy: -86 + 0.8 * num(S.dip, 0) }); return { hx: -27 - 3 * h, hy: -34 - 14 * h, ox: 27 + 3 * h, oy: -34 - 14 * h, sq: 0.92 + 0.1 * h }; },
      c: (s, A) => { const S = A.gs || {}; return S.up != null && S.up > 0.35 || S.got ? HOLDUP : { hx: -16, hy: -44, hz: 0.9, ox: 16, oy: -44, oz: 0.9, sq: 0.84, tw: 0.04 }; },   // hurled: both arms come down after it
      r: (s, A) => { const S = A.gs || {}; if (S.got === 2) return Object.assign({}, HOLDUP, { sq: 0.95 - 0.02 * num(S.dip, 0), hy: -86 + 0.8 * num(S.dip, 0), oy: -86 + 0.8 * num(S.dip, 0) }); if (num(S.toss, 9) < 0.8) return { hx: -20, hy: -84, ox: 24, oy: -80, tw: 0.1, sq: 1.05 }; if (SHOT.near > 0.12 && Math.abs(SHOT.c - A.t) < 0.1) return Object.assign({}, HOLDUP, { sq: 1.03 });   // it is almost there: hands up
        return num(s.art && s.art.empty, 0) ? A.T < 0.3 ? { hx: -20, hy: -36, ox: 20, oy: -36, sq: 0.9 } : A.T < 1.1 ? { hx: -29, hy: -48, ox: 13, oy: -66, oz: 0.5, tw: 0.05 } : { hx: -30, hy: -50 + 3 * Math.sin(A.t * 7), ox: 30, oy: -52 - 3 * Math.sin(A.t * 7) } : { hx: -31, hy: -66, ox: 31, oy: -62, tw: -0.08, sq: 1.03 }; } }   // a hand over his eyes: where are they?
  };
  MOUNTS.great_stone = { r() { /* RIG draws it */ }, box: { x0: -80, y0: -190, w: 160, h: 205 }, rate: 2, size: 190, fate: 'flee', body: [0, -42, 42, 42] }; K.MOUNT_OF.sisyphus = 'great_stone';
  const GR = 42, SPIN = 260 / GR, KR = 1.03;   // the Great Stone, the turning the road gives it, how large he is on top: the stone is as high as he is, as in the approved picture
  /** On a short screen the two of them are a little smaller, or his head would run behind the plate with his name. */
  const fit = () => { const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null; return f && f.W > 0 && f.H > f.W ? clamp(lerp(0.84, 1, (f.H / f.W - 1.7) / 0.44), 0.84, 1) : 1; };
  RIG.great_stone = {
    h: 100, get seat() { return [0, (-GR * 2 - 24) * fit()]; }, tau: { spin: 0.07, yaw: 0.12, gap: 0.05 }, mode: K.mtMode, rider: K.mtRider, rear: false, hers: {}, kin: {},
    pieces: {
      foot: { box: { x0: -13, y0: -11, w: 27, h: 20 }, draw(c) { toon(c, (q) => ell(q, 0.6, 2.6, 8.4, 5.2, 0), '#6E6A72', { sh: 1.4, lw: 2.6 }); toon(c, (q) => q.roundRect(-5.4, -7, 10.8, 7.4, 1.6), '#6E6A72', { sh: 1.2, lw: 2 }); tLine(c, (q) => { q.moveTo(-4, -5.4); q.lineTo(4, -2); }, dk('#6E6A72', 0.4), 1.3); } },
      slab: { box: { x0: -17, y0: -10, w: 34, h: 20 }, draw(c) { toon(c, (q) => poly(q, [-14, -5, 12, -6.4, 14.4, 3.8, -11, 6]), '#9A95B4', { sh: 3, lw: 2.6 }); } },
      hole: { box: { x0: -80, y0: -16, w: 160, h: 32 }, draw(c) { toon(c, (q) => poly(q, [-72, -2, -44, -11, -20, -7, 14, -12, 48, -9, 74, -1, 50, 8, 18, 6, -8, 13, -36, 7, -58, 9]), '#4A3F62', { sh: 0, lw: 2.8 }); } }
    },
    // spin: how fast it turns, 1 = with the road (its front goes up: it rolls away from us, uphill), below 0 = it comes at us; gap: he has left it; crouch: he sinks into his knees; kick: he is run off his feet
    rest: K.mtRest({ step: 1, spin: 1, gap: 0, crouch: 0, yaw: 0, kick: 0 }),
    moves: {
      // he and the stone gather, hop, and come down with everything
      hill_drop: { fs: 0.3, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), u = clamp((e - 0.5) / 0.54, 0, 1); return u > 0 ? { by: -58 * num(s.jumpK, 1) * 4 * u * (1 - u), spin: 0.4, sy: 1.05, sx: 0.97, gap: 4 + 9 * u, crouch: 3 } : { by: 5, sy: 0.93, sx: 1.05, crouch: 9, spin: 0.6, bx: 1.4 * Math.sin(s.t * 46) * e }; }, s: { by: -6, sy: 1.04, sx: 0.98, gap: 12, spin: 0 }, c: { by: 7, sy: 0.84, sx: 1.12, gap: 0, crouch: 12, spin: 0 }, f: { by: 2, sy: 0.97, sx: 1.02, crouch: 6, spin: 0.2 }, r: { spin: 0.8, crouch: 3 } },
      // it runs back up the road with him, stops, and comes: five times as fast
      barrel_run: { fs: 0.24, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return e < 0.62 ? { bz: -92 * ease(e / 0.62), spin: 2.3, by: -1 } : { bz: -92, spin: e < 0.85 ? 0.1 : -1.4, by: 2, sy: 0.96, sx: 1.03, crouch: 6, bx: 1.6 * Math.sin(s.t * 50) }; }, s: { bz: -20, spin: -4.4, sy: 1.06, sx: 0.96, kick: 1 }, c: { bz: 34, spin: -5, sy: 1.03, sx: 0.98, by: 2, kick: 1 }, f: { bz: 26, spin: -3, kick: 0.8 }, r: { bz: 0, spin: 1.5, crouch: 4 } },
      // it spins on the spot and throws the gravel of the road at us
      grit_kick: { fs: 0.3, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { spin: 1 + 3.4 * e, bz: -20 * e, by: 1.5 * Math.sin(s.t * 60) * e, crouch: 4, kick: 0.6 * e }; }, s: { spin: 5.4, bz: -10, kick: 1 }, c: { spin: 5, bz: 8, by: 3, sy: 0.96, sx: 1.03, kick: 1 }, f: { spin: 3, bz: 4, kick: 0.6 }, r: { spin: 0.9, crouch: 3 } },
      // three hops, higher each time: the third breaks two boulders out of the road
      there_and_back: { w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 0.999) * 3, u = fract(e), h = Math.sin(u * Math.PI); return { by: -(9 + 13 * Math.floor(e)) * h + 3 * (1 - h), sy: 1 - 0.07 * (1 - h), sx: 1 + 0.05 * (1 - h), gap: 5 * h, spin: 0.6, crouch: 6 * (1 - h) }; }, s: { by: 0, sy: 0.9, sx: 1.07, crouch: 9, spin: 0.2 }, c: { by: 3, sy: 0.9, sx: 1.08, crouch: 8, spin: 0.2 }, r: (s, A) => (A.T < 0.16 ? { by: 5, sy: 0.87, sx: 1.1, crouch: 10, spin: 0.2 } : { spin: 0.9, crouch: 2 }) },
      rider: { w: { crouch: 4 }, c: { by: 2 }, r: {} }
    },
    aim(s, A, Q) {
      if (K.mtAim(this, s, A, Q)) { /* its table says it */ } else if (A.M === 'broken') Object.assign(Q, { spin: 0, crouch: 0, bx: 2.4 * Math.sin(A.t * 2.6) * A.slow }); else if (A.M === 'freed') Object.assign(Q, { spin: 2.6 }); else if (A.M === 'roar') Object.assign(Q, { spin: 0.9, by: -7 * Math.abs(Math.sin(A.t * 7)), crouch: 2 });
      const u = s.come01; if (u != null) { Q.spin = lerp(-3.4, 0, ease(clamp((u - 0.62) / 0.36, 0, 1))); A.brk = clamp((u - 0.68) / 0.3, 0, 1); }   // half health: it comes back down the hill, to him
      const up = s.scene === 'mount' ? clamp(num(s.form01, 1), 0, 1) : 1; if (u == null && up < 1) Q.spin = 0; if (up < 0.86) A.sat = 0; else if (num(A.sat, 9) < 0.6) { A.sat = num(A.sat, 0) + A.dt; Q.crouch += 12 * Math.exp(-A.sat * 8); Q.sy -= 0.05 * Math.exp(-A.sat * 9); }
      Q.spin *= A.M === 'broken' ? 0 : clamp(num(s.speed, 260) / 260, 0.6, 1.3); const z = A.lazy; if (z != null && z < 1) for (const k of ['by', 'bz', 'sy', 'sx']) if (A.v[k] != null) Q[k] = lerp(A.v[k], Q[k], z); A.lazy = null;
    },
    draw(ctx, id, s, A, R, o) {
      const F = fit(); if (F < 1) ctx.scale(F, F); const v = A.v, S = A.gs || (A.gs = { roll: 0.5, gait: 0, n: 0, wob: 0, burst: 9, stones: 0 }), sl = A.slow, w = -v.spin * SPIN, M = A.M || ''; S.roll += w * A.dt;
      { const d = clamp(-w * A.dt / 2.4, -0.13, 0.13), g = S.gait + d; if (Math.floor(g) !== Math.floor(S.gait)) S.n++; S.gait = g; }   // a step is 1.2 radians of the ball: his feet stand still on it
      // every fourth stride he nearly loses it
      const four = fract((Math.floor(S.gait) % 4 + fract(S.gait)) / 4), wt = M === '' && four > 0.74 ? Math.sin((four - 0.74) / 0.26 * TAU) * (1 - (four - 0.74) / 0.52) : 0; S.wob += (wt * sl - S.wob) * (1 - Math.exp(-A.dt / 0.05)); if (A.M !== null && A.M !== undefined) S.wob *= 0.9;
      const P = K.mtS([v.bx + 5 * S.wob + A.hitK * 4 * A.hitS, -GR * v.sy, v.bz]), k = P[2], r = GR * k, cx = P[0], cy = P[1] + v.by * k, low = clamp(1 + v.by / 60, 0, 1), ground = cy + r * v.sy - v.by * k;
      if (s.dim && SCN.t > A.t - 0.3) { K.rigOut(s, 0.2, 0).span01 = 0; return; }   // his betrayal: he has taken the stone along (sceneSisyphus)
      if (ctx.getTransform) { const m = ctx.getTransform(); RIDE.X = m.a * cx + m.c * cy + m.e; RIDE.Y = m.b * cx + m.d * cy + m.f; RIDE.R = r * Math.hypot(m.a, m.b); RIDE.t = A.t; RIDE.roll = S.roll; }
      stones(ctx, s, A, S, num(s.art && s.art.stones, 0), cx, ground, r, k);
      if (o.gone > 0) S.wob = 0;
      // the road breaks under it
      ctx.save(); ctx.translate(cx, ground); ctx.scale(k * (0.7 + 0.3 * low), k * 0.8); K.rigPut(ctx, R, 'hole', 0, 0, 0, 0.58 * (0.5 + 0.5 * low)); ctx.restore();
      if (!R.far) for (let i = 0; i < 4; i++) { const g = fract(-S.roll / 2.4 + i * 0.25), sd = i % 2 ? 1 : -1, u = v.spin >= 0 ? g : 1 - g, h = Math.sin(clamp(u * 1.6, 0, 1) * Math.PI), q = 0.55 + 0.5 * hash(i * 3.3); K.rigPut(ctx, R, 'slab', cx + sd * (25 + 24 * u + 6 * (i >> 1)) * k, ground - 3 + 15 * u - 5 * h * low, sd * (0.15 + 0.7 * h * low), q * k * (u > 0.8 ? (1 - u) * 5 : 1), null); }   // slabs tip up beside it, fall back and stay behind
      const dust = clamp(0.55 + 0.25 * Math.abs(v.spin), 0, 1.4) * low, rate = 1.15 + 0.16 * Math.abs(v.spin); if (dust > 0.1 && o.gone <= 0.9) for (let i = 0; i < 6; i++) { const u = fract(A.t * rate + i * 0.167), sd = i % 2 ? 1 : -1, j = i >> 1, h = hash(i * 2.7 + Math.floor(A.t * rate + i * 0.167)); puff(ctx, cx + sd * (r * 0.62 + (18 + 44 * u + 10 * h) * k), ground + (3 - 13 * u * (0.6 + h) + 3 * j), (9 + 9 * h) * k * dust * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * u)), i * 3 + j, u, DUST); }
      if (M === 'barrel_run:active' && A.part !== 'f') wake(ctx, cx, cy, r, clamp(1 - num(A.since, 0) / 0.16, 0, 1) * 0.7);
      stoneBall(ctx, cx, cy, r, S.roll, { yaw: clamp(v.lean * 0.7 * -Math.sign(v.spin || 1), -0.7, 0.7) * 0.6 + 0.12, lw: 3.2, w, flash: R.flash });
      if (M.indexOf('grit_kick') === 0 && A.part && A.part !== 'w') gravel(ctx, cx, ground - 3, num(A.since, 9) / 0.4, 8, 50, 24, 1.2);
      if (o.rider) man(ctx, id, s, A, R, S, cx, cy, r, v, k);
      // what it does to the road when it comes down, and when a boulder of his runs home against it
      const slam = (/^hill_drop/.test(M) && (A.part === 'c' || A.part === 'f' || A.part === 'r')) || (/^there_and_back:(active|recover)/.test(M) && A.part !== 'w'), T = /^there/.test(M) ? (M.indexOf('recover') > 0 ? A.T : 9) : num(A.since, 9);
      if (slam && T < 0.6) { const big = /^hill/.test(M) ? 1.3 : 0.85; K.mtDust(ctx, cx, ground + 3, 70 * big, T / 0.6, 10, 5); shards(ctx, cx, ground, T / 0.55, 11, 74 * big, 44 * big); }
      if (S.burst < 0.6) { shards(ctx, cx + S.bx, ground + 2, S.burst / 0.6, 12, 40, 42); K.mtDust(ctx, cx + S.bx, ground + 4, 34, S.burst / 0.55, 6, 2); }
      if (M === 'freed' && o.gone < 0.4) K.mtDust(ctx, cx, ground, 40, o.gone * 2.5, 6, 2);
      K.mtScene(ctx, s, A, 42); K.rigOut(s, 0.62, 0);
    }
  };
  /** Stones thrown up out of the road: n of them, w to both sides, h high. */
  function shards(ctx, x, y, u, n, w, h) {
    if (!(u >= 0) || u >= 1) return; const L = [], M = []; for (let i = 0; i < n * 1.1; i++) {
      const q = hash(i * 2.3 + n), f = hash(i * 7.7 + 3), a = (i % 2 ? 1 : -1) * (0.25 + 0.95 * q), T = u * (0.85 + 0.75 * f); if (T >= 1) continue;   // each on its own way: some fly far and low, some straight up, and they land one after the other
      const e = 1 - Math.pow(1 - T, 1.7), s = (2.6 + 5.4 * hash(i * 5.1 + 1) * hash(i * 1.9 + 2)) * (T > 0.85 ? (1 - T) / 0.15 : Math.min(1, 0.5 + T * 6)); (i % 3 ? L : M).push([x + a * w * e, y + 9 * T * q - h * (0.35 + 1.15 * f) * 4 * T * (1 - T), s, u * 9 * (i % 2 ? 1 : -1) + i * 1.7]);
    } chips(ctx, L, '#9A95B4', 1.9); chips(ctx, M, STONE_D, 1.9);
  }
  /** The man on top: legs that run on the ball (the foot that carries him goes back with it), his body over them. */
  function man(ctx, id, s, A, R, S, cx, cy, r, v, k) {
    const down = A.M === 'broken', sy = v.sy, kk = lerp(1, KR, ease(clamp(num(A.sat, 9) / 0.22, 0, 1))) * k, g = S.gait, amp = clamp(0.35 + 0.65 * Math.abs(v.spin), 0.35, 1.15), H = [], top = cy - r * sy - v.gap * k, hipUp = (down ? 5 : 24 - v.crouch * 0.9 + 1.7 * Math.abs(Math.sin(g * TAU))) * kk;
    const hx = cx + (4 * S.wob + 2.5 * v.lean) * k, hy = top - hipUp, St = A.st || (A.st = { x: hx, y: hy }); if (A.first) { St.x = hx; St.y = hy; } const e = 1 - Math.exp(-A.dt / 0.035); St.x += (hx - St.x) * e; St.y += (hy - St.y) * e; const X0 = St.x, Y0 = clamp(St.y, hy - 9, hy + 9);
    for (const sd of [-1, 1]) {
      const p = fract(g + (sd > 0 ? 0.5 : 0)); let th, lift = 0; if (down) { th = 0.98; } else if (p < 0.42) th = lerp(0.5, -0.5, p / 0.42); else { const u = (p - 0.42) / 0.58; th = lerp(-0.5, 0.5, ease(u)); lift = 13 * Math.sin(u * Math.PI) * amp; } th *= down ? 1 : amp;
      if (v.gap > 3) lift += v.gap * 0.5; const rr = r + (3 + lift) * k, wide = (down ? 15 : 9.4 + (v.crouch > 6 ? 5 : 0)) * kk, f = [cx + sd * wide + (down ? sd * 3 : 0), cy * 1 - rr * sy * Math.cos(th) - v.gap * k + r * 0.3 * Math.sin(th) * (down ? 0.6 : 1), rr * Math.sin(th)];
      const h = [X0 + sd * 5.6 * kk, Y0, 0], n = K.mtKnee(h, f, 15.4 * kk, 14.6 * kk, [sd * (down ? 1.4 : 0.55), -0.35, 1], 1.25); H.push([f[2], h, n, f]);
    }
    const skin = clamp(num(s.thrall, 1), 0, 1) > 0.5 ? K.withToon(R.far ? 'tf' : 't', K.TOL, () => tc(SKIN)) : SKIN;   // under the spell his legs are as dark as his arms
    H.sort((a, b) => a[0] - b[0]); for (const q of H) { K.mtLimb(ctx, R, [[q[1][0], q[1][1], 6.4 * kk], [q[2][0], q[2][1] + q[2][2] * 0.1, 5.6 * kk], [q[3][0], q[3][1] - 3 * k, 4.4 * kk]], skin); K.rigPut(ctx, R, 'foot', q[3][0], q[3][1], clamp(-q[0] / r * 0.3, -0.3, 0.3) * (q[3][0] > cx ? -1 : 1), kk * 0.96); }
    if (v.kick > 0.4 && sy) {   // too fast for the eye: a wheel of legs
      ctx.strokeStyle = 'rgba(255,248,232,0.8)'; ctx.lineWidth = 2.4 * k; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = A.t * 34 + i * 1.6, x = cx + (i % 2 ? 1 : -1) * 13 * kk; ctx.moveTo(x + 10 * Math.cos(a) * kk, top - 7 * kk + 6 * Math.sin(a) * kk); ctx.arc(x, top - 7 * kk, 10 * kk, a, a + 1.1); } ctx.stroke();
    }
    ctx.save(); ctx.translate(X0, Y0); ctx.rotate((down ? 0.05 * Math.sin(A.t * 2.6) : 0) + 0.2 * S.wob + 0.07 * v.lean + clamp((X0 - hx) * 0.01, -0.1, 0.1)); ctx.scale(kk, kk); ctx.translate(0, 25 * TOON[id].h); K.rigRider(ctx, id, s, A, R, 'front'); ctx.restore();
  }
  X.MOUNT.great_stone = ['sisyphus', (g) => { g.lineJoin = 'round'; g.lineCap = 'round'; K.withToon('n', 4, () => { stoneBaked(g, 50, 60, 32, 0.4, { lw: 5, yaw: 0.2 }); crown(g, 51, 25, -0.14, 1.5); }); }];

  // ---- the rolling stone of There and Back -----------------------------------------------------------------------
  const R_SHOT = 47;
  X.PJ.stone_ball = X.road((ctx, x, y, ang, s) => {
    const ride = s._ride != null ? s._ride : (s._ride = HOLD.ride && Math.abs(num(s.t, 0) - HOLD.t) < 5), vx = num(s.vx, 0), dist = Math.abs(num(s.roll, 0)) * num(s.radius, 28), home = vx > 0, born = home ? 1 : clamp(dist / (ride ? 64 : 70), 0, 1), R0 = ride ? 31 : R_SHOT, T = num(s.t, 0);
    if (s._t0 == null || home !== s._home) { s._home = home; if (s._t0 == null) { s._t0 = T; s._p = 0; } } const dt = clamp(T - num(s._t1, T), 0, 0.05); s._t1 = T; s._p += (vx + 260) / R0 * -dt;   // it rolls on a road that itself runs towards us
    let ox = 0, r = R0, up = 0, cy = y + 3 - R0, near = 0; const local = (H) => { const q = toLocal(ctx, H.X, H.Y), m = ctx.getTransform(); return [q[0], q[1], H.R / (Math.hypot(m.a, m.b) || 1)]; };
    if (born < 1 && HOLD.t > 0 && ctx.getTransform) { const q = local(HOLD), e = ride ? 1 - born : 1 - ease(born); if (Math.hypot(q[0] - x, q[1] - cy) < 420) { ox = (q[0] - x) * e; cy = lerp(cy, q[1], ride ? e * (2 - e) : e); r = lerp(R0, q[2], e); up = ride ? 10 * Math.sin(born * Math.PI) : 0; } }   // out of his hands
    else if (!home && ride && dist < 170) up = 13 * Math.sin((dist - 64) / 106 * Math.PI);   // it bounces once
    s._hn = HAND.t === s._ht ? num(s._hn, 0) + 1 : 0; s._ht = HAND.t; if (home && s._hn < 4 && ctx.getTransform) { near = ease(clamp(1 - (HAND.wx - 40 - num(s.x, -999)) / (ride ? 100 : 120), 0, 1)); if (near > 0) { const q = local(HAND); ox = (q[0] - x) * near; cy = lerp(cy, q[1], near) - (ride ? 26 * Math.sin(near * Math.PI) : 0); r = lerp(R0, q[2], near); } } if (near > 0) { SHOT.near = near; SHOT.c = HAND.t; }   // and back into them
    const cx = x + ox, by = y + 3, low = clamp(1 - (by - cy - up * -1 - r) / 90, 0, 1); cy -= up; ctx.save(); ctx.fillStyle = 'rgba(26,16,32,' + (0.12 + 0.2 * low).toFixed(3) + ')'; ctx.beginPath(); ell(ctx, cx, by, r * (0.5 + 0.36 * low), r * 0.17, 0); ctx.fill();
    if (low > 0.8)
    for (let i = 0; i < 6; i++) { const u = fract(T * 2.1 + i / 6), sd = i % 2 ? 1 : -1; puff(ctx, cx + sd * (r * 0.5 + 24 * u), by - (home ? -8 : 5) * u - 7 * u, 10 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * u)), i, u, DUST); }   // the dust stays behind it
    stoneBall(ctx, cx, cy, r, s._p + 0.4, { yaw: 0, lw: 3, w: -(vx + 260) / R0 }); const C = []; if (low > 0.8) for (let i = 0; i < 4; i++) { const u = fract(T * 2.6 + i * 0.25), sd = i % 2 ? 1 : -1; C.push([cx + sd * (r * 0.6 + 22 * u), by - 60 * u * (1 - u) + 4 * u, 3.4 * (1 - 0.5 * u), T * 9 + i]); } chips(ctx, C, STONE_D, 1.7);
    ctx.restore(); if (ctx.getTransform) { const m = ctx.getTransform(); SHOT.X = m.a * cx + m.c * cy + m.e; SHOT.Y = m.b * cx + m.d * cy + m.f; SHOT.R = r * Math.hypot(m.a, m.b); SHOT.t = T; }
  }); X.RIB.stone_ball = 0;

  // ==== scenes and tables ======================================================================================
  CU_FACE.sisyphus = { ery: 2.8, tilt: 0.02, mouth: 'teeth', own: 1 }; BETRAY_POSE.sisyphus = ['offer', 0, 'offer', 0];   // he steps aside and shows you the way: after you
  /* His betrayal, on foot and live: he comes with his stone, one hand on it, the other held out to you; then both hands on the stone, up over his head, and down it goes on you. The stone you see is the one that hits you: the Great Stone itself, if he rode it. */
  const SCN = { t: -9, fig: 'rest', v: {}, st: null, both: false }, RIDE = { X: 0, Y: 0, R: 0, t: -9, roll: 0 }, FLY = 0.42;   // FLY: s the stone is in the air
  Object.assign(FT.sisyphus.figs, {
    give: ['cast', 0, Object.assign({}, FACE, { mouth: 'smile', bend: 0.02, headTilt: -0.06, headDx: -1, fly: -0.2, by: 0, look: -0.7, legPose: null, legPts: legs([-6, -25, -11.5, -14, -12, -2.6, 0, false, 1.25], [6, -25, 11, -14.6, 13, -2.6, 0, false, 1.25]) })],
    heave: ['strike', 4, Object.assign({}, FACE, { mouth: 'grit', brow: 2, bend: 0.12, headTilt: 0, fly: 0, by: 4, look: 0, legPts: legs([-6, -25, -16, -16.6, -15, -6.6, 0, false, 1.25], [6, -25, 16, -16.6, 15, -6.6, 0, false, 1.25]) })],
    hurl: ['strike', 5, Object.assign({}, FACE, { mouth: 'open', bend: -0.12, headTilt: -0.1, fly: 0.7, by: 1, look: -0.8, legPts: legs([-6, -25, -15, -17, -21, -3.6, 0, false, 1.25], [6, -25, 12, -16, 15, -4, 0.3, false, 1.25]) })]
  });
  FT.sisyphus.moves.sis_scene = { fig: { get c() { return SCN.fig; } }, c: () => SCN.v };
  function sceneStone(ctx, front) {
    const Q = SCN.st; if (!Q || (Q.y > -70) !== front) return; const up = clamp((-Q.r - Q.y) / 80, 0, 1); ctx.fillStyle = 'rgba(26,16,32,' + (0.3 - 0.12 * up).toFixed(3) + ')'; ctx.beginPath(); ell(ctx, Q.x, 0, Q.r * 0.8, Q.r * 0.17, 0); ctx.fill();
    stoneBall(ctx, Q.x, Q.y, Q.r, Q.roll, { yaw: 0.2, lw: 2.6, w: 0 }); if (ctx.getTransform) { const m = ctx.getTransform(); HOLD.X = m.a * Q.x + m.c * Q.y + m.e; HOLD.Y = m.b * Q.x + m.d * Q.y + m.f; HOLD.R = Q.r * Math.hypot(m.a, m.b); HOLD.t = 0; HOLD.ride = false; }
  }
  function sceneSisyphus(ctx, x, y, s, old) {
    const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, st = num(s.sceneT, 0), t = num(s.t, 0), hand = num(B0.handAt, 0.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9), run1 = hand + 0.35, t2 = turn + 0.17, t3 = hit - FLY, Z = s._sis || (s._sis = {}), mir = num(s.dirX, 1) > 0 ? 1 : -1, mix2 = (a, b, u) => { const q = {}; for (const n in b) q[n] = lerp(num(a[n], 0), b[n], u); return q; };
    if (SCN.t < t - 0.3 || st < num(Z.st, 0)) Z.ride = RIDE.t > t - 0.3 ? { X: RIDE.X, Y: RIDE.Y, R: RIDE.R, roll: RIDE.roll } : null; Z.st = st; SCN.t = t;
    if (st >= away) { const c = s._c || (s._c = Object.create(s)); c.scene = 'ahead'; c.runPhase = null; old.call(G.ART, ctx, 'sisyphus', x, y, c); return; }   // off he goes, with empty hands
    const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(x - 2200, y - 2400, 4400, 4200); ctx.globalAlpha = ga; }
    const thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1), run = st < run1, SIDE = { x: 33, y: -29, r: RF }, GIVE = { hx: -31, hy: -45, ox: 38, oy: -53, sq: 1, tw: 0 }; let roll = 0.4; SCN.both = false; SCN.st = null;
    if (run) { const u = Z.ride ? ease(clamp(st / 0.7, 0, 1)) : 1; roll = -st * ROAD; SCN.fig = 'rest'; SCN.v = {}; SCN.come = u; }
    else if (st < turn) { const u = ease(seg(st, run1, run1 + 0.25)), w = Math.sin(t * 5); SCN.fig = 'give'; SCN.v = mix2({ hx: 13, hy: -24, ox: 42, oy: -42, sq: 1 }, Object.assign({}, GIVE, { hy: -45 + 1.4 * w }), u); SCN.st = Object.assign({ roll: -run1 * ROAD }, SIDE); }                  // come along: one hand for you, one on the stone
    else if (st < t2) { const u = ease(seg(st, turn, t2)); SCN.fig = 'heave'; SCN.both = u > 0.4; SCN.st = { x: lerp(33, 0, u), y: lerp(-29, -25, u), r: RF, roll: -run1 * ROAD - 1.1 * u }; SCN.v = mix2(GIVE, { hx: -19, hy: -26, hz: 0.5, ox: 19, oy: -26, oz: 0.5, sq: 0.86, dy: 4, tw: 0 }, u); }     // both hands under it
    else if (st < t3) { const u = ease(seg(st, t2, t3 - 0.06)), z = 0.7 * Math.sin(t * 60) * u, Y = lerp(-25, -112, u); SCN.fig = 'heave'; SCN.both = true; SCN.st = { x: z + 5 * seg(st, t3 - 0.08, t3), y: Y, r: RF, roll: -run1 * ROAD - 1.1 - 0.5 * u }; SCN.v = { hx: -21 + z, hy: Math.max(Y + 14, -84), hz: 0.5 * (1 - u), ox: 21 + z, oy: Math.max(Y + 14, -84), oz: 0.5 * (1 - u), sq: lerp(0.86, 1.06, u), dy: lerp(4, 0, u), tw: 0.1 * seg(st, t3 - 0.1, t3) }; }   // up with it
    else { const u = st - t3, e = ease(seg(u, 0.5, 0.66)), c = Math.sin((u - 0.6) * 22); SCN.fig = u < 0.5 ? 'hurl' : 'rest'; SCN.v = mix2(u < 0.1 ? { hx: -30, hy: -74, ox: -6, oy: -78, tw: -0.12, dx: -4, sq: 1.05 } : { hx: -32, hy: -50, hz: 0.4, ox: -2, oy: -52, oz: 0.6, tw: -0.15, dx: -5, sq: 0.94 }, { hx: -5 - 3 * c, hy: -38 - 5 * c, hz: 0.7, ox: 6 - 3 * c, oy: -38 + 5 * c, oz: 0.7, tw: 0.02, dx: 0, sq: 1 + 0.02 * c }, e); }   // and down on you; he wipes the dust off his hands
    ctx.translate(x, y); ctx.scale(mir, 1); const F = Z.s || (Z.s = { uid: 81, view: 'front' }); F.t = t; F.attack = run ? null : 'sis_scene'; F.duelPose = run ? null : 'active'; F.attackT = run ? 0 : 0.2; F.telegraph = 0; F.sceneT = st; F.reduced = s.reduced; F.speed = run ? num(s.speed, 300) : 0; F.lean = 0; F.art = run && num(SCN.come, 1) < 1 ? { empty: 1 } : null;
    if (run && num(SCN.come, 1) < 1 && ctx.getTransform) { const q = toLocal(ctx, Z.ride.X, Z.ride.Y), m = ctx.getTransform(), u = SCN.come, r = lerp(Z.ride.R / (Math.hypot(m.a, m.b) || 1), RF, u), Y = lerp(q[1], -RF, u) - 10 * Math.abs(Math.sin(u * TAU)); ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ell(ctx, lerp(q[0], 31, u), lerp(q[1] + r, 0, u), r * 0.8, r * 0.17, 0); ctx.fill(); stoneBall(ctx, lerp(q[0], 31, u), Y, r, num(Z.ride.roll, 0) + 9 * u, { yaw: 0.2, lw: 2.8, w: 0 }); }   // the Great Stone rolls after him and is his hand stone again
    void roll; K.footShadow(ctx, 1, 0); K.ftFigure(ctx, 'sisyphus', F, 1, thr, num(s.flash, 0));
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'sisyphus' || !s || s.scene !== 'betray' || s.reduced || num(s.alt, 0) > 2) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneSisyphus(ctx, x, y, s, old); } catch (e) { K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }
  /* The boulder: it leaves his hands, rises, and comes down on you; its shadow grows round your feet. For a moment it lies there; then it rolls on towards us and out of the picture. You stay behind, as flat as a sheet on the road. */
  KILL_X.kill_boulder = (() => {
    const RK = 47, LIE = 0.2, at = (v, o) => { if (v < LIE) return { x: 0, y: 8, k: 1 }; const B = num(o.roomB, 0) > 0 ? o.roomB : 150, u = (v - LIE) / 0.55, e = u * (0.4 + 0.75 * u); return { x: 0, y: 8 + (B + 190) * e, k: 1 + 0.85 * e }; };
    return {
      before(v) { return v > -FLY - 0.35 ? { anim: 'kneel', animT: 0.6, view: v > -0.3 ? 'front' : 'back', dx: v > -0.3 ? Math.sin(v * 70) * 1.4 : 0, sy: v > -0.12 ? 0.9 : 1 } : {}; },   // you look up; you see what is coming, and look at us
      victim(v, o, away, V) {   // rolled out: arms and legs apart, lying on the road; it springs up once along its edge and settles
        V.anim = 'hurt'; V.animT = 0.3; V.view = 'front'; V.rot = 0; V.dx = 0; V.sil = v < 0.05 ? 1 : 0; const w = v < LIE ? 0 : Math.exp(-(v - LIE - 0.12) * 5) * Math.sin((v - LIE) * 26); V.sx = 1.34 + 0.05 * w; V.sy = 0.42 + (v > LIE + 0.1 ? 0.07 * w : 0); V.dy = 9;
      },
      draw(ctx, layer, x, y, v, s) {
        if (s.reduced || v < -FLY || v > 0.95) return; ctx.translate(x, y); ctx.scale(num(s.scale, 1), num(s.scale, 1)); const b = at(v, s), r1 = RK * b.k, roll = v < LIE ? -4 - 3 * v : -4 + (v - LIE) * 11;
        if (layer === 'back') { const u = clamp(1 + v / FLY, 0, 1), z = v < 0 ? lerp(0.3, 1, u * u) : 1; ctx.fillStyle = 'rgba(26,16,32,' + (0.14 + 0.24 * z).toFixed(3) + ')'; ctx.beginPath(); ell(ctx, b.x, b.y + 2, r1 * 0.95 * z, r1 * 0.2 * z, 0); ctx.fill(); if (v >= 0 && v < 0.7) K.mtDust(ctx, 0, 6, 74, v / 0.7, 11, 4); return; }
        if (v < 0) { if (!ctx.getTransform) return; const u = 1 + v / FLY, q = toLocal(ctx, HOLD.X, HOLD.Y), m = ctx.getTransform(), R0 = HOLD.R / (Math.hypot(m.a, m.b) || 1); stoneBall(ctx, lerp(q[0], 0, u), lerp(q[1], 8 - RK, u * u) - 46 * Math.sin(Math.PI * Math.pow(u, 0.8)) * (1 - 0.5 * u), lerp(R0, RK, u), -1.6 - 2.4 * u, { yaw: 0.2, lw: 3, w: 0 }); return; }
        const sq = v < 0.12 ? 1 - 0.16 * Math.sin(v / 0.12 * Math.PI) : 1; if (v > LIE) for (let i = 0; i < 6; i++) { const u = fract(v * 3 + i / 6 + 3), sd = i % 2 ? 1 : -1; puff(ctx, b.x + sd * (r1 * 0.5 + 34 * u * b.k), b.y - 14 * u, 13 * b.k * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * u)), i, u, DUST); }
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(1 / Math.sqrt(sq), sq); stoneBall(ctx, 0, -r1, r1, roll, { yaw: 0.2, lw: 3.2 * Math.min(1.4, b.k), w: v < LIE ? 0 : 12 }); ctx.restore();
        if (v < 0.5) shards(ctx, 0, 6, v / 0.5, 12, 80, 50);
      }
    };
  })();

  // ==== GRIT KICK on the road: the gravel the kick tears up runs out as one low wave, falls and lies; its place is the danger the blow has ==
  function gritFan(ctx, x, y, s, p, sd) {
    X.warpOn(s); const life = num(s.life, 0.55), T = p * life, R = num(s.r, 205), A0 = num(s.angle, Math.PI), sq = num(s.spread, 3.3), sp = sq > 7 ? sq * Math.PI / 180 : sq, ga = ctx.globalAlpha, Gk = ga * num(X.LENS.near, 1), u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), y0 = num(s.ry0, y - R), y1 = num(s.ry1, y + R), F = X.FLAT;
    if (Gk <= 0.004) return; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = Gk;
    const at = (a, r) => X.onRoad(x + Math.cos(a) * r, clamp(y + Math.sin(a) * r, y0, y1)).slice(0, 3), pt = (q, u, v) => (F > 0 ? [q[0] + v * q[2] / F, q[1] + u * q[2]] : [q[0] + u * q[2], q[1] - v * q[2]]), go = (q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    const out = 1 - Math.pow(1 - clamp(T / 0.17, 0, 1), 2), rr = R * lerp(0.14, 1, out);
    // the furrows its stones scratch; they close behind the wave
    ctx.beginPath(); for (let i = 0; i < 11; i++) {
      const a = A0 + sp * ((i + 0.5 + 0.5 * (hash(i * 3.3 + sd) - 0.5)) / 11 - 0.5) * 0.96, r1 = rr * (0.72 + 0.22 * hash(i * 1.7)), r0 = lerp(R * (0.12 + 0.16 * hash(i * 5.1)), r1, ease(clamp((T - 0.2 - 0.1 * hash(i * 2.9)) / 0.2, 0, 1))); if (r1 - r0 < 4) continue;
      const w = 0.022 + 0.018 * hash(i * 7.7), n = 5, L = [], M = []; for (let j = 0; j <= n; j++) { const f = j / n, j2 = 0.03 * (hash(i * 11 + j) - 0.5), b = w * Math.sin(Math.PI * Math.min(1, 0.08 + f * 0.92)); L.push(at(a + j2 - b, lerp(r0, r1, f))); M.unshift(at(a + j2 + b, lerp(r0, r1, f))); } L.concat(M).forEach(go); ctx.closePath();
    }
    ctx.strokeStyle = TINK; ctx.lineWidth = 2.4 * u1; ctx.stroke(); ctx.fillStyle = '#4B4358'; ctx.fill();
    // the wave itself: a bank of dirt and stones, highest while it runs, that falls down flat at the edge
    const H = 25 * Math.min(1, 0.4 + out) * (1 - Math.pow(clamp((T - 0.11) / 0.13, 0, 1), 2)), nb = 9;
    if (H > 1) {
      const L = []; for (let i = 0; i <= nb * 4; i++) { const f = i / (nb * 4), b = Math.abs(Math.sin(f * nb * Math.PI)), j = Math.min(nb - 1, Math.floor(f * nb)); L.push([at(A0 + sp * (f - 0.5), rr * (0.97 + 0.05 * hash(j * 2.1))), H * (0.42 + 0.58 * Math.sqrt(b)) * (0.72 + 0.42 * hash(j * 4.3 + sd)) * Math.min(1, 6 * Math.min(f, 1 - f) + 0.15), at(A0 + sp * (f - 0.5), rr * 0.82)]); }
      const bank = (k) => { ctx.beginPath(); L.forEach((q, i) => go(pt(q[0], 0, q[1] * k), i)); for (let i = L.length - 1; i >= 0; i--) go(k === 1 ? L[i][2] : pt(L[i][0], 0, q0(L[i][1])), 1); ctx.closePath(); }, q0 = (h) => h * 0.42;
      bank(1); ctx.strokeStyle = TINK; ctx.lineWidth = 4.4 * u1; ctx.stroke(); ctx.fillStyle = STONE_DD; ctx.fill(); bank(0.92); ctx.fillStyle = STONE_D; ctx.fill();
      ctx.beginPath(); for (let j = 0; j < nb; j++) { const q = L[j * 4 + 2], a = pt(q[0], -4, q[1] * 0.78), b = pt(q[0], 3, q[1] * 0.84); go(a, 0); go(b, 1); } ctx.strokeStyle = STONE; ctx.lineWidth = 2.6 * u1; ctx.stroke();
      ctx.beginPath(); L.forEach((q, i) => go(q[0], i % 4 === 0 && i % 8 ? 0 : i)); ctx.strokeStyle = X.MAG; ctx.lineWidth = 3 * u1; ctx.stroke();   // where it still hurts
    }
    // the stones: thrown up with the wave, one hop, a roll, then they lie and are left behind one after the other
    const lots = [[], [], []]; for (let i = 0; i < 46; i++) {
      const f = 0.24 + 0.78 * hash(i * 3.7 + 1), h1 = hash(i * 9.1 + sd), t = T - 0.03 * h1 - 0.05 * f; if (t <= 0) continue;
      const a = A0 + sp * ((i + h1) / 46 - 0.5) * 0.98, u = clamp(t / (0.2 + 0.12 * f), 0, 1), e = 1 - Math.pow(1 - u, 2.1), hop = u < 0.62 ? Math.sin(u / 0.62 * Math.PI) * (16 + 26 * h1) : Math.sin((u - 0.62) / 0.38 * Math.PI) * 6, end = clamp((T - 0.36 - 0.13 * hash(i * 6.3)) / 0.06, 0, 1), z = (2 + 4.8 * hash(i * 1.9) * hash(i * 4.7)) * (1 - end); if (z < 0.4) continue;
      lots[i % 3].push([at(a, R * f * e), hop, z, (i % 2 ? 1 : -1) * 9 * e + i]);
    }
    const P = [-1, -0.2, -0.3, -0.8, 0.7, -0.6, 1, 0.2, 0.2, 0.8, -0.8, 0.5], CO = [STONE_D, '#8F8AA8', STONE];
    lots.forEach((L, m) => { if (!L.length) return; const path = (k, d) => { ctx.beginPath(); for (const [q, h, z, a] of L) { const C = Math.cos(a), S = Math.sin(a); for (let j = 0; j < 12; j += 2) { const u = P[j] * z * k, v = P[j + 1] * z * k; go(pt(q, u * C - v * S - d * z, z + h + u * S + v * C + d * z), j); } ctx.closePath(); } };
      path(1, 0); ctx.strokeStyle = TINK; ctx.lineWidth = 3.8 * u1; ctx.stroke(); ctx.fillStyle = celOf(CO[m]); ctx.fill(); path(0.68, 0.14); ctx.fillStyle = CO[m]; ctx.fill(); });
    ctx.globalAlpha = ga;
  }
  { const wave = X.FX.venom_wave; X.FX.venom_wave = function (ctx, x, y, s, p, sd) { return X.onRoad && s.pal === 'sisyphus' ? gritFan(ctx, x, y, s, p, sd) : wave.apply(this, arguments); }; }

  // ==== as a hero ==============================================================================================
  { const old = X.FX.shockwave; X.FX.shockwave = function (ctx, x, y, s) { if (s.who !== 'sisyphus' || s.tag) return old.apply(this, arguments); }; }   // under him when he casts: the blow of his fists throws up stones and dust (ab_the_whole_hill), no tongues of fire
  X.hero('sisyphus', '#C98A3A', 'loyal_stone'); K.BANNER.sisyphus = '#C98A3A';
  K.FINISH.sisyphus = [{ sy: 0.9, w: { a: 3.0, e: 0.1 }, o: { a: 2.9, e: 0.1 }, legs: 'crouch' }, { sy: 1.1, by: 2, w: { a: 0.3, e: 0.1 }, o: { a: 0.3, e: -0.1 }, legs: 'crouch' }];   // both fists on the road
  K.ULT_POSE.sisyphus = [
    { legs: 'wide', sy: 1.06, w: { a: 2.9, e: 0.1 }, o: { a: 1.4, e: 0.5 }, mouth: 'open' }, { legs: 'crouch', sy: 0.86, lean: 0.4, w: { a: 0.35, e: 0.1 }, o: { a: 1.1, e: 0.9 }, mouth: 'roar' },
    { legs: 'wide', sy: 1.08, w: { a: 2.2, e: 0.4 }, o: { a: 2.2, e: 0.4 }, mouth: 'roar', aura: 1 }, { legs: 'wide', w: { a: 1.6, e: 0.6 }, o: { a: 1.6, e: 0.6 }, mouth: 'smile' }];
  const stoneProp = K.actProp('small_stone', (c) => smallStone(c, 5, 0, 9.6, 0.7));
  K.ACT_OF.loyal_stone = ['throw', stoneProp, 1]; K.ACT_OF.hill_king = ['throw', stoneProp, 1]; K.ACT_OF.the_boulder = ['pulse', stoneProp];
  /** The Whole Hill: his fist strikes the road; nine boulders come from behind him, one after the other, bounce twice and roll on up the road. Where and when: G.WEAPONS_KIT.UW (kit.js), the numbers the hits use. */
  const HILL = { from: 0.3, every: 0.25, lanes: [1, 0, 2, 1, 2, 0, 1, 0, 2], speed: 620, x0: -60, end: 80, bounces: 2, high: 74 };
  X.UP_AB.the_whole_hill = [4, 3.9];
  X.WFX.ab_the_whole_hill = (ctx, s) => {
    const t = s.age, U = (G.WEAPONS_KIT && G.WEAPONS_KIT.UW) || {}, H = U.hill || HILL, L = (G.DATA && G.DATA.VIEW && G.DATA.VIEW.lanes) || [335, 405, 475], X1 = num(s.vw, 960) + H.end, n = 9;
    if (t < 0.7 && s.front) { const q = X.at3(s, s.hx, s.hy, 0), k = q[2] * 0.9; ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(k, k); shards(ctx, 0, 4, t / 0.6, 13, 80, 52); K.mtDust(ctx, 0, 4, 76, t / 0.65, 10, 3); ctx.restore(); }
    for (let i = n - 1; i >= 0; i--) {   // the last one is the nearest
      const u = t - H.from - H.every * i; if (u < 0) continue; const wx = H.x0 + H.speed * u, v = (wx - H.x0) / (X1 - H.x0), y = L[H.lanes[i % H.lanes.length]], hops = H.bounces + 1; if (v >= 1) continue; const down = Math.floor(v * hops), since = (v - down / hops) * (X1 - H.x0) / H.speed;
      if (down > 0 && down < hops && since < 0.45) { const X0 = H.x0 + (X1 - H.x0) * down / hops - (wx - (H.x0 + (X1 - H.x0) * down / hops)) * 0.42; if ((X0 < s.hx) === !!s.front) { const h = X.at3(s, X0, y, 0), p = since / 0.45, k = h[2]; ctx.save(); ctx.translate(h[0], h[1]); ctx.scale(k, k); K.mtDust(ctx, 0, 3, 40, p, 6, i); shards(ctx, 0, 0, p, 7, 44, 34); ctx.restore(); } }
      if (down < 1) { const X0 = H.x0 + (X1 - H.x0) / hops, p = v * hops; if ((X0 < s.hx) === !!s.front) { const h = X.at3(s, X0, y, 0); ctx.fillStyle = 'rgba(26,16,32,' + (0.1 + 0.24 * p).toFixed(3) + ')'; ctx.beginPath(); ell(ctx, h[0], h[1], 44 * h[2] * (0.35 + 0.55 * p), 9 * h[2] * (0.35 + 0.55 * p), 0); ctx.fill(); } }   // where it will come down there is a shadow first
      if ((wx < s.hx) !== !!s.front) continue; const over = down < 1 ? 1 + 1.1 * clamp(1.6 - Math.abs(y - s.hy) / 40, 0, 1) : 1, b = H.high * over * Math.abs(Math.sin(Math.PI * v * hops)), g = X.at3(s, wx, y, 0).slice(), q = X.at3(s, wx, y, 44 + b), r = 44 * q[2] * Math.min(1, (1 - v) / 0.06); if (r < 1) continue; const nr = X.kNear(q[2]), lim = Math.min(r, 104), low = (1 - nr) * (1 - nr) * 2.4 * lim; if (nr < 0.02) continue; const sq = b < 9 && down > 0 && since < 0.06 ? 0.88 : 1;
      ctx.fillStyle = 'rgba(26,16,32,' + (nr * (0.36 - 0.2 * clamp(b / 74, 0, 1))).toFixed(3) + ')'; ctx.beginPath(); ell(ctx, g[0], g[1], r * (0.95 - 0.3 * b / 74), r * 0.2, 0); ctx.fill();
      ctx.save(); ctx.translate(q[0], q[1] + lim * (1 - sq) + (r - lim) + low); ctx.scale(1 / Math.sqrt(sq), sq); stoneBall(ctx, 0, 0, lim, -H.speed / 44 * u + i * 0.7, { lw: Math.max(1.4, 3.2 * q[2]), w: -H.speed / 44, k: 1 }); ctx.restore();
    }
  };
})(window.G);

/* ======================================================================== art_persephone ======================================================================== */
/* ==== RIVALS, THE UNDERWORLD: PERSEPHONE ==== her figure in spring and in winter, from the front and from behind, her garden, the blows of her fight on the road, how spring turns to winter, her betrayal, how she joins, her ultimate.
 * From the approved pictures of rivals_concept/concept_u1.js. What hangs on her (cloak, sash, braid, hair, blades of ice) is live: each piece has a little spring of its own and arrives late.
 * For other parts: K.persPlant(ctx, frame 0..8, kind 0..2, season 'spring' | 'thorn' | 'ice', …) = one plant with its foot on (0, 0), 30 units tall. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;
  const K = G.ART.KIT, X = G.ART.FXKIT, { TOON, FT, FT_PIECE, KILL_X, CU_FACE, BETRAY_POSE, toon, tInkLine, ell, circ, star, lerp, clamp, num, fract, ease, seg, hash, mix, dk, celOf, TAU, TINK, tc } = K;
  const PI = Math.PI;
  /** A line in the paint of the moment (enthralled, venom, shine …); frost stays white and anything half clear stays as it is. */
  const tLine = (c, draw, col, w, raw) => K.tLine(c, draw, col, w, col === TINK ? raw : col[0] !== '#' || col === '#FFFFFF' || col === '#F4FBFF');

  // ------------------------------------------------------------------ small tools
  /** A smooth curve through points of any number of dimensions, as n + 1 points at even distances. */
  function spline(pts, n) {
    const L = [], S = 16, d = pts[0].length, at = (i) => pts[clamp(i, 0, pts.length - 1)];
    for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < S; j++) {
      const u = j / S, a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2), q = [];
      for (let k = 0; k < d; k++) { const v = 0.5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * u * u * u); q.push(k === 2 ? Math.max(0, v) : k > 2 ? clamp(v, Math.min(b[k], c[k]), Math.max(b[k], c[k])) : v); }
      L.push(q);
    }
    L.push(pts[pts.length - 1].slice());
    const D = [0]; for (let i = 1; i < L.length; i++) D.push(D[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]));
    const T = D[D.length - 1], R = []; let i = 0;
    for (let k = 0; k <= n; k++) { const q = T * k / n; while (i < L.length - 2 && D[i + 1] < q) i++; const u = clamp((q - D[i]) / Math.max(1e-6, D[i + 1] - D[i]), 0, 1), o = []; for (let m = 0; m < d; m++) o.push(lerp(L[i][m], L[i + 1][m], u)); R.push(o); }
    R.len = T; return R;
  }
  /** The two edges of a band along R = [[x, y, half width]…]: from off - k to off + k of its half width. */
  function edges(R, lo, hi) {
    const A = [], B = [], n = R.length;
    for (let i = 0; i < n; i++) { const a = R[Math.max(0, i - 1)], b = R[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = R[i][2], h = typeof hi === 'function' ? hi(i) : hi, o = typeof lo === 'function' ? lo(i) : lo; A.push([R[i][0] + nx * w * h, R[i][1] + ny * w * h]); B.push([R[i][0] + nx * w * o, R[i][1] + ny * w * o]); }
    return [A, B];
  }
  function polyBand(c, E) { const A = E[0], B = E[1]; c.moveTo(A[0][0], A[0][1]); for (let i = 1; i < A.length; i++) c.lineTo(A[i][0], A[i][1]); for (let i = B.length - 1; i >= 0; i--) c.lineTo(B[i][0], B[i][1]); c.closePath(); }
  /** A shape from a list: [x, y] = corner; [cx, cy, x, y] = curve; [ax, ay, bx, by, x, y] = double curve. The first is the start. */
  function shape(cc, L) { L.forEach((q, i) => { if (!i) cc.moveTo(q[0], q[1]); else if (q.length === 2) cc.lineTo(q[0], q[1]); else if (q.length === 4) cc.quadraticCurveTo(q[0], q[1], q[2], q[3]); else cc.bezierCurveTo(q[0], q[1], q[2], q[3], q[4], q[5]); }); cc.closePath(); }
  /** toon() from such a list, with things drawn inside it: inner(c) is clipped to the shape, under its outline. */
  function part(c, L, col, o, inner) {
    const p = typeof L === 'function' ? L : (cc) => shape(cc, L), lw = o && o.lw != null ? o.lw : null;
    toon(c, p, col, Object.assign({}, o, { lw: inner ? 0 : lw == null ? undefined : lw }));
    if (inner) { c.save(); c.beginPath(); p(c); c.clip(); inner(c); c.restore(); if (lw !== 0) { c.beginPath(); p(c); c.strokeStyle = TINK; c.lineWidth = lw == null ? 2.6 : lw; c.lineJoin = 'round'; c.stroke(); } }
  }
  const fill = (c, L, col) => { c.beginPath(); shape(c, L); c.fillStyle = col[0] === '#' ? tc(col) : col; c.fill(); };
  /** An open hand: palm at (x, y), fingers towards a; spread 0..1; side 1 or -1 = where the thumb is. */
  function openHand(c, x, y, a, s, col, spread, side) {
    col = tc(col); c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s * (side || 1));
    const F = [[-0.62, 4.6], [-0.2, 5.6], [0.2, 5.4], [0.6, 4.4]].map((q) => [q[0] * (0.55 + 0.6 * (spread == null ? 0.5 : spread)), q[1]]);
    const go = (w, k) => { c.beginPath(); F.forEach((q, i) => { const r = 1.2, yy = (i - 1.5) * 1.5; c.moveTo(r, yy); c.lineTo(r + Math.cos(q[0]) * q[1], yy + Math.sin(q[0]) * q[1]); }); c.moveTo(-0.6, -1.6); c.lineTo(1.6, -5.2); c.strokeStyle = k; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); };
    go(1.75 + 2.6, TINK); c.beginPath(); c.arc(0, 0, 3.5 + 1.3, 0, TAU); c.fillStyle = TINK; c.fill(); go(1.75, col); c.beginPath(); c.arc(0, 0, 3.5, 0, TAU); c.fillStyle = col; c.fill();
    c.restore();
  }
  /** Draws in the frame of the head (the hook layer 'back' has only the bend of the body). */
  function inHead(c, P, fn) { c.save(); c.translate(P.headDx || 0, -51 + (P.headDrop || 0)); c.rotate(P.headTilt || 0); c.translate(0, 51); fn(); c.restore(); }
  /** Draws in the frame of the legs from inside the bent upper body: skirts hang down although the body leans. */
  function inLegs(c, P, fn) { c.save(); if (P.bend) { c.translate(0, -27); c.rotate(-P.bend); c.translate(0, 27); } fn(); c.restore(); }

  // ==== the parts of the approved picture ======================================================================
  const PE = { GRN: '#5E9A4A', DEEP: '#3F6E33', PALE: '#8CC06A', CREAM: '#F4EBD0', POPPY: '#D8432E', BARLEY: '#DCD25A', TWIG: '#5B4650', ICE: '#C9DCEB', ICE2: '#8FB2CE', DARK: '#1E2430', FROST: '#F2FAFF' };
  /** One ear of barley from (x, y): angle a (0 = up), length L; stalk, two rows of grains, bristles. */
  function barley(c, x, y, a, L) {
    c.save(); c.translate(x, y); c.rotate(a);
    tInkLine(c, (cc) => { cc.moveTo(0, 2); cc.lineTo(0, -L * 0.5); }, PE.GRN, 1.3);
    tLine(c, (cc) => { for (const [dx, k] of [[-3.4, 1.1], [0, 1.26], [3.4, 1.1]]) { cc.moveTo(dx * 0.4, -L * 0.6); cc.lineTo(dx * 1.15, -L * k); } }, TINK, 1.3, true);
    const g = L / 22.5; toon(c, (cc) => { for (let i = 0; i < 3; i++) { const yy = -L * (0.4 + i * 0.17), r = (1 - i * 0.1) * g; for (const sd of [-1, 1]) { cc.moveTo(sd * 0.2, yy + 2.6 * r); cc.quadraticCurveTo(sd * 5.8 * r, yy + 2 * r, sd * 5 * r, yy - 3.2 * r); cc.quadraticCurveTo(sd * 0.6 * r, yy - 2.8 * r, sd * 0.2, yy + 2.6 * r); cc.closePath(); } } cc.moveTo(0, -L * 0.8); cc.quadraticCurveTo(4 * g, -L * 0.9, 0, -L * 1.04); cc.quadraticCurveTo(-4 * g, -L * 0.9, 0, -L * 0.8); cc.closePath(); }, PE.BARLEY, { sh: 0.6, lw: 1 });
    c.restore();
  }
  /** A poppy, seen from the front. */
  function poppy(c, x, y, r, a) {
    c.save(); c.translate(x, y); c.rotate(a || 0);
    toon(c, (cc) => { for (const [dx, dy] of [[-0.5, -0.3], [0.5, -0.42], [0.46, 0.44], [-0.44, 0.46]]) { cc.moveTo(dx * r + r * 0.66, dy * r); circ(cc, dx * r, dy * r, r * 0.66); } }, PE.POPPY, { sh: r * 0.2, lw: 1.4 });
    c.fillStyle = celOf(PE.POPPY); c.beginPath(); circ(c, 0, 0, r * 0.46); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, 0, 0, r * 0.3); c.fill();
    c.fillStyle = '#F2D65A'; c.beginPath(); for (let i = 0; i < 6; i++) circ(c, Math.cos(i * 1.047) * r * 0.4, Math.sin(i * 1.047) * r * 0.4, r * 0.075); c.fill(); c.restore();
  }
  /** A leaf from (x, y) along a, length L. */
  function leaf(c, x, y, a, L, col, k) { c.save(); c.translate(x, y); c.rotate(a); part(c, [[0, 0], [L * 0.35, -L * (k || 0.34), L, 0], [L * 0.4, L * (k || 0.34) * 0.8, 0, 0]], col, { sh: 0, lw: 1.3 }, (cc) => { cc.fillStyle = celOf(col); cc.beginPath(); cc.moveTo(0, 0); cc.lineTo(L, 0); cc.lineTo(L, L); cc.lineTo(0, L); cc.fill(); }); c.restore(); }
  /** Bare twigs, pointed: each [width, x, y, x, y, …] from its root to its tip. frost: a white line on the upper left side. */
  function twigs(c, L, col, w, frost) {
    const E = L.map((T) => { const R = []; for (let i = 1; i < T.length; i += 2) R.push([T[i], T[i + 1], T[0] * w * 0.5 * (1 - 0.86 * (i - 1) / (T.length - 3))]); return R; });
    const all = (f) => { for (const R of E) { c.beginPath(); polyBand(c, edges(R, -1, 1)); f(R); } };
    c.lineJoin = 'round'; all(() => { c.strokeStyle = TINK; c.lineWidth = 2.7; c.stroke(); }); all(() => { c.fillStyle = col; c.fill(); });
    c.lineCap = 'round'; for (const R of E) { c.beginPath(); R.forEach((q, i) => { const x = q[0] - q[2] * 0.4, y = q[1] - q[2] * 0.3; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.strokeStyle = frost || mix(col, '#FFFFFF', 0.28); c.lineWidth = frost ? 1.05 : 0.7; c.stroke(); }
  }
  const TWIGR = [[1.1, 2, -70, 5, -78, 3, -85, 6.6, -92, 5.6, -100], [0.7, 3.4, -84.4, 0, -90, 0.8, -94], [0.7, 6.2, -91.4, 10.6, -96], [1.1, 6, -69.6, 11, -77, 10.4, -83, 15.4, -88, 15, -95], [0.7, 10.6, -82.6, 7.8, -87], [0.7, 15, -87.6, 20.4, -90.6], [1, 10, -68, 17, -72, 20.6, -78, 26.4, -79.4], [0.7, 19.6, -76.4, 19.4, -83.6], [0.7, 14, -70.4, 20.4, -69.6, 23.6, -72]];
  const TWIGF = [[1.1, 2, -70, 5.6, -78, 3.6, -86, 7.4, -97], [0.72, 4.2, -84, 10.4, -89.6], [1.15, 6, -69.6, 12.6, -77, 12.6, -84, 19, -91.6], [0.72, 12.6, -82.6, 17.6, -82], [1.05, 10, -68, 18.4, -71.4, 22.4, -78.4, 29, -80.6], [0.72, 14.6, -69.8, 22.6, -67.4, 25.6, -69.4]];
  /** A withered leaf that still hangs on its twig. */
  function dryLeaf(c, x, y, a, L) { c.save(); c.translate(x, y); c.rotate(a); part(c, [[0, 0], [L * 0.3, -L * 0.42, L, -L * 0.06], [L * 0.56, L * 0.1, L * 0.5, L * 0.36], [L * 0.2, L * 0.3, 0, 0]], '#B5622E', { sh: 0.8, lw: 1.3 }, veins([[0.5, 0, L * 0.4, -0.6, L * 0.8, -0.4]], '#7A3A1C', 0.9)); c.restore(); }
  const veins = (L, col, w) => (cc) => tLine(cc, (q) => { for (const v of L) { q.moveTo(v[0], v[1]); q.quadraticCurveTo(v[2], v[3], v[4], v[5]); } }, col, w || 1.2, true);
  /** The crown of spring and winter; nod -1..1: how far the ears lean over. Screen left: barley, leaves, poppies; screen right: bare black twigs with the last dry leaves. */
  function barleyCrown(c, nod) {
    const w = (nod || 0) * 0.05;
    twigs(c, TWIGF, PE.TWIG, 3.7, null); dryLeaf(c, 18.6, -91, 0.5 + w * 3, 9); dryLeaf(c, 25.4, -69.4, 1.1 - w * 3, 8.4);
    leaf(c, -9.4, -67.6, Math.PI + 0.72, 11, PE.PALE); barley(c, -1.4, -71, -0.02 + w, 27); barley(c, -6.4, -70, -0.46 + w * 1.2, 27);
    leaf(c, -9.6, -68, Math.PI + 0.36, 9.6, PE.GRN); leaf(c, -5, -71.4, -2.0, 9, PE.PALE); leaf(c, 0.4, -72, -1.15, 8.4, PE.GRN);
    toon(c, (cc) => shape(cc, [[-12.6, -64.4], [-8, -70.6, 0.6, -70.8], [0.6, -73.8], [-9, -73.6, -13.4, -67.4]]), '#E8B23A', { sh: 0.8, lw: 1.4 });
    twigs(c, [[1, 0, -72.4, 4.6, -71.4, 8.6, -69.4, 13.4, -64]], PE.TWIG, 4.6, null);
    poppy(c, -9.8, -70.2, 5.4, 0.3); poppy(c, -1.4, -73.6, 4.6, -0.2);
  }
  /** The same crown in winter: both halves bare, frost on every twig, icicles at the band. */
  function bareCrown(c) {
    const L = TWIGR.filter((T, i) => i !== 1).map((T) => T.map((v, i) => (i % 2 ? v * 1.08 + 0.8 : v))); L.push(...L.map((T) => T.map((v, i) => (i && i % 2 ? -v * 0.98 : i ? v + (i > 4 ? 2 : 0) : v)))); L.push([1.3, 0, -72, -0.8, -82, 1, -91, -0.6, -104]);
    twigs(c, L, '#55506A', 3.1, PE.FROST);
    iceBand(c);
  }
  /** The same crown live round (0, 0) = the middle of the band, with the band. SPEED: seven pictures from bent to one side to bent to the other (the tips give most), each sheared by the little that is
   *  missing, so it sways without steps; its forty shapes a frame are one draw. */
  let BARE = null; const SWAY = 0.14, LEANS = 7;
  function barePaint(c, sway) {
    if (!BARE) {
      const L = TWIGR.filter((T, i) => i !== 1).map((T) => T.map((v, i) => (i % 2 ? v * 1.08 + 0.8 : v))); L.push(...L.map((T) => T.map((v, i) => (i && i % 2 ? -v * 0.98 : i ? v + (i > 4 ? 2 : 0) : v)))); L.push([1.3, 0, -72, -0.8, -82, 1, -91, -0.6, -104]);
      BARE = L.map((T) => { const R = []; for (let i = 1; i < T.length; i += 2) R.push([T[i], T[i + 1] + 66, T[0] * 1.55 * (1 - 0.86 * (i - 1) / (T.length - 3))]); const n = R.length - 1, l = Math.hypot(R[n][0] - R[n - 1][0], R[n][1] - R[n - 1][1]) || 1, I = R.map((q) => [q[0], q[1], q[2] + 1.35]); I[n][0] += (R[n][0] - R[n - 1][0]) / l * 1.2; I[n][1] += (R[n][1] - R[n - 1][1]) / l * 1.2; const dx = (R[n][0] - R[n - 1][0]) / l, dy = (R[n][1] - R[n - 1][1]) / l, tip = (Q, o) => { const E = edges(Q, -1, 1), z = Q[n]; return E[0].concat([[z[0] + dx * o, z[1] + dy * o]], E[1].reverse()); }; return [tip(I, 1.2), tip(R, 0.5), tip(R.map((q) => [q[0] - q[2] * 0.4, q[1] - q[2] * 0.3, 0.55]), 0.6)]; });   // [ink, wood, frost], each with a rounded end
    }
    const X0 = (q) => q[0] - sway * q[1] * Math.abs(q[1]) * 0.03, go = (j, col) => { c.beginPath(); for (const B of BARE) { const P = B[j]; for (let i = 0; i < P.length; i++) if (i) c.lineTo(X0(P[i]), P[i][1]); else c.moveTo(X0(P[i]), P[i][1]); c.closePath(); } c.fillStyle = col; c.fill(); };
    go(0, TINK); go(1, tc('#55506A')); go(2, PE.FROST); c.save(); c.translate(0, 66); iceBand(c); c.restore();
  }
  function bareLive(ctx, N, sway) {
    const u = clamp(sway / SWAY, -1, 1) * (LEANS - 1) / 2, i = Math.round(u), rest = (u - i) * 2 / (LEANS - 1) * SWAY;   // (what is missing, y * |y| * 0.03, is put in as a straight shear that is right at two thirds of the height)
    ctx.save(); ctx.transform(1, 0, -rest * 0.03 * 27, 1, 0, 0); K.ftPut(ctx, N, 'pers_bare' + (i + (LEANS - 1) / 2), 0, 0, 0, 1); ctx.restore();
  }
  function iceBand(c) {
    toon(c, (cc) => shape(cc, [[-13, -64.6], [0, -72, 13, -64.6], [12.6, -68.6], [0, -76, -12.6, -68.6]]), PE.ICE, { sh: 0.9, lw: 1.5 });
    toon(c, (cc) => { for (const [x, y, h] of [[-10.4, -66, 5.4], [-6.4, -67.6, 3], [6.2, -67.8, 3], [10.2, -66.2, 6.4]]) { cc.moveTo(x - 1.5, y); cc.lineTo(x + 1.5, y); cc.lineTo(x, y + h); cc.closePath(); } }, PE.FROST, { sh: 0, lw: 1.1 });
    toon(c, (cc) => { cc.moveTo(0, -75.4); cc.lineTo(2.6, -70.8); cc.lineTo(0, -66.2); cc.lineTo(-2.6, -70.8); cc.closePath(); }, '#9FE0F2', { sh: 0, lw: 1.3 });
  }
  /** Hair parted in the middle, the hairline high enough for the brows. */
  function partedHair(c, D, frost) {
    part(c, [[-11.8, -57], [-14, -73.6, 0, -73.6], [14, -73.6, 11.8, -57], [11.6, -64, 5, -68.2], [2, -69.6, 0, -70], [-2, -69.6, -5, -68.2], [-11.6, -64, -11.8, -57]], D.hair, { sh: 1.6, lw: 2.2 }, (cc) => tLine(cc, (q) => { q.moveTo(-1.4, -71.6); q.quadraticCurveTo(-9.6, -69.6, -11.6, -60); q.moveTo(1.4, -71.6); q.quadraticCurveTo(9.6, -69.6, 11.6, -60); }, frost || mix(D.hair, '#FFFFFF', 0.22), 1.1, true));
  }
  /** Her face. P.q: {winter: eyes of ice, look: where she looks, smile}; P.eyes 'shut', P.mouth 'open' | 'o' | 'roar' | 'cry' as for everybody. */
  function persephoneFace(c, D, P) {
    const o = P.q || {}, y = -60.2, shut = P.eyes === 'shut' || P.eyes === 'closed', wide = /^(open|o|roar|cry|teeth)$/.test(P.mouth || '');
    c.save(); c.beginPath(); circ(c, 0, -61, 9.4); c.clip(); c.fillStyle = 'rgba(70,90,170,0.2)'; c.beginPath(); c.moveTo(o.winter ? 5 : 1.4, -80); c.quadraticCurveTo(o.winter ? 2.4 : -1, -60, o.winter ? 5 : 2, -48); c.lineTo(20, -48); c.lineTo(20, -80); c.closePath(); c.fill(); c.restore();
    for (const sd of [-1, 1]) {
      const x = sd * 4.4, lk = o.look || 0;
      if (shut) { tLine(c, (cc) => { cc.moveTo(x - 3.4, y + 0.2); cc.quadraticCurveTo(x, y + 3, x + 3.4, y + 0.2); cc.moveTo(x + sd * 3, y + 0.8); cc.lineTo(x + sd * 5, y + 1.8); cc.moveTo(x - sd * 2.4, -64.6); cc.quadraticCurveTo(x, -67, x + sd * 3.4, -64.4); }, TINK, 1.6, true); continue; }
      toon(c, (cc) => ell(cc, x, y, 3.2, 3.7, 0), o.winter ? '#DDF4FF' : '#FFFFFF', { sh: 0, lw: 1.3, raw: true });
      c.fillStyle = o.winter ? '#5FB6D8' : D.eye; c.beginPath(); ell(c, x + lk, y + 0.8, 2, 2.3, 0); c.fill(); c.fillStyle = o.winter ? '#FFFFFF' : TINK; c.beginPath(); circ(c, x + lk, y + 0.9, o.winter ? 0.9 : 1.1); c.fill(); if (!o.winter) { c.fillStyle = '#FFFFFF'; c.beginPath(); circ(c, x + lk - 0.7, y - 0.3, 0.65); c.fill(); }
      const yi = y - (o.winter ? 0.7 : sd < 0 ? 0.2 : 0.9), yo = y - (o.winter ? 2.8 : sd < 0 ? 2.0 : 2.7);
      c.save(); c.beginPath(); ell(c, x, y, 3.9, 4.4, 0); c.clip(); c.beginPath(); c.moveTo(x - sd * 5, y - 6); c.lineTo(x + sd * 5, y - 6); c.lineTo(x + sd * 5, yo); c.lineTo(x - sd * 5, yi); c.closePath(); c.fillStyle = o.winter ? mix(D.skin, '#5A78BE', 0.3) : mix(D.skin, PE.GRN, 0.42); c.fill(); c.restore();
      tLine(c, (cc) => { cc.moveTo(x - sd * 3.5, yi + 0.2); cc.quadraticCurveTo(x, yo - 0.6, x + sd * 3.6, yo + 0.4); cc.lineTo(x + sd * 5.4, yo - 1.2); }, TINK, 1.6, true);   // lid and lash
      if (o.winter) tLine(c, (cc) => { cc.moveTo(x + sd * 3.8, yo - 0.6); cc.lineTo(x + sd * 5.8, yo - 2.2); }, PE.FROST, 0.9, true);
      tLine(c, (cc) => { if (o.winter) { cc.moveTo(sd * 1.7, -64); cc.lineTo(sd * 8, -66.8); } else if (sd > 0) { cc.moveTo(2, -64.6); cc.quadraticCurveTo(5.8, -69, 9, -66); } else { cc.moveTo(-1.6, -63.2); cc.quadraticCurveTo(-4.8, -64.2, -8.2, -65.6); } }, o.winter ? '#33445E' : '#2A160C', o.winter ? 1.5 : 1.9, true);
    }
    tLine(c, (cc) => { cc.moveTo(0.1, -58.2); cc.quadraticCurveTo(1.6, -56.6, 0, -56); }, TINK, 1.1, true);
    if (wide) { const r = P.mouth === 'o' || P.mouth === 'cry' ? 0.72 : 1; part(c, [[-3.4 * r, -54.6], [-1.6 * r, -55.9, 0, -55.3], [1.6 * r, -56.1, 3.8 * r, -55], [3.2 * r, -51.2, 0.2, -50.9], [-2.6 * r, -51.2, -3.4 * r, -54.6]], '#4A1230', { sh: 0, lw: 1.5 }, (cc) => { fill(cc, [[-2.6 * r, -55.4], [3 * r, -55.6], [2.4 * r, -53.9], [0, -53.6, -2 * r, -53.9]], '#FFFFFF'); }); if (!o.winter) toon(c, (cc) => { cc.moveTo(4.4, -52.6); cc.quadraticCurveTo(5.7, -50.6, 4.4, -50); cc.quadraticCurveTo(3.1, -50.6, 4.4, -52.6); cc.closePath(); }, '#D8263C', { sh: 0, lw: 0.8 }); }
    else if (o.winter) { part(c, [[-3, -54.4], [-1.6, -55.5, 0, -54.9], [1.6, -55.7, 3.4, -54.9], [2.6, -51.7, 0.2, -51.6], [-2.2, -51.7, -3, -54.4]], '#C2405E', { sh: 0, lw: 0.9 }, (cc) => { fill(cc, [[-2, -54.2], [0, -54.5, 2.4, -54.5], [1.8, -52.5, 0.2, -52.5], [-1.4, -52.5, -2, -54.2]], '#4A1230'); fill(cc, [[-2, -54.6], [2.6, -55], [2.2, -53.8], [0, -53.6, -1.8, -53.6]], '#FFFFFF'); }); }
    else {
      toon(c, (cc) => shape(cc, [[-3, -53.6], [-1.2, -54.6, 0, -53.9], [1.6, -54.8, 4.6, -56], [2.6, -51.6, 0, -51.8], [-2.2, -52, -3, -53.6]]), '#C8344A', { sh: 0, lw: 1 }); tLine(c, (cc) => { cc.moveTo(-2.8, -53.4); cc.quadraticCurveTo(1.6, -52.6, 5.6, -57); }, TINK, 1, true);
      toon(c, (cc) => { cc.moveTo(4, -53.8); cc.quadraticCurveTo(5.3, -51.8, 4, -51.2); cc.quadraticCurveTo(2.7, -51.8, 4, -53.8); cc.closePath(); }, '#D8263C', { sh: 0, lw: 0.8 });
    }
  }
  /** The jagged edge up to which the frost has come: everything inside it, round the neck, is still green. */
  function frostRim(cc) { for (let i = 0; i <= 40; i++) { const q = i / 40 * TAU, r = (i % 2 ? 24 : 29) + 2.4 * Math.sin(i * 1.7), x = Math.cos(q) * r, y = -48 + Math.sin(q) * r; if (i) cc.lineTo(x, y); else cc.moveTo(x, y); } cc.closePath(); }
  /** A cluster of ice that has broken out of the road: [[x, y, height, half width, lean]…] in px, from the far ones to the near ones. */
  function iceSpikes(c, L, lw) {
    for (const [x, y, h, w, l] of L) {
      part(c, [[x - w, y], [x - w * 0.62 + l * 0.6, y - h * 0.62], [x + l, y - h], [x + w * 0.7 + l * 0.5, y - h * 0.5], [x + w, y], [x, y + w * 0.36, x - w, y]], PE.ICE, { sh: 0, lw: lw || 3 }, (cc) => {
        fill(cc, [[x + l, y - h], [x + w * 0.16 + l * 0.4, y - h * 0.44], [x + w * 0.1, y + w], [x + w * 2, y + w], [x + w * 2, y - h]], PE.ICE2);
        fill(cc, [[x - w * 0.62 + l * 0.6, y - h * 0.62], [x + l, y - h], [x - w * 0.1 + l * 0.5, y - h * 0.52]], '#FFFFFF');
        tLine(cc, (q) => { q.moveTo(x - w * 0.5, y - h * 0.12); q.lineTo(x - w * 0.36 + l * 0.2, y - h * 0.34); }, '#FFFFFF', w * 0.16, true);
      });
    }
  }
  /** The stalk of the staff along +x, the hand at (0, 0); its foot 46 behind, the blossom sits 33 ahead (blossom()). crystal: ice. */
  function staffStem(c, crystal) {
    const L = 79, col = crystal ? PE.ICE2 : '#7C8E3C'; c.save(); c.translate(-46, 0);
    tInkLine(c, (cc) => { cc.moveTo(0, 0); cc.bezierCurveTo(L * 0.3, 2.4, L * 0.55, -2.6, L * 0.8, 0.8); cc.quadraticCurveTo(L * 0.92, 2, L, 0); }, col, 2.8);
    tLine(c, (cc) => { cc.moveTo(2, -0.6); cc.bezierCurveTo(L * 0.3, 1.6, L * 0.55, -3.4, L * 0.8, 0); }, mix(col, '#FFFFFF', 0.4), 0.8, true);
    if (crystal) toon(c, (cc) => { for (const [u, h, s2] of [[0.62, 9, -1], [0.7, 7.6, 1], [0.8, 6, -1]]) { cc.moveTo(L * u - 2, 0); cc.lineTo(L * u + 5, s2 * h); cc.lineTo(L * u + 3, 0); cc.closePath(); } }, PE.FROST, { sh: 0, lw: 1.4 });
    else { leaf(c, L * 0.6, 0, -0.75, 12, PE.GRN); leaf(c, L * 0.7, 0, 0.8, 11, PE.PALE); leaf(c, L * 0.36, 0, -0.8, 8, PE.GRN); }
    c.restore();
  }
  /** The same stalk live in the hand at (x, y), turned by a, k = how long it looks (it points at us): so long and thin a picture is nearly all border. */
  function stemLive(ctx, N, wi, x, y, a, k) {
    const L = 79, col = wi ? PE.ICE2 : '#7C8E3C', go = (h, w, dy) => { ctx.beginPath(); ctx.moveTo(dy ? 2 : 0, dy); ctx.bezierCurveTo(L * 0.3, 2.4 + dy, L * 0.55, -2.6 + dy, L * 0.8, 0.8 + dy); if (!dy) ctx.quadraticCurveTo(L * 0.92, 2, L, 0); ctx.strokeStyle = h; ctx.lineWidth = w; ctx.stroke(); }, fil = (h, fn, w) => { ctx.beginPath(); fn(); if (w) { ctx.strokeStyle = TINK; ctx.lineWidth = w; ctx.stroke(); } if (h) { ctx.fillStyle = h; ctx.fill(); } };
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (k < 1) ctx.scale(k, 1); ctx.translate(-46, 0); ctx.lineCap = ctx.lineJoin = 'round'; go(TINK, 2.8 + K.TOL * 1.4, 0); go(K.ftCol(N, col), 2.8, 0); if (!N.far) go(K.ftCol(N, STEM_HI[wi]), 0.8, -0.8);
    if (wi) fil(K.ftCol(N, PE.FROST), () => { for (const [u, h, s2] of [[0.62, 9, -1], [0.7, 7.6, 1], [0.8, 6, -1]]) { ctx.moveTo(L * u - 2, 0); ctx.lineTo(L * u + 5, s2 * h); ctx.lineTo(L * u + 3, 0); ctx.closePath(); } }, 1.4);
    else {
      const lf = (half) => (() => { for (const [u, b, l, c] of STEM_LF) { if (half > 1 && c !== half - 2) continue; const C = Math.cos(b), S = Math.sin(b), X0 = (p, q) => L * u + (p * C - q * S) * l, Y0 = (p, q) => (p * S + q * C) * l; ctx.moveTo(L * u, 0); if (half !== 1) { ctx.quadraticCurveTo(X0(0.35, -0.34), Y0(0.35, -0.34), X0(1, 0), Y0(1, 0)); } else ctx.lineTo(X0(1, 0), Y0(1, 0)); ctx.quadraticCurveTo(X0(0.4, 0.272), Y0(0.4, 0.272), L * u, 0); ctx.closePath(); } });
      fil(K.ftCol(N, PE.GRN), lf(0), 2.4); fil(K.ftCol(N, PE.PALE), lf(3)); if (!N.far) fil(K.ftCol(N, STEM_SH), lf(1));
    }
    ctx.restore();
  }
  const STEM_HI = [mix('#7C8E3C', '#FFFFFF', 0.4), mix(PE.ICE2, '#FFFFFF', 0.4)], STEM_LF = [[0.6, -0.75, 12, 0], [0.7, 0.8, 11, 1], [0.36, -0.8, 8, 0]], STEM_SH = mix(celOf(PE.GRN), celOf(PE.PALE), 0.3);
  /** Its great blossom, seen from the front, round (0, 0). */
  function blossom(c, crystal) {
    if (crystal) {
      const pt = (r, k) => (cc) => { for (let i = 0; i < 8; i++) { const q = i / 8 * TAU - PI / 2, R1 = r * (i % 2 ? 0.74 : 1), w = 0.24 * k; cc.moveTo(0, 0); cc.lineTo(Math.cos(q - w) * R1 * 0.6, Math.sin(q - w) * R1 * 0.6); cc.lineTo(Math.cos(q) * R1, Math.sin(q) * R1); cc.lineTo(Math.cos(q + w) * R1 * 0.6, Math.sin(q + w) * R1 * 0.6); cc.closePath(); } };
      toon(c, pt(14, 1), PE.ICE, { sh: 0, lw: 2 }); c.fillStyle = tc(PE.ICE2); c.beginPath(); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU - PI / 2, R1 = 14 * (i % 2 ? 0.74 : 1); c.moveTo(0, 0); c.lineTo(Math.cos(q) * R1, Math.sin(q) * R1); c.lineTo(Math.cos(q + 0.24) * R1 * 0.6, Math.sin(q + 0.24) * R1 * 0.6); c.closePath(); } c.fill();
      toon(c, (cc) => { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; if (i) cc.lineTo(Math.cos(q) * 4, Math.sin(q) * 4); else cc.moveTo(4, 0); } cc.closePath(); }, '#FFFFFF', { sh: 1, lw: 1.5 }); return;
    }
    const pet = (r, wd, o) => (cc) => { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU + o, T = (u, v) => [Math.cos(q) * u - Math.sin(q) * v, Math.sin(q) * u + Math.cos(q) * v], B = T(r * 0.7, -wd), C = T(r * 1.12, 0), D2 = T(r * 0.7, wd), E = T(r * 0.2, -wd * 0.6), F = T(r * 0.2, wd * 0.6), G2 = T(r * 1.1, -wd * 0.7), H = T(r * 1.1, wd * 0.7); cc.moveTo(0, 0); cc.quadraticCurveTo(E[0], E[1], B[0], B[1]); cc.quadraticCurveTo(G2[0], G2[1], C[0], C[1]); cc.quadraticCurveTo(H[0], H[1], D2[0], D2[1]); cc.quadraticCurveTo(F[0], F[1], 0, 0); cc.closePath(); } };
    const F = pet(9.6, 5, -0.25); c.beginPath(); F(c); c.lineJoin = 'round'; c.strokeStyle = TINK; c.lineWidth = 5; c.stroke(); c.fillStyle = '#D9E0CC'; c.fill(); c.save(); c.clip(); c.translate(-0.9, -1.2); c.beginPath(); F(c); c.fillStyle = '#FFFFFF'; c.fill(); c.restore();
    tLine(c, (cc) => { for (let i = 0; i < 6; i++) { const q = (i + 0.5) / 6 * TAU - 0.25; cc.moveTo(Math.cos(q) * 3, Math.sin(q) * 3); cc.lineTo(Math.cos(q) * 7, Math.sin(q) * 7); } }, TINK, 1.1, true);
    tLine(c, (cc) => { for (let i = 0; i < 6; i++) { const q = i / 6 * TAU - 0.25; cc.moveTo(Math.cos(q) * 4.4, Math.sin(q) * 4.4); cc.lineTo(Math.cos(q) * 7.8, Math.sin(q) * 7.8); } }, '#C3CDBB', 1, true);
    toon(c, (cc) => circ(cc, 0, 0, 3.4), '#FFD23F', { sh: 0.9, lw: 1.5 });
  }
  /** The crystal of the winter staff, live (as a picture nine tenths of it were empty): ink, pale spikes, their dark halves, the heart. All its corners once, [ink, pale, dark]. */
  let CRYSTAL = null;
  function crystalLive(ctx, N, x, y, a, k) {
    if (!CRYSTAL) { const I = [], L = [], D = [], P = (A, q, r) => A.push(Math.cos(q) * r, Math.sin(q) * r); for (let i = 0; i < 8; i++) { const q = i / 8 * TAU - PI / 2, r = 14 * (i % 2 ? 0.74 : 1), s = r * 0.6; P(I, q - PI / 8, 7); if (!(i % 2)) P(I, q - 0.39, s + 0.2); P(I, q, r + 2.3); if (!(i % 2)) P(I, q + 0.39, s + 0.2); L.push(0, 0); P(L, q - 0.24, s); P(L, q, r); P(L, q + 0.24, s); D.push(0, 0); P(D, q, r); P(D, q + 0.24, s); } CRYSTAL = [[I, 0], [L, 4], [D, 3]]; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(k, k);
    CRYSTAL.forEach(([A, n], j) => { ctx.beginPath(); for (let i = 0; i < A.length; i += 2) if (n ? (i / 2) % n : i) ctx.lineTo(A[i], A[i + 1]); else ctx.moveTo(A[i], A[i + 1]); ctx.closePath(); ctx.fillStyle = j ? K.ftCol(N, j > 1 ? PE.ICE2 : PE.ICE) : TINK; ctx.fill(); });
    for (const [r, col] of [[5, TINK], [3.3, K.ftCol(N, '#FFFFFF')]]) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const q = i / 6 * TAU; if (i) ctx.lineTo(Math.cos(q) * r, Math.sin(q) * r); else ctx.moveTo(r, 0); } ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
    ctx.restore();
  }
  /** The braid from its root (0, 0): plaits along a curve, a tie at the end. bend -1..1. */
  function braid(c, hair, pts, w, frost) {
    const R = spline(pts.map((q, i) => [q[0] + w * i * 0.9, q[1] + Math.abs(w) * i * 0.2]), 9);
    for (let i = 0; i < 9; i++) { const q = R[i], n = R[i + 1], a = Math.atan2(n[1] - q[1], n[0] - q[0]), r = 4 - i * 0.2; toon(c, (cc) => { ell(cc, q[0], q[1], r, r * 0.78, a + (i % 2 ? 0.55 : -0.55)); }, frost ? mix(hair, PE.ICE, i / 11) : hair, { sh: 0.9, lw: 1.7 }); }
    const e = R[9], a = Math.atan2(e[1] - R[8][1], e[0] - R[8][0]); c.save(); c.translate(e[0], e[1]); c.rotate(a);
    part(c, [[-1, -1.8], [4, -4.4, 8.4, -1.6], [6, 0], [8, 2.6], [3, 3.6, -1, 1.8]], frost ? PE.ICE : hair, { sh: 0.8, lw: 1.5 }); toon(c, (cc) => ell(cc, -0.6, 0, 1.5, 2.6, 0), frost ? PE.ICE2 : PE.POPPY, { sh: 0, lw: 1.2 }); c.restore();
  }
  const BRAID = [[0, 0], [4.4, 9], [4, 19], [8.4, 27], [16, 30]], BRAID_B = [[0, 0], [1.6, 9], [-1, 18], [1.4, 27], [0, 35]];

  // ---- her cloak: closed like a bud, open like a flower. The two great petals hang from the shoulders, (0, 0) = where they are pinned; open 0..1 ----
  const PIN_L = [-10, -47], PIN_R = [8, -47], angL = (o) => lerp(-0.16, 0.5, o), angR = (o) => lerp(0.44, -0.32, o);
  function petalL(c) {
    c.save(); c.translate(-PIN_L[0], -PIN_L[1]);
    part(c, [[-3, -49], [-13, -51, -15, -43], [-21, -31, -24.6, -16], [-26.6, -8, -34, -4.6], [-27, 1, -20, -1.6], [-16, 0.8, -12.4, 1.6], [-10.6, -6, -10, -14], [-8.6, -32, -3, -49]], PE.GRN, { sh: 3 }, (cc) => {
      fill(cc, [[-3, -49], [-8.6, -32, -10, -14], [-10.6, -6, -12.4, 1.6], [-17, 1, -16, -2], [-15.6, -20, -3, -49]], PE.PALE);
      veins([[-11, -44, -19, -26, -21.6, -4], [-8.4, -44, -15.4, -26, -16.4, -2], [-13.6, -42, -22.4, -26, -28, -5]], PE.DEEP, 1.3)(cc);
    }); c.restore();
  }
  function petalR(c) {   // the wind lifts it, the cream lining shows
    c.save(); c.translate(-PIN_R[0], -PIN_R[1]);
    part(c, [[5, -36], [15, -26, 19, -13], [22, -6, 30, -4], [23, 1.4, 15, -0.6], [11, -8, 8.6, -18], [6, -28, 5, -36]], PE.CREAM, { sh: 2 }, veins([[7, -30, 13, -18, 16, -3], [10, -29, 18, -16, 22, -4]], celOf(PE.CREAM), 1.2));
    part(c, [[2.4, -49], [13, -51.4, 15, -43], [24, -33, 30, -21], [35, -14, 45, -16], [41, -6, 32, -5], [27, -4.6, 24, -1.6], [21, -11, 15.6, -20], [8, -32, 2.4, -49]], PE.GRN, { sh: 3 }, (cc) => {
      fill(cc, [[2.4, -49], [8, -32, 15.6, -20], [21, -11, 24, -1.6], [27, -3, 27, -7], [20, -24, 2.4, -49]], PE.PALE);
      veins([[9, -44, 22, -28, 31, -7], [11.6, -45, 25, -31, 38, -11]], PE.DEEP, 1.3)(cc);
    }); c.restore();
  }
  /** Both petals live over the body: l and r = [x, y, turn, size, how much they bend towards the hem]. The cream lining of the right one, then the green of both in one go: ink, colour, shade, light edge, veins. */
  const PET = [[PIN_L, [[-3, -49], [-13, -51, -15, -43], [-21, -31, -24.6, -16], [-26.6, -8, -34, -4.6], [-27, 1, -20, -1.6], [-16, 0.8, -12.4, 1.6], [-10.6, -6, -10, -14], [-8.6, -32, -3, -49]], [[-34, -4.6], [-27, 1, -20, -1.6], [-18.4, -0.4, -16, -2], [-16, -4.8], [-20, -4.4], [-27, -2, -32, -5.6]], [[-3, -49], [-8.6, -32, -10, -14], [-10.6, -6, -12.4, 1.6], [-17, 1, -16, -2], [-15.6, -20, -3, -49]], [[-11, -44, -19, -26, -21.6, -4], [-8.4, -44, -15.4, -26, -16.4, -2], [-13.6, -42, -22.4, -26, -28, -5]]],
    [PIN_R, [[2.4, -49], [13, -51.4, 15, -43], [24, -33, 30, -21], [35, -14, 45, -16], [41, -6, 32, -5], [27, -4.6, 24, -1.6], [21, -11, 15.6, -20], [8, -32, 2.4, -49]], [[15, -43], [24, -33, 30, -21], [35, -14, 45, -16], [41, -6, 32, -5], [27, -4.6, 24, -1.6], [23, -5], [26.4, -7.4, 30.2, -8], [38, -9, 40.6, -17], [33.2, -17, 28.2, -24], [22.2, -36, 14.4, -43.6]], [[2.4, -49], [8, -32, 15.6, -20], [21, -11, 24, -1.6], [27, -3, 27, -7], [20, -24, 2.4, -49]], [[9, -44, 22, -28, 31, -7], [11.6, -45, 25, -31, 38, -11]]]];
  const PET_IN = [[5, -36], [15, -26, 19, -13], [22, -6, 30, -4], [23, 1.4, 15, -0.6], [11, -8, 8.6, -18], [6, -28, 5, -36]], PET_IV = [[7, -30, 13, -18, 16, -3], [10, -29, 18, -16, 22, -4]], CREAM_D = celOf(PE.CREAM), GRN_D = celOf(PE.GRN);
  function petalsLive(ctx, N, l, r) {
    const m = [l, r], xy = (i, x, y) => { const q = m[i], u = x - PET[i][0][0], v = y - PET[i][0][1], b = q[2] + q[4] * v / 50, C = Math.cos(b) * q[3], S = Math.sin(b) * q[3]; return [q[0] + u * C - v * S, q[1] + u * S + v * C]; };
    const add = (i, L) => { L.forEach((q, j) => { const p = xy(i, q[q.length - 2], q[q.length - 1]); if (!j) ctx.moveTo(p[0], p[1]); else if (q.length === 2) ctx.lineTo(p[0], p[1]); else { const c = xy(i, q[0], q[1]); ctx.quadraticCurveTo(c[0], c[1], p[0], p[1]); } }); ctx.closePath(); }, vein = (i, L) => { for (const v of L) { const a = xy(i, v[0], v[1]), b = xy(i, v[2], v[3]), c = xy(i, v[4], v[5]); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(b[0], b[1], c[0], c[1]); } };
    const go = (j, col) => { ctx.beginPath(); add(1, PET[1][j]); add(0, PET[0][j]); ctx.fillStyle = K.ftCol(N, col); ctx.fill(); }, pen = (col, w) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }; ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath(); add(1, PET_IN); pen(TINK, 5.2); ctx.fillStyle = K.ftCol(N, PE.CREAM); ctx.fill(); if (!N.far) { ctx.beginPath(); vein(1, PET_IV); pen(K.ftCol(N, CREAM_D), 1.2); }
    ctx.beginPath(); add(1, PET[1][1]); pen(TINK, 5.2); ctx.beginPath(); add(0, PET[0][1]); pen(TINK, 5.2); go(1, PE.GRN); if (!N.far) go(2, GRN_D); go(3, PE.PALE); if (!N.far) { ctx.beginPath(); vein(1, PET[1][4]); vein(0, PET[0][4]); pen(K.ftCol(N, PE.DEEP), 1.3); }
  }
  /** The lining behind her, (0, 0) = between the shoulders. */
  function lining(c) { part(c, [[-10, 0], [-22, 14, -25, 40], [-19, 45], [-13, 49.4], [-6, 45], [1, 49.6], [8, 45], [16, 49.4], [24, 44], [28, 24, 11, 0]], mix(PE.CREAM, '#7A6A4A', 0.4), { sh: 2.4 }, veins([[-4, 6, -10, 26, -12, 44], [4, 6, 10, 26, 14, 44]], mix(PE.CREAM, '#5A4A32', 0.55), 1.4)); }
  /** The same, live: only a hand's breadth of it looks out on both sides, so it is one shape with its shade on the right and below. */
  const LINING = mix(PE.CREAM, '#7A6A4A', 0.4);
  function liningLive(ctx, N) {
    const go = () => { ctx.beginPath(); shape(ctx, [[-10, 0], [-22, 14, -25, 40], [-19, 45], [-13, 49.4], [-6, 45], [1, 49.6], [8, 45], [16, 49.4], [24, 44], [28, 24, 11, 0]]); }; go(); ctx.fillStyle = K.ftCol(N, celOf(LINING)); ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.beginPath(); shape(ctx, [[-9.4, 1], [-21, 15, -23.7, 39], [-19.4, 42.2], [-14.2, 46.6], [-7.4, 42.4], [-0.4, 46.8], [6.6, 42.4], [14.6, 46.6], [22, 41.4], [25.6, 23, 9.6, 1]]); ctx.fillStyle = K.ftCol(N, LINING); ctx.fill();
  }
  /** The collar of sepals over both shoulders; froze: null or the height up to which the frost has climbed. */
  function sepals(c, col, dark, froze) {
    const S = [[-11, -50.6, -19.4, -36.4, 5.4], [11, -50.6, 19.8, -36.8, 5.4], [-5.4, -50, -8.6, -34.6, 5], [5.4, -50, 8.8, -34.8, 5]];
    for (const [x, y, tx, ty, w] of S) {
      const sd = x < 0 ? -1 : 1, mx = lerp(x, tx, 0.5), my = lerp(y, ty, 0.5);
      part(c, [[x - w, y + 0.6], [mx - w * 1.1 + (sd < 0 ? -1 : 0), my, tx, ty], [mx + w * 1.1 + (sd > 0 ? 1 : 0), my, x + w, y + 0.6], [x, y - 2, x - w, y + 0.6]], col, { sh: 1.8, lw: 2 }, (cc) => {
        if (froze != null) { cc.fillStyle = PE.ICE; cc.beginPath(); cc.moveTo(-40, -20); cc.lineTo(-40, froze); for (let i = 0; i <= 26; i++) cc.lineTo(-40 + i * 3.1, froze + (i % 2 ? -2.2 : 1.4) + (i % 3) * 0.7); cc.lineTo(40, -20); cc.closePath(); cc.fill(); cc.strokeStyle = '#FFFFFF'; cc.lineWidth = 1.3; cc.stroke(); }
        tLine(cc, (q) => { q.moveTo(x, y); q.quadraticCurveTo(mx, my, lerp(x, tx, 0.86), lerp(y, ty, 0.86)); }, froze != null ? 'rgba(40,60,90,0.45)' : dark, 1.2, true);
      });
    }
  }
  const pin = (c) => toon(c, (cc) => circ(cc, 0, -49.6, 2.7), '#E8B23A', { sh: 0.8, lw: 1.4 });
  function bodice(c, D, bw, col, deco) { part(c, [[-11.4 * bw + 4, -50.6], [-11.4 * bw - 1.6, -50.2, -11.8 * bw, -44], [-10.8 * bw, -38, -8.2 * bw, -32], [0, -29.6, 8.2 * bw, -32], [10.8 * bw, -38, 11.8 * bw, -44], [11.4 * bw + 1.6, -50.2, 11.4 * bw - 4, -50.6]], col, { sh: 2.6, hl: [-5.6 * bw, -45.4, 2.8, 1.6, -0.3] }, deco); }
  /** One end of the sash, (0, 0) = the knot. */
  function sashEnd(c, col, two) { if (two) part(c, [[-0.6, 0], [-1.2, 9, 0.8, 21.4], [2.8, 19.4], [5.2, 21.2], [4.4, 9, 2.4, 0]], col, { sh: 1, lw: 1.6 }); else part(c, [[-2.2, 0], [-6.6, 7, -7.2, 18], [-4.4, 16.6], [-2.4, 19], [-1.6, 9, 0.8, 0]], col, { sh: 1, lw: 1.6 }); }
  /** The long dress. o: {col, top, sash, hem, ice}. P.q: kl, kr 0..1 = how far her right (screen left) and her left knee lift it, sw -1..1 = the hem swings, wide = how far the feet stand apart. Kneeling it lies on the road in folds. */
  function longDress(c, D, P, bw, o) {
    const q = P.q || {}, kl = num(q.kl, 0) * 6 + num(q.up, 0), kr = num(q.kr, 0) * 6 + num(q.up, 0), s = num(q.sw, 0) * 2.2, kn = clamp(num(P.by, 0) / (D.h || 1), 0, 15), W = num(q.wide, 1) + kn * 0.035, y = (v) => v - kn * 0.94, S = [[-8.4 * bw, -34], [-14.6 * W, y(-25), -13.4 * W, y(-13)], [-13.4 * W + s * 0.5, y(-6), -15 * W + s, y(-2 - kl)], [-10.6 * W + s, y(0.8 - kl), -6 + s, y(-1.6 - kl * 0.7)], [-2 + s, y(0.8 - (kl + kr) * 0.3), 2 + s, y(-2 - kr * 0.5)], [6 + s, y(0.4 - kr), 10 * W + s, y(-2.4 - kr)], [14 * W + s, y(-1 - kr), 18 * W + s * 1.2, y(-3.6 - kr * 0.8)], [14.6 * W + s * 0.5, y(-12), 13 * W, y(-20)], [12, -28, 8.4 * bw, -34]];
    inLegs(c, P, () => part(c, S, o.col, { sh: 2.6 }, (cc) => {
      fill(cc, [[3, -30], [9, y(-18), 9.6 + s, 2], [26, 2], [24, -34]], celOf(o.col)); const kx = kl > kr ? -6.4 : 4, ky = Math.max(kl, kr) * 0.8; fill(cc, [[kx - 4, -27], [kx + 3.4, y(-20) - ky, kx + 3, y(-12) - ky], [kx + 2.4, y(-5), kx + 4 + s, 1], [kx - 2 + s, 1], [kx - 1, y(-12), kx - 4, -27]], mix(o.col, '#FFFFFF', 0.35));   // the light on the knee that comes forward
      tLine(cc, (g) => { g.moveTo(-6, -31); g.quadraticCurveTo(-10.4 * W, y(-17), -8.6 * W + s, y(-2)); g.moveTo(-2.6, -31); g.quadraticCurveTo(-3.6, y(-16), -2.4 + s, y(-3)); g.moveTo(5, -30); g.quadraticCurveTo(11.6 * W, y(-16), 13 * W + s, y(-4)); }, dk(o.col, 0.72), 1.2, true);
      if (o.hem) tLine(cc, (g) => { g.moveTo(-15 * W + s, y(-4.6 - kl)); g.quadraticCurveTo(-10.6 * W + s, y(-2 - kl), -6 + s, y(-4.4 - kl * 0.7)); g.quadraticCurveTo(-2 + s, y(-2 - (kl + kr) * 0.3), 2 + s, y(-4.8 - kr * 0.5)); g.quadraticCurveTo(6 + s, y(-2.4 - kr), 10 * W + s, y(-5.2 - kr)); g.quadraticCurveTo(14 * W + s, y(-4 - kr), 18 * W + s, y(-6 - kr * 0.8)); }, o.hem, 1.7, true);
    }));
    if (o.ice) inLegs(c, P, () => toon(c, (cc) => { for (const [x, y0, h, k] of [[-12.6, -2, 5, kl], [-8.4, -1, 7, kl], [-3.6, -1.4, 5, kl * 0.6], [0.8, -1.6, 7.4, (kl + kr) * 0.4], [5.6, -1.6, 5, kr], [9.6, -2, 7, kr], [14, -2.6, 5, kr]]) { const X0 = x * (Math.abs(x) > 5 ? W : 1) + s, Y0 = y(y0 - k); cc.moveTo(X0 - 1.8, Y0); cc.lineTo(X0 + 1.8, Y0); cc.lineTo(X0 + 0.4, Y0 + h * 0.7); cc.closePath(); } }, PE.FROST, { sh: 0, lw: 1.4 }));
    bodice(c, D, bw, o.top || o.col, (cc) => { tLine(cc, (g) => { g.moveTo(-9, -47); g.quadraticCurveTo(-3, -40, -2, -34); g.moveTo(9, -47); g.quadraticCurveTo(3, -40, 2, -34); g.moveTo(-6, -48); g.quadraticCurveTo(0, -42, 6, -48); }, celOf(o.top || o.col), 1.2, true); });
    toon(c, (cc) => { cc.moveTo(-4, -50.6); cc.quadraticCurveTo(0, -45, 4, -50.6); cc.closePath(); }, D.skin, { sh: 0, lw: 1.3 });
    if (!q.live) inLegs(c, P, () => { for (const two of [false, true]) { c.save(); c.translate(-2.4, -31); c.rotate(-0.12 * num(q.sw, 0)); sashEnd(c, o.sash, two); c.restore(); } });
    toon(c, (cc) => shape(cc, [[-8.6 * bw, -36.6], [0, -34, 8.6 * bw, -36.6], [8.8 * bw, -30.6], [0, -28, -8.8 * bw, -30.6]]), o.sash, { sh: 1.4, lw: 1.7 });
    if (!q.live) knot(c, o.sash);
  }
  const knot = (c, col) => toon(c, (cc) => ell(cc, -2.8, -31.8, 2.7, 3, 0.3), mix(col, '#FFFFFF', 0.18), { sh: 0.8, lw: 1.3 });
  /** The staff in the hand of the hero (portraits, his run from behind, his poses): upright, the blossom above; where the arm is stretched out it follows the arm. */
  function heldStaff(c, g) {
    const flat = clamp((Math.abs(Math.cos(g.ang)) - 0.55) / 0.4, 0, 1) * (g.hy < -50 ? 1 : 0.6), sd = g.hx < 0 ? -1 : 1, up = -PI / 2 + sd * 0.24, to = Math.cos(g.ang) * sd > 0 ? (sd > 0 ? -0.35 : -PI + 0.35) : up, a = lerp(up, to, flat);
    c.save(); c.translate(g.hx, g.hy); c.rotate(a); c.scale(0.86, 0.86); c.translate(11, 0); staffStem(c, false); c.translate(33, 0); c.rotate(-a); blossom(c, false); c.restore();
  }
  const beat = (P, late, n) => Math.sin(TAU * (num(P.ph, 0) * (n || 1) - (late || 0)));
  /** From behind: three great petals that open at every step, the collar, the braid down her back. It also covers the short cape the game gives everybody from behind. */
  function backSide(c, D, P) {
    const o = P.run != null ? 0.42 + 0.34 * beat(P, 0.15, 2) : num(P.flare, 0) ? 0.95 : 0.4, w = beat(P, 0.2);
    const side = (sd) => { c.save(); c.translate(sd * 8, -48); c.rotate(-sd * lerp(-0.18, 0.25, o) + 0.02 * w); c.scale(sd, 0.93); part(c, [[-5, -2.6], [9, -4.6, 9.6, 6], [13.4, 22, 12.4, 38], [13.6, 44, 16.6, 47], [11, 51.4, 5, 50], [0, 44, -1.4, 34], [-5, 14, -5, -2.6]], PE.GRN, { sh: 2.6 }, (cc) => { fill(cc, [[-5, -2.6], [-5, 14, -1.4, 34], [0, 44, 5, 50.4], [9, 52, 6, 40], [4, 18, -5, -2.6]], PE.PALE); veins([[2, 2, 9, 20, 10, 46], [-1, 2, 5, 22, 5, 48]], PE.DEEP, 1.3)(cc); }); c.restore(); };
    part(c, [[-10, -50], [-14 - 3 * o, -30, -13 - 5 * o, -9], [-9, -4 + w, -6, -8 + w], [0, 4, 6, -8 - w], [9, -4 - w, 13 + 5 * o, -9], [14 + 3 * o, -30, 10, -50]], PE.DEEP, { sh: 2.4 }, veins([[0, -46, 0.6, -26, 0, -4], [-5, -46, -7, -26, -8, -9], [5, -46, 7, -26, 8, -9]], dk(PE.DEEP, 0.4), 1.3));
    side(-1); side(1); sepals(c, PE.DEEP, dk(PE.DEEP, 0.6), null);
    c.save(); c.translate(0, -57); braid(c, D.hair, BRAID_B, -1.6 * beat(P, 0.28), false); c.restore();
  }
  const SPRING = { col: PE.CREAM, top: PE.PALE, sash: PE.POPPY, hem: PE.GRN }, WINTER = { col: PE.ICE, top: '#A9C4DC', sash: '#B8324A', hem: '#FFFFFF', ice: 1 };
  function springSleeve(c, D, g, w) { if (!(g.hx < 1e6)) return; K.sleeve(c, g, w, PE.GRN, 1, 2.2); const x = lerp(g.ex, g.hx, 0.72), y = lerp(g.ey, g.hy, 0.72); toon(c, (cc) => ell(cc, x, y, 1.5, w * 0.6, Math.atan2(g.hy - g.ey, g.hx - g.ex)), '#E8B23A', { sh: 0, lw: 1.1 }); }
  function winterSleeve(c, D, g, w) {
    if (!(g.hx < 1e6)) return;
    K.sleeve(c, g, w, '#A9C4DC', 1.5, 1.6); { const a1 = Math.atan2(g.ey - g.sy, g.ex - g.sx); c.save(); c.translate(g.sx, g.sy); c.rotate(a1); part(c, [[0, -w * 0.64], [6.4, -w * 0.64], [8.8, -w * 0.36], [6.6, -w * 0.1], [9.4, w * 0.2], [6.8, w * 0.42], [8, w * 0.64], [0, w * 0.64]], PE.GRN, { sh: 0, lw: 0 }); tLine(c, (cc) => { cc.moveTo(6.4, -w * 0.62); cc.lineTo(8.8, -w * 0.36); cc.lineTo(6.6, -w * 0.1); cc.lineTo(9.4, w * 0.2); cc.lineTo(6.8, w * 0.42); cc.lineTo(7.8, w * 0.6); }, '#FFFFFF', 1.2, true); c.restore(); }
    const x = lerp(g.ex, g.hx, 0.5), y = lerp(g.ey, g.hy, 0.5), a = Math.atan2(g.hy - g.ey, g.hx - g.ex);
    c.save(); c.translate(x, y); c.rotate(a); toon(c, (cc) => { cc.moveTo(-2.4, -w * 0.78); for (let i = 0; i < 4; i++) { cc.lineTo(1.4 + (i % 2) * 0.8, -w * 0.78 + i * w * 0.39 + 0.4); cc.lineTo(4.6, -w * 0.78 + i * w * 0.39 + w * 0.2); } cc.lineTo(1.4, w * 0.78); cc.lineTo(-2.4, w * 0.78); cc.closePath(); }, PE.FROST, { sh: 0, lw: 1.4 }); c.restore();
  }
  K.define('persephone', {
    skin: '#B97F55', hair: '#5E3D26', cloth: PE.GRN, cloth2: PE.CREAM, cape: PE.GRN, belt: PE.POPPY, boot: PE.DEEP, eye: '#5E3A1A', build: 0.95, h: 1.02, dress: 1, bands: null, key: 'barley_crown', prop: 'bloom_staff', hold: 1, runBox: { x0: -46, y0: -114, w: 98, h: 120 }, rage: 'persephone_winter',
    drawKey(c, D, id, layer, front, P) {
      const q = P.q || {}; if (!front && K.actSize) K.actSize(c, D, P);
      if (layer === 'back') {
        if (!front) { if (!P.ghost) backSide(c, D, P); return; }
        if (!q.live && !P.closeup) inLegs(c, P, () => { c.save(); c.translate(0, -50); lining(c); c.restore(); });
        inHead(c, P, () => part(c, [[-11, -66], [-16, -58, -13, -49], [0, -44, 13, -49], [16, -58, 11, -66]], D.hair, { sh: 2 })); return;
      }
      if (!front) {   // the back of her head: the parting runs down to the braid; the crown, seen from the other side
        part(c, [[-11.6, -56], [-14.4, -73.6, 0, -73.8], [14.4, -73.6, 11.6, -56], [8, -50.4, 0, -50.8], [-8, -50.4, -11.6, -56]], D.hair, { sh: 2.2, lw: 2.2 }, (cc) => tLine(cc, (g) => { g.moveTo(0, -73); g.lineTo(0, -60); g.moveTo(-2, -71.6); g.quadraticCurveTo(-10, -66, -3, -55); g.moveTo(2, -71.6); g.quadraticCurveTo(10, -66, 3, -55); }, mix(D.hair, '#FFFFFF', 0.24), 1.1, true));
        c.save(); c.translate(0, -68); c.scale(-0.86, 0.84); c.translate(0, 68); barleyCrown(c, P.run != null ? beat(P, 0.2, 2) : 0.3); c.restore(); return;   // (a little lower than from the front: what she throws must be seen over it)
      }
      partedHair(c, D, null);
      if (!q.live && !P.closeup) { c.save(); c.translate(11, -58); braid(c, D.hair, BRAID, beat(P, 0.22), false); c.restore(); }
      if (!q.noCrown) barleyCrown(c, q.nod != null ? q.nod : beat(P, 0.2, 2)); poppy(c, -12.4, -58.6, 3.2, 0.4); if (P.closeup) coldSide(c, D);
    },
    drawFace: persephoneFace,
    drawTorso(c, D, P, bw, front) {
      longDress(c, D, front === false ? Object.assign({}, P, { q: { sw: beat(P, 0.12), kl: Math.max(0, beat(P)) * 0.7, kr: Math.max(0, -beat(P)) * 0.7 } }) : P.q ? P : Object.assign({}, P, { q: { sw: beat(P, 0.12) } }), bw, SPRING); if (front === false || (P.q && P.q.live)) return;
      const o = P.run != null ? 0.3 + 0.2 * beat(P, 0.15, 2) : 0.3; inLegs(c, P, () => { c.save(); c.scale(0.94, 1); c.save(); c.translate(PIN_L[0], PIN_L[1]); c.rotate(angL(o)); petalL(c); c.restore(); c.save(); c.translate(PIN_R[0], PIN_R[1]); c.rotate(angR(o)); petalR(c); c.restore(); c.restore(); });
      sepals(c, PE.DEEP, dk(PE.DEEP, 0.6), null); pin(c);
    },
    drawProp(c, D, g) { heldStaff(c, g); },
    overArm(c, D, g, A, bw, front, P, w) { springSleeve(c, D, g, w); }
  });
  /** In the close-up: the right half of her face in cool shade, frost on the lashes there, a drop of red juice at the mouth. */
  function coldSide(c, D) {
    c.save(); c.beginPath(); circ(c, 0, -61, 10.4); c.clip(); c.fillStyle = 'rgba(62,92,178,0.24)'; c.beginPath(); c.moveTo(1.4, -80); c.quadraticCurveTo(-1.4, -61, 2, -46); c.lineTo(20, -46); c.lineTo(20, -80); c.closePath(); c.fill(); c.restore();
    tLine(c, (cc) => { for (const [x, y, a] of [[2.2, -63.8, -2.1], [4, -65, -1.7], [6, -65, -1.35], [7.8, -63.8, -0.95]]) { cc.moveTo(x, y); cc.lineTo(x + Math.cos(a) * 1.9, y + Math.sin(a) * 1.9); } }, PE.FROST, 0.75, true);
    toon(c, (cc) => { cc.moveTo(3.7, -54.6); cc.quadraticCurveTo(4.9, -52.4, 3.7, -51.8); cc.quadraticCurveTo(2.5, -52.4, 3.7, -54.6); cc.closePath(); }, '#D8263C', { sh: 0, lw: 0.4 }); void D;
  }
  // ---- winter: long blades of ice with a dark lining, torn open by the storm. [root, control, tip, control, root], from the far ones to the near ones; each hangs from its first point ----
  const BLADES = [
    [[-7, -51], [-26, -66, -47, -58], [-35, -48, -30, -37], [-18, -34, -4, -36]], [[7, -51], [27, -69, 51, -64], [40, -51, 33, -38], [18, -34, 4, -36]],
    [[-6, -48], [-34, -48, -58, -31], [-42, -29, -33, -19], [-18, -14, -3, -22]], [[6, -48], [36, -50, 62, -36], [46, -32, 37, -20], [18, -14, 3, -22]],
    [[-5, -44], [-28, -32, -49, -5], [-34, -8, -24, 0.5], [-10, 2, 0, -6]], [[5, -44], [30, -34, 54, -8], [38, -10, 27, 0.5], [10, 2, 0, -6]]];
  const FOLD = [1.0, 0.62, 0.3];   // how far each pair folds down when the flower closes
  function blade(c, L) {
    const a = L[0], tip = [L[1][2], L[1][3]]; c.save(); c.translate(-a[0], -a[1]);
    part(c, L, PE.DARK, { sh: 0, lw: 2.6 }, (cc) => {
      cc.beginPath(); shape(cc, L); cc.strokeStyle = tc(PE.ICE2); cc.lineWidth = 9.4; cc.lineJoin = 'round'; cc.stroke(); cc.strokeStyle = PE.ICE; cc.lineWidth = 6.6; cc.stroke();
      cc.beginPath(); cc.moveTo(a[0], a[1]); cc.quadraticCurveTo(L[1][0], L[1][1], tip[0], tip[1]); cc.strokeStyle = PE.FROST; cc.lineWidth = 2.6; cc.stroke();
      cc.save(); cc.beginPath(); frostRim(cc); cc.clip(); cc.beginPath(); shape(cc, L); cc.strokeStyle = tc(PE.DEEP); cc.lineWidth = 9.4; cc.stroke(); cc.strokeStyle = tc(PE.GRN); cc.lineWidth = 6.6; cc.stroke(); cc.restore();   // the last green
      tLine(cc, (q) => { for (const k of [0.28, 0.5, 0.74]) { const x = lerp(a[0], L[3][0], k), y = lerp(a[1], L[3][1], k); q.moveTo(x, y); q.quadraticCurveTo(lerp(x, tip[0], 0.34), lerp(y, tip[1], 0.34) - 3, lerp(x, tip[0], 0.6), lerp(y, tip[1], 0.6)); } }, '#3E4C66', 1.3, true);
    }); c.restore();
  }
  // Live: a turned picture of such a long crescent is mostly empty and cost more than all the rest of her. So every blade is cut once into its nested forms (ice, a darker edge, the dark
  // inside, the last green at the root), as points round its root, and the two of a pair are filled together: four to six paths a pair, the same look, free to turn.
  let CUT = null; const BM = [[0, 0, 0, 0], [0, 0, 0, 0]];
  function cutBlade(L) {
    const a = L[0], quad = (p, c, e, n) => { const R = []; for (let i = 0; i < n; i++) { const u = i / n, v = 1 - u; R.push([v * v * p[0] + 2 * u * v * c[0] + u * u * e[0] - a[0], v * v * p[1] + 2 * u * v * c[1] + u * u * e[1] - a[1]]); } return R; }, end = (q) => q.slice(-2);
    const up = quad(a, L[1], end(L[1]), 18), lo = quad(end(L[2]), L[3], end(L[3]), 12), B = up.concat(quad(end(L[1]), L[2], end(L[2]), 9), lo, [[end(L[3])[0] - a[0], end(L[3])[1] - a[1]]]), n = B.length, tip = up.length, l = Math.hypot(B[tip][0], B[tip][1]), ex = B[tip][0] / l, ey = B[tip][1] / l;
    const D = (x, y) => { let m = 1e9; for (let i = 0; i < n; i++) { const p = B[i], q = B[(i + 1) % n], dx = q[0] - p[0], dy = q[1] - p[1], u = clamp(((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), X0 = p[0] + dx * u - x, Y0 = p[1] + dy * u - y; m = Math.min(m, X0 * X0 + Y0 * Y0); } return Math.sqrt(m); };
    const S = B.map((p) => p[0] * ex + p[1] * ey), H = B.map((p) => p[1] * ex - p[0] * ey), s0 = Math.min(...S), s1 = Math.max(...S), P = (t, h) => [t * ex - h * ey, t * ey + h * ex];
    const cut = (t, d) => { let a0 = 1e9, a1 = -1e9; for (let i = 0; i < n; i++) { const j = (i + 1) % n; if ((S[i] - t) * (S[j] - t) > 0 || S[i] === S[j]) continue; const h = lerp(H[i], H[j], (t - S[i]) / (S[j] - S[i])); a0 = Math.min(a0, h); a1 = Math.max(a1, h); } let hm = 0, m = -1; for (let i = 1; i < 9; i++) { const h = lerp(a0, a1, i / 9), v = D(...P(t, h)); if (v > m) { m = v; hm = h; } } if (m < d) return null; const go = (out) => { let i = hm, o = out; for (let k = 0; k < 7; k++) { const h = (i + o) / 2; if (D(...P(t, h)) >= d) i = h; else o = h; } return i; }; return [t, go(a0), go(a1)]; };
    const inset = (d) => { const N = 7, R = []; for (let i = 0; i <= N; i++) { const q = cut(lerp(s0, s1, i / N), d); if (q) R.push(q); } for (const e of [0, 1]) { const q = e ? R[R.length - 1] : R[0]; let i = q[0], o = q[0] + (e ? 1 : -1) * (s1 - s0) / N, z = null; for (let k = 0; k < 6; k++) { const t = (i + o) / 2, c = cut(t, d); if (c) { i = t; z = c; } else o = t; } if (z) { if (e) R.push(z); else R.unshift(z); } } return R.map((q) => P(q[0], q[1])).concat(R.reverse().map((q) => P(q[0], q[2]))).flat(); };
    // the last green: a strip along the edge as far as the frost has not come (the jagged ring of frostRim round her neck)
    const RIM = []; frostRim({ moveTo: (x, y) => RIM.push([x - a[0], y - a[1]]), lineTo: (x, y) => RIM.push([x - a[0], y - a[1]]), closePath() {} }); const inRim = (p) => { let c = false; for (let i = 0, j = RIM.length - 1; i < RIM.length; j = i++) { const q = RIM[i], r = RIM[j]; if ((q[1] > p[1]) !== (r[1] > p[1]) && p[0] < (r[0] - q[0]) * (p[1] - q[1]) / (r[1] - q[1]) + q[0]) c = !c; } return c; };
    const strip = (E, sd) => { const T = [1.3, 2.6, 4.6].map((d) => { const R = []; for (let i = 0; i < E.length; i++) { const p = E[Math.max(0, i - 1)], q = E[Math.min(E.length - 1, i + 1)], m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, z = [E[i][0] - (q[1] - p[1]) / m * d * sd, E[i][1] + (q[0] - p[0]) / m * d * sd]; if (!inRim(z)) break; R.push(z); } return R; }); return T[0].length < 2 || T[2].length < 2 ? [] : T[0].concat(T[1].slice(-1), T[2].reverse()).flat(); };
    const left = B[tip][0] < 0, grown = B.filter((p, i) => (i < tip ? i % 3 === 0 : i > tip + 9 ? i % 3 === 0 || i === n - 1 : (i - tip) % 3 === 0)).map((p, i, Q) => { const u = Q[(i + Q.length - 1) % Q.length], v = Q[(i + 1) % Q.length], l1 = Math.hypot(p[0] - u[0], p[1] - u[1]) || 1, l2 = Math.hypot(v[0] - p[0], v[1] - p[1]) || 1, x = (p[1] - u[1]) / l1 + (v[1] - p[1]) / l2, y = -(p[0] - u[0]) / l1 - (v[0] - p[0]) / l2, m = Math.hypot(x, y) || 1, k = 1.3 * Math.min(1.9, 2 / m) * (left ? -1 : 1); return [p[0] + x / m * k, p[1] + y / m * k]; }).flat();
    return { ink: grown, rim: inset(1.3), ice: inset(3.3), dark: inset(4.7), green: strip(up, left ? -1 : 1), veins: [0.28, 0.5, 0.74].map((k) => { const e = end(L[1]), b = end(L[2]), x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k); return [x, y, lerp(x, e[0], 0.34), lerp(y, e[1], 0.34) - 3, lerp(x, e[0], 0.6), lerp(y, e[1], 0.6)].map((v, i) => v - a[i % 2]); }) };
  }
  /** Both blades of pair j: S[0] her right one (screen left), S[1] the other, each [x, y, turn, size]. */
  function bladePair(ctx, N, j, S) {
    if (!CUT) CUT = BLADES.map(cutBlade); const M = BM; for (let sd = 0; sd < 2; sd++) { const q = S[sd], m = M[sd]; m[0] = Math.cos(q[2]) * q[3]; m[1] = Math.sin(q[2]) * q[3]; m[2] = q[0]; m[3] = q[1]; } const PX = (m, x, y) => x * m[0] - y * m[1] + m[2], PY = (m, x, y) => x * m[1] + y * m[0] + m[3];
    const go = (col, part) => { ctx.beginPath(); for (let sd = 0; sd < 2; sd++) if (S[sd][3] > 0) { const m = M[sd], A = CUT[j * 2 + sd][part], a = m[0], b = m[1], e = m[2], f = m[3]; if (!A.length) continue; for (let i = 0; i < A.length; i += 2) { const x = A[i], y = A[i + 1]; if (i) ctx.lineTo(x * a - y * b + e, x * b + y * a + f); else ctx.moveTo(x * a - y * b + e, x * b + y * a + f); } ctx.closePath(); } ctx.fillStyle = col; ctx.fill(); };
    go(TINK, 'ink'); go(K.rigCol(PE.ICE, N.flash * 0.9), 'rim'); if (j) go(K.ftCol(N, PE.ICE2), 'ice'); go(K.ftCol(N, PE.DARK), j ? 'dark' : 'ice'); if (j > 1) go(K.ftCol(N, PE.GRN), 'green');   // (of the farthest pair only the outer half looks out, the green only on the nearest)
    ctx.beginPath(); for (let sd = 0; sd < 2; sd++) if (S[sd][3] > 0) for (const v of CUT[j * 2 + sd].veins) { const m = M[sd], x = PX(m, v[0], v[1]), y = PY(m, v[0], v[1]), c = PX(m, v[2], v[3]), d = PY(m, v[2], v[3]), l = 0.8 * S[sd][3] / (Math.hypot(c - x, d - y) || 1), e = (d - y) * l, f = (x - c) * l; ctx.moveTo(x + e, y + f); ctx.quadraticCurveTo(c + e, d + f, PX(m, v[4], v[5]), PY(m, v[4], v[5])); ctx.quadraticCurveTo(c - e, d - f, x - e, y - f); ctx.closePath(); } ctx.fillStyle = K.ftCol(N, '#3E4C66'); ctx.fill();   // the veins: slivers that run out to a point
  }
  /** Her hair let down: four long waves thrown out by the storm, ice on the ends. */
  const LOCKS = [[[-7, -68, 4], [-15, -63, 5], [-18, -54, 4.6], [-25, -49, 3.6], [-28, -41, 2.4], [-36, -40, 0.3]], [[7, -68, 4], [15, -64, 5], [20, -57, 5], [28, -57, 4.2], [34, -51, 2.8], [43, -53, 0.3]], [[-7, -62, 4], [-12.6, -54, 5], [-13, -45, 4.4], [-19, -38, 3], [-20, -30, 0.3]], [[7, -62, 4], [13, -55, 5], [16, -46, 4.6], [23, -42, 3.4], [27, -34, 2], [34, -34, 0.3]]];
  function lock(c, L, hair) {
    const R = spline(L.map((q) => [q[0] - L[0][0], q[1] - L[0][1], q[2]]), 26), E = edges(R, -1, 1);
    part(c, (cc) => polyBand(cc, E), hair, { sh: 1.4, lw: 2.2 }, (cc) => { for (let k = 17; k < 26; k++) { cc.beginPath(); cc.moveTo(R[k][0], R[k][1]); cc.lineTo(R[k + 1][0], R[k + 1][1]); cc.strokeStyle = tc(mix(hair, PE.ICE, (k - 16) / 10)); cc.lineWidth = 12; cc.stroke(); } tLine(cc, (q) => { q.moveTo(R[3][0], R[3][1]); for (let k = 4; k < 24; k++) q.lineTo(R[k][0] - 0.4, R[k][1] - R[k][2] * 0.25); }, mix(hair, '#FFFFFF', 0.3), 1, true); });
  }
  /** The same four waves live, each round its own root [x, y, turn, size]: they bend towards their ends, one after the other. Ink, hair, the frost on it, one line of light, all four waves at once. */
  let WAVES = null, WAVE_E = null, WAVE_B = null;
  function locksLive(ctx, N, S, t, calm) {
    if (!WAVES) { WAVES = LOCKS.map((L) => spline(L.map((q) => [q[0] - L[0][0], q[1] - L[0][1], q[2]]), 8)); WAVE_E = WAVES.map((R) => R.map(() => [0, 0, 0])); WAVE_B = WAVES[0].map((q, n) => WAVES[0].slice(n).map(() => [0, 0, 0])); }   // (the same lists every frame: no rubbish)
    const E = WAVE_E, live = (i) => S[i][3] > 0; for (let i = 0; i < E.length; i++) { const R = WAVES[i], x = S[i][0], y = S[i][1], a = S[i][2], k = S[i][3]; for (let j = 0; j < R.length; j++) { const q = R[j], o = E[i][j], u = j / 8, b = a * (0.55 + 0.75 * u) + (0.05 + 0.13 * u) * Math.sin(t * 6.4 - i * 1.3 - u * 3) * calm, c = Math.cos(b) * k, z = Math.sin(b) * k; o[0] = x + q[0] * c - q[1] * z; o[1] = y + q[0] * z + q[1] * c; o[2] = q[2] * k; } }
    const band = (col, from, grow, off, k) => { const B = WAVE_B[from]; ctx.beginPath(); for (let i = 0; i < E.length; i++) if (live(i)) { for (let j = 0; j < B.length; j++) { const q = E[i][from + j], o = B[j]; o[0] = q[0]; o[1] = q[1]; o[2] = Math.max(0, (q[2] + grow) * (from ? Math.min(1, j / 2.2) : 1)); } K.rigBand(ctx, B, k, off, 0); } ctx.fillStyle = col; ctx.fill(); }, h = K.ftCol(N, W_HAIR);   // the frost runs up into the hair in a point
    band(TINK, 0, 1.1, 0, 1); band(h, 0, -1.1, 0, 1); band(K.ftCol(N, FR1), 4, -1.1, 0, 1);
    if (!N.far) { ctx.beginPath(); E.forEach((R, i) => { if (live(i)) for (let j = 1; j < 7; j++) { const x = R[j][0] - 0.4, y = R[j][1] - R[j][2] * 0.25, X1 = R[j + 1][0] - 0.4, Y1 = R[j + 1][1] - R[j + 1][2] * 0.25; if (j > 1) ctx.quadraticCurveTo(x, y, (x + X1) / 2, (y + Y1) / 2); else ctx.moveTo(x, y); } }); ctx.strokeStyle = K.ftCol(N, FR0); ctx.lineWidth = 1; ctx.stroke(); }
  }
  const W_HAIR = '#6E4E52', FR0 = mix(W_HAIR, '#FFFFFF', 0.3), FR1 = mix(W_HAIR, PE.ICE, 0.55);
  K.define('persephone_winter', {
    skin: '#BE917C', hair: W_HAIR, cloth: PE.GRN, cloth2: PE.ICE, belt: '#B8324A', boot: '#6E8FB0', eye: '#5FB6D8', rage: undefined,
    drawKey(c, D, id, layer, front, P) {
      const q = P.q || {};
      if (layer === 'back') {
        if (!q.live) { inLegs(c, P, () => { for (const L of BLADES) { c.save(); c.translate(L[0][0], L[0][1]); blade(c, L); c.restore(); } }); inHead(c, P, () => { for (const L of LOCKS) { c.save(); c.translate(L[0][0], L[0][1]); lock(c, L, D.hair); c.restore(); } }); }
        else inHead(c, P, () => part(c, [[-11, -66], [-15, -58, -12, -50], [0, -45, 12, -50], [15, -58, 11, -66]], D.hair, { sh: 2 })); return;
      }
      partedHair(c, D, PE.ICE); if (!q.noCrown) bareCrown(c);
    },
    drawTorso(c, D, P, bw) {
      const q = P.q || {}; longDress(c, D, q.winter ? P : Object.assign({}, P, { q: Object.assign({}, q, { winter: 1 }) }), bw, WINTER);
      sepals(c, PE.GRN, PE.DEEP, -43.5); toon(c, (cc) => { cc.moveTo(0, -53.4); cc.lineTo(3, -49.6); cc.lineTo(0, -45.4); cc.lineTo(-3, -49.6); cc.closePath(); }, '#9FE0F2', { sh: 0, lw: 1.4 });
    },
    drawFace(c, D, P) { persephoneFace(c, D, Object.assign({}, P, { q: Object.assign({ look: 0 }, P.q, { winter: 1 }) })); },
    overArm(c, D, g, A, bw, front, P, w) { winterSleeve(c, D, g, w); },
    /** Cold air round her: snow that is torn off and left behind. */
    fury(ctx, t, H, s) {
      const q = s.scene === 'enrage' ? seg(num(s.sceneT, 9), 1.6, 2.1) : 1; if (q <= 0) return; if (num(s.thrall, 1) < 0.5) K.haze(ctx, 0, -H * 0.55, H * 0.6, '#BFE0FF', 0.3 * q); if (s.reduced) return;   // (enthralled she already stands in two glows)
      const f = H / 72; ctx.beginPath(); const P0 = [];
      for (let i = 0; i < 9; i++) { const u = fract(t * 0.75 + hash(i * 3.7)), a = hash(i * 9.1 + Math.floor(t * 0.75 + hash(i * 3.7))) * TAU, r = f * (24 + 44 * u), x = Math.cos(a) * r, y = -44 * f + Math.sin(a) * r * 0.8 + 30 * f * u * u, k = 2.7 * f * Math.sin(PI * Math.min(1, u * 1.25)) * q; if (k > 0.3) { P0.push(x, y, k); star(ctx, x, y, k * 1.35 + 1.5 * f, k * 0.42 + 0.6 * f, 4); } }
      ctx.fillStyle = 'rgba(40,60,110,0.75)'; ctx.fill(); ctx.fillStyle = '#F4FBFF'; ctx.beginPath(); for (let i = 0; i < P0.length; i += 3) star(ctx, P0[i], P0[i + 1], P0[i + 2] * 1.35, P0[i + 2] * 0.42, 4); ctx.fill();   // (the ink is a larger star under it: a stroke costs three times as much)
    }
  }, 'persephone');

  // ==== one plant of her garden ================================================================================
  /** Its foot on (0, 0). f = 0 shoot, 1 bud, 2 half open, 3 open, 4 red at the edges, 5 red, 6 thorns come out, 7 thorns, 8 withered. v = which of three. sea: 'spring', 'thorn' = spring, red ones hurt; 'ice' the same in winter (glass flowers, thorns of ice); 'calm': ice that is hers and hurts no one. */
  function plant(c, f, v, sea) {
    const ice = sea === 'ice' || sea === 'calm', calm = sea === 'calm', H = [27, 33, 22][v % 3], RED = '#E5264F', RED_D = '#8E1238', st = ice ? '#7FA6C6' : f >= 8 ? '#7A6A46' : f >= 5 ? '#5A4A2E' : PE.GRN, lf = ice ? PE.ICE : f >= 8 ? '#9A8656' : f >= 5 ? '#6E5A34' : PE.PALE;
    const col = ice ? ['#E9F6FF', '#D5E9FA', '#E2ECFF'][v % 3] : ['#FFFFFF', '#F6B5D2', '#FFD86A'][v % 3], side = v === 1 ? -1 : 1;
    if (f >= 6 && f < 8) {   // the bush of thorns: long bent spikes from one root, red at the points
const n = f === 7 ? [[-15, -24, -6, 5.2], [15, -28, 6, 5.4], [1, -41, 0, 6.2]] : [[-10, -13, -5, 4], [10, -15, 5, 4], [0, -25, 0, 4.8]], base = ice ? (calm ? '#A8CDE6' : '#9DB9DA') : '#7E3350';
      if (ice) iceSpikes(c, n.map((q) => [q[2] * 1.2, 0, -q[1], q[3] * 1.15, q[0] * 0.8]), 2.4);
      else for (const [tx, ty, x, w] of n) part(c, [[x - w, 1], [x - w * 0.6 + tx * 0.1, ty * 0.5, tx, ty], [x + w * 0.9 + tx * 0.24, ty * 0.44, x + w, 1]], base, { sh: 1.2, lw: 2 }, (cc) => tLine(cc, (g) => { g.moveTo(x - w * 0.4, -2); g.quadraticCurveTo(x - w * 0.3 + tx * 0.1, ty * 0.5, tx, ty); }, '#B8607E', 1.6, true));
      if (!calm) toon(c, (cc) => { for (const [tx, ty, x] of n) { const a = Math.atan2(ty, tx * (ice ? 0.75 : 0.9)), L = f === 7 ? 14 : 8, X0 = ice ? x * 1.2 + tx * 0.8 : tx; cc.moveTo(X0, ty - 0.4); cc.lineTo(X0 - Math.cos(a - 0.2) * L, ty - Math.sin(a - 0.2) * L); cc.lineTo(X0 - Math.cos(a + 0.2) * L, ty - Math.sin(a + 0.2) * L); cc.closePath(); } }, RED, { sh: 0, lw: 1.4 });
      if (!ice) toon(c, (cc) => { for (const [x, y, d] of [[-7, -9, -1], [8, -12, 1], [2, -19, -1]]) { cc.moveTo(x, y + 2); cc.lineTo(x + d * 5.4, y - 1.6); cc.lineTo(x, y - 1.8); cc.closePath(); } }, base, { sh: 0, lw: 1.3 }); return;
    }
    const h = f === 0 ? 7 : f === 1 ? H * 0.62 : f === 8 ? H * 0.72 : H, bow = side * (f === 8 ? 9 : 2.4), tx = f === 8 ? side * 11 : side * 1.2, ty = -h;
    tInkLine(c, (cc) => { cc.moveTo(0, 1); cc.quadraticCurveTo(-bow * 0.4, -h * 0.6, tx, ty); }, st, 2.2);
    leaf(c, 0, -h * 0.16, side > 0 ? -0.55 : -2.6, f === 0 ? 9 : 11, lf); leaf(c, 0, -h * 0.08, side > 0 ? -2.7 : -0.45, f === 0 ? 9 : 12, ice ? '#B7D3EA' : lf); if (f > 1 && f < 8) leaf(c, -bow * 0.12, -h * 0.46, side > 0 ? -2.5 : -0.65, 8, lf);
    if (f === 4 || f === 5) toon(c, (cc) => { for (const [u, d] of [[0.3, 1], [0.55, -1], [0.74, 1]]) { cc.moveTo(-bow * 0.1, -h * u + 1.6); cc.lineTo(d * 4.4, -h * u - 1.8); cc.lineTo(-bow * 0.1, -h * u - 1.6); cc.closePath(); } }, RED_D, { sh: 0, lw: 1.1 });
    c.save(); c.translate(tx, ty); c.rotate(side * (f === 8 ? 2.3 : 0.14));
    if (f === 0) { /* two leaves only */ }
    else if (f === 1) part(c, [[-3.4, 1], [-4.4, -5.4, 0, -10], [4.4, -5.4, 3.4, 1], [0, 3.4, -3.4, 1]], PE.PALE, { sh: 1, lw: 1.7 }, (cc) => fill(cc, [[-1.7, -5], [0, -11], [1.7, -5], [0, -2.6]], col));
    else if (f === 2) { part(c, [[-3, 0], [-9, -6, -6, -12], [0, -10, 0, 0]], celOf(col), { sh: 0.8, lw: 1.6 }); part(c, [[3, 0], [9, -6, 6, -12], [0, -10, 0, 0]], celOf(col), { sh: 0.8, lw: 1.6 }); part(c, [[-3, 0], [-5.4, -8, 0, -13.6], [5.4, -8, 3, 0], [0, 2.4, -3, 0]], col, { sh: 1, lw: 1.6 }); toon(c, (cc) => { cc.moveTo(-4, 1.4); cc.quadraticCurveTo(0, -3, 4, 1.4); cc.quadraticCurveTo(0, 4, -4, 1.4); cc.closePath(); }, lf, { sh: 0, lw: 1.3 }); }
    else {
      const n = [6, 5, 7][v % 3], r = f === 8 ? 5 : [9.6, 9, 8.4][v % 3], pc = f === 5 ? RED : f === 8 ? (ice ? '#9DB2C8' : '#8A6A48') : col, sq = f === 5 ? 0.66 : 0.82;
      const pet = (k) => (cc) => { for (let i = 0; i < n; i++) { const a = i / n * TAU - PI / 2, C = Math.cos(a), S = Math.sin(a) * sq, w = r * 0.4 * k, L = r * k; cc.moveTo(0, 0); cc.quadraticCurveTo(C * L * 0.5 - S * w * 1.5, S * L * 0.5 + C * w * 1.5 * sq, C * L, S * L); cc.quadraticCurveTo(C * L * 0.5 + S * w * 1.5, S * L * 0.5 - C * w * 1.5 * sq, 0, 0); cc.closePath(); } };
      toon(c, pet(1.12), pc, { sh: 0, lw: 2.1 }); if (f === 4) { c.beginPath(); for (let i = 0; i < n; i++) { const a = i / n * TAU - PI / 2; c.moveTo(Math.cos(a) * r * 0.94 + r * 0.24, Math.sin(a) * r * 0.94 * sq); circ(c, Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94 * sq, r * 0.24); } c.fillStyle = RED; c.fill(); }
      if (ice && f === 3) tLine(c, (cc) => { for (let i = 0; i < n; i++) { const a = i / n * TAU - PI / 2; cc.moveTo(Math.cos(a) * 3, Math.sin(a) * 3 * sq); cc.lineTo(Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.86 * sq); } }, '#8FB9DA', 1, true);
      toon(c, (cc) => circ(cc, 0, 0, r * 0.32), f === 5 ? RED_D : ice ? '#9FE0F2' : v === 2 ? '#C86A1E' : '#FFD23F', { sh: 0.6, lw: 1.3 });
    }
    c.restore();
  }
  /** Tight boxes: [half width, top, bottom] of each of the nine drawings. */
  const PLANT_BOX = [[10.5, -11.5, 5], [13.2, -33, 5], [13.2, -49.2, 5], [13.8, -44.2, 5], [13.8, -44.2, 5], [13.8, -42.8, 5], [17, -28, 4], [21.8, -44.2, 4], [18.6, -31.8, 5]].map((q) => ({ x0: -q[0], y0: q[1], w: 2 * q[0], h: q[2] - q[1] }));
  /** The wind in a bed: a gust runs over it, each plant leans, swings back and stands still until the next one. d = where it stands along the road, r 0..1 = its own way. A plant that stands straight costs a third of a turned one. */
  function gust(t, d, r) { const u = fract(t * 0.6 - d * 0.0021 + r * 0.12) / 0.44; return u >= 1 ? 0 : (u < 0.6 ? Math.sin(u / 0.6 * PI) : -0.42 * Math.sin((u - 0.6) / 0.4 * PI)) * (0.105 + 0.05 * r); }
  /** Only a few sizes of everything that stands on the road, so that a whole meadow does not fill the memory. */
  const few = (px) => (px < 0.8 ? 0.8 : px < 1.6 ? 1.6 : px < 3.1 ? 3.1 : 4.8);
  /** The same as a cached picture, k units large. */
  /** SPEED: after the turn of the road and back a hair of a turn is left over, and the browser then paints every upright picture as a turned one, at three times the cost. */
  function straight(ctx) { const m = ctx.getTransform ? ctx.getTransform() : null; if (m && Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6) ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f); }
  const plantPic = (f, v, sea, b) => K.sprite('toon:pers:plant:' + sea + f + v + ':' + b + ':n', PLANT_BOX[f], b, (c) => K.withToon('n', 2.4, () => { plant(c, f, v, sea); return null; }));
  const roadPic = (name, b) => { const q = FT_PIECE[name]; return K.sprite('toon:pers:' + name + ':' + b + ':n', q[0], b, (c) => K.withToon('n', K.TOL, () => { q[1](c); return null; })); };
  K.persPlant = function (ctx, f, v, sea, x, y, k, rot, sy) {
    const b = few(K.pxScale(ctx) * k), e = plantPic(f, v % 3, sea, b);
    ctx.save(); ctx.translate(x, y); if (Math.abs(rot || 0) > 0.006) ctx.rotate(rot); ctx.scale(k * (v & 4 ? -1 : 1), k * (sy == null ? 1 : sy)); straight(ctx); K.blit(ctx, e, 0, 0, 1); ctx.restore();
  };
  /** Which of its nine drawings a plant shows at stage st 0..4 of the garden, and how far it stands up: each new drawing springs a little. */
  const STEP = [0, 0.14, 0.42, 0.72, 1.0, 1.45, 2.0, 2.45, 3.32], GROW = [1, 1];
  function grown(st) { let f = 0; while (f < 8 && st >= STEP[f + 1]) f++; const L = [0.14, 0.2, 0.2, 0.2, 0.25, 0.25, 0.4, 0.5, 0.3][f], q = clamp((st - STEP[f]) / L, 0, 1); GROW[0] = f; GROW[1] = (f === 0 ? q : 1) * (1 - 0.3 * Math.exp(-5 * q) * Math.cos(q * 9)); return GROW; }

  /** A closed hand round a shaft (as K.grip is meant to draw it). */
  function gripHand(c, r, skin, h) {
    c.save(); c.scale(1, h); toon(c, (cc) => { cc.moveTo(-r * 0.98, -r * 0.5); cc.quadraticCurveTo(-r * 0.9, -r * 1.06, 0, -r); cc.quadraticCurveTo(r * 0.9, -r * 1.06, r * 0.98, -r * 0.5); cc.lineTo(r * 0.98, r * 0.62); cc.quadraticCurveTo(r * 0.72, r * 1.12, r * 0.42, r * 0.84); cc.quadraticCurveTo(r * 0.16, r * 1.2, -r * 0.1, r * 0.86); cc.quadraticCurveTo(-r * 0.36, r * 1.14, -r * 0.58, r * 0.8); cc.quadraticCurveTo(-r * 0.86, r * 1.0, -r * 0.98, r * 0.5); cc.closePath(); }, skin, { sh: 1 });
    tLine(c, (cc) => { for (const u of [-0.5, -0.02, 0.46]) { cc.moveTo(u * r, -r * 0.08); cc.lineTo(u * r, r * 0.8); } }, TINK, 0.95); c.restore();
  }
  // ---- the live pieces ----------------------------------------------------------------------------------------
  const PC = (n, x0, y0, w, h, fn) => { FT_PIECE['pers_' + n] = [{ x0, y0, w, h }, fn]; };
  /** A long slanting piece lies in its picture turned by a, where its box [x0, y0, x1, y1] is smallest (the empty border of a turned picture costs as much as what is painted); PUT turns it back. */
  const LEAN = {}, PT = (n, a, x0, y0, x1, y1, fn) => { LEAN['pers_' + n] = a; PC(n, x0 - 0.4, y0 - 0.4, x1 - x0 + 0.8, y1 - y0 + 0.8, (c) => { c.save(); c.rotate(-a); fn(c); c.restore(); }); }, PUT = (ctx, N, name, x, y, r, k) => K.ftPut(ctx, N, name, x, y, r + (LEAN[name] || 0), k);
  PC('sep', -22, -3.6, 44, 20.6, (c) => { c.save(); c.translate(0, 50); sepals(c, PE.DEEP, dk(PE.DEEP, 0.6), null); pin(c); c.restore(); });
  PT('braid', -0.576, -11.5, -5.1, 4.8, 42.5, (c) => braid(c, '#5E3D26', BRAID, 0, false)); PC('bloom0', -13.6, -13.4, 27.2, 26.8, (c) => blossom(c, false)); 
  for (const [k, S] of [[0, SPRING], [1, WINTER]]) { PT('sash' + k, 0.175, -5.4, -1.1, 1.8, 20.1, (c) => sashEnd(c, S.sash, false)); PT('sashb' + k, -0.105, -2.7, -1, 4, 22.5, (c) => { sashEnd(c, S.sash, true); }); PC('knot' + k, -3.9, -4.1, 7.8, 8.2, (c) => { c.save(); c.translate(2.8, 31.8); knot(c, S.sash); c.restore(); });
    const skin = k ? '#BE917C' : '#B97F55'; PT('open' + k, 0.454, -5.8, -10.3, 10.1, 5.6, (c) => openHand(c, 0, 0, 0, 1.12, skin, 1, 1)); PC('grip' + k, -5.8, -5.9, 11.6, 11.8, (c) => gripHand(c, 4.1, skin, -1)); }
  for (let i = 0; i < 5; i++) PC('crown0' + i, -27, -42, 62, 52, (c) => { c.save(); c.translate(0, 66); barleyCrown(c, i / 2 - 1); c.restore(); });   // the ears lean in five steps
  for (let i = 0; i < LEANS; i++) PC('bare' + i, -39, -42, 78, 50, (c) => barePaint(c, (i / (LEANS - 1) * 2 - 1) * SWAY));
  PC('leaf', -2, -6, 16, 12, (c) => leaf(c, 0, 0, 0, 12, PE.GRN, 0.42)); PC('petal', -5, -4, 10, 8, (c) => toon(c, (cc) => ell(cc, 0, 0, 3.6, 2.4, 0), PE.POPPY, { sh: 0.6, lw: 1.3 })); PC('seed', -3, -4, 6, 8, (c) => toon(c, (cc) => { ell(cc, 0, 0, 1.5, 2.2, 0.4); }, '#FFE08A', { sh: 0, lw: 1 })); PC('seed_ice', -4, -4, 8, 8, (c) => toon(c, (cc) => star(cc, 0, 0, 3, 1.2, 4), PE.FROST, { sh: 0, lw: 1.1 }));
  PC('spike', -24, -50, 48, 58, (c) => iceSpikes(c, [[-10, 0, 27, 8, -7], [11, 1, 33, 8.4, 6], [0, 3, 46, 10.4, 1]], 2.2));
  /** The pomegranate on her open hand: k 0 whole, 1 broken open, the seeds glow. */
  PC('pom0', -10, -13, 20, 23, (c) => { toon(c, (cc) => circ(cc, 0, 0, 7.4), '#B8283A', { sh: 2, hl: [-2.6, -3, 2, 1.2, -0.4] }); toon(c, (cc) => { cc.moveTo(-3, -6.6); cc.lineTo(-3.8, -10.6); cc.lineTo(-1.2, -8.6); cc.lineTo(0, -11.4); cc.lineTo(1.2, -8.6); cc.lineTo(3.8, -10.6); cc.lineTo(3, -6.6); cc.closePath(); }, '#8E1B2C', { sh: 0, lw: 1.4 }); });
  PC('pom1', -14, -13, 28, 24, (c) => { for (const sd of [-1, 1]) { c.save(); c.translate(sd * 5, 1); c.rotate(sd * 0.4); part(c, [[-sd * 1, -8], [sd * 9, -7, sd * 7.4, 2], [sd * 5, 8, -sd * 2, 6], [-sd * 1, 0, -sd * 1, -8]], '#B8283A', { sh: 1.4, lw: 1.8 }); part(c, [[-sd * 1.6, -7], [sd * 3.4, -5, sd * 2.6, 0], [sd * 1.6, 5, -sd * 2.6, 5], [-sd * 1.6, 0, -sd * 1.6, -7]], '#F6E2C0', { sh: 0, lw: 1.2 }); toon(c, (cc) => { for (const [x, y] of [[0.4, -4], [0.8, -0.6], [-0.4, 2.6], [-1, -1.6]]) { cc.moveTo(x * sd + 1.4, y); circ(cc, x * sd, y, 1.4); } }, '#E5264F', { sh: 0, lw: 0.9 }); c.restore(); } });

  // ==== ON FOOT ================================================================================================
  const legs = (l, r) => ({ '-1': l, '1': r });
  /** Her step under the long dress: the foot comes down in front, stays on the road while the road carries it back, is lifted, and the knee pushes the dress forward. */
  function stride(side, p) {
    const u = fract(p), sw = u >= 0.5, v = sw ? (u - 0.5) * 2 : u * 2, lift = sw ? Math.sin(PI * v) : 0, fy = sw ? lerp(-6, 0.8, ease(v)) - 9 * lift : lerp(0.8, -6, v), x = side * (5.6 + 0.8 * lift);
    return [side * 5, -25, side * (6 + 1.2 * lift), -13.5 - 6 * lift, x, fy, 0, false, 0.92 + 0.02 * (fy + 6) + 0.12 * lift];
  }
  const kneeUp = (p) => { const u = fract(p); return u >= 0.42 ? Math.sin(PI * (u - 0.42) / 0.58) : 0; };
  const F_ = (anim, k, o, q) => [anim, k, Object.assign({ mouth: null, eyes: 'open' }, o, { q: Object.assign({ live: 1, look: 0, noCrown: 1 }, q) })];   // noCrown: her crown is a piece of its own (dressed), it made every picture of her half as large again
  const figsOf = (wi) => {
    const W = wi ? { winter: 1 } : {}, f = (a, k, o, q) => F_(a, k, o, Object.assign({}, W, q));
    return {
      run: (k) => { const p = k / 16; return { by: 0, bend: wi ? 0.1 : 0.08, headTilt: -0.13 + 0.03 * Math.sin(p * TAU), headDx: -0.4, mouth: null, legPose: null, legPts: legs(stride(-1, p), stride(1, p + 0.5)), q: Object.assign({ live: 1, look: -0.3, noCrown: 1, up: 3.2, kl: kneeUp(p), kr: kneeUp(p + 0.5), sw: Math.sin((p - 0.16) * TAU), nod: Math.sin((p * 2 - 0.2) * TAU) }, W) }; },
      rest: f('cast', 0, { legPose: null, by: 0, bend: 0.1, headTilt: -0.16, legPts: legs([-5, -25, -8, -13, -9.4, -2.4, 0, false], [4.6, -25, 8, -14, 8.4, -0.6, 0, false]) }, { nod: -0.6 }),
      low: f('strike', 4, { by: 3, bend: 0.06, headTilt: -0.06, mouth: 'grit', legPose: 'crouch' }, { wide: 1.14, nod: 1 }),
      step: f('strike', 5, { by: 1, bend: 0.06, headTilt: -0.1, mouth: 'open', legPose: 'lunge' }, { wide: 1.18, kr: 0.5, nod: 0.6 }),
      wide: f('strike', 5, { by: 1, bend: 0, headTilt: -0.04, mouth: 'open', legPose: 'wide' }, { wide: 1.2 }),
      air: f('jump', 2, { by: 0, bend: 0.04, headTilt: -0.06, mouth: 'open', legPose: null, legPts: legs([-5, -25, -8, -17, -5, -9, 0.5, false], [5, -25, 9, -18, 7, -12, 0.5, false]) }, { kl: 0.7, kr: 0.9, nod: -1 }),
      stand: f('cast', 0, { by: 0, bend: 0.02, headTilt: -0.02, mouth: null, legPose: 'plant' }, { nod: 0 }), smile: f('cast', 0, { by: 0, bend: 0.06, headTilt: -0.16, mouth: null, legPose: 'plant' }, { nod: -0.4, look: 0.6 }),
      tug: f('strike', 5, { by: 1, bend: -0.04, headTilt: -0.02, mouth: 'grit', legPose: 'crouch' }, { wide: 1.1, nod: 0.8 }), tug2: f('strike', 5, { by: 3, bend: 0.24, headTilt: 0.12, mouth: 'grit', eyes: 'shut', legPose: 'lunge' }, { wide: 1.2, kr: 0.4, nod: -0.6 }),
      knee: f('kneel', 0, { eyes: 'shut', mouth: 'o', headDrop: 4, drop: true, headTilt: 0.14 }, { wide: 1.1, nod: 1 }), up: f('kneel', 1, { mouth: null, headTilt: -0.04 }, { wide: 1.06 }),
      reel: f('hurt', 0, { legPose: 'lift', by: 0, mouth: 'cry', eyes: 'shut', headTilt: -0.2 }, { nod: -1, kl: 0.6 }), reel2: f('hurt', 1, { legPose: 'plant', by: 0, mouth: 'grit', headTilt: 0.06 }, { nod: 1 }), knock: f('knock', 0, { by: 0, mouth: 'open', headTilt: -0.12, legPose: 'lunge' }, { wide: 1.15 }),
      call: f('pose', 1, { by: 2, bend: 0.12, headTilt: -0.16, mouth: 'open', legPose: null, legPts: legs([-5, -25, -8, -13, -9.4, -3.4, 0, false], [4.6, -25, 9, -14, 8.6, -1.6, 0, false]) }, { wide: 1.06 }),
      dash: f('dash', 0, { by: 0 }, { kl: 0.5 })
    };
  };
  const spr = (q, to, k, c, dt) => { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { q[1] += ((to - q[0]) * k - q[1] * c) * h; q[0] += q[1] * h; } return q[0]; };
  const SCN = { fig: 'stand', v: {}, pom: 0, seed: null, flower: 0, ring: 0, green: 0, sc: '' };   // her betrayal and how she joins: which picture, where the hands are, the pomegranate
  let FIG_W = null;   // the picture of a warning that belongs to a scene
  const COLD = { on: false, t: -9 }, isCold = (s) => !!s.winter || (COLD.on && Math.abs(X.NOW - COLD.t) < 3);   // is it winter with her? (the blows on the road are not told)
  /** What hangs moves on; what her feet leave on the road moves away. Once a frame, from under(). */
  function live(s, A, v, N, wi) {
    COLD.on = !!wi; COLD.t = X.NOW; let Z = A.per; const first = !Z || A.first; if (first) Z = A.per = { L: [0.3, 0], R: [0.45, 0], b0: [0, 0], b1: [0, 0], b2: [0, 0], sash: [0, 0], sash2: [0, 0], braid: [0, 0], h: [0, 0], nod: [0, 0], side: 0, pr: [], g: A.gait, tw: v.tw, dx: v.dx, n: 0, part: null };
    if (N.move !== 'stem_lash' || A.part === 'r') v.wr -= TAU * Math.round((v.wr + 1.86) / TAU);
    const dt = Math.min(0.05, A.dt || 0), t = A.t, run = A.fig == null, G2 = A.gait * TAU, p = A.part, e = clamp(num(s.telegraph, 0), 0, 1), calm = s.reduced ? 0.4 : 1;
    let o = run ? 0.36 + 0.24 * Math.sin(G2 * 2 - 0.9) * calm : p === 'w' ? 0.34 - 0.32 * ease(clamp(e * 1.6, 0, 1)) + 0.025 * Math.sin(t * 34) * e * calm : p === 's' ? 0.7 : p === 'c' ? 1.06 : p === 'f' ? 0.86 : p === 'r' ? 0.3 + 0.06 * Math.sin(t * 8.5) : 0.4 + 0.05 * Math.sin(t * 4);
    if (N.fig === 'knee') o = 0.1; else if (N.fig === 'call' || N.fig === 'reel' || N.fig === 'knock') o = 1; else if (A.air > 0.05) o = 1.1;
    const push = clamp((v.dx - Z.dx) * 0.5 + (v.tw - Z.tw) * 9, -3, 3) * 0.1 + A.hitK * 0.4 * A.hitS; Z.dx = v.dx; Z.tw = v.tw; const hang = -v.tw * 1.1 + (run ? 0.11 * Math.sin(G2 - 1.3) * calm : 0.03 * Math.sin(t * 3.1));
    if (dt > 0 || first) {
      if (first) { Z.L[0] = Z.R[0] = Z.b0[0] = Z.b1[0] = Z.b2[0] = o; }
      spr(Z.L, o, 190, 13, dt); spr(Z.R, o + 0.13, 150, 11, dt); spr(Z.b0, o, 120, 11, dt); spr(Z.b1, o, 160, 12, dt); spr(Z.b2, o, 210, 14, dt); spr(Z.nod, num(N.pose && N.pose.q && N.pose.q.nod, 0), 150, 9, dt); for (const [q, k, c, m] of [[Z.sash, 95, 7, 1], [Z.sash2, 70, 6, 1.15], [Z.braid, 80, 6.5, 1.1], [Z.h, 60, 6, 1.2]]) { q[1] -= push * 9 * m; spr(q, hang * m, k, c, dt); q[0] = clamp(q[0], -0.9, 0.9); }
    }
    // her feet: at every step on the road a flower springs up behind her, in winter a tuft of ice; the road carries it off towards us
    const a = Z.g, b = A.gait, wrap = b < a, hit = (z) => (wrap ? a < z || b >= z : a < z && b >= z), spd = clamp(num(s.speed, 260) / 260, 0, 1.6); Z.g = b; Z.busy = !!s.scene && s.scene !== 'enrage' && s.scene !== 'catchup';
    if (!first && dt > 0 && spd > 0.2 && !Z.busy && N.fig !== 'knee' && !(A.air > 0.05)) for (const [z, sd] of [[0.02, -1], [0.52, 1]]) if (hit(z)) { Z.n++; Z.pr.push({ x: sd * (8 + 5 * hash(Z.n * 3.1)), y: 1, t: 0, v: Math.floor(hash(Z.n * 7.7) * 3) + (sd < 0 ? 4 : 0), w: wi ? 1 : 0 }); if (Z.pr.length > 5) Z.pr.shift(); }
    for (const q of Z.pr) { q.t += dt; q.y += dt * spd * 74 * (1 + 1.5 * q.t); } while (Z.pr.length && Z.pr[0].t > 0.95) Z.pr.shift(); return Z;
  }
  /** In winter her steps leave flowers of frost, flat on the road: what stands up is ice that hurts, and these do not. */
  function rime(ctx, L) {
    let n = 0; ctx.beginPath();
    for (const q of L) { if (!q.w) continue; const u = clamp(q.t / 0.95, 0, 1), r = 21 * (0.5 + 0.55 * q.t) * ease(clamp(q.t / 0.16, 0, 1)) * (1 - ease(clamp((u - 0.72) / 0.28, 0, 1))), x = q.x * (1 + 0.9 * q.t), y = q.y + 1; if (r < 1) continue; n++; const F = 0.3, a0 = q.v * 0.37; for (let i = 0; i < 6; i++) { const a = a0 + i * PI / 3, C = Math.cos(a), S = Math.sin(a) * F; ctx.moveTo(x, y); ctx.lineTo(x + C * r, y + S * r); for (const d of [-0.55, 0.55]) { ctx.moveTo(x + C * r * 0.52, y + S * r * 0.52); ctx.lineTo(x + Math.cos(a + d) * r * 0.86, y + Math.sin(a + d) * F * r * 0.86); } } }
    if (!n) return; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(62,92,140,0.75)'; ctx.lineWidth = 4.2; ctx.stroke(); ctx.strokeStyle = '#EAF6FF'; ctx.lineWidth = 2; ctx.stroke();
  }
  function prints(ctx, Z, v, A) {   // in front of her: on the road, so not lifted when she is
    if (!Z.pr.length) return; ctx.save(); ctx.translate(-v.dx, -v.dy); rime(ctx, Z.pr);
    for (const q of Z.pr) { const u = clamp(q.t / 0.95, 0, 1), up = clamp(q.t / 0.13, 0, 1), k = (0.42 + 0.34 * q.t) * (1 - 0.28 * Math.exp(-9 * q.t) * Math.cos(q.t * 34)), end = clamp((u - 0.7) / 0.3, 0, 1), rot = (q.x < 0 ? -1 : 1) * (0.1 + 1.25 * end * end);
      if (q.w) continue; K.persPlant(ctx, end > 0.4 ? 8 : q.t < 0.05 ? 1 : q.t < 0.11 ? 2 : 3, q.v, 'spring', q.x * (1 + 0.9 * q.t), q.y, k * 1.05, rot, ease(up) * (1 - 0.35 * end)); }
    ctx.restore(); void A;
  }
  const KNQ = [0, 0, 0, 0, 0, 0];
  /** Her arms with their sleeves, all of G [[shoulder x, y, elbow x, y, hand x, y, fist]…] in one go: what the sleeves and the hands (pictures of their own) hide is not drawn at all. */
  function armsLive(ctx, N, D, G2, w, wi) {
    const far = N.far, T2 = K.TOL * 2, skin = K.ftCol(N, D.skin), cloth = K.ftCol(N, wi ? '#A9C4DC' : PE.GRN), sw = w + (wi ? 1.6 : 2.2), mid = (g, u) => [lerp(g[2], g[4], u), lerp(g[3], g[5], u)], fore = () => { ctx.beginPath(); for (const g of G2) { const m = mid(g, wi ? 0.4 : 0); ctx.moveTo(m[0], m[1]); ctx.lineTo(g[4], g[5]); } }, slv = () => { ctx.beginPath(); for (const g of G2) { ctx.moveTo(g[0], g[1]); ctx.lineTo(g[2], g[3]); if (wi) { const m = mid(g, 0.5); ctx.lineTo(m[0], m[1]); } } };
    const limb = (path, wd, col) => { path(); ctx.strokeStyle = TINK; ctx.lineWidth = wd + T2; ctx.stroke(); ctx.strokeStyle = far ? col : celOf(col); ctx.lineWidth = wd; ctx.stroke(); if (!far) { ctx.save(); ctx.translate(-wd * 0.13, -wd * 0.15); path(); ctx.strokeStyle = col; ctx.lineWidth = wd * 0.66; ctx.stroke(); ctx.restore(); } }, on = (x, y, a, L, first) => { const C = Math.cos(a), S = Math.sin(a); L.forEach((q, i) => { const X0 = x + q[0] * C - q[1] * S, Y0 = y + q[0] * S + q[1] * C; if (i || !first) ctx.lineTo(X0, Y0); else ctx.moveTo(X0, Y0); }); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; limb(fore, w, skin); limb(slv, sw, cloth);
    if (wi) {
      const up = (L, cl) => { ctx.beginPath(); for (const g of G2) { on(g[0], g[1], Math.atan2(g[3] - g[1], g[2] - g[0]), L, true); if (cl) ctx.closePath(); } }; up([[0, -w * 0.64], [6.4, -w * 0.64], [8.8, -w * 0.36], [6.6, -w * 0.1], [9.4, w * 0.2], [6.8, w * 0.42], [8, w * 0.64], [0, w * 0.64]], 1); ctx.fillStyle = K.ftCol(N, PE.GRN); ctx.fill(); up([[6.4, -w * 0.62], [8.8, -w * 0.36], [6.6, -w * 0.1], [9.4, w * 0.2], [6.8, w * 0.42], [7.8, w * 0.6]]); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.2; ctx.stroke();
      const C = [[-2.4, -w * 0.78]]; for (let i = 0; i < 4; i++) C.push([1.4 + (i % 2) * 0.8, -w * 0.78 + i * w * 0.39 + 0.4], [4.6, -w * 0.78 + i * w * 0.39 + w * 0.2]); C.push([1.4, w * 0.78], [-2.4, w * 0.78]); ctx.beginPath(); for (const g of G2) { const m = mid(g, 0.5); on(m[0], m[1], Math.atan2(g[5] - g[3], g[4] - g[2]), C, true); ctx.closePath(); } ctx.fillStyle = K.ftCol(N, PE.FROST); ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 1.4; ctx.stroke();
    } else { ctx.beginPath(); for (const g of G2) { const m = mid(g, 0.72), a = Math.atan2(g[5] - g[3], g[4] - g[2]); ctx.moveTo(m[0] + 1.5 * Math.cos(a), m[1] + 1.5 * Math.sin(a)); ell(ctx, m[0], m[1], 1.5, w * 0.6, a); } ctx.fillStyle = K.ftCol(N, '#E8B23A'); ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = 1.1; ctx.stroke(); }
    ctx.beginPath(); for (const g of G2) { ctx.moveTo(g[0] + w * 0.8, g[1] + 0.6); circ(ctx, g[0], g[1] + 0.6, w * 0.8); } ctx.fillStyle = K.ftCol(N, D.cloth); ctx.fill(); ctx.strokeStyle = TINK; ctx.lineWidth = K.TOL; ctx.stroke();
  }
  /** How far two arms [shoulder, elbow, hand] are from each other, 0 where they cross: only then each is drawn by itself, one over the other. */
  function apart(P, Q) {
    let m = 1e9; const toSeg = (x, y, A, i) => { const dx = A[i + 2] - A[i], dy = A[i + 3] - A[i + 1], u = clamp(((x - A[i]) * dx + (y - A[i + 1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); m = Math.min(m, Math.hypot(A[i] + dx * u - x, A[i + 1] + dy * u - y)); }, side = (A, i, x, y) => (A[i + 2] - A[i]) * (y - A[i + 1]) - (A[i + 3] - A[i + 1]) * (x - A[i]);
    for (const i of [0, 2]) for (const j of [0, 2]) { if (side(P, i, Q[j], Q[j + 1]) * side(P, i, Q[j + 2], Q[j + 3]) < 0 && side(Q, j, P[i], P[i + 1]) * side(Q, j, P[i + 2], P[i + 3]) < 0) return 0; for (const e of [0, 2]) { toSeg(P[i + e], P[i + e + 1], Q, j); toSeg(Q[j + e], Q[j + e + 1], P, i); } }
    return m;
  }
  /** Both arms from the shoulders of a body that leans (P.bend): as the game's own, only that the shoulders are where the bent body has them. */
  function armsOf(ctx, N, D, at, v, W, O, order, wi) {
    const w = 5.8 * Math.sqrt(D.build), one = (sd, H, z) => { const S = at(sd * 11.2 * D.build, -46.5), l = lerp(1, 0.62, clamp(z, 0, 1)), d = Math.hypot(H[0] - S[0], H[1] - S[1]), st = clamp(d / (22.4 * l), 1, 1.36), q = K.rigKnee(S[0], S[1], H[0], H[1], 12 * l * st, 11 * l * st, H[1] < -58 ? sd : -sd, KNQ); return [S[0], S[1], q[0], q[1], q[4], q[5], w * (0.64 + 0.3 * clamp(z, 0, 1))]; };
    const a = one(-1, W, v.hz), b = one(1, O, v.oz); if (apart(a, b) > w + K.TOL * 2.4) armsLive(ctx, N, D, [a, b], w, wi); else for (const g of order ? [b, a] : [a, b]) armsLive(ctx, N, D, [g], w, wi); W[2] = Math.atan2(a[5] - a[3], a[4] - a[2]); O[2] = Math.atan2(b[5] - b[3], b[4] - b[2]); W[0] = a[4]; W[1] = a[5]; O[0] = b[4]; O[1] = b[5];
  }
  // ---- the stem of the staff grows long and whips: d = the way it goes, u 0..1 = how far the blow has got, len ----
  function whipPts(x, y, a, len, curl, wave, t) { const n = 14, P = [[x, y]]; let X0 = x, Y0 = y; for (let i = 1; i <= n; i++) { const u = i / n, b = a + curl * Math.pow(u, 1.15) + wave * Math.sin(u * 7 - t * 16) * u; X0 += Math.cos(b) * len / n; Y0 += Math.sin(b) * len / n * 0.92; P.push([X0, Y0, b]); } return P; }
  function whip(ctx, N, P, wi, k, z) {
    const n = P.length - 1, band = (w0, w1) => { ctx.beginPath(); K.rigBand(ctx, P.map((q, i) => [q[0], q[1], lerp(w0, w1 * (z || 1), i / n)]), 1, 0, 0); }; ctx.lineJoin = 'round'; band(3.1, 2.2); ctx.fillStyle = TINK; ctx.fill(); band(1.75, 0.95); ctx.fillStyle = K.ftCol(N, wi ? PE.ICE2 : PE.GRN); ctx.fill();
    if (!wi) for (const [i, sd] of [[3, 1], [6, -1], [9, 1]]) { const q = P[Math.min(n, i)]; K.ftPut(ctx, N, 'pers_leaf', q[0], q[1], q[2] + sd * 0.8, 0.8 * k); } else for (const i of [4, 8, 11]) { const q = P[Math.min(n, i)]; K.ftPut(ctx, N, 'pers_seed_ice', q[0], q[1], q[2], 1.5 * k); }
    return P[n];
  }
  /** Where the hands and the staff are in the scene in which spring turns to winter (q = seconds of the scene): the staff is raised, struck on the road, held out while the frost climbs. [wx, wy, turn, ox, oy] */
  const FURY = [[0.45, -20, -36, -1.75, 10, -20], [0.68, -18, -70, -1.5, -16, -41], [0.8, -18, -71, -1.48, -16, -42], [0.86, -17, -43, -1.62, -15, -29], [1.2, -17, -44, -1.62, -15, -30], [1.36, -29, -49, -1.9, 31, -53], [9, -31, -50, -1.92, 32, -54]];
  function furyHands(q) { let i = 0; while (i < FURY.length - 2 && FURY[i + 1][0] <= q) i++; const a = FURY[i], b = FURY[i + 1], u = ease(clamp((q - a[0]) / (b[0] - a[0]), 0, 1)); return a.map((v, j) => lerp(v, b[j], u)); }
  const frostY = (q) => lerp(10, -122, clamp((q - 1.3) / 0.8, 0, 1));
  function crystalDisc(ctx, k, gone) {   // the sheet of frost round her feet; at the end it breaks into plates
    if (k <= 0 || gone >= 1) return; const n = 22, R = 62 * k; ctx.beginPath();
    if (gone <= 0) for (let i = 0; i <= n; i++) { const a = i / n * TAU, r = (i % 2 ? 1 : 0.84 + 0.06 * Math.sin(i * 2.3)) * R, x = Math.cos(a) * r, y = 1 + Math.sin(a) * r * 0.17; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    else for (let i = 0; i < 9; i++) { const a = i * 2.4, r = R * Math.sqrt((i + 0.5) / 9) * 0.86, x = Math.cos(a) * r * (1 + gone * 0.3), y = 1 + Math.sin(a) * r * 0.17 + 26 * gone * gone, m = 14 * (1 - gone); for (let j = 0; j < 6; j++) { const b = j / 6 * TAU + i, X0 = x + Math.cos(b) * m, Y0 = y + Math.sin(b) * m * 0.22; if (j) ctx.lineTo(X0, Y0); else ctx.moveTo(X0, Y0); } ctx.closePath(); }
    ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#E3F1FB'; ctx.fill(); if (gone <= 0) { ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3, r0 = R * 0.35, r1 = R * (0.62 + 0.16 * (i % 2)); ctx.moveTo(Math.cos(a) * r0, 1 + Math.sin(a) * r0 * 0.17); ctx.lineTo(Math.cos(a + 0.08) * r1, 1 + Math.sin(a + 0.08) * r1 * 0.17); } ctx.strokeStyle = PE.ICE2; ctx.lineWidth = 1.1; ctx.stroke(); }
  }
  const RING = [[-50, -2, 0.95, -0.14, 0], [-40, -3, 0.62, -0.05, 0], [46, -3, 1.3, 0.1, 0], [37, -4, 0.7, 0.03, 0], [58, -1, 1.6, 0.16, 0], [-62, 3, 0.75, -0.16, 1], [-53, 5, 1.1, -0.12, 1], [-43, 6, 0.6, 0, 1], [68, 3, 0.95, 0.12, 1], [48, 6, 1.0, 0.08, 1], [38, 6, 0.55, 0, 1]];
  function iceRing(ctx, N, q, front) { RING.forEach((r, i) => { if (r[4] !== (front ? 1 : 0)) return; const u = clamp((q - 1.38 - 0.035 * ((i * 5) % 11)) / 0.13, 0, 1), end = clamp((q - 2.02 - 0.012 * i) / 0.14, 0, 1); if (u <= 0 || end >= 1) return; const h = u < 1 ? 1.16 * Math.sin(u * PI * 0.62) : 1; ctx.save(); ctx.translate(r[0], r[1] + 14 * end); ctx.rotate(r[3]); ctx.scale(r[2] * 0.62, r[2] * 0.62 * h * (1 - end)); FT_PUT(ctx, 'pers_spike', 1); ctx.restore(); }); }
  /** Everything of her that is drawn live over the body. sea: 0 spring, 1 winter. */
  /** SPEED: what her moves put on the road is drawn beforehand, one picture a frame while she does nothing (behind the stare-down, between two moves, while winter comes): a bed that grew in the middle of
   *  a fight made up to eight in one frame. */
  const NEXT = [0, 1].map((wi) => { const L = [], sea = wi ? 'ice' : 'spring'; if (wi) for (const i of [3, 2, 4, 1, 5, 0, 6]) L.push((N) => K.ftPiece(N, 'pers_bare' + i, 1)); if (wi) for (const fig of ['stand', 'step', 'low', 'air', 'wide', 'reel', 'reel2']) L.push((N) => K.ftBody('persephone_winter', fig, N.b, N.mode)); for (const b of [4.8, 3.1, 1.6]) { for (const n of wi ? ['pers_spike', 'pers_seed_ice'] : ['pers_leaf', 'pers_petal', 'pers_seed', 'pers_spike']) L.push(() => roadPic(n, b)); for (const f of [0, 1, 2, 3, 4, 5, 6, 7, 8]) for (let i = 0; i < 3; i++) L.push(() => plantPic(f, i, sea, b)); } return L; }), AHEAD = { wi: -1, i: 0, t: 0 };
  function ahead(N, s, wi, t) {
    if (num(s.thrall, 0) < 0.5 || N.far) return; if (AHEAD.wi !== wi || t < AHEAD.t) { AHEAD.wi = wi; AHEAD.i = 0; } AHEAD.t = t;
    if (AHEAD.i < NEXT[wi].length && !(num(s.telegraph, 0) > 0) && !N.part) NEXT[wi][AHEAD.i++](N);
  }
  function dressed(ctx, N, s, A, v, W, O, wi) {
    const Z = A.per, D = TOON[wi ? 'persephone_winter' : 'persephone'], P = N.pose || {}, b = P.bend || 0, C = Math.cos(b), S = Math.sin(b), at = (x, y) => [x * C - (y + 27) * S, x * S + (y + 27) * C - 27], scn = s.scene === 'enrage' ? num(s.sceneT, 0) : -1, kn = N.fig === 'knee' || N.fig === 'up';
    if (!wi) { const l = at(PIN_L[0], PIN_L[1]), r = at(PIN_R[0], PIN_R[1]); petalsLive(ctx, N, [l[0], l[1], angL(Z.L[0]) + Z.sash[0] * 0.25, kn ? 0.86 : 1, clamp(Z.L[1] * -0.035, -0.12, 0.12) + Z.sash[0] * 0.1], [r[0], r[1], angR(Z.R[0]) + Z.sash[0] * 0.25, kn ? 0.86 : 1, clamp(Z.R[1] * 0.035, -0.12, 0.12) + Z.sash[0] * 0.1]); const c = at(0, -49.4); K.ftPut(ctx, N, 'pers_sep', c[0], c[1], b, 1); }
    const k = at(-2.4, -31.4); PUT(ctx, N, 'pers_sash' + wi, k[0], k[1], Z.sash[0] + 0.08, kn ? 0.8 : 1); PUT(ctx, N, 'pers_sashb' + wi, k[0], k[1], Z.sash2[0], kn ? 0.8 : 1); K.ftPut(ctx, N, 'pers_knot' + wi, k[0] - 0.4, k[1] - 0.4, 0, 1);
    const Ht = P.headTilt || 0, hd = (x, y) => { const dx = x - 0, dy = y + 51, c = Math.cos(Ht), q = Math.sin(Ht); return at((P.headDx || 0) + dx * c - dy * q, -51 + (P.headDrop || 0) + dx * q + dy * c); };
    if (!wi) { const r = hd(11, -58); PUT(ctx, N, 'pers_braid', r[0], r[1], Z.braid[0], kn ? 0.9 : 1); }
    if (!wi && P.q && P.q.noCrown) { const c = hd(0, -66), n = clamp(Math.round(Z.nod[0] * 2), -2, 2); K.ftPut(ctx, N, 'pers_crown0' + (n + 2), c[0], c[1], b + Ht + (Z.nod[0] - n / 2) * 0.05, 1); }
    if (wi && P.q && P.q.noCrown) { const c = hd(0, -66), g = scn >= 0 ? clamp((-68 - frostY(scn)) / 40, 0, 1) : 1; if (g > 0) { ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(b + Ht); ctx.scale(0.7 + 0.3 * g, g < 1 ? 1.12 * Math.sin(g * PI * 0.62) : 1); bareLive(ctx, N, Z.nod[0] * 0.05 - Z.h[0] * 0.35); ctx.restore(); } }
    // the staff, then the arms over it, then what the hands do
    const tug = tugOf(N, s); let a = v.wr, lashing = 0, show = 1, flat = 1, reach = 1, big = 1, T = [W[0], W[1]]; const mv = N.move, p = N.part, since = num(A.since, 9), e = clamp(num(s.telegraph, 0), 0, 1);
    if (scn >= 0.45) { const f = furyHands(scn); W[0] = f[1]; W[1] = f[2]; a = f[3]; O[0] = f[4]; O[1] = f[5]; T = [W[0], W[1]]; if (scn > 1.36) { O[1] += 1.4 * Math.sin(scn * 22); W[1] += 0.8 * Math.sin(scn * 26); } }
    else if (tug > 0 && tug < FREE) {   // the foot of the staff stays where it is, whatever she does: the hands lie on the line from there
      const g = ease(clamp(tug / 0.09, 0, 1)), fx = -11 - v.dx, fy = 4 - v.dy, C2 = Math.cos(a), S2 = Math.sin(a), tr = 0.6 * Math.sin(A.t * 70) * pull(tug); T = [lerp(W[0], fx + 46 * C2, g), lerp(W[1], fy + 46 * S2, g)]; W[0] = lerp(W[0], fx + 34 * C2 + tr, g); W[1] = lerp(W[1], fy + 34 * S2, g); O[0] = lerp(O[0], fx + 47 * C2 + tr, g); O[1] = lerp(O[1], fy + 47 * S2, g);
    }
    else if (kn) { a = -1.72 + v.tw * 0.6; W[0] = -19; W[1] = -33; if (N.fig === 'knee') { O[0] = 11; O[1] = -20; } T = [W[0], W[1]]; }
    else if (A.fig == null) { const g = Math.sin(A.gait * TAU); W[1] -= 3.4 * Math.max(0, g); a += -0.05 + 0.07 * g; T = [W[0], W[1]]; }
    if (scn < 0 && mv === 'last_frost' && (p === 'w' || p === 's')) { const sp = p === 's' ? 1 : ease(clamp((e - 0.12) / 0.75, 0, 1)); flat = 1 - 0.68 * Math.sin(Math.min(1, sp * 1.02) * PI); a = v.wr - sp * TAU * 2; }
    if (scn < 0 && mv === 'stem_lash' && p) {   // the stem is let out, whips, and is taken in again
      const d = K.ftOdd(s, A) ? -1 : 1, tw = p === 'w' || (p === 's' && since > 5); let len, curl, wave = 0.05, u = 0; if (tw) { len = 6 + 30 * ease(e); curl = d * (0.6 + 1.9 * e); wave = 0.1; } else if (p === 'r') { len = 26 * clamp(1 - A.T * 3.4, 0, 1); curl = -d * 1.2; wave = 0.2; } else { u = clamp(since / 0.2, 0, 1); a = v.wr = LASH + (d > 0 ? lerp(-4.1, -5.95, swing(u)) : lerp(0.96, 2.81, swing(u))); len = lerp(56, 90, Math.sin(Math.min(1, u * 1.7) * PI / 2)) * (1 - 0.5 * clamp((since - 0.2) / 0.2, 0, 1)); curl = d * lerp(1.1, -0.9, swing(u)); LASH_D = d; }
      const toYou = clamp(Math.sin(a), 0, 1); reach = 1 - 0.42 * toYou;   // pointing at you the staff looks short, and what is at its end large
      if (len > 3) { const x = W[0] + Math.cos(a) * 31 * reach, y = W[1] + Math.sin(a) * 31 * reach, up = (q) => { for (let i = 1; i < q.length; i++) { q[i][1] = y + (q[i][1] - y) * (q[i][1] > y ? 0.92 : 0.8); } return q; };
        if (u > 0 && since < 0.27 && !s.reduced) { const Q = [0.0, 0.42].map((k2) => up(whipPts(x, y, a + d * k2 * 1.6, len * (1 - 0.06 * k2), d * lerp(1.1, -0.9, swing(clamp(u - k2, 0, 1))), 0, A.t))), ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.72 * (1 - u * 0.7); ctx.fillStyle = wi ? '#DDF2FF' : '#DFF2B4'; ctx.beginPath(); Q[0].forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); for (let i = Q[1].length - 1; i >= 3; i--) ctx.lineTo(Q[1][i][0], Q[1][i][1]); ctx.closePath(); ctx.fill(); ctx.globalAlpha = ga; }
        lashing = whip(ctx, N, up(whipPts(x, y, a, len, curl, wave, A.t)), wi, 1, 1 + 0.5 * toYou); big = 1 + 0.55 * clamp((lashing[1] - y) / 60, 0, 1); }
    }
    if (SCN.sc && SCN.v.noStaff) show = 0;
    if (show) { ctx.save(); ctx.translate(T[0], T[1]); if (flat < 1) ctx.scale(1, flat); stemLive(ctx, N, wi, 0, 0, a, reach); const tip = lashing || [Math.cos(a) * 33, Math.sin(a) * 33]; ctx.restore(); const X0 = lashing ? tip[0] : T[0] + tip[0], Y0 = lashing ? tip[1] : T[1] + tip[1] * flat; const ra = lashing ? tip[2] + 1.6 : v.tw + 0.08 * Math.sin(A.t * 5) + Z.sash[0] * 0.4, rk = lashing ? 0.85 * big : 1; if (wi) { if (!N.far) K.haze(ctx, X0, Y0, 23, '#DDF6FF', 0.7 + (s.reduced ? 0 : 0.1 * Math.sin(A.t * 3.1))); crystalLive(ctx, N, X0, Y0, ra, rk); } else K.ftPut(ctx, N, 'pers_bloom0', X0, Y0, ra, rk);
      if (flat < 0.9 && !s.reduced) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.7 * (1 - flat); ctx.strokeStyle = wi ? '#E8F8FF' : '#F2FBD8'; ctx.lineWidth = 3; ctx.beginPath(); for (const h of [0, PI]) { ctx.moveTo(T[0] + Math.cos(a + h) * 38, T[1] + Math.sin(a + h) * 38 * flat); for (let i = 1; i <= 8; i++) ctx.lineTo(T[0] + Math.cos(a + h + i * 0.14) * 38, T[1] + Math.sin(a + h + i * 0.14) * 38 * flat); } ctx.stroke(); ctx.globalAlpha = ga; } }
    armsOf(ctx, N, D, at, v, W, O, O[0] < 2, wi);
    K.ftPut(ctx, N, 'pers_grip' + wi, W[0], W[1], show ? a + PI / 2 : W[2], 1 + 0.2 * v.hz);
    const palm = N.fig !== 'knee' && !(show && O[0] < 0), hk = 1 + 0.5 * clamp(v.oz, 0, 1); if (palm) PUT(ctx, N, 'pers_open' + wi, O[0], O[1], num(v.q2, 0) > 0.5 ? -PI / 2 : O[2], hk); else K.ftPut(ctx, N, 'pers_grip' + wi, O[0], O[1], O[2] || 0, 1);
    return at;
  }
  /** Petals and leaves that come off the cloak where the frost passes. */
  function falling(ctx, N, q) {
    for (let i = 0; i < 18; i++) { const t0 = 1.34 + 0.6 * (i + 0.5) / 18, u = (q - t0) / 0.75; if (u <= 0 || u >= 1) continue; const sd = i % 2 ? 1 : -1, y0 = frostY(t0) + 4, x0 = sd * (10 + 16 * hash(i * 3.3)), t = q - t0, x = x0 + sd * (26 + 44 * hash(i * 7.1)) * t + 5 * Math.sin(t * 9 + i), y = y0 - 22 * t + 120 * t * t; if (y > 14) continue; ctx.save(); ctx.translate(x, y); FT_PUT(ctx, i % 3 ? 'pers_leaf' : 'pers_petal', (i % 3 ? 0.8 : 1.1) * (1 - 0.5 * u * u), i + t * (5 + 4 * hash(i)) * sd); ctx.restore(); }
  }
  /** What she throws from her open hand: seeds (in winter grains of ice) that fly out over the road before her and grow as they come nearer. */
  function strewn(ctx, N, A, s, wi) {
    const T = A.part === 'w' ? clamp(num(s.telegraph, 0), 0, 1) * 0.5 : 0.5 + Math.max(0, num(A.T, 0)); ctx.save(); for (let i = 0; i < 18; i++) { const t0 = 0.23 + 0.23 * i / 18, u = (T - t0) / 0.38; if (u <= 0 || u >= 1) continue; const f = i / 18, x0 = lerp(9, 34, f), y0 = lerp(-56, -46, f), x1 = lerp(-74, 46, fract(i * 0.618 + 0.2)), y1 = 14 + 52 * hash(i * 5.7), x = lerp(x0, x1, u), y = lerp(y0, y1, u * u) - (14 + 40 * hash(i * 2.9)) * u * (1 - u), z = (0.8 + 1.0 * u) * (u > 0.9 ? (1 - u) * 10 : 1); ctx.save(); ctx.translate(x, y); FT_PUT(ctx, wi ? 'pers_seed_ice' : 'pers_seed', z, i + u * 6); ctx.restore(); } ctx.restore(); void N;
  }
  const REST_V = { rate: 1, step: 1.7, hx: -28, hy: -42, wr: -1.86, ox: 27, oy: -38, q: 0, q2: 0 };
  const both = K.FT_BOTH, slam = (hx, hy, wr, ox, oy, o) => Object.assign({ hx, hy, wr, ox, oy }, o);
  /** Caught in her own thorns: the foot of her staff is stuck in the road. Both hands on it, she leans back and pulls three times; it bends towards her and stays; then it comes free with a jerk and she stumbles back. s.art.tug01 0..1. */
  const TUGS = { fig: undefined }, tugOf = (N, s) => (N.move === 'her_garden' && N.part === 'r' && s.scene == null ? clamp(num(s.art && s.art.tug01, 0), 0, 1) : 0), FREE = 0.84, pull = (u) => { let p = 0; [0.16, 0.4, 0.64].forEach((c, i) => { const x = (u - c) / 0.2; if (x > 0 && x < 1) p = Math.max(p, (0.72 + 0.14 * i) * (x < 0.3 ? Math.sin(x / 0.3 * PI / 2) : 1 - ease((x - 0.3) / 0.7) * 0.8)); }); return p; };
  function tugPose(u) {
    if (u < FREE) { const g = ease(clamp(u / 0.09, 0, 1)), p = pull(u); return slam(-16, -30, -1.72 + 0.34 * p, -17, -42, { tw: 0.02 * g + 0.1 * p, dx: 1 * g + 11 * p, dy: 2 * g + 3 * p, sq: 1 - 0.03 * p }); }
    const f = (u - FREE) / (1 - FREE), k = Math.sin(Math.min(1, f * 1.15) * PI); return slam(lerp(-16, -28, f), -42 - 20 * k, lerp(-1.3, -1.86, f) + 0.3 * k, lerp(12, 31, ease(Math.min(1, f * 3))), -31 - 11 * k, { tw: lerp(0.26, 0, f) + 0.05 * Math.sin(f * 9), dx: lerp(13, 2, f), dy: -4 * Math.abs(Math.sin(f * PI * 2)) * (1 - f), oz: 0.3 * k });
  }
  let LASH_D = 1; const swing = (u) => 1 - (1 - u) * (1 - u);   // which way she lashes: her blow on the road goes the same way
  let LASH = 0;   // whole turns the staff has made (its angle only ever goes on; it is put back when the move is over)
  const near2 = (now, a) => a + TAU * Math.round((now - a) / TAU), lashAt = (a, b) => (s, A) => { const q = K.ftOdd(s, A) ? b : a; return Object.assign({}, q, { wr: q.wr + LASH }); };
  const MOVES = {
    // the stem grows long and whips: out over the road to one side, and back
    stem_lash: { fig: { get w() { return FIG_W; }, s: 'step', c: 'step', get f() { return FIG_W === 'low' ? 'low' : 'step'; } }, fs: 0.22,
      w: (s, A) => { const q = s.scene === 'enrage'; FIG_W = q ? (num(s.sceneT, 0) < 0.78 ? 'stand' : 'low') : null; if (q) return { sq: 1.03 }; const e = clamp(num(s.telegraph, 0), 0, 1), odd = K.ftOdd(s, A), w0 = odd ? -0.62 : -2.42; LASH = near2(num(A.v.wr, w0), w0) - w0; return odd ? slam(9, -52, w0 + LASH, 26, -34, { hz: 0.3, tw: 0.11, dx: 3, sq: 1 - 0.03 * e }) : slam(-31, -57, w0 + LASH, 23, -42, { tw: -0.12, dx: -4, sq: 1 - 0.03 * e }); },
      s: lashAt(slam(-33, -47, -3.3, 22, -36, { tw: -0.03 }), slam(14, -46, 0.35, 22, -40, { tw: 0.03, hz: 0.3 })), c: lashAt(slam(-27, -36, -4.45, 25, -33, { hz: 0.5, tw: 0.08, dx: 2, dy: 3, sq: 1.04 }), slam(-4, -34, 1.45, 25, -48, { hz: 0.5, tw: -0.08, dx: -2, dy: 3, sq: 1.04 })),
      f: lashAt(slam(6, -37, -5.95, 26, -28, { hz: 0.4, tw: 0.16, dx: 5, sq: 0.97 }), slam(-31, -35, 3.0, 26, -44, { tw: -0.16, dx: -5, sq: 0.97 })), r: (s, A) => ({ hx: -27, hy: -36, wr: near2(num(A.v.wr, -1.9), -1.9), ox: 23, oy: -29, sq: 0.95 }) },
    // both hands lift the staff, it comes down on the road, and the stones rise
    root_ripple: { fig: { w: 'stand', s: 'air', c: 'low', f: 'low' }, slam: 30, w: (s) => { const e = clamp(num(s.telegraph, 0) * 1.5, 0, 1); return slam(lerp(-24, -18, e), lerp(-44, -70, e), lerp(-1.8, -1.5, e), lerp(20, -16, e), lerp(-38, -41, e) + 9 * Math.sin(e * Math.PI), { sq: 1 + 0.04 * e, dy: -2 * e }); }, s: slam(-18, -70, -1.52, -16, -43, { dy: -12, sq: 1.05 }), c: slam(-17, -44, -1.62, -15, -30, { dy: 3, sq: 0.88, hz: 0.2 }), f: slam(-17, -44, -1.62, -15, -30, { dy: 2, sq: 0.94 }), r: { hx: -27, hy: -37, wr: -1.8, ox: 22, oy: -28, sq: 0.96 } },
    // an open hand strews seeds over the lane, in one swing from her belt outwards, and she runs on
    her_garden: { fig: { w: 'smile', get r() { return TUGS.fig; } }, w: (s) => { const u = clamp(num(s.telegraph, 0), 0, 1), k = ease(clamp((u - 0.42) / 0.5, 0, 1)), g = ease(clamp(u / 0.3, 0, 1)); return k > 0 ? slam(-29, -43, -1.88, lerp(7, 35, k), lerp(-47, -45, k) - 9 * Math.sin(k * PI), { tw: lerp(-0.07, 0.07, k), dx: lerp(-2, 3, k), oz: 0.35 * Math.sin(k * PI) }) : slam(-28, -42, -1.86, lerp(26, 7, g), lerp(-38, -35, g), { tw: -0.07 * g, oz: 0.3 * g }); }, r: (s) => { const u = num(s.art && s.art.tug01, 0); return u > 0 && u < 1 ? tugPose(u) : slam(-28, -42, -1.86, 33, -39, { tw: 0.05 }); } },
    // one arm straight out at you: that lane
    queens_decree: { fig: { w: 'stand', s: 'step', c: 'step', f: 'step' }, slam: 20, w: (s) => { const e = clamp(num(s.telegraph, 0) * 1.5, 0, 1); return slam(-29, -46, -1.8, lerp(26, 24, e), lerp(-38, -66, e), { tw: 0.05 * e, sq: 1 + 0.02 * e, dy: -2 * e, q2: 1 }); }, s: slam(-31, -54, -1.95, 22, -54, { oz: 0.6, q2: 1 }), c: slam(-34, -57, -2.05, 21, -40, { oz: 1, q2: 1, tw: -0.06, dy: 4, sq: 1.05 }), f: slam(-34, -55, -2.05, 21, -39.5, { oz: 0.95, q2: 1, tw: -0.05, dy: 3 }), r: { hx: -28, hy: -36, wr: -1.8, ox: 23, oy: -28, sq: 0.95 } },
    // the staff spins over her head, comes down, and a flat ring of frost runs out
    last_frost: { fig: { w: 'wide', s: 'air', c: 'low', f: 'low' }, slam: 34, w: (s) => { const e = clamp(num(s.telegraph, 0) * 2.4, 0, 1); return slam(lerp(-26, -15, e), lerp(-44, -76, e), -1.62, lerp(24, 22, e), lerp(-40, -57, e), { sq: 1 + 0.03 * e, dy: -2 * e }); }, s: slam(-17, -72, -1.55, -15, -45, { dy: -12, sq: 1.05 }), c: slam(-17, -44, -1.62, -15, -30, { dy: 3, sq: 0.87, hz: 0.2 }), f: slam(-17, -44, -1.62, -15, -30, { dy: 2, sq: 0.94 }), r: { hx: -27, hy: -37, wr: -1.8, ox: 22, oy: -28, sq: 0.96 } },
    pers_scene: { fig: { get c() { return SCN.fig; } }, c: () => SCN.v }
  };
  const makeFT = (wi) => ({
    live: 1, rest: REST_V, moves: MOVES, figs: figsOf(wi), ride: { legPose: 'none', q: { live: 1 } },
    put(ctx, N, D, s, A, v, W, O) { this._a = ctx.globalAlpha; ctx.globalAlpha = 0; W[0] = O[0] = NaN; }, off() { },   // the game's own arms are not drawn (a hand that is nowhere makes empty lines): over() draws hers, from her bent shoulders, over the live cloak
    under(ctx, N, D, s, A, v) {
      const Z = live(s, A, v, N, wi), P = N.pose || {}, b = P.bend || 0, C = Math.cos(b), S = Math.sin(b), at = (x, y) => [x * C - (y + 27) * S, x * S + (y + 27) * C - 27], q = s.scene === 'enrage' ? num(s.sceneT, 0) : -1; Z.N = N;
      if (q > 0.8) { ctx.save(); ctx.translate(-v.dx, -v.dy); crystalDisc(ctx, 0.2 + 0.8 * (1 - Math.pow(1 - clamp((q - 0.8) / 0.55, 0, 1), 2)), clamp((q - 1.98) / 0.2, 0, 1)); iceRing(ctx, N, q, false); ctx.restore(); }
      if (!wi || (q >= 0 && frostY(q) > -46)) { const l = at(0, -50); ctx.save(); ctx.translate(l[0], l[1]); ctx.rotate(Z.sash[0] * 0.3); ctx.scale(0.86 + 0.3 * clamp(Z.R[0], 0, 1.2), N.fig === 'knee' ? 0.8 : 1); liningLive(ctx, N); ctx.restore(); }
      if (wi) {
        const ey = q >= 0 ? frostY(q) : -200, kn = N.fig === 'knee' ? 0.3 : 0;
        for (let j = 0; j < 3; j++) { const o = Z['b' + j][0], g = clamp((-34 - 7 * j - ey) / 34, 0, 1), z = g < 1 ? 1.1 * Math.sin(g * PI * 0.63) : 1; if (g > 0) bladePair(ctx, N, j, [-1, 1].map((sd) => { const L = BLADES[j * 2 + (sd > 0 ? 1 : 0)][0], p = at(L[0], L[1]); return [p[0], p[1], -sd * (lerp(-FOLD[j], 0.07, clamp(o, -0.1, 1.25) * 0.62 + 0.38 * (1 - kn * 2.4)) - kn * FOLD[j] * 0.8) + Z.sash[0] * 0.3, z]; })); }
        const Ht = P.headTilt || 0, Q = LOCKS.map((L, i) => { const g = clamp((-52 - ey) / 26, 0, 1), dx = L[0][0], dy = L[0][1] + 51, c = Math.cos(Ht), z = Math.sin(Ht), p = at((P.headDx || 0) + dx * c - dy * z, -51 + (P.headDrop || 0) + dx * z + dy * c), sd = i % 2 ? 1 : -1; return [p[0], p[1], Z.h[0] * 0.7 + sd * 0.1 * Math.sin(A.t * 5 + i) + (N.fig === 'knee' ? sd * 0.7 : 0), g <= 0 ? 0 : g < 1 ? 0.3 + 0.7 * g : 1]; }); if (ey < -52) locksLive(ctx, N, Q, A.t, s.reduced ? 0.4 : 1);
      }
    },
    over(ctx, N, D, s, A, v, W, O) {
      if (this._a != null) { ctx.globalAlpha = this._a; this._a = null; } W[0] = v.hx; W[1] = v.hy; O[0] = v.ox; O[1] = v.oy;
      const q = s.scene === 'enrage' ? num(s.sceneT, 0) : -1, ey = q >= 0 ? frostY(q) : -200, W2 = [W[0], W[1]], O2 = [O[0], O[1]];
      TUGS.fig = N.move === 'her_garden' && num(s.art && s.art.tug01, 0) > 0 ? (tugOf(N, s) < FREE ? (pull(tugOf(N, s)) > 0.35 ? 'tug2' : 'tug') : 'reel2') : undefined; ahead(N, s, wi || s.scene === 'enrage' ? 1 : 0, num(A.t, 0)); dressed(ctx, N, s, A, v, W, O, wi ? 1 : 0);
      if (wi && q >= 0 && ey > -118) {   // above the edge of the frost she is still in spring: the same picture, cut off along a jagged line that climbs
        ctx.save(); ctx.beginPath(); ctx.moveTo(-90, -150); ctx.lineTo(90, -150); for (let i = 0; i <= 36; i++) ctx.lineTo(90 - i * 5, ey + (i % 2 ? -5.4 : 2.4) + 2.2 * Math.sin(i * 2.7)); ctx.closePath(); ctx.clip();
        const e = K.ftBody('persephone', N.fig || 'call', N.b, N.mode), h = TOON.persephone.h; ctx.save(); ctx.translate(0, -(N.pose && N.pose.by || 0) / h); ctx.scale(1 / h, 1 / h); K.blit(ctx, e, 0, 0, 1); { const E = e && e.extra && e.extra.eyes, th = clamp(num(s.thrall, 1), 0, 1); if (E && th > 0.05) for (let i = 0; i < E.length; i += 2) K.glow(ctx, E[i], E[i + 1], 6, '#5CF2D6', th); } ctx.restore(); dressed(ctx, N, s, A, v, W2, O2, 0); ctx.restore();
        ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (let i = 0; i < 7; i++) { const x = -20 + 6.6 * i, y = ey + 3 * Math.sin(i * 5 + q * 40), r = 2.6 + 1.6 * Math.sin(i * 3 + q * 50); if (r > 0.4) star(ctx, x, y, r * 1.5, r * 0.4, 4); } ctx.fill();   // it glitters where it freezes
      }
      if (N.move === 'her_garden' && q < 0) strewn(ctx, N, A, s, wi);
      if (q > 0) { falling(ctx, N, q); ctx.save(); ctx.translate(-v.dx, -v.dy); iceRing(ctx, N, q, true); ctx.restore(); }
      if (SCN.sc && SCN.after) SCN.after(ctx, N, s, A, W, O);
      else if (q < 0) prints(ctx, A.per, v, A);
    }
  });
  FT.persephone = makeFT(0); FT.persephone_winter = makeFT(1);

  // ==== HER GARDEN on the road =================================================================================
  /** Stands a picture up on the road at (x, y): fn draws it with its foot on (0, 0), one unit = one unit of the figures. */
  function upright(ctx, x, y, k, fn) { const q = X.onRoad(x, y), z = q[2] * k, F = X.FLAT; ctx.save(); ctx.translate(q[0], q[1]); if (F > 0) { ctx.rotate(PI / 2); ctx.scale(z, z / F); X.unskew(ctx); } else ctx.scale(z, z); fn(z); ctx.restore(); }
  /** A band across the road between two rows of points [x, y…] as one closed path. */
  function onto(ctx, L) { ctx.beginPath(); for (let i = 0; i < L.length; i += 2) { const q = X.onRoad(L[i], L[i + 1]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); }
  const BEDS = new WeakMap(), LT = [0, 1.2, 2.0, 2.25];
  /** The stage a plant is at that hears of everything `late` seconds after the zone: st = the stage of the zone now, M = when it reached 3 and began to wither. */
  function stageLate(st, late, M, now) {
    if (st > 3) { const a = now - M.t4 - late; return a <= 0 ? 3 : 3 + Math.min(1, a / 0.42); }
    let t = st < 1 ? st * 1.2 : st < 2 ? 1.2 + (st - 1) * 0.8 : st < 3 ? 2 + (st - 2) * 0.25 : 2.25 + (now - M.t3); t -= late; if (t <= 0) return t < 0 ? -1 : 0; for (let i = 0; i < 3; i++) if (t < LT[i + 1]) return i + (t - LT[i]) / (LT[i + 1] - LT[i]); return 3;
  }
  X.LOOK.garden = (ctx, x, y, s, p, sd) => {
    X.warpOn(s); const Z = X.zoneAge(s), w = num(s.w, 200), h = num(s.h, 66), st = clamp(num(s.stage, 0), 0, 4), sea = s.winter ? 'ice' : 'spring', now = X.NOW, ga = ctx.globalAlpha, near = 1, far = X.FLAT > 0 && typeof s.warp === 'function', u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), run = num(s.len, 0), x0 = x - w / 2, x1 = x + w / 2; let M = BEDS.get(s); if (!M) BEDS.set(s, M = { t3: now, t4: now }); if (st < 3) M.t3 = now; if (st <= 3) M.t4 = now; if (ga * near <= 0.004 || w < 10) return;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';   // near = 1: LENS.near is the depth of the middle of the bed; with the runner far up the road that lies behind him, and the whole bed was gone
    // the ground: a strip of grass with a torn edge that runs out along the lane; it goes dark when the thorns come. Its teeth lie on the road and go with it
    const out = clamp(Z.age / 0.2, 0, 1), end = st > 3 ? st - 3 : 0, X0 = lerp(x1, x0, out), hot = clamp(st - 2, 0, 1) * (1 - end), half = h / 2 * (1 - 0.3 * end), gap = 13, L = [], tooth = (i, c) => half * (0.86 + 0.2 * hash(i * 1.7 + c * 9.1 + 3)); const a0 = Math.ceil((X0 - x0 + run) / gap), a1 = Math.floor((x1 - x0 + run) / gap), wx = (i) => x0 + i * gap - run;
    if (a1 > a0) {
      L.push(X0, y - half * 0.7); for (let i = a0; i <= a1; i++) L.push(wx(i), y - tooth(i, 0)); L.push(x1, y - half * 0.6, x1, y + half * 0.6); for (let i = a1; i >= a0; i--) L.push(wx(i), y + tooth(i, 1)); L.push(X0, y + half * 0.7);
      onto(ctx, L); ctx.globalAlpha = ga * near * (0.62 + 0.2 * hot) * (1 - end * end); ctx.fillStyle = s.winter ? mix('#BFD9EE', '#4A3A5E', hot * 0.8) : mix(mix('#5E9A4A', '#7A7A3A', clamp(st - 1, 0, 1)), '#4A1E2E', hot); ctx.fill();
      if (hot > 0.02) { ctx.globalAlpha = ga * near * hot * (0.7 + 0.3 * Math.sin(now * 9)); ctx.lineWidth = 3.4 * u1; ctx.strokeStyle = X.MAG; ctx.stroke(); }
      else { ctx.beginPath(); for (let i = a0; i <= a1; i++) { const c = hash(i * 5.3) - 0.5, q = X.onRoad(wx(i), y + c * h * 0.8), k = q[2] * 5, F = X.FLAT > 0; for (const d of [-0.5, 0.1, 0.6]) { ctx.moveTo(q[0], q[1] + (F ? d * k * 0.4 : 0)); if (F) ctx.lineTo(q[0] + k * 1.3 / X.FLAT, q[1] + d * k); else ctx.lineTo(q[0] + d * k, q[1] - k * 1.3); } } ctx.globalAlpha = ga * near * 0.8; ctx.strokeStyle = s.winter ? '#FFFFFF' : '#A6D67E'; ctx.lineWidth = 1.5 * u1; ctx.stroke(); }
    }
    // the plants, from the far ones to the near ones. Each hears of the next stage a little later than the one behind it: a wave from her feet to yours
    const row = 27, b0 = Math.ceil((x0 - 6 - x0 + run) / row), b1 = Math.floor((x1 - 6 - x0 + run) / row); ctx.globalAlpha = ga * near;
    for (let i = b1; i >= b0; i--) for (let c = 0; c < 3; c++) {
      const j = i * 3 + c, r1 = hash(j * 3.7 + 1), r2 = hash(j * 5.9 + 2), PX = x0 + (i + (r1 - 0.5) * 0.7) * row - run, PY = X.roadLat(s, y + ((c + (i & 1 ? 0.35 : -0.1) - 0.8) * 0.33 + (r2 - 0.5) * 0.12) * h), late = 0.15 * clamp((x1 - PX) / w, 0, 1) + 0.05 * r2; if (PX > x1 + 2 || PX < x0 - 8) continue;
      if (far) { const k1 = X.onRoad(PX + row, PY)[2]; if (k1 === X.onRoad(PX + 2 * row, PY)[2]) continue; }   // behind the camera, where the road is held at its nearest line
      const v = stageLate(st, late, M, now), born = clamp(((x1 - PX) + 6) / 26, 0, 1) * clamp((Z.age - late) / 0.12, 0, 1); if (v < 0 || born <= 0) continue; const g = grown(v), f = g[0], thorn = f === 6 || f === 7, sc = (0.78 + 0.3 * r2) * (thorn ? 1.02 : 1) * (0.35 + 0.65 * ease(born)), sway = thorn ? 0 : gust(now, -PX, r1), fall = f >= 8 ? ease(clamp((v - 3.2) / 0.7, 0, 1)) * (j & 1 ? 1.35 : -1.35) : 0, jolt = f === 6 ? 1.7 * Math.sin(now * 60 + j) : 0;   // it quivers as it breaks through
      if (f >= 8 && v >= 4) continue; const bush = f >= 6 && ((i + c) & 1); if (bush && v > 2.35) continue; const gr = Math.max(0.05, g[1]);
      upright(ctx, PX, PY, 1, () => K.persPlant(ctx, f, (j % 3 + 3) % 3 + (j & 1 ? 4 : 0), sea, jolt, 0, sc * (bush ? 0.7 : 1) * (f >= 8 ? 1 - 0.35 * clamp((v - 3.6) / 0.4, 0, 1) : 1), sway + fall, gr));
    }
    if (st > 2 && st < 3) { ctx.globalAlpha = ga * near; ctx.beginPath(); for (let i = 0; i < 12; i++) { const u = (st - 2), PX = lerp(x1, x0, (i + 0.5) / 12), q = X.onRoad(PX, y + (hash(i * 3.1) - 0.5) * h), up = 26 * Math.sin(u * PI) * hash(i * 7.3), k = q[2] * 3, X2 = q[0] + (X.FLAT > 0 ? up * q[2] / X.FLAT : 0), Y2 = q[1] - (X.FLAT > 0 ? 0 : up * q[2]); ctx.moveTo(X2 + k, Y2); ctx.lineTo(X2, Y2 + k); ctx.lineTo(X2 - k, Y2); ctx.lineTo(X2, Y2 - k); ctx.closePath(); } ctx.fillStyle = s.winter ? '#FFFFFF' : '#6A4A2E'; ctx.fill(); }   // earth thrown up where they break through
    ctx.globalAlpha = ga; void sd; void p;
  };

  // ==== the blows of her fight on the road =====================================================================
  const lift3 = (q, h) => (X.FLAT > 0 ? [q[0] + h * q[2] / X.FLAT, q[1]] : [q[0], q[1] - h * q[2]]);
  /** Root Ripple: ring after ring the slabs of the road are pushed up by a root from below and fall back. */
  function rootRipple(ctx, x, y, s, p, sd) {
    X.warpOn(s); const life = num(s.life, 0.55), T = p * life, R = num(s.r, 210), ga = ctx.globalAlpha, Gk = ga * num(X.LENS.near, 1), u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), y0 = num(s.ry0, y - R), y1 = num(s.ry1, y + R); if (Gk <= 0.004) return; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = Gk;
    const N0 = 7, gap = R / N0, ring = (i) => { const u = (T - i * 0.027) / 0.24; return u; };
    const slabs = []; for (let i = N0 - 1; i >= 0; i--) { const u = ring(i); if (u <= 0 || u >= 1.5) continue; const h = u < 1 ? 19 * Math.sin(Math.min(1, u * 1.15) * PI * 0.87) : 0, r0 = gap * (i + 0.1), r1 = gap * (i + 0.94), n = 9 + i * 3; for (let j = 0; j < n; j++) { const a = (j + 0.5 * (i & 1)) / n * TAU, da = TAU / n * 0.44, cy = y + Math.sin(a) * (r0 + r1) / 2; if (cy < y0 - 4 || cy > y1 + 4) continue; slabs.push([Math.cos(a), a, da, r0, r1, h * (0.75 + 0.5 * hash(i * 7 + j * 3 + sd)), u, i, j]); } }
    slabs.sort((a, b) => b[0] * b[4] - a[0] * a[4]); const col = ['#8C8398', '#A79DB0', '#7B7289'], side = '#4B4358';
    for (const [, a, da, r0, r1, h, u, i, j] of slabs) {
      const pt = (r, b) => X.onRoad(x + Math.cos(b) * r, clamp(y + Math.sin(b) * r, y0, y1)).slice(0, 3), g = [pt(r0, a - da), pt(r1, a - da * 0.9), pt(r1 * 1.0, a + da * 0.92), pt(r0, a + da)], sk = 0.35 * (hash(i + j * 5) - 0.5), t = g.map((q, m) => lift3(q, Math.max(0, h * (1 + (m < 2 ? sk : -sk))))); if (u >= 1) { if (hash(i * 3 + j) > 0.45) continue; ctx.beginPath(); ctx.moveTo(g[0][0], g[0][1]); ctx.lineTo(g[1][0], g[1][1]); ctx.lineTo(g[2][0], g[2][1]); ctx.strokeStyle = TINK; ctx.lineWidth = 2.6 * u1 * (1.5 - u) * 2; ctx.stroke(); continue; }   // the cracks that stay a moment
      if (h > 1.5) { const m = pt((r0 + r1) / 2, a), b = lift3(m, h * 0.9), e = pt((r0 + r1) / 2, a + da * 1.6), e0 = pt((r0 + r1) / 2, a - da * 1.6); ctx.beginPath(); ctx.moveTo(e0[0], e0[1]); ctx.quadraticCurveTo(b[0], b[1], e[0], e[1]); ctx.strokeStyle = TINK; ctx.lineWidth = 7.4 * m[2]; ctx.stroke(); ctx.strokeStyle = isCold(s) ? PE.ICE2 : (j & 1 ? PE.GRN : '#7C5A34'); ctx.lineWidth = 4.4 * m[2]; ctx.stroke(); }
      const face = (P) => { ctx.beginPath(); P.forEach((q, m) => (m ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); };
      const low = t.map((q, m) => { const z = lift3(g[m], Math.max(-2, h * (1 + (m < 2 ? sk : -sk)) - 6)); return z; }); face(low); ctx.strokeStyle = TINK; ctx.lineWidth = 4.4 * u1; ctx.stroke(); ctx.fillStyle = side; ctx.fill(); for (const [m, n2] of [[0, 1], [1, 2], [2, 3], [3, 0]]) { face([t[m], t[n2], low[n2], low[m]]); ctx.fill(); }
      face(t); ctx.stroke(); ctx.fillStyle = col[(i * 2 + j) % 3]; ctx.fill(); ctx.beginPath(); ctx.moveTo(t[1][0], t[1][1]); ctx.lineTo(t[2][0], t[2][1]); ctx.strokeStyle = '#D8D0DE'; ctx.lineWidth = 1.7 * u1; ctx.stroke();
    }
    const k = T / 0.027 + 1, i = Math.min(N0, k), rr = gap * i; if (T < 0.28) { const A = clamp((0.28 - T) / 0.08, 0, 1); ctx.beginPath(); for (let j = 0; j < 14; j++) { const a = j / 14 * TAU + 0.1; for (let m = 0; m <= 3; m++) { const b = a + m / 3 * 0.3, q = X.onRoad(x + Math.cos(b) * rr, clamp(y + Math.sin(b) * rr, y0, y1)); if (m) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } } ctx.globalAlpha = Gk * A; ctx.strokeStyle = TINK; ctx.lineWidth = 6 * u1; ctx.stroke(); ctx.strokeStyle = X.MAG; ctx.lineWidth = 3.2 * u1; ctx.stroke(); }   // the edge that hurts
    ctx.globalAlpha = ga;
  }
  /** Last Frost: a flat plate of ice shoots out over the road, teeth of ice stand up along its edge; then it cracks and is gone piece by piece. */
  function lastFrost(ctx, x, y, s, p, sd) {
    X.warpOn(s); const life = num(s.life, 0.55), T = p * life, R = num(s.r, 200), ga = ctx.globalAlpha, Gk = ga * num(X.LENS.near, 1), u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), y0 = num(s.ry0, y - R), y1 = num(s.ry1, y + R), out = 1 - Math.pow(1 - clamp(T / 0.15, 0, 1), 2), rr = R * lerp(0.15, 1, out), brk = clamp((T - 0.3) / (life - 0.3), 0, 1), at = (a, r) => X.onRoad(x + Math.cos(a) * r, clamp(y + Math.sin(a) * r, y0, y1)).slice(0, 3); if (Gk <= 0.004) return; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = Gk;
    const n = 34, rim = (i) => rr * (i % 2 ? 1 : 0.87 + 0.05 * Math.sin(i * 2.7 + sd));
    if (brk <= 0) { ctx.beginPath(); for (let i = 0; i < n; i++) { const q = at(i / n * TAU, rim(i)); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.strokeStyle = TINK; ctx.lineWidth = 4.4 * u1; ctx.stroke(); ctx.globalAlpha = Gk * 0.9; ctx.fillStyle = '#CFE6F6'; ctx.fill(); ctx.globalAlpha = Gk;
      ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2; let q = at(a, rr * 0.12); ctx.moveTo(q[0], q[1]); q = at(a, rr * 0.8); ctx.lineTo(q[0], q[1]); for (const f of [0.34, 0.52, 0.68]) for (const d of [-1, 1]) { const b = at(a, rr * f), e = at(a + d * 0.2 * (1.2 - f), rr * (f + 0.13)); ctx.moveTo(b[0], b[1]); ctx.lineTo(e[0], e[1]); } } ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2.4 * u1; ctx.stroke(); }   // ferns of frost
    else { ctx.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 2.39996 + sd, d = Math.sqrt((i + 0.5) / 26) * R * 0.95, go = clamp((brk - 0.4 * hash(i * 3.1)) / 0.6, 0, 1), m = R * 0.14 * (1 - go), cx = Math.cos(a) * d, cy = Math.sin(a) * d; if (m < 1) continue; for (let j = 0; j < 5; j++) { const b = j / 5 * TAU + i + go * 1.4, q = X.onRoad(x + cx + Math.cos(b) * m, clamp(y + cy + Math.sin(b) * m, y0, y1)); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); } ctx.strokeStyle = TINK; ctx.lineWidth = 3.4 * u1; ctx.stroke(); ctx.fillStyle = '#DCEEFA'; ctx.fill(); }
    if (T < 0.32) { ctx.beginPath(); for (let j = 0; j < 13; j++) { const a = j / 13 * TAU; for (let m = 0; m <= 3; m++) { const q = at(a + m / 3 * 0.3, rr * 1.0); if (m) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } } ctx.globalAlpha = Gk * clamp((0.32 - T) / 0.08, 0, 1); ctx.strokeStyle = X.MAG; ctx.lineWidth = 3.6 * u1; ctx.stroke(); ctx.globalAlpha = Gk; }
    const E = []; for (let i = 0; i < 22; i++) { const a = i / 22 * TAU + 0.12, Y = y + Math.sin(a) * R * 0.96; if (Y < y0 || Y > y1) continue; E.push([x + Math.cos(a) * R * 0.96, Y, i]); } E.sort((a, b) => b[0] - a[0]);
    for (const [ex, ey, i] of E) { const u = clamp((T - 0.1 - 0.05 * hash(i * 5.1)) / 0.09, 0, 1), go = clamp((T - 0.34 - 0.1 * hash(i * 2.3)) / 0.1, 0, 1); if (u <= 0 || go >= 1) continue; upright(ctx, ex, ey, 0.5 + 0.22 * hash(i * 1.9), () => { ctx.rotate((ey - y) / R * 0.4); ctx.scale(1, (u < 1 ? 1.15 * Math.sin(u * PI * 0.62) : 1) * (1 - go)); FT_PUT(ctx, 'pers_spike', 1); }); }
    ctx.globalAlpha = ga;
  }
  /** Any of her pieces on a drawing that is not her. */
  function FT_PUT(ctx, name, k, rot) { const e = roadPic(name, few(K.pxScale(ctx) * k)); if (rot) { ctx.save(); ctx.rotate(rot); K.blit(ctx, e, 0, 0, k); ctx.restore(); } else K.blit(ctx, e, 0, 0, k); }
  K.persPut = FT_PUT;
  /** Queen's Decree: ten tufts of ice break out of your lane one after the other, away from her, and burst in the same order. */
  function decree(ctx, x, y, s, p, sd) {
    X.warpOn(s); const life = num(s.life, 0.55), T = p * life, len = num(s.len, 340), w = num(s.width, 66), ang = num(s.angle, PI), C = Math.cos(ang), S = Math.sin(ang), ga = ctx.globalAlpha, near = num(X.LENS.near, 1), u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6); if (ga * near <= 0.004) return; if (s.blRoad == null) s.blRoad = num(s.roadX, 0); const drift = clamp(num(s.roadX, 0) - s.blRoad, 0, 200), n = 10, L = []; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const run = clamp(T / 0.2, 0, 1), end = clamp((T - 0.36) / (life - 0.36), 0, 1), P = []; for (let i = 0; i <= 14; i++) P.push([len * run * i / 14, -(0.3 + 0.16 * hash(i * 3.1 + sd)) * w * (i % 14 ? 1 : 0.4)]); for (let i = 14; i >= 0; i--) P.push([len * run * i / 14, (0.3 + 0.16 * hash(i * 5.3 + sd)) * w * (i % 14 ? 1 : 0.4)]);
    ctx.beginPath(); P.forEach((q, i) => { const o = X.onRoad(x + C * q[0] - S * q[1] * (1 - end) - drift, X.roadLat(s, y + S * q[0] + C * q[1] * (1 - end))); if (i) ctx.lineTo(o[0], o[1]); else ctx.moveTo(o[0], o[1]); }); ctx.closePath(); ctx.globalAlpha = ga * near * (1 - end); ctx.strokeStyle = TINK; ctx.lineWidth = 3.8 * u1; ctx.stroke(); ctx.fillStyle = '#CFE6F6'; ctx.fill(); if (T < 0.36) { ctx.strokeStyle = X.MAG; ctx.lineWidth = 2.6 * u1; ctx.stroke(); }
    ctx.globalAlpha = ga * near; for (let i = 0; i < n; i++) { const d = len * (i + 0.6) / n, o = (i & 1 ? 1 : -1) * w * 0.13; L.push([x + C * d - S * o - drift, X.roadLat(s, y + S * d + C * o), i]); } L.sort((a, b) => b[0] - a[0]);
    for (const [px, py, i] of L) { const t = T - i * 0.02, u = clamp(t / 0.075, 0, 1), go = t - 0.3; if (t <= 0) continue; upright(ctx, px, py, 0.95 + 0.25 * hash(i * 4.7), () => {
      if (go <= 0) { ctx.rotate((i & 1 ? 1 : -1) * 0.1); ctx.scale(i & 1 ? 1 : -1, u < 1 ? 1.2 * Math.sin(u * PI * 0.63) : 1); FT_PUT(ctx, 'pers_spike', 1); if (t < 0.16) { ctx.beginPath(); for (let j = 0; j < 6; j++) { const v = t / 0.16, a = -PI / 2 + (j - 2.5) * 0.5, r = 14 + 30 * v, m = 3.4 * (1 - v); star(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.8 + 16 * v * v, m * 1.5, m * 0.6, 4); } ctx.fillStyle = '#FFFFFF'; ctx.fill(); } }
      else { const v = clamp(go / 0.17, 0, 1); if (v >= 1) return; ctx.beginPath(); for (let j = 0; j < 7; j++) { const a = -PI / 2 + (j - 3) * 0.42, r = 34 * v, bx = (j - 3) * 3 + Math.cos(a) * r, by = -8 - 5 * (j % 3) + Math.sin(a) * r * 0.9 + 44 * v * v, m = 7 * (1 - v) + 1, b = j + v * 7; ctx.moveTo(bx + Math.cos(b) * m, by + Math.sin(b) * m); ctx.lineTo(bx + Math.cos(b + 2.2) * m * 0.7, by + Math.sin(b + 2.2) * m * 0.7); ctx.lineTo(bx + Math.cos(b + 4) * m * 0.8, by + Math.sin(b + 4) * m * 0.8); ctx.closePath(); } ctx.strokeStyle = TINK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = PE.ICE; ctx.fill(); } }); }
    ctx.globalAlpha = ga;
  }
  /** Stem Lash: one crescent on the road that runs with the tip of the stem, thick at its head and thin behind, and tears up petals. */
  /** A splinter of ice, and a leaf that winter has dried. */
  function chip(ctx, i, k, a) { const C = Math.cos(a) * k, S = Math.sin(a) * k, p = (x, y, m) => (m ? ctx.moveTo : ctx.lineTo).call(ctx, x * C - y * S, x * S + y * C), l = 8 + 4 * (i % 3); ctx.beginPath(); p(-l * 0.6, 1, 1); p(-1, -3.4); p(l, 0); p(0, 3.8); ctx.closePath(); ctx.strokeStyle = TINK; ctx.lineWidth = 3 * k; ctx.stroke(); ctx.fillStyle = i & 1 ? '#FFFFFF' : PE.ICE; ctx.fill(); }
  function oldLeaf(ctx, k, a) { ctx.save(); ctx.rotate(a); ctx.scale(k, k); ctx.beginPath(); ctx.moveTo(-8, 0); ctx.quadraticCurveTo(-1, -7, 8, -1); ctx.quadraticCurveTo(1, 6, -8, 0); ctx.closePath(); ctx.strokeStyle = TINK; ctx.lineWidth = 2.8; ctx.stroke(); ctx.fillStyle = '#9A7450'; ctx.fill(); ctx.restore(); }
  function lashMark(ctx, x, y, s, p, sd) {
    X.warpOn(s); if (!s.lashD) s.lashD = LASH_D; if (s.blRoad == null) s.blRoad = num(s.roadX, 0); const drift = clamp(num(s.roadX, 0) - s.blRoad, 0, 200), life = num(s.life, 0.35), T = p * life, R = num(s.r, 180), sp = num(s.spread, 1.75), wide = sp > 7 ? sp * PI / 180 : sp, ang = num(s.angle, PI), d = s.lashD, ga = ctx.globalAlpha, Gk = ga * num(X.LENS.near, 1), u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6); if (Gk <= 0.004) return;
    const at = (f, r) => X.onRoad(x + Math.cos(ang + d * (0.5 - f) * wide) * r - drift, X.roadLat(s, y + Math.sin(ang + d * (0.5 - f) * wide) * r)).slice(0, 3), head = swing(clamp(T / 0.16, 0, 1)), tail = clamp((T - 0.06) / (life - 0.08), 0, 1), n = 16; const cold = isCold(s); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; if (head - tail < 0.02) return;
    const cres = (w0, w1) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const f = lerp(tail, head, i / n), q = at(f, R * 0.985); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } const h = at(Math.min(1, head + 0.03), R * (0.97 - w1 * 0.55)); ctx.lineTo(h[0], h[1]); for (let i = n; i >= 0; i--) { const f = lerp(tail, head, i / n), q = at(f, R * (0.985 - lerp(w0, w1, Math.pow(i / n, 1.3)))); ctx.lineTo(q[0], q[1]); } ctx.closePath(); };
    ctx.globalAlpha = Gk; cres(0.01, 0.62); ctx.strokeStyle = TINK; ctx.lineWidth = 4 * u1; ctx.stroke(); ctx.fillStyle = X.MAG; ctx.fill(); cres(0.0, 0.44); ctx.fillStyle = cold ? '#BFE4FF' : '#CFE99A'; ctx.fill(); cres(0.0, 0.1); ctx.fillStyle = '#FFFFFF'; ctx.globalAlpha = Gk * 0.8; ctx.fill(); ctx.globalAlpha = Gk;
    for (let i = 0; i < 8; i++) { const f = (i + 0.5) / 8, t = T - 0.14 * f; if (t <= 0 || t > 0.26) continue; const q = at(f, R * (0.62 + 0.36 * hash(i * 3.7 + sd))); ctx.save(); ctx.translate(q[0], q[1]); const F = X.FLAT; if (F > 0) { ctx.rotate(PI / 2); ctx.scale(q[2], q[2] / F); X.unskew(ctx); } else ctx.scale(q[2], q[2]); ctx.translate(d * 60 * t, -150 * t + 420 * t * t); if (cold && i % 4 !== 3) chip(ctx, i, 1.5 * (1 - t * 2.4), i + t * 14); else if (cold) oldLeaf(ctx, 1.5 * (1 - t * 2.4), i + t * 14); else FT_PUT(ctx, i % 2 ? 'pers_petal' : 'pers_leaf', 1.5 * (1 - t * 2.4), i + t * 14); ctx.restore(); }
    ctx.globalAlpha = ga;
  }
  { const wave = X.FX.venom_wave, blow = X.FX.blow;
    X.FX.venom_wave = function (ctx, x, y, s, p, sd) { if (X.onRoad && s.pal === 'persephone' && s.move === 'root_ripple') return rootRipple(ctx, x, y, s, p, sd); if (X.onRoad && s.pal === 'persephone' && s.move === 'last_frost') return lastFrost(ctx, x, y, s, p, sd); return wave.apply(this, arguments); };
    X.FX.blow = function (ctx, x, y, s, p, sd) { if (X.onRoad && s.move === 'queens_decree') return decree(ctx, x, y, s, p, sd); if (X.onRoad && s.move === 'stem_lash') return lashMark(ctx, x, y, s, p, sd); return blow.apply(this, arguments); }; }

  // ==== her face in the stare-down, the finisher, the betrayal, how she joins ==================================
  CU_FACE.persephone = { ery: 3, tilt: 0.2, mouth: 'smirk', lash: true }; CU_FACE.persephone_winter = CU_FACE.persephone; BETRAY_POSE.persephone = ['strike', 6, 'strike', 7]; K.BANNER.persephone = '#5E9A4A';
  /** A vine as thick as an arm with leaves; P: [[x, y], …], g = how much of it has grown. */
  function vine(ctx, P, g, w, seed) {
    if (g <= 0.02) return; const R = spline(P, 18), n = Math.max(2, Math.round(18 * g)), L = R.slice(0, n + 1).map((q, i) => [q[0], q[1], w * (1 - 0.75 * i / Math.max(1, n))]); ctx.lineJoin = 'round'; ctx.beginPath(); K.rigBand(ctx, L, 1, 0, 0); ctx.strokeStyle = TINK; ctx.lineWidth = 4.4; ctx.stroke(); ctx.fillStyle = PE.GRN; ctx.fill(); ctx.beginPath(); K.rigBand(ctx, L.map((q) => [q[0] - q[2] * 0.3, q[1], q[2] * 0.34]), 1, 0, 0); ctx.fillStyle = PE.PALE; ctx.fill();
    for (let i = 4; i < n; i += 5) { const q = R[i], r = R[i + 1] || R[i], a = Math.atan2(r[1] - q[1], r[0] - q[0]) + ((i + seed) % 2 ? 0.9 : -0.9), k = clamp((g * 18 - i) / 4, 0, 1); ctx.save(); ctx.translate(q[0], q[1]); FT_PUT(ctx, 'pers_leaf', 1.05 * k, a); ctx.restore(); }
  }
  /** She lets you eat one seed. Vines come out of the road and close over you like a bud, and on top of the bud a white flower opens. */
  KILL_X.kill_seed = (() => {
    const BUD = 88, shut = (v) => ease(clamp((v - 0.02) / 0.3, 0, 1)), sepal = (i, k) => { const sd = i % 2 ? 1 : -1, r = [31, 24, 12][i >> 1], h = BUD * [0.86, 0.95, 1][i >> 1], o = (1 - k) * [52, 40, 26][i >> 1]; return [[0, 3], [sd * (r + o) * 1.25, -h * 0.1 - o * 0.1, sd * (r + o), -h * 0.52], [sd * (r * 0.62 + o * 1.25), -h * 0.86 + o * 0.1, sd * (o * 1.2), -h + o * 0.5], [-sd * r * 0.2 + sd * o * 0.7, -h * 0.55, 0, 3]]; };
    return {
      before(v) { return v > -1.5 && v < -0.7 ? { anim: 'cast', animT: 0.4, view: v > -1.15 ? 'front' : 'back' } : v >= -0.7 ? { view: 'front', dx: v > -0.35 ? Math.sin(v * 62) * 1.3 : 0, anim: v > -0.35 ? 'hurt' : undefined, animT: 0.3 } : {}; },
      victim(v, o, away, V) { V.view = 'front'; V.anim = 'hurt'; V.animT = 0.2; V.rot = 0.09 * Math.sin(v * 26) * (1 - clamp(v / 0.4, 0, 1)); V.sx = 1 - 0.14 * shut(v); V.dy = 7 * shut(v); if (v > 0.24) { V.hide = true; V.alpha = 0; } },
      draw(ctx, layer, x, y, v, s) {
        if (s.reduced) return; const k0 = num(s.scale, 1); ctx.translate(x, y); ctx.scale(k0, k0); const k = shut(v), quake = v > 0.36 && v < 1.0 ? Math.sin(v * 60) * 0.035 * (1 - (v - 0.36) / 0.64) : 0, breath = v > 1 ? 1 + 0.012 * Math.sin((v - 1) * 7) : 1 + 0.05 * Math.exp(-9 * Math.max(0, v - 0.32)) * Math.sin(Math.max(0, v - 0.32) * 40);
        // six vines: each breaks out of the road in a little heap of earth, bends over you, and at last lies round the bud like a cord
        const roots = (front) => { for (let i = 0; i < 6; i++) { const sd = i % 2 ? 1 : -1, near = i > 2; if (near !== front) continue; const g = clamp((v + 0.36 - i * 0.03) / 0.3, 0, 1), r = 34 + 6 * (i % 3), top = [58, 66, 74, 46, 54, 36][i], by = near ? 7 : -4, wrap = [[-20, -70], [18, -74], [-10, -84], [15, -36], [-16, -50], [10, -22]][i]; if (g <= 0) continue;
          vine(ctx, [[sd * r, by], [sd * lerp(r + 9, r - 4, k), -top * lerp(0.42, 0.3, k)], [sd * lerp(r * 0.72, 27, k), lerp(-top, -top * 0.62, k)], [lerp(sd * 10, wrap[0], k), lerp(-top - 10, wrap[1], k)]], g, 4.6 - k, i);
          part(ctx, [[sd * r - 9, by + 2], [sd * r - 8, by - 5, sd * r - 2, by - 5], [sd * r + 3, by - 8, sd * r + 5, by - 4], [sd * r + 10, by - 3, sd * r + 10, by + 2], [sd * r, by + 5, sd * r - 9, by + 2]], '#6A5A78', { sh: 1.2, lw: 2.4 }); } };
        if (layer === 'back') {
          if (v > -0.36) { ctx.fillStyle = 'rgba(26,16,32,0.32)'; ctx.beginPath(); ell(ctx, 0, 2, 46 * clamp((v + 0.36) / 0.4, 0, 1), 9, 0); ctx.fill(); roots(false); }
          if (v > 0.0) { ctx.save(); ctx.rotate(quake); for (const i of [0, 1]) part(ctx, sepal(i, k), PE.DEEP, { sh: 0, lw: 3 }); ctx.restore(); } return;
        }
        if (v < -0.7) { const q = clamp((v + 1.4) / 0.4, 0, 1); if (v > -1.4 && q < 1) { const X0 = num(s.rx, 0) / Math.max(0.2, k0), Y0 = (num(s.ry, -70) - 34 * num(s.rk, 0.8)) / Math.max(0.2, k0); ctx.save(); ctx.translate(lerp(X0, 0, q), lerp(Y0, -62, q) - 26 * Math.sin(q * PI)); FT_PUT(ctx, 'pers_grain', 2.3 + q, q * 9); ctx.restore(); } return; }   // the one seed, from her hand to your mouth
        if (v < -0.36) return; if (v < 0) { roots(true); return; }
        ctx.save(); ctx.rotate(quake); ctx.scale(1 / Math.sqrt(breath), breath);
        for (const i of [2, 3, 4, 5]) { const kk = clamp(k * 1.2 - (i >> 1) * 0.08, 0, 1); part(ctx, sepal(i, kk), i < 4 ? PE.GRN : PE.PALE, { sh: 2.2, lw: 3 }, (cc) => { const sd = i % 2 ? 1 : -1; veins([[0, 0, sd * 16, -40, sd * 3, -80], [0, 0, sd * 24, -34, sd * 8, -72]], PE.DEEP, 1.5)(cc); }); }
        ctx.restore(); roots(true); ctx.save(); ctx.rotate(quake); ctx.scale(1 / Math.sqrt(breath), breath);
        const f = clamp((v - 0.46) / 0.34, 0, 1); if (f > 0) { const e = f < 1 ? 1.14 * Math.sin(f * PI * 0.6) : 1 + 0.03 * Math.sin((v - 0.8) * 5); ctx.save(); ctx.translate(0, -BUD + 2); ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(3, 0, 0, -8 * e); ctx.strokeStyle = TINK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = PE.GRN; ctx.lineWidth = 4; ctx.stroke(); ctx.translate(0, -12 * e); ctx.rotate(-0.12 + (1 - f) * 0.9); const z = 1.9 * e; ctx.scale(z * (0.4 + 0.6 * f), z); FT_PUT(ctx, 'pers_bloom0', 1); ctx.restore(); }
        ctx.restore();
        if (v > 0.12 && G.ART.drawHeadKey) { const u = clamp((v - 0.12) / 0.4, 0, 1), away = num(s.away, 1), hx = away * lerp(4, 40, u), hy = -62 * (1 - u) * (1 - u) - 60 * Math.sin(u * PI) * 0.5 - 30 * u, sw = u >= 1 ? 0.24 * Math.exp(-2.4 * (v - 0.52)) * Math.sin((v - 0.52) * 13) : 0; ctx.save(); ctx.translate(hx, hy); ctx.rotate(away * (u * 0.5) + sw); G.ART.drawHeadKey(ctx, String(s.victimId || 'alkaios'), 0, 4, 1.35); ctx.restore(); if (u >= 1) vine(ctx, [[away * 22, -8], [away * 42, -16], [away * 46, -30], [away * 37, -36]], clamp((v - 0.45) / 0.15, 0, 1), 3.6, 1); }   // your hat hangs on the end of a vine
      }
    };
  })();
  Object.assign(FT.persephone.figs, { up: F_('kneel', 1, { mouth: 'smirk', headTilt: -0.08 }, { wide: 1.06 }), eat: F_('cast', 0, { by: 0, bend: 0.03, headTilt: -0.12, mouth: 'smirk', legPose: 'plant' }, { nod: 0.4, look: 0.8 }), proud: F_('pose', 1, { by: 0, bend: 0.02, headTilt: -0.2, mouth: 'smirk', legPose: 'plant' }, { nod: -0.6, look: 0 }) });
  const mixv = (a, b, u) => { const o = {}; for (const k in b) o[k] = lerp(num(a[k], k === 'sq' ? 1 : 0), b[k], u); return o; }, run0 = (t) => ({ hx: -28, hy: -42 + 2 * Math.sin(t * 12), wr: -1.86, ox: 26, oy: -40 - 2 * Math.sin(t * 12), sq: 1, tw: 0, dy: 0 });
  /** What the scene adds to her: the pomegranate, the ring of flowers, the flower she breaks off. */
  SCN.after = (ctx, N, s, A, W, O) => {
    if (SCN.sc === 'betray') { if (SCN.pom > 0) { const x = O[0] + 9, y = O[1] - 8; if (SCN.pom < 2) K.ftPut(ctx, N, 'pers_pom0', x, y, 0.1, 1.05 * Math.min(1, SCN.pom)); else { K.haze(ctx, x, y, 17, '#FF8AA8', 0.35); K.ftPut(ctx, N, 'pers_pom1', x, y, 0, 1.1); } } return; }
    if (SCN.flower > 0) K.ftPut(ctx, N, 'pers_poppy', O[0] + 8, O[1] - 9, 0.2, 1.2 * SCN.flower); void W; void A;
  };
  PC('grain', -4, -5, 8, 10, (c) => toon(c, (cc) => { cc.moveTo(0, -3.4); cc.quadraticCurveTo(3, 0, 0, 2.8); cc.quadraticCurveTo(-3, 0, 0, -3.4); cc.closePath(); }, '#E5264F', { sh: 0, lw: 1 }));
  PC('poppy', -8, -8, 16, 16, (c) => poppy(c, 0, 0, 4.6, 0.3));
  /** The crown while she joins: in the bare half green shoots come out one after the other. */
  const SHOOTS = [[4, -72, -1.4], [8, -78, -0.7], [6, -84, -1.9], [12, -83, -0.4], [9, -90, -1.2], [15, -90, -0.7], [6, -96, -1.7], [13, -98, -1]];
  function scenePersephone(ctx, x, y, s, old) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), join = s.scene === 'join', Z = s._pers || (s._pers = {}); let thr = 0, tint = 0, mir = 1, back = false; SCN.sc = s.scene; SCN.pom = 0; SCN.flower = 0; SCN.green = 0; SCN.ring = 0; ctx.save(); ctx.translate(x, y);
    if (join) {
      const ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1); thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; tint = up;
      if (up > 0) { const a = Math.sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
      SCN.ring = seg(st, 0.35, 0.95); SCN.green = seg(st, 0.9, 1.5);
      if (st < 0.3) { SCN.fig = 'reel'; SCN.v = { hx: -30, hy: -50, wr: -2.3, ox: 31, oy: -58, tw: -0.12 * (1 - st / 0.3), sq: 1.02 }; }
      else if (st < 0.95) { const u = ease(seg(st, 0.3, 0.5)), d = ease(seg(st, 0.6, 0.82)); SCN.fig = 'knee'; SCN.v = mixv({ hx: -26, hy: -40, wr: -1.9, ox: 24, oy: -36, sq: 0.92 }, { hx: -19, hy: -33, wr: -1.72, ox: lerp(12, 25, d), oy: lerp(-22, -9, d), sq: 1, tw: 0.06 * d }, u); }   // her hand goes down among the flowers
      else if (st < 1.35) { const u = ease(seg(st, 0.95, 1.3)); SCN.fig = u < 0.35 ? 'up' : 'eat'; SCN.v = mixv({ hx: -19, hy: -33, wr: -1.72, ox: 25, oy: -9, sq: 0.96 }, { hx: -27, hy: -41, wr: -1.86, ox: 20, oy: -52, sq: 1.02 }, u); SCN.flower = st > 1.0 ? 1 : 0; }   // she breaks one off
      else { const u = ease(seg(st, 1.35, 1.62)), g = seg(st, 1.95, 2.15); SCN.fig = 'smile'; SCN.v = mixv({ hx: -27, hy: -41, wr: -1.86, ox: 20, oy: -52, sq: 1.02 }, { hx: -28, hy: -42, wr: -1.88, ox: 31, oy: -56, oz: 0.4, sq: 1, tw: 0.05 }, u); SCN.flower = 1 - g; }   // and holds it out to you: for your crest
    } else {
      const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}, hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9); mir = num(s.dirX, 1) > 0 ? -1 : 1;
      const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
      thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1);
      const give = { hx: -28, hy: -41, wr: -1.88, ox: 32, oy: -46 + 1.1 * Math.sin(t * 5), oz: 0.3, q2: 0, tw: 0.04, sq: 1 + 0.008 * Math.sin(t * 5) };
      if (num(s.alt, 0) > 2) { SCN.fig = 'air'; SCN.v = { hx: -27, hy: -50, wr: -1.9, ox: 27, oy: -56, sq: 1.05 }; }
      else if (st < hand) { SCN.fig = String(Math.floor(fract(t * 1.7) * 8) * 2); SCN.v = run0(t); }
      else if (st < turn) { const u = ease(seg(st, hand, hand + 0.26)); SCN.fig = 'eat'; SCN.v = mixv(run0(t), give, u); SCN.pom = clamp((st - hand - 0.1) / 0.15, 0, 1); if (st > take - 0.45) SCN.pom = 2; if (st > take - 0.55 && st < take - 0.35) SCN.v.tw = 0.09; }   // the pomegranate breaks open on her hand
      else if (st < hit) { const u = ease(seg(st, turn, turn + 0.3)), r = ease(seg(st, turn + 0.55, turn + 0.8)); SCN.fig = 'eat'; SCN.pom = 2 * (r < 0.5 ? 1 : 0); SCN.v = mixv(give, { hx: lerp(-28, -20, r), hy: lerp(-41, -62, r), wr: lerp(-1.88, -1.56, r), ox: lerp(30, 24, r), oy: lerp(-42, -30, r), tw: -0.06, sq: 1 + 0.03 * r }, u); }   // she smiles; then the staff goes up
      else if (st < away) { const u = st - hit, b = Math.exp(-8 * u) * Math.cos(u * 22); SCN.fig = 'proud'; SCN.v = { hx: -24, hy: -40, wr: -1.7, ox: 29, oy: -50 - 4 * seg(u, 0, 0.2), tw: 0.03 * b, sq: 1 - 0.09 * b, dy: 2 * b }; }
      else back = true;
    }
    if (back) { ctx.restore(); SCN.sc = ''; return old.call(G.ART, ctx, 'persephone', x, y, s); }   // she does not look back
    ctx.scale(mir, 1); const F = Z.s || (Z.s = { uid: 79, view: 'front' }); Object.assign(F, { t, attack: 'pers_scene', duelPose: 'active', attackT: 0.2, telegraph: 0, scene: s.scene, sceneT: st, reduced: s.reduced, speed: s.speed, lean: 0, uid: 79 }); K.footShadow(ctx, 1, join ? 0 : 0.0001);
    if (SCN.ring > 0) joinRing(ctx, st, false);
    gilded(ctx, tint, (c) => { K.ftFigure(c, 'persephone', F, 1, thr, num(s.flash, 0)); if (SCN.green > 0) SHOOTS.forEach((q, i) => { const u = clamp(SCN.green * 9 - i, 0, 1); if (u <= 0) return; const h = TOON.persephone.h, hx = SCN.fig === 'smile' ? -5 : -3, dy = SCN.fig === 'up' || SCN.fig === 'knee' ? 12 : 0; c.save(); c.translate((q[0] + hx) * h, (q[1] + dy) * h); FT_PUT(c, 'pers_leaf', 0.62 * ease(u), q[2]); c.restore(); }); });
    if (SCN.ring > 0) joinRing(ctx, st, true); ctx.restore(); SCN.sc = ''; void old;
  }
  function joinRing(ctx, st, front) { for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + 0.1, z = Math.sin(a), g = clamp((st - 0.35 - i * 0.035) / 0.2, 0, 1); if ((z > 0) !== front || g <= 0 || (i === 1 && st > 0.98)) continue; const f = g < 0.3 ? 1 : g < 0.6 ? 2 : 3; ctx.save(); K.persPlant(ctx, f, i % 3 + (i & 1 ? 4 : 0), 'spring', Math.cos(a) * 46, z * 12 + 3, 0.5, 0.06 * Math.sin(st * 6 + i), ease(clamp(g * 1.4, 0, 1))); ctx.restore(); } }
  /** What draw paints, tinted towards the pale gold of the runners who have joined you: k 0..1. */
  let TINTC = null;
  function gilded(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(200 * z)), H = Math.min(1200, Math.ceil(170 * z));
    if (!TINTC || TINTC.width < W || TINTC.height < H) { TINTC = document.createElement('canvas'); TINTC.width = W; TINTC.height = H; } const g = TINTC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 22 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.62 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(TINTC, 0, 0, W, H, -W / 2, -(H - 22 * z), W, H); ctx.restore();
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'persephone' || !s || (s.scene !== 'join' && s.scene !== 'betray')) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { scenePersephone(ctx, x, y, s, old); } catch (e) { SCN.sc = ''; if (K.report) K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }

  // ==== as a heroine ===========================================================================================
  if (!K.actProp) {
    const B = K.ACT_SIZES = [], BOX = { x0: -32, y0: -32, w: 72, h: 64 }; K.ACT_PROP = {}; K.actSize = (c, D, P) => { if (!c.getTransform) return; const b = K.hob(Math.abs(c.getTransform().d) / (D.h * (P.sy || 1) * ((P.fit && P.fit.s) || 1))); if (B.indexOf(b) < 0) { B.push(b); if (B.length > 3) B.shift(); } };
    K.actProp = (name, draw) => { K.ACT_PROP[name] = draw; return { toString() { for (const b of B) for (const m of ['n', 'f']) { const pic = (c) => { K.withToon(m, K.TOL, () => { c.lineJoin = 'round'; c.lineCap = 'round'; draw(c); }); return { own: 1 }; }, e = K.sprite('toon:act:' + name + '::/:0:' + b + ':' + m, BOX, b, pic); if (!e.extra && e.cv.width) { const c = e.cv.getContext('2d'); c.setTransform(b, 0, 0, b, -BOX.x0 * b + 1, -BOX.y0 * b + 1); e.extra = pic(c); } } return name; } }; };
  }
  { const old = X.FX.shockwave; X.FX.shockwave = function (ctx, x, y, s) { if (s.who !== 'persephone' ) return old.apply(this, arguments); const was = s.tag; s.tag = 'wind'; try { return old.apply(this, arguments); } finally { s.tag = was; } }; }   // under her when she casts: a whirl of leaves, not tongues of fire
  X.hero('persephone', '#5E9A4A', 'bloom_bolts');
  K.FINISH.persephone = [{ sy: 0.92, tilt: 0.06, w: { a: 2.8, e: 0.2 }, o: { a: 2.6, e: 0.3 } }, { sy: 1.1, by: 1, w: { a: 0.7, e: 0.2, len: 0.9 }, o: { a: 1.6, e: 0.2 }, legs: 'crouch' }];
  K.ULT_POSE.persephone = [
    { legs: 'crouch', sy: 0.88, w: { a: 0.7, e: 1.4 }, o: { a: 0.7, e: 1.4 }, mouth: 'line', eyes: 'shut' }, { legs: 'wide', sy: 1.08, w: { a: 1.5, e: 0.2 }, o: { a: 1.6, e: 0.2 }, mouth: 'open', flare: 1 },
    { legs: 'wide', sy: 1.1, w: { a: 2.5, e: 0.2 }, o: { a: 2.5, e: 0.2 }, mouth: 'roar', aura: 1, flare: 1 }, { legs: 'wide', w: { a: 1.4, e: 0.6 }, o: { a: 1.4, e: 0.6 }, mouth: 'smile' }];
  const staffProp = K.actProp('bloom_staff_hand', (c) => { c.save(); c.scale(0.72, 0.72); staffStem(c, false); c.translate(33, 0); blossom(c, false); c.restore(); });
  K.ACT_OF.bloom_bolts = K.ACT_OF.eternal_spring = ['sow', staffProp]; K.ACT_OF.thorn_bed = ['pulse', staffProp]; K.ACT_OF.bramble_wall = ['pulse', staffProp];
  /** Spring and Winter: flowers open round her and over the whole road; at 1.2 s everything goes white from her feet outwards; at 1.5 s ice stands up everywhere, and at the end it breaks and is gone. When: G.WEAPONS_KIT.UW.winter. */
  X.UP_AB.spring_and_winter = [4, 3.1];
  const YEAR = []; for (let i = 0; i < 66; i++) YEAR.push([-70 + 16.3 * i + 12 * hash(i * 3.3), 302 + 206 * fract(i * 0.618 + 0.13 * hash(i)), i]); YEAR.sort((a, b) => b[0] - a[0]);
  X.WFX.ab_spring_and_winter = (ctx, s) => {
    const t = s.age, U = (G.WEAPONS_KIT && G.WEAPONS_KIT.UW && G.WEAPONS_KIT.UW.winter) || { white: 1.2, frost: 1.5 }, run = num(s.run, 0), W0 = num(s.vw, 960), ga = ctx.globalAlpha, hx = s.hx, hy = s.hy, wh = clamp((t - U.white) / 0.3, 0, 1), end = clamp((t - 2.45) / 0.5, 0, 1); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const sheet = (r, col, line, a) => { if (r <= 4) return; const T0 = [], B0 = []; for (let i = 0; i <= 18; i++) { const f = i / 18, y = lerp(300, 510, f), dy = (y - hy) * 0.7, d = r * r - dy * dy; if (d <= 0) continue; const w = Math.sqrt(d) * (i % 2 ? 1 : 0.92); const p = X.at3(s, Math.min(W0 + 40, hx + w), y, 0).slice(), q = X.at3(s, Math.max(-60, hx - w), y, 0).slice(); T0.push(p); B0.unshift(q); } if (T0.length < 2) return; ctx.beginPath(); T0.concat(B0).forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); ctx.globalAlpha = ga * a; ctx.fillStyle = col; ctx.fill(); if (line && r < W0) { ctx.globalAlpha = ga * Math.min(1, a * 2); ctx.strokeStyle = line; ctx.lineWidth = 4; ctx.stroke(); } ctx.globalAlpha = ga; };
    if (!s.front) { const g = ease(clamp(t / 1.0, 0, 1)); if (wh < 1) sheet(W0 * 1.05 * g, '#5E9A4A', g < 1 ? '#A6D67E' : null, 0.42 * (1 - wh)); if (wh > 0 && end < 1) sheet(W0 * 1.05 * wh, '#CFE6F6', '#FFFFFF', 0.72 * (1 - end)); if (X.marksOver) X.marksOver(ctx); }
    if (!s._dk || t < 0.06) s._dk = new Float32Array(YEAR.length); const DK = s._dk, dkUp = X.marksN ? X.marksN() > 0 : false;   // where a boss strikes the marks lie on top of the meadow and nothing stands on them: what grew there ducks down
    for (const [x0, y, i] of YEAR) {
      let x = x0 - run; const span = W0 + 130; x = ((x + 90) % span + span) % span - 90; if ((x < hx) !== !!s.front) continue; const d = Math.hypot(x - hx, (y - hy) * 1.3), late = d / 1050, u = t - late; if (u <= 0) continue; const q = X.at3(s, x, y, 0), nr = X.kNear(q[2]); if (nr < 0.05) continue; let k = q[2] * (0.72 + 0.3 * hash(i * 1.9)); if (k < 0.05) continue; if (dkUp && DK[i] < 1 && X.onMark(q[0], q[1], 13 * k)) DK[i] = Math.min(1, DK[i] + 0.14); if (DK[i] >= 1) continue; k *= 1 - DK[i] * DK[i];
      const wt = t - U.white - late * 0.5, it = t - U.frost - 0.12 * hash(i * 7.7) - 0.1 * clamp(d / 900, 0, 1), spike = i % 3 !== 2 && it > 0, go = clamp((t - 2.4 - 0.4 * hash(i * 4.1)) / 0.16, 0, 1); if (go >= 1) continue; ctx.globalAlpha = ga * nr; ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(k, k);
      if (spike) { const e = clamp(it / 0.09, 0, 1); if (go > 0) shatter(ctx, go, i); else { ctx.rotate((i % 5 - 2) * 0.07); ctx.scale(i & 1 ? 1 : -1, e < 1 ? 1.2 * Math.sin(e * PI * 0.63) : 1); FT_PUT(ctx, 'pers_spike', 1); } }
      else { const f = u < 0.08 ? 0 : u < 0.16 ? 1 : u < 0.26 ? 2 : 3, e = Math.min(1, u / 0.08), pop = f > 0 ? 1 + 0.16 * Math.exp(-7 * (u - 0.08)) * Math.cos((u - 0.08) * 26) : e; if (go > 0) shatter(ctx, go, i); else K.persPlant(ctx, f, i % 3 + (i & 1 ? 4 : 0), wt > 0 ? 'calm' : 'spring', 0, 0, 0.95, (wt > 0 ? 0 : gust(t * 1.3 + 0.4, d, hash(i * 2.3))), Math.max(0.08, pop)); if (wt > 0 && wt < 0.16) { ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); star(ctx, 6, -26, 11 * Math.sin(wt / 0.16 * PI), 3 * Math.sin(wt / 0.16 * PI), 4); ctx.fill(); } }
      ctx.restore();
    }
    ctx.globalAlpha = ga;
    if (s.front && !s.reduced && t < 1.5) { ctx.save(); for (let i = 0; i < 14; i++) { const u = fract(t * 0.8 + i / 14), a = i * 2.4 + t * 1.6, q = X.at3(s, hx + Math.cos(a) * 60 * u, hy + Math.sin(a) * 40, 14 + 100 * u), z = q[2] * Math.sin(u * PI) * (1 - wh); if (z < 0.1 || q[2] > 3) continue; ctx.save(); ctx.translate(q[0], q[1]); FT_PUT(ctx, i % 3 ? 'pers_petal' : 'pers_leaf', z * 1.1, t * 5 + i); ctx.restore(); } ctx.restore(); }   // petals go up round her
  };
  function shatter(ctx, v, i) { ctx.beginPath(); for (let j = 0; j < 5; j++) { const a = -PI / 2 + (j - 2) * 0.55 + i, r = 26 * v, bx = (j - 2) * 5 + Math.cos(a) * r, by = -14 - 6 * (j % 3) + Math.sin(a) * r * 0.6 + 34 * v * v, m = 6 * (1 - v) + 0.6, b = j + v * 8; ctx.moveTo(bx + Math.cos(b) * m, by + Math.sin(b) * m); ctx.lineTo(bx + Math.cos(b + 2.2) * m * 0.7, by + Math.sin(b + 2.2) * m * 0.7); ctx.lineTo(bx + Math.cos(b + 4) * m * 0.8, by + Math.sin(b + 4) * m * 0.8); ctx.closePath(); } ctx.strokeStyle = TINK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = PE.ICE; ctx.fill(); }
})(window.G);

/* ======================================================================== art_charon ======================================================================== */
/* CHARON, the ferryman (Underworld): the man on foot and in his boat, seen from the front and, once he runs for you, from behind; the Ferry on its own wave; the rolling coin, the heavy oar,
 * the finisher, the ultimate. Drawn after the approved picture (rivals_concept/concept_u2.js); what stands there still, moves here.
 * On foot and in the boat his cloak, pole and lantern are live: K.FT.charon.under (cloak, a beat late), put (pole; the lantern hangs on a spring), over (hands, coin).
 * A.pl = where the pole is, for the piece of it that hangs out over the rail. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;
  const K = G.ART && G.ART.KIT, X = G.ART && G.ART.FXKIT; if (!K || !X) return;
  const { TOON, FT, FT_PIECE, SDM, RIG, MOUNTS, KILL_X, RVFX, toon, tLine, tInkLine, ell, circ, smooth, celOf, dk, mix, TINK, TAU, lerp, clamp, num, ease, seg, fract, hash, ftPut, ftCol, mtDust } = K, PI = Math.PI, NONE = {};

  /* ============================================================ the pen */
  /** A closed cloud, foam or beard outline: outward bows between the points [[x, y, how far], …] (clockwise). */
  function scallop(cc, p, k) {
    cc.moveTo(p[0][0], p[0][1]);
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], f = (a[2] == null ? 1 : a[2]) * (k == null ? 0.45 : k), dx = b[0] - a[0], dy = b[1] - a[1]; cc.bezierCurveTo(a[0] + dy * f + dx * 0.1, a[1] - dx * f + dy * 0.1, b[0] + dy * f - dx * 0.1, b[1] - dx * f - dy * 0.1, b[0], b[1]); }
    cc.closePath();
  }
  /** A limb with muscle: half widths along two bones [shoulder, biceps, elbow, forearm, wrist]; round = the first end is a ball (a bare shoulder). */
  function muscle(c, x0, y0, x1, y1, x2, y2, w, col, round) {
    const L = K.lerp, p = [[x0, y0, w[0]], [L(x0, x1, 0.5), L(y0, y1, 0.5), w[1]], [L(x0, x1, 0.92), L(y0, y1, 0.92), w[2]], [L(x1, x2, 0.1), L(y1, y2, 0.1), w[2]], [L(x1, x2, 0.4), L(y1, y2, 0.4), w[3]], [x2, y2, w[4]]];
    c.save(); c.lineJoin = 'round'; c.beginPath(); K.rigBand(c, p, 1, 0, 0); c.strokeStyle = TINK; c.lineWidth = 5.2; c.stroke();
    if (round) { c.beginPath(); circ(c, x0, y0, round); c.stroke(); c.fillStyle = celOf(col); c.fill(); c.save(); c.clip(); c.beginPath(); circ(c, x0 - 1.2, y0 - 1.6, round); c.fillStyle = col; c.fill(); c.restore(); }
    c.restore(); K.band(c, p, col, { lw: 0.01 });
    if (round) { c.beginPath(); circ(c, x0 - 0.6, y0 - 0.8, round * 0.86); c.fillStyle = col; c.fill(); tLine(c, (cc) => { const a = Math.atan2(y1 - y0, x1 - x0); cc.moveTo(x0 + Math.cos(a + 1.1) * round * 0.95, y0 + Math.sin(a + 1.1) * round * 0.95); cc.quadraticCurveTo(x0 + Math.cos(a) * round * 1.15, y0 + Math.sin(a) * round * 1.15, x0 + Math.cos(a - 0.5) * round * 0.8, y0 + Math.sin(a - 0.5) * round * 0.8); }, dk(col, 0.38), 1.3); c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); ell(c, x0 - round * 0.35, y0 - round * 0.45, round * 0.34, round * 0.2, -0.5); c.fill(); }
  }
  function poly2(cc, p) { for (let i = 0; i < p.length; i += 2) cc.lineTo(p[i], p[i + 1]); }
  function tLimbThin(c, x0, y0, x1, y1, w, col) { c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.strokeStyle = TINK; c.lineWidth = w + 2.6; c.stroke(); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }
  /** Live drawing: fill and ink of the path just laid (the ink first, half of it covered: two strokes less than toon). */
  const inked = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = TINK; c.lineWidth = lw; c.stroke(); c.fillStyle = col; c.fill(); };
  const line = (c, col, lw) => { c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = col; c.lineWidth = lw; c.stroke(); };

  /* ============================================================ the man */
  const LAMP = '#FF8A2E', LAMP_L = '#FFE08A', POLE = '#8C6A42', FELT = '#8A6A4C', WATER = '#2E6E78', WATER_L = '#4E9CA2', WATER_D = '#1F4E58', FOAM = '#D3EFEA', WOOD = '#76593C', WOOD_D = '#5A4632', WOOD_DD = '#33291F', GOLD = '#FFC83D', FOLD = '#477076';
  const SLV = { w: null, o: null }, HEAD = { P: null, n: 0 };
  /** How he always goes: bent like a hook, the head pushed out in front of him. */
  const HOOK = { bend: 0.3, headTilt: -0.25, headDx: 12, headDrop: 11, wind: -1, fly: 0.3, look: 0.3, lid: 0.5, brow: 0, cloakLive: true };
  const hook = (o) => Object.assign({}, HOOK, o);
  K.define('charon', {
    skin: '#B98F70', hair: '#C6CABF', cloth: '#1F3A40', cloth2: '#3C666C', belt: '#8A6A44', boot: '#B98F70', eye: LAMP, build: 0.92, h: 1.10, dress: 0, key: 'ferry_cap', prop: 'pole', cape: '#1F3A40', hem: true, runBox: { x0: -44, y0: -114, w: 86, h: 120 },   // hem: the lifted leg comes out from under his tunic, not over it
    box: { x0: -34, y0: -96, w: 74, h: 105 },
    drawKey(c, D, id, layer, front, P) {
      if (!front && layer === 'back' && K.actSize) K.actSize(c, D, P);
      if (!front) { if (layer === 'back') fromBehind(c, D, P); else capBehind(c, D, P); return; }
      if (layer === 'back') {
        // a pose of the game's own knows nothing of his back: the head goes forward and down all the same
        if (!P.closeup && !P.bend && !P.headDx) { P.headDx = 5; P.headDrop = (P.headDrop || 0) + 6; P.headTilt = -0.06; P.wind = P.wind || -1; }
        if (P.cloakLive || P.closeup) return;
        const sw = Math.sin((P.ph || 0) * TAU) * 1.6, sd = P.wind || -1, f = P.fly == null ? 0.4 : P.fly, r = ragOf(f, null, 0, 0); for (let i = 0; i < r.length; i += 2) { r[i] *= -sd; r[i + 1] += (i / 2) % 2 ? 0 : sw * 0.6; }
        toon(c, (cc) => hump(cc, r, f, sd), D.cloth, { sh: 3.6 }); humpMarks(c, D);
        if (P.slung) { c.save(); c.scale(-1, 1); slungPole(c); c.restore(); }
        return;
      }
      charonHead(c, D, P);
    },
    drawTorso(c, D, P, bw, front) {
      const a = Math.sin((P.ph || 0) * TAU) * 1.2, w = (P.wind || -1) * 2.4, far = K.TV.far, hem = [-12 + w, -17 + a, -8 + w, -19, -5 + w, -13.6 + a, -1 + w, -17.6, 3 + w, -13 - a, 7 + w, -17, 12 + w * 0.7, -14.6 - a];
      if (P.run != null && front) for (const sd of [-1, 1]) {   // a knee that comes up pushes the cloth up with it: bare thigh, knee and shin under the hem
        const L = K.runLegGeo(P, sd, bw, 0, false), u = clamp((L[10] - 3) / 5, 0, 1) * clamp((L[2 + 1] + 21) / -3 + 1.6, 0.6, 1); if (L[9] > -2 && u > 0) for (let i = 0; i < 14; i += 2) hem[i + 1] -= 9 * u * clamp(1.25 - Math.abs(hem[i] - L[2]) / 9, 0, 1);
      }
      toon(c, (cc) => { cc.moveTo(-9, -50.4); cc.quadraticCurveTo(-13, -48, -11.4, -42); cc.lineTo(-8.6, -32); poly2(cc, hem); cc.lineTo(8.6, -32); cc.lineTo(11.4, -42); cc.quadraticCurveTo(13, -48, 9, -50.4); cc.closePath(); }, D.cloth2, { sh: 3 });
      if (!front) return;
      if (!far) tLine(c, (cc) => { for (const x of [-5, 0, 5]) { cc.moveTo(x, -29.4); cc.lineTo(x * 1.2 + w * 0.8, -19); } cc.moveTo(4, -45); cc.quadraticCurveTo(6, -40, 5, -35); }, dk(D.cloth2, 0.32), 1.3);
      toon(c, (cc) => cc.roundRect(-9.4, -34.4, 18.8, 4.2, 1.6), D.belt, { sh: 1, lw: 1.6 });
      // the purse at his belt: it is never full enough
      c.save(); c.translate(-7.4, -30.4); c.rotate(0.16 + a * 0.08); c.scale(0.92, 0.92);
      toon(c, (cc) => { cc.moveTo(-1.8, -1); cc.quadraticCurveTo(-6.6, 4, -5, 8.6); cc.quadraticCurveTo(0, 12.4, 5, 8.6); cc.quadraticCurveTo(6.6, 4, 1.8, -1); cc.lineTo(3.8, -4.4); cc.lineTo(1.2, -3.2); cc.lineTo(-0.6, -4.8); cc.lineTo(-3.8, -4); cc.closePath(); }, '#7A4E30', { sh: 2, lw: 1.7 }); tLine(c, (cc) => { cc.moveTo(-2.8, -0.9); cc.lineTo(2.8, -0.9); }, '#E8C46A', 1.5); toon(c, (cc) => circ(cc, -0.2, 5.2, 2.5), GOLD, { sh: 0.6, lw: 1.1 }); c.restore();
      // the cloak in front, knotted on one shoulder
      toon(c, (cc) => { cc.moveTo(-13, -50); cc.quadraticCurveTo(-2, -55.4, 9.4, -52); cc.quadraticCurveTo(12.4, -49, 10, -46); cc.quadraticCurveTo(2, -45, -4, -39.6); cc.lineTo(-7.4, -40.4); cc.lineTo(-10, -34.6); cc.lineTo(-13.6, -36.4); cc.quadraticCurveTo(-17, -44, -13, -50); cc.closePath(); }, D.cloth, { sh: 2.4 });
      if (!far) tLine(c, (cc) => { cc.moveTo(8, -49.6); cc.quadraticCurveTo(-3, -49.4, -9.4, -39.4); cc.moveTo(7, -47.6); cc.quadraticCurveTo(0, -46.6, -5, -42.4); }, FOLD, 1.3);
    },
    drawProp(c, D, g, front, P) {
      if (P.closeup) return; const q = P.pole || NONE, a = P.poleUp === false ? g.ang : upright(g.ang);
      stillPole(c, g.hx, g.hy, a, q.down || 34, q.up || 40, P);
    },
    overArm(c, D, g, A, bw, front, P) {
      if (g.live) { SLV[A.side < 0 ? 'w' : 'o'] = g; return; }   // the live arm: his sleeve goes over the shoulder (FT.charon.over)
      if (P && P.closeup) { g.sx = NaN; return; }
      muscle(c, g.sx, g.sy, g.ex, g.ey, g.hx, g.hy, [3, 3.3, 2.7, 3.2, 2.2], D.skin); if (front) sleeve(c, D, g, g.sx < 0);
      // his head hangs before his shoulders: in the game's own poses it is drawn once more over sleeves and arms, and the game's round shoulder cap (it comes next, at g.sx) is left out
      if (front) { g.sx = NaN; HEAD.n = HEAD.P === P ? HEAD.n + 1 : 1; HEAD.P = P; if (HEAD.n === 2) { HEAD.P = null; headAgain(c, D, P); } }
    },
    overLeg(c, D, L, side) {                                              // thin bare shins, knees like knots
      muscle(c, L[0], L[1], L[2], L[3], L[4], L[5], [3.6, 3.7, 3.5, 3.2, 2.2], D.skin);
      if (!K.TV.far) tLine(c, (cc) => { cc.moveTo(L[2] - 2.2, L[3] - 1); cc.quadraticCurveTo(L[2], L[3] + 2, L[2] + 2.2, L[3] - 1); }, dk(D.skin, 0.4), 1.2);
    }
  });
  /** A pole in the game's own poses stands up, it does not lie across him: the nearest way that leaves his face free. */
  function upright(a) { const c = Math.cos(a), s = Math.sin(a); return Math.atan2(-Math.max(0.55, Math.abs(s)), c * 0.6); }
  /** The rags of the cloak: x, y pairs from the outer edge in to the middle. f = how it flies, L = [x, y] how far it hangs behind his move, t the clock (0: a still picture). */
  function ragOf(f, L, t, w) {
    const r = [-31 - 12 * f, -22 - 6 * f, -23 - 9 * f, -19 - 3 * f, -27 - 10 * f, -9 - 3 * f, -17 - 4 * f, -13, -14 - 3 * f, -5, -6, -12, 0, -6, 6, -14];
    if (L) for (let i = 0; i < 8; i++) { const k = [1, 0.7, 1, 0.65, 0.8, 0.45, 0.4, 0.1][i], q = t * 8.4 - i * 0.75; r[i * 2] += L[0] * k + w * 1.9 * Math.sin(q) * k; r[i * 2 + 1] += L[1] * k + w * 1.6 * Math.sin(q * 1.3 + 1) * k; }
    return r;
  }
  function hump(cc, r, f, sd) {
    cc.moveTo(12, -46); cc.quadraticCurveTo(10, -58, 1, -65.4); cc.quadraticCurveTo(-8, -74, -17.6, -67.4); cc.quadraticCurveTo(-24, -62, -25, -52);
    if (sd > 0) { cc.quadraticCurveTo(-26, -34, -18, -16); for (let i = r.length - 2; i >= 0; i -= 2) cc.lineTo(r[i], r[i + 1]); cc.quadraticCurveTo(24, -36, 12, -46); } else { cc.quadraticCurveTo(-27 - 3 * f, -40, (r[0] + -27) / 2 + 1, (r[1] - 38) / 2); poly2(cc, r); }
    cc.closePath();
  }
  function humpMarks(c, D) {
    if (!K.TV.far) tLine(c, (cc) => { cc.moveTo(-3, -63); cc.quadraticCurveTo(-15, -62, -19, -40); cc.moveTo(4, -58); cc.quadraticCurveTo(-8, -54, -13, -38); }, FOLD, 1.5);
    tLine(c, (cc) => { cc.moveTo(-1.6, -65); cc.quadraticCurveTo(-9, -70.6, -16.2, -65.6); cc.quadraticCurveTo(-21.4, -61, -22.6, -53); }, LAMP, 1.7);   // the lantern's light on his back
    c.save(); c.translate(-15.5, -53); c.rotate(-0.5); toon(c, (cc) => cc.roundRect(-3.6, -3.4, 7.2, 6.8, 1), D.cloth2, { sh: 1, lw: 1.2 }); if (!K.TV.far) tLine(c, (cc) => { for (const q of [-2, 0.4, 2.6]) { cc.moveTo(q, -4.8); cc.lineTo(q, -2.4); } }, '#C9B78E', 0.9); c.restore();
  }
  /** The wide sleeve of the cloak over the upper arm, torn at its edge. */
  function sleeve(c, D, g, wide) {
    const x = g.sx, y = g.sy, dx = g.ex - x, dy = g.ey - y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, k = wide ? 1 : 0.86, m = Math.min(1, l / 11), q = (u, v) => [x + ux * u * m - uy * v * k, y + uy * u * m + ux * v * k];
    const p = [[-4.6, 6.4], [-7, 0], [-4.6, -6.6], [5, -6.8], [11.4, -5.4], [9, -1.6], [12.4, 1.2], [8.6, 3.2], [9.6, 6.8]].map((e) => q(e[0], e[1]));
    c.beginPath(); c.moveTo(p[0][0], p[0][1]); c.quadraticCurveTo(p[1][0], p[1][1], p[2][0], p[2][1]); for (let i = 3; i < p.length; i++) c.lineTo(p[i][0], p[i][1]); c.closePath(); inked(c, K.tc(D.cloth), 4.6);
    if (K.TV.far || !wide) return; const a = q(-1, -3.4), b = q(6, -3), d = q(-1.6, 1), e = q(7, 0.8); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.moveTo(d[0], d[1]); c.lineTo(e[0], e[1]); line(c, K.tc(FOLD), 1.3);
  }
  function headAgain(c, D, P) {
    c.save(); c.translate(0, P.headDrop || 0); if (P.headTilt || P.headDx) { c.translate(P.headDx || 0, -51); c.rotate(P.headTilt || 0); c.translate(0, 51); }
    for (const sd of [-1, 1]) toon(c, (cc) => circ(cc, sd * 10.4, -60, 2.8), D.skin, { sh: 0.8, lw: 1.6 }); toon(c, (cc) => circ(cc, 0, -61, 10.6), D.skin, { sh: 2.4 }); const f = D.drawFace || (K.base && K.base.face); if (f) f(c, D, P); D.drawKey(c, D, 'charon', 'front', true, P); c.restore();
  }
  /** His head: felt cap, brows like brooms, hooked nose, hollow cheeks, a beard like wet string. Turned a little to the screen's right. */
  function charonHead(c, D, P) {
    const sw = Math.sin((P.ph || 0) * TAU + 0.9) * 1.4, wd = (P.wind || -1), b = wd * 2.6 + sw, line = dk(D.skin, 0.42);
    // hair under the cap, blown back
    for (const sd of [-1, 1]) toon(c, (cc) => { cc.moveTo(sd * 8.4, -67); cc.quadraticCurveTo(sd * 12.4, -64, sd * 11.6, -58); cc.lineTo(sd * 13 + b * 1.4, -53.6); cc.lineTo(sd * 14 + b * 0.8, -58.4); cc.lineTo(sd * 17 + b * 1.4, -59.6); cc.lineTo(sd * 14.4 + b * 0.5, -64); cc.lineTo(sd * 12.6, -69); cc.closePath(); }, D.hair, { sh: 1, lw: 1.4 });
    // hollow cheeks
    c.fillStyle = celOf(D.skin); c.beginPath(); ell(c, -6.4, -54.4, 1.9, 3.2, -0.35); ell(c, 7.4, -54.4, 1.7, 3.2, 0.35); c.fill();
    // the beard: strands that taper, all blown one way
    toon(c, (cc) => { cc.moveTo(-9.4, -57); cc.quadraticCurveTo(-8.6, -52, -4.4, -51.4); cc.quadraticCurveTo(1, -53.6, 6, -51.4); cc.quadraticCurveTo(9.4, -52, 10, -57); cc.quadraticCurveTo(11.6, -49, 8 + b * 0.3, -43.6); cc.lineTo(7.6 + b * 0.9, -38.4); cc.lineTo(4.4 + b * 0.5, -42.4); cc.lineTo(2.6 + b * 1.5, -33.4); cc.lineTo(-0.6 + b * 0.6, -41.4); cc.lineTo(-3.6 + b * 1.1, -36.6); cc.lineTo(-4.6 + b * 0.4, -43.4); cc.quadraticCurveTo(-10.4, -48, -9.4, -57); cc.closePath(); }, D.hair, { sh: 1.6, lw: 1.7 });
    tLine(c, (cc) => { cc.moveTo(-3, -48.6); cc.quadraticCurveTo(-3 + b * 0.2, -44, -2.4 + b * 0.8, -40); cc.moveTo(1.6, -48.8); cc.quadraticCurveTo(1.6, -43, 2.6 + b * 1.1, -37.4); cc.moveTo(5.8, -48.6); cc.lineTo(6 + b * 0.6, -42.6); }, dk(D.hair, 0.3), 1);
    // the mouth, a little open as if he were counting; one tooth
    toon(c, (cc) => ell(cc, 1.4, -50.8, 2.7, P.mouth === 'open' ? 2.7 : 1.9, 0), '#4A1A22', { sh: 0, lw: 1.2 }); c.fillStyle = '#FFF4DC'; c.beginPath(); c.rect(1.4, -52.4, 1.5, 1.5); c.fill();
    // the moustache, two thin wet tails
    toon(c, (cc) => { cc.moveTo(1.6, -54.6); cc.quadraticCurveTo(-4, -55, -7.4 + b * 0.4, -47.6); cc.quadraticCurveTo(-3, -51.4, 1.6, -52.6); cc.quadraticCurveTo(6, -51.4, 9.4 + b * 0.4, -47.8); cc.quadraticCurveTo(7, -55, 1.6, -54.6); cc.closePath(); }, D.hair, { sh: 0, lw: 1.2 });
    // the nose, long and hooked
    toon(c, (cc) => { cc.moveTo(0, -61.6); cc.quadraticCurveTo(-1.6, -57.4, -2.2, -55.2); cc.quadraticCurveTo(-1.6, -53.6, 0.6, -54); cc.quadraticCurveTo(3.4, -50.6, 4.6, -54); cc.quadraticCurveTo(6, -55.6, 4.4, -57); cc.quadraticCurveTo(3, -59.4, 2.6, -62); cc.closePath(); }, D.skin, { sh: 1.4, lw: 1.3 });
    tLine(c, (cc) => { cc.moveTo(-8.6, -57.2); cc.quadraticCurveTo(-6, -55.6, -4, -57); cc.moveTo(9.4, -57.4); cc.quadraticCurveTo(7.4, -55.6, 5.8, -56.8); }, line, 1.1);
    // the cap: round, felted, a rolled rim, a darned tear; soft, so it never shines
    const RIM = mix(FELT, '#E8D4A8', 0.3);
    toon(c, (cc) => { cc.moveTo(-12.2, -65.6); cc.quadraticCurveTo(-14, -76, -8.6, -81.4); cc.quadraticCurveTo(-5, -85.6, 0, -84); cc.quadraticCurveTo(5.4, -85, 9, -80.4); cc.quadraticCurveTo(13.4, -75.6, 12.4, -65.6); cc.quadraticCurveTo(0, -69.6, -12.2, -65.6); cc.closePath(); }, FELT, { sh: 2.6 });
    tLine(c, (cc) => { cc.moveTo(-7, -80); cc.quadraticCurveTo(-3, -81.6, -1.6, -78.6); cc.moveTo(-9.6, -75.4); cc.lineTo(-7.4, -75.8); cc.moveTo(-4.6, -76); cc.lineTo(-2.6, -75.6); cc.moveTo(-7, -72.6); cc.lineTo(-5, -73); }, mix(FELT, '#E8D4A8', 0.32), 1.2);
    tLine(c, (cc) => { cc.moveTo(4, -83); cc.quadraticCurveTo(6.8, -78, 5.6, -72.6); for (const [x, y] of [[4.8, -80.4], [6, -77], [6, -74]]) { cc.moveTo(x - 1.9, y + 0.7); cc.lineTo(x + 1.9, y - 0.7); } }, dk(FELT, 0.45), 1.1);
    toon(c, (cc) => { cc.moveTo(-13.6, -65); cc.quadraticCurveTo(-7, -68.4, 0, -68.4); cc.quadraticCurveTo(8, -68.4, 13.8, -65); cc.quadraticCurveTo(16, -68.6, 13.2, -70.8); cc.quadraticCurveTo(9, -71.4, 6.4, -73.4); cc.quadraticCurveTo(1, -72.6, -3.4, -74); cc.quadraticCurveTo(-8, -71.8, -12.8, -70.8); cc.quadraticCurveTo(-15.6, -68.6, -13.6, -65); cc.closePath(); }, RIM, { sh: 1.4, lw: 1.8 });
    if (P.rim) tLine(c, (cc) => { cc.moveTo(-11.4, -72.6); cc.quadraticCurveTo(-11.4, -77, -7.8, -80.2); }, LAMP, 1.6);
    // the brows: two brooms
    for (const sd of [-1, 1]) toon(c, (cc) => { const x = (v) => 1 + sd * v, u = sd < 0 ? 0 : -0.8; cc.moveTo(x(1.2), -62.4 + u); cc.quadraticCurveTo(x(4), -67.6 + u, x(9.6), -67.4 + u); cc.lineTo(x(15.4), -71.6 + u); cc.lineTo(x(13.6), -67.2 + u); cc.lineTo(x(17), -66.6 + u); cc.lineTo(x(12.6), -63.8 + u); cc.lineTo(x(13.6), -61.6 + u); cc.quadraticCurveTo(x(6), -64 + u, x(1.8), -60.4 + u); cc.closePath(); }, '#E3E5DC', { sh: 0.9, lw: 1.4 });
  }
  /* ------------------------------------------------------------ what he carries */
  /** The lantern on two links, its ring at (0, 0). */
  function lantern(c) {
    tInkLine(c, (cc) => { cc.moveTo(0, 0); cc.lineTo(0, 5); }, '#C79B3B', 1.4);
    toon(c, (cc) => { cc.moveTo(-5.4, 11); cc.lineTo(5.4, 11); cc.quadraticCurveTo(7.4, 16, 5, 21); cc.lineTo(-5, 21); cc.quadraticCurveTo(-7.4, 16, -5.4, 11); cc.closePath(); }, LAMP, { sh: 1.4, lw: 2 });
    c.fillStyle = LAMP_L; c.beginPath(); c.moveTo(0, 11.4); c.quadraticCurveTo(3.6, 15.4, 2.6, 18.2); c.quadraticCurveTo(0, 20.6, -2.6, 18.2); c.quadraticCurveTo(-3.2, 15.6, 0, 11.4); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); ell(c, 0, 17.4, 1.1, 1.7, 0); c.fill();
    tLine(c, (cc) => { cc.moveTo(-3.4, 11); cc.quadraticCurveTo(-4.8, 16, -3.2, 21); cc.moveTo(3.4, 11); cc.quadraticCurveTo(4.8, 16, 3.2, 21); }, '#7A4A1E', 1.1);
    toon(c, (cc) => { cc.moveTo(-7, 11.6); cc.quadraticCurveTo(-3, 9.6, -2, 5); cc.lineTo(2, 5); cc.quadraticCurveTo(3, 9.6, 7, 11.6); cc.closePath(); }, '#C79B3B', { sh: 1, lw: 1.7 });
    toon(c, (cc) => cc.roundRect(-6, 20.4, 12, 3, 1.2), '#C79B3B', { sh: 0.8, lw: 1.7 });
  }
  /** The pole in a still picture: (x, y) the hand, a the way to the crook. The lantern hangs straight down on the screen. */
  function stillPole(c, x, y, a, down, up, P) {
    const cr = P.crook || (Math.cos(a) > 0.1 ? -1 : 1);
    c.save(); c.translate(x, y); c.rotate(a);
    tInkLine(c, (cc) => { cc.moveTo(-down, 0); cc.lineTo(up, 0); cc.quadraticCurveTo(up + 8, 0, up + 7.4, cr * 6); }, POLE, 3.1); tLine(c, (cc) => { cc.moveTo(-down + 2, -0.7); cc.lineTo(up - 2, -0.7); }, mix(POLE, '#FFE2B0', 0.4), 0.9);
    tInkLine(c, (cc) => { cc.moveTo(up - 7, -1.6); cc.lineTo(up - 5.6, 1.6); cc.moveTo(up - 4.6, -1.6); cc.lineTo(up - 3.2, 1.6); }, '#D9C49A', 0.9);
    toon(c, (cc) => { cc.moveTo(-down - 5, -1); cc.lineTo(-down + 5, -2.6); cc.lineTo(-down + 5, 2.6); cc.lineTo(-down - 5, 1); cc.closePath(); }, '#7C7A86', { sh: 0.8, lw: 1.6 });
    c.translate(up + 7.4, cr * 6.6); c.rotate(-a - (P.bend || 0) - (P.tilt || 0) + (P.lamp || 0)); if (!P.noLamp) { if (!K.TV.far) K.glow(c, 0, 15, 20, LAMP, 0.4); lantern(c); } c.restore();
  }
  /** The fare: a gold coin. k = how much of its face shows (0 edge .. 1 full), side 0 the owl, 1 the head of the one who had it struck. */
  function coinFace(c, r, side) {
    toon(c, (cc) => ell(cc, 0, 0, r, r, 0), GOLD, { sh: r * 0.16, lw: 1.8 }); tLine(c, (cc) => circ(cc, 0, 0, r * 0.84), '#E09A1E', r * 0.07); c.fillStyle = '#A06A16'; c.beginPath();
    if (side) {   // a helmet with a crest, a nose, a chin
      c.moveTo(-r * 0.1, r * 0.62); c.lineTo(-r * 0.36, r * 0.6); c.quadraticCurveTo(-r * 0.22, r * 0.34, -r * 0.46, r * 0.02); c.quadraticCurveTo(-r * 0.62, -r * 0.4, -r * 0.2, -r * 0.56); c.quadraticCurveTo(r * 0.24, -r * 0.7, r * 0.42, -r * 0.24); c.lineTo(r * 0.4, -r * 0.06); c.lineTo(r * 0.56, r * 0.2); c.lineTo(r * 0.4, r * 0.24); c.lineTo(r * 0.42, r * 0.46); c.quadraticCurveTo(r * 0.24, r * 0.56, r * 0.1, r * 0.46); c.lineTo(r * 0.14, r * 0.62); c.closePath(); c.fill();
      c.strokeStyle = '#A06A16'; c.lineWidth = r * 0.16; c.lineCap = 'round'; c.beginPath(); c.moveTo(-r * 0.66, r * 0.3); c.quadraticCurveTo(-r * 0.86, -r * 0.5, -r * 0.1, -r * 0.72); c.stroke(); c.fillStyle = '#FFF0B0'; c.beginPath(); circ(c, r * 0.2, -r * 0.04, r * 0.09); c.fill();
    } else {      // the owl: ears, two great eyes, a beak
      c.moveTo(-r * 0.62, -r * 0.7); c.quadraticCurveTo(-r * 0.2, -r * 0.42, 0, -r * 0.46); c.quadraticCurveTo(r * 0.2, -r * 0.42, r * 0.62, -r * 0.7); c.quadraticCurveTo(r * 0.72, r * 0.2, r * 0.44, r * 0.56); c.quadraticCurveTo(0, r * 0.94, -r * 0.44, r * 0.56); c.quadraticCurveTo(-r * 0.72, r * 0.2, -r * 0.62, -r * 0.7); c.fill();
      for (const sd of [-1, 1]) { c.fillStyle = '#FFF0B0'; c.beginPath(); circ(c, sd * r * 0.27, -r * 0.08, r * 0.25); c.fill(); c.fillStyle = TINK; c.beginPath(); circ(c, sd * r * 0.25, -r * 0.05, r * 0.11); c.fill(); }
      c.fillStyle = GOLD; c.beginPath(); c.moveTo(-r * 0.12, r * 0.18); c.lineTo(r * 0.12, r * 0.18); c.lineTo(0, r * 0.48); c.closePath(); c.fill();
    }
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); ell(c, -r * 0.42, -r * 0.5, r * 0.24, r * 0.12, -0.7); c.fill();
  }
  /** The coin turned about its upright axis by q radians: owl, thin edge, head, thin edge. x, y its middle, r its size on ctx, tilt = how it leans. */
  function coinAt(ctx, x, y, r, q, tilt, flash) {
    const k = Math.cos(q), w = Math.max(0.07, Math.abs(k)), side = k < 0 ? 1 : 0, b = K.hob(K.pxScale(ctx) * r / 20), e = K.sprite('charon:coin:' + side + ':' + b, { x0: -23, y0: -23, w: 46, h: 46 }, b, (c) => { coinFace(c, 20, side); return null; }), th = r * 0.17 * Math.abs(Math.sin(q)) * (Math.sin(2 * q) > 0 ? 1 : -1);
    ctx.save(); ctx.translate(x, y); if (tilt) ctx.rotate(tilt);
    if (Math.abs(th) > 0.2) { ctx.beginPath(); ell(ctx, th, 0, r * w, r, 0); ctx.moveTo(0, -r); ctx.rect(Math.min(0, th), -r, Math.abs(th), 2 * r); ctx.fillStyle = TINK; ctx.strokeStyle = TINK; ctx.lineWidth = r * 0.17; ctx.stroke(); ctx.fillStyle = '#B8781E'; ctx.fill(); }
    ctx.scale(w * r / 20, r / 20); K.blit(ctx, e, 0, 0, 1); ctx.restore(); void flash;
  }
  function charonHand(c, D, kind, dir) {
    if (kind === 'palm') {
      c.rotate(dir || 0); const L = mix(D.skin, '#FFE2C4', 0.35);
      for (const [a, l] of [[-0.62, 9.4], [-0.3, 11], [0.02, 11], [0.36, 9.6]]) tLimbThin(c, 2, a * 4, 2 + Math.cos(a) * l, a * 4 + Math.sin(a) * l - 1.4, 2.5, D.skin);
      toon(c, (cc) => { cc.moveTo(-5, -2.6); cc.quadraticCurveTo(0, -5, 5.4, -3.6); cc.quadraticCurveTo(7.4, 0, 5, 3.6); cc.quadraticCurveTo(-1, 5.4, -5, 2.6); cc.closePath(); }, L, { sh: 1.2, lw: 1.7 });
      tLine(c, (cc) => { cc.moveTo(-1.6, 2.4); cc.quadraticCurveTo(0.6, -0.4, 4.4, -1.4); }, dk(D.skin, 0.3), 0.9); tLimbThin(c, -1.6, -2.4, 1.4, -8, 2.5, D.skin);
    } else {
      toon(c, (cc) => cc.roundRect(-4.2, -4.6, 8.4, 9.2, 3), D.skin, { sh: 1.2, lw: 1.8 }); tLine(c, (cc) => { for (const y of [-2.1, 0.2, 2.4]) { cc.moveTo(-3.6, y); cc.lineTo(2.6, y); } }, dk(D.skin, 0.45), 1);
    }
  }
  Object.assign(FT_PIECE, {
    ch_lamp: [{ x0: -10, y0: -3, w: 20, h: 29 }, lantern],
    ch_hump: [{ x0: -26, y0: -72, w: 34, h: 38 }, (c) => humpMarks(c, TOON.charon)],
    ch_palm: [{ x0: -8, y0: -13, w: 24, h: 21 }, (c) => charonHand(c, TOON.charon, 'palm', 0)],
    ch_fist: [{ x0: -7, y0: -7, w: 14, h: 14 }, (c) => charonHand(c, TOON.charon, 'grip', 0)]
  });
  /** The live pole: S its iron shoe, C where the crook begins, half widths at both (what comes at us is thicker). cr 1 / -1: to which side of the way S -> C it crooks. Returns the ring of the lantern in LR. */
  const LR = [0, 0];
  function shaft(ctx, N, sx, sy, cx, cy, w0, w1, cr, whole) {
    const dx = cx - sx, dy = cy - sy, L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, k0 = w0 / 1.55, k1 = w1 / 1.55, T = 3.7;
    const crook = () => { ctx.beginPath(); ctx.moveTo(cx - ux * 2, cy - uy * 2); ctx.quadraticCurveTo(cx + ux * 8 * k1, cy + uy * 8 * k1, cx + (ux * 7.4 + nx * cr * 6) * k1, cy + (uy * 7.4 + ny * cr * 6) * k1); };
    const shoe = () => { ctx.moveTo(sx - ux * 6 * k0, sy - uy * 6 * k0); ctx.lineTo(sx + (ux * 5 + nx * 2.7) * k0, sy + (uy * 5 + ny * 2.7) * k0); ctx.lineTo(sx + (ux * 5 - nx * 2.7) * k0, sy + (uy * 5 - ny * 2.7) * k0); ctx.closePath(); };
    const body = () => { ctx.beginPath(); ctx.moveTo(sx + nx * w0, sy + ny * w0); ctx.lineTo(cx + nx * w1, cy + ny * w1); ctx.lineTo(cx - nx * w1, cy - ny * w1); ctx.lineTo(sx - nx * w0, sy - ny * w0); ctx.closePath(); };
    if (whole) { crook(); line(ctx, TINK, w1 * 2 + T); } body(); shoe(); line(ctx, TINK, T); if (whole) { crook(); line(ctx, ftCol(N, POLE), w1 * 2); } body(); ctx.fillStyle = ftCol(N, POLE); ctx.fill();
    if (!N.far) {
      ctx.beginPath(); ctx.moveTo(sx + ux * 4 + nx * w0 * 0.45, sy + uy * 4 + ny * w0 * 0.45); ctx.lineTo(cx + nx * w1 * 0.45, cy + ny * w1 * 0.45); line(ctx, ftCol(N, '#BA9A6E'), 0.95);
      if (whole) { ctx.beginPath(); for (const u of [7, 4]) { ctx.moveTo(cx - ux * u * k1 - nx * w1, cy - uy * u * k1 - ny * w1); ctx.lineTo(cx - ux * (u - 1.4) * k1 + nx * w1, cy - uy * (u - 1.4) * k1 + ny * w1); } line(ctx, ftCol(N, '#D9C49A'), 1.1); }
    }
    ctx.beginPath(); shoe(); ctx.fillStyle = ftCol(N, '#8E8C9A'); ctx.fill(); ctx.beginPath(); ctx.moveTo(sx + (ux * 5 + nx * 2.7) * k0, sy + (uy * 5 + ny * 2.7) * k0); ctx.lineTo(sx + (ux * 5 - nx * 2.7) * k0, sy + (uy * 5 - ny * 2.7) * k0); if (!N.sad) line(ctx, TINK, 1.7);
    LR[0] = cx + (ux * 7.4 + nx * cr * 6.6) * k1; LR[1] = cy + (uy * 7.4 + ny * cr * 6.6) * k1;
  }
  /** Its light draws a line through the air when it goes fast: a ribbon through where it was the last tenth of a second, thin at its old end. */
  function lampTrail(ctx, L, x, y, t, k) {
    const m = ctx.getTransform(), P = L.tr || (L.tr = []), X0 = m.a * x + m.c * y + m.e, Y0 = m.b * x + m.d * y + m.f; if (P.length && (t < P[P.length - 1][2] || t - P[P.length - 1][2] > 0.2)) P.length = 0; if (!P.length || t > P[P.length - 1][2]) P.push([X0, Y0, t]); while (P.length && t - P[0][2] > 0.12) P.shift();
    if (P.length < 3) return; let len = 0; for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); const z = Math.hypot(m.a, m.b) || 1, q = len / z, a = clamp((q - 26) / 40, 0, 1); if (a <= 0) return;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= 0.85 * a; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const [c, w] of [[LAMP, 9], [LAMP_L, 4.4]]) { ctx.beginPath(); const A1 = [], B1 = []; for (let i = 0; i < P.length; i++) { const p = P[Math.max(0, i - 1)], n = P[Math.min(P.length - 1, i + 1)], dx = n[0] - p[0], dy = n[1] - p[1], l = Math.hypot(dx, dy) || 1, h = w * z * k * 0.5 * (i / (P.length - 1)); A1.push(P[i][0] - dy / l * h, P[i][1] + dx / l * h); B1.push([P[i][0] + dy / l * h, P[i][1] - dx / l * h]); } ctx.moveTo(A1[0], A1[1]); for (let i = 2; i < A1.length; i += 2) ctx.lineTo(A1[i], A1[i + 1]); for (let i = B1.length - 1; i >= 0; i--) ctx.lineTo(B1[i][0], B1[i][1]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); } ctx.restore();
  }
  /** The lantern hangs on a spring: it stays behind when the pole goes, swings past, and calms down. */
  function hangLamp(ctx, N, s, A, v, k, base) {
    const L = A.lt || (A.lt = { x: LR[0], y: LR[1], a: 0, w: 0 }), dt = Math.min(0.05, A.dt || 0); if (A.first) { L.x = LR[0]; L.y = LR[1]; L.a = L.w = 0; }
    if (dt > 0) { const vx = clamp((LR[0] + v.dx - L.x) / dt, -900, 900), vy = clamp((LR[1] - L.y) / dt, -900, 900); L.x = LR[0] + v.dx; L.y = LR[1]; const to = clamp(vx * 0.0034, -1.25, 1.25); for (let i = 0; i < 2; i++) { L.w += ((to - L.a) * 62 - L.w * 3.4 - vy * 0.004 * Math.sin(L.a) * 20) * dt / 2; L.a = clamp(L.a + L.w * dt / 2, -1.5, 1.5); } }
    const x = LR[0], y = LR[1], a = L.a - v.tw + (base || 0); if (!N.calm && dt > 0 && ctx.getTransform) lampTrail(ctx, L, x - Math.sin(a) * 15 * k, y + Math.cos(a) * 15 * k, A.t, k); if (!N.calm) K.haze(ctx, x - Math.sin(a) * 15 * k, y + Math.cos(a) * 15 * k, (N.sad ? 20 : 24) * k, LAMP, 0.42 + 0.06 * Math.sin(A.t * 11)); ftPut(ctx, N, 'ch_lamp', x, y, a, k);
  }

  /* ============================================================ on foot and in the boat: the live parts
   * Channels: hx hy hz the hand on the pole, ox oy oz the other one, wr the way from the hand to the crook, wk how much of the pole we see (it shortens as it swings towards us; below 0: it points
   * back over his head), wf 0..1 its shoe comes at us, q 0 he holds it in the middle .. 1 at its upper end, q2 1 = both hands on it. */
  const LEN = 94, RUN_P = 1.5;                                             // the pole's length; he sets it down once in three steps
  /** A point of the canvas in the units of ctx now. */
  function unmap(ctx, X, Y) { const m = ctx.getTransform(), d = m.a * m.d - m.b * m.c || 1, x = X - m.e, y = Y - m.f; return [(m.d * x - m.c * y) / d, (m.a * y - m.b * x) / d]; }
  /** What LANE.heavy_oar has seen: which lanes the oar hits now, since when, and where on the canvas they lie. */
  const OAR = { t: -9, at: -9, lanes: [], pt: {} };
  const still = (A) => !A.part && (A.M === 'broken' || A.M === 'hit' || A.M === 'clash' || A.M === 'roar');
  function under(ctx, N, D, s, A, v) {
    const P = N.pose || NONE, dt = Math.min(0.05, A.dt || 0), px = v.dx + v.tw * 46, py = v.dy - (v.sq - 1) * 46, S = A.ck || (A.ck = { x: px, y: py, vx: 0, vy: 0 }); if (A.first) { S.x = px; S.y = py; S.vx = S.vy = 0; }
    if (dt > 0) for (let i = 0; i < 2; i++) { S.vx += ((px - S.x) * 120 - S.vx * 9) * dt / 2; S.vy += ((py - S.y) * 150 - S.vy * 10) * dt / 2; S.x += S.vx * dt / 2; S.y += S.vy * dt / 2; }
    const L = [clamp((S.x - px) * 1.5, -20, 24), clamp((S.y - py) * 1.6, -14, 10)], idle = A.M === 'broken' ? 0.25 : 1, f = (N.sad ? 0.25 : 0.42) * idle + clamp(-L[0] * 0.012, 0, 0.3), r = ragOf(f, L, N.calm ? 0 : A.t, (N.sad ? 0.8 : 1.2) * (0.3 + 0.7 * idle));
    if (!N.sad && !A.fig) wetSteps(ctx, A);
    ctx.save(); ctx.translate(0, -27); ctx.rotate(P.bend || 0); ctx.translate(0, 27);
    ctx.beginPath(); hump(ctx, r, f, -1); inked(ctx, ftCol(N, D.cloth), 5.2);
    if (!N.far) {   // the hollow of the folds between the rags
      ctx.beginPath(); ctx.moveTo(-21, -31); for (let i = 1; i < 8; i += 2) { ctx.lineTo(r[i * 2 - 2] * 0.94, r[i * 2 - 1] * 0.9 - 1); ctx.lineTo(r[i * 2], r[i * 2 + 1] - 7); } ctx.quadraticCurveTo(-8, -27, -21, -31); ctx.closePath(); ctx.fillStyle = ftCol(N, '#142A30'); ctx.fill();
    }
    ftPut(ctx, N, 'ch_hump', 0, 0, 0, 1); ctx.restore();
  }
  /** His feet are wet: a print stays behind for a second. */
  function wetSteps(ctx, A) {
    const L = A.wet || (A.wet = []), n = Math.floor(A.gait * 2); if (A.first) L.length = 0; if (A.wetN !== n) { A.wetN = n; if (!A.first) { L.push([n % 2 ? -7 : 7, A.t]); if (L.length > 4) L.shift(); } }
    for (const q of L) { const u = (A.t - q[1]) / 0.95; if (u < 0 || u >= 1) continue; const y = 3 + 30 * u, k = 0.8 + 0.7 * u, x = q[0] * (1 + 0.7 * u); ctx.save(); ctx.globalAlpha *= 0.75 * (1 - u * u); ctx.fillStyle = WATER; ctx.beginPath(); ell(ctx, x, y, 6.4 * k, 1.9 * k, 0); ctx.fill(); ctx.strokeStyle = FOAM; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y, 5 * k, 1.3 * k, 0, PI * 0.9, PI * 1.6); ctx.stroke(); ctx.restore(); }
  }
  /** A point of the boat (its matrix kept in A.fm) in the units of ctx now. */
  function fromBoat(ctx, M, x, y) { const m = ctx.getTransform(), X0 = M.a * x + M.c * y + M.e - m.e, Y0 = M.b * x + M.d * y + M.f - m.f, d = m.a * m.d - m.b * m.c || 1; return [(m.d * X0 - m.c * Y0) / d, (m.a * Y0 - m.b * X0) / d]; }
  const DECK = 2.3;
  /** Punting: he sets the pole in, walks three steps along the deck against it, pulls it out and swings it forward. walk -1..1 along the deck, px py the shoe (boat units), in: it is under water, u how far he is with this. */
  function deck(t) {
    const c = fract(t / DECK); if (c < 0.56) { const u = c / 0.56, e = u * u * (3 - 2 * u); return { walk: lerp(-1, 1, e), px: lerp(84, 104, e), py: lerp(12, 4, e), in: 1, u, step: Math.abs(Math.sin(u * 3 * PI)) }; }
    const u = (c - 0.56) / 0.44, e = ease(u); return { walk: lerp(1, -1, e), px: lerp(104, 84, e) + 10 * Math.sin(u * PI), py: lerp(4, 12, e) - 40 * Math.sin(u * PI), in: 0, u, step: Math.abs(Math.sin(u * 3 * PI)) };
  }
  function put(ctx, N, D, s, A, v, W, O) {
    const p = N.part, M = N.move, wf = clamp(v.wf, 0, 1.4), art = s.art || NONE; let dn = lerp(43, 78, clamp(v.q, 0, 1)), up = LEN - dn, a = v.wr, w0 = 1.55 * (1 + 1.5 * wf), w1 = 1.55 * (1 - 0.12 * wf), cr = 1, two = v.q2, out = N.sad && (p === 'w' || p === 's' || p === 'c' || p === 'f'), S = null, C = null, inW = 0;
    if (N.sad && A.fm && ((!p && !still(A)) || (M === 'ferry_ram' && p === 'w'))) {                     // the pole stands on the bed of the river, whatever he does
      const d = p ? { px: 100, py: 8, in: 1 } : deck(A.t), q = fromBoat(ctx, A.fm, d.px, d.py); W[0] = -26 + (p ? 0 : 2.5 * d.walk); W[1] = -46 + (p ? 0 : 2.5 * d.walk); a = Math.atan2(W[1] - q[1], W[0] - q[0]); dn = Math.hypot(W[0] - q[0], W[1] - q[1]); up = 36; two = 1; out = true; inW = d.in; w0 = 1.75;
    } else if (!N.sad && !p && !A.fig) {                                    // running he sets it down once in three steps and swings along on it
      const c = fract(A.gait / RUN_P), on = c < 0.46, u = on ? c / 0.46 : (c - 0.46) / 0.54, F = on ? [lerp(-25, -29, u), lerp(-4, 9, u)] : [lerp(-29, -25, ease(u)), lerp(9, -4, ease(u)) - 17 * Math.sin(u * PI)];
      W[1] += on ? 4 - 9 * Math.sin(u * PI) : 2; W[0] += on ? 1.5 * Math.sin(u * PI) : 0; a = Math.atan2(W[1] - F[1], W[0] - F[0]); dn = Math.hypot(W[0] - F[0], W[1] - F[1]); up = LEN - dn - 4;
      if (on && u < 0.5) { ctx.save(); ctx.globalAlpha *= 1 - u * 2; ctx.strokeStyle = FOAM; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(F[0], F[1] + 1, 3 + 11 * u, 1 + 3.4 * u, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
    } else if (A.M === 'broken') {                                         // all that keeps him up is the pole
      W[0] = -21 + 1.5 * Math.sin(A.t * 5.2) * A.slow; W[1] = N.sad ? -36 : -33; const fx = -22, fy = N.sad ? 0 : -3; a = Math.atan2(W[1] - fy, W[0] - fx); dn = Math.hypot(W[0] - fx, W[1] - fy); up = LEN - dn; two = 0;
    } else if (!p && still(A)) a = A.M === 'clash' ? -0.2 : A.M === 'hit' ? -2.15 : -1.9;
    else if (!p && A.fig) a = -1.95;                                       // stepping aboard, getting up
    const cx = Math.cos(a), sy = Math.sin(a), flat = N.sad && M === 'heavy_oar' && p && p !== 'w', k = flat ? 0.21 - v.wk : v.wk;   // (aboard, the game draws what he holds only while wk is over 0.2: there the oar's turn over his head, wk below 0, is written the other way round)
    if (!S) S = [W[0] - cx * dn * k, W[1] - sy * dn * k]; if (!C) { const kc = lerp(1, 0.72, Math.min(1, wf)) * (M === 'heavy_oar' && p ? clamp(k / 0.45, -1, 1) : 1); C = [W[0] + cx * up * kc, W[1] + sy * up * kc]; }
    if (M === 'heavy_oar' && (p === 'c' || p === 'f') && OAR.lanes.length && performance.now() - OAR.seen < 250 && ctx.getTransform) {      // the oar lies along the lane it has hit, then along the other one: one oar, two blows
      const L = OAR.lanes, T0 = A.since, h = L.length > 1 ? clamp((T0 - 0.05) / 0.07, 0, 1) : 0, e = ease(h), a0 = OAR.pt[L[0]], a1 = OAR.pt[L[L.length - 1]], q = unmap(ctx, lerp(a0[0], a1[0], e), lerp(a0[1], a1[1], e)); S = [q[0], q[1] - 40 * Math.sin(h * PI)];
      const l = Math.hypot(S[0] - W[0], S[1] - W[1]) || 1; C = [W[0] - (S[0] - W[0]) / l * up * 0.8, W[1] - (S[1] - W[1]) / l * up * 0.8]; w0 = 1.55 * 2.7;
    }
    if (M === 'heavy_oar' && p && k > 0.3) w0 = 1.3; if (Math.cos(a) > 0.25) cr = -1;
    if (two > 0.5 && !(art.hand > 0)) { const g = lerp(26, 13, clamp(v.q, 0, 1)), l = Math.hypot(S[0] - W[0], S[1] - W[1]) || 1, t = Math.min(0.7, g / l); O[0] = lerp(W[0], S[0], t); O[1] = lerp(W[1], S[1], t); } else if (art.hand > 0 && p) { O[0] = lerp(O[0], 37, 0.9); O[1] = lerp(O[1], -47, 0.9); }
    if (M === 'pole_jab' && (p === 'c' || p === 'f') && A.since < 0.16 && !N.calm) {   // the light of the thrust along the pole
      const u = A.since / 0.16, x0 = lerp(W[0], S[0], 0.1 + 0.7 * u), y0 = lerp(W[1], S[1], 0.1 + 0.7 * u), dx = S[0] - x0, dy = S[1] - y0, l = Math.hypot(dx, dy) || 1, w = 10 * (1 - u * 0.6); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + dx * 0.7 - dy / l * w, y0 + dy * 0.7 + dx / l * w, S[0] + dx / l * 7, S[1] + dy / l * 7); ctx.quadraticCurveTo(x0 + dx * 0.7 + dy / l * w, y0 + dy * 0.7 - dx / l * w, x0, y0); ctx.closePath(); inked(ctx, '#CFF0EA', 3);
    }
    shaft(ctx, N, S[0], S[1], C[0], C[1], w0, w1, cr, true); hangLamp(ctx, N, s, A, v, 0.95, N.sad ? -num(A.bank, 0) : 0);
    if (M === 'the_fare' && p === 'r' && art.count > 0 && busy(s, A)) { W[0] = O[0] - 13.5; W[1] = O[1] + 0.5; }
    A.grip = a; if (N.sad) { const m = ctx.getTransform(), L = A.pl || (A.pl = {}); L.on = out; L.water = inW; L.sx = m.a * S[0] + m.c * S[1] + m.e; L.sy = m.b * S[0] + m.d * S[1] + m.f; L.wx = m.a * W[0] + m.c * W[1] + m.e; L.wy = m.b * W[0] + m.d * W[1] + m.f; L.k = Math.hypot(m.a, m.b); L.w0 = w0; L.w1 = w1; }
  }
  /** The hands, over everything: the fist on the pole, the open palm for the fare, the coin he counts. */
  function over(ctx, N, D, s, A, v, W, O) {
    const art = s.art || NONE, p = N.part, M = N.move; if (SLV.w) { K.withToon(N.mode, K.TOL, () => sleeve(ctx, D, SLV.w, true)); SLV.w = null; } if (SLV.o) { const q = SLV.o; SLV.o = null; if (v.ou < 0.5) K.withToon(N.mode, K.TOL, () => sleeve(ctx, D, q, false)); } if (!N.far && !(M === 'the_fare' && p === 'r' && art.count > 0 && busy(s, A))) ftPut(ctx, N, 'ch_fist', W[0], W[1], num(A.grip, -1.6) + PI / 2, 0.84 + 0.3 * v.hz);
    if (v.q2 > 0.5 && !(art.hand > 0) && p) { if (!N.far) ftPut(ctx, N, 'ch_fist', O[0], O[1], num(A.grip, -1.6) + PI / 2, 0.84 + 0.3 * v.oz); }
    else if (art.hand > 0 || (M === 'the_fare' && p === 'w')) { const q = 0.5 + 0.5 * Math.sin(A.t * 5.6); if (!N.calm) K.haze(ctx, O[0] + 3, O[1] - 5, 19 + 3 * q, GOLD, 0.34 + 0.16 * q); ftPut(ctx, N, 'ch_palm', O[0], O[1] - 1, -0.42, 1 + 0.12 * v.oz); }
    CNT.fig = undefined;
    if (M === 'the_fare' && p === 'r' && art.count > 0) {
      const T = A.T, on = busy(s, A), x = O[0] - 6.5, y = O[1] - 6; if (on && num(s.attackT, 0) < 0.8) CNT.fig = 'bow';
      if (T <= 0.12 || on) {
        const bite = T > 0.78 && T < 1.08, r = lerp(5.6, 9.6, clamp((T - 0.1) / 0.2, 0, 1)), g = 0.5 + 0.5 * Math.sin(T * 7); if (!N.calm) K.haze(ctx, x, y, 25 + 4 * g, GOLD, 0.5 + 0.2 * g);
        if (!N.calm) { ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + T * 0.9, r0 = r + 3.4, r1 = r + (i % 2 ? 7 : 10) + 2 * g, C = Math.cos(a), S = Math.sin(a), w = 1.5; ctx.moveTo(x + C * r0 - S * w, y + S * r0 + C * w); ctx.lineTo(x + C * r1, y + S * r1); ctx.lineTo(x + C * r0 + S * w, y + S * r0 - C * w); ctx.closePath(); } ctx.strokeStyle = TINK; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#FFF2B0'; ctx.fill(); }
        coinAt(ctx, x, y, r, T < 0.3 ? T * 26 : bite ? 0.35 + 0.12 * Math.sin(T * 34) : 0.9 * Math.sin((T - 0.3) * 4.2), 0.2);
        if (!N.far) { ftPut(ctx, N, 'ch_fist', O[0] + 1.6, O[1] + 1, 0.6, 0.78); if (on) ftPut(ctx, N, 'ch_fist', W[0] - 1, W[1] + 1, -0.6, 0.78); }
      } else if (!N.far) ftPut(ctx, N, 'ch_fist', O[0] + 1.6, O[1] + 1, 0.6, 0.72);
      if (!on && T > 0.12 && A.pur != null && A.t - A.pur < 0.36 && !N.calm) { const u = (A.t - A.pur) / 0.36; ctx.fillStyle = '#FFF2B0'; ctx.strokeStyle = TINK; ctx.lineWidth = 1.2; ctx.beginPath(); K.star(ctx, -9, -30, 5.4 * Math.sin(u * PI), 1.9 * Math.sin(u * PI), 4); ctx.stroke(); ctx.fill(); } if (on) A.pur = A.t;
    }
  }
  const N1 = (o) => hook(o);
  /** He has his fare and forgets you: the pole leans at his shoulder, he bends over the rail with the coin in both hands, turns it, bites it, turns it again; only at the end (the last seventh) it goes into the purse and he looks up. */
  const CNT = { fig: undefined }, busy = (s, A) => A.T > 0.12 && num(s.attackT, 1) < 0.86, count = (s, A) => {
    const T = A.T, Q = (ox, oy, oz, o) => Object.assign({ hx: -25, hy: -41, wr: -1.72, ox, oy, oz, ou: 0, sq: 1 }, o); if (T <= 0.12) return Q(28, -58, 0.2, { tw: 0.03 });
    if (busy(s, A)) { const bite = T > 0.78 && T < 1.08, nod = Math.max(0, Math.sin(T * 5.2)); return Q(bite ? 11 : 13, (bite ? -41 : -30) - 1.4 * nod, 0.55, { hz: 0.5, tw: 0.13 + 0.02 * nod, dx: 5, dy: 5 + 1.6 * nod, sq: 0.94 - 0.02 * nod }); }
    return Q(-3, -27 + 1.6 * Math.sin(T * 13), 0.5, { tw: -0.02 });
  };
  /** A wind-up that goes on through the whole warning: from pose a to pose b (b says only what changes). A single pose is reached in a third of the warning and then stands still. */
  const drawn = (a, b) => (s) => { const e = clamp(num(s.telegraph, 0), 0, 1), o = Object.assign({}, a); for (const k in b) o[k] = lerp(num(a[k], 0), b[k], e); return o; };
  FT.charon = {
    live: true,
    rest: { hx: -26, hy: -41, ox: 23, oy: -33, wr: -1.72, ou: 1, q: 0, wk: 1, wf: 0 },
    ride: Object.assign({}, HOOK, { headDx: 10, headDrop: 9, look: -0.5, seated: false, legPose: 'plant', mouth: 'o' }),
    figs: {
      run: (k) => N1({ bend: 0.29 + 0.03 * Math.sin(k / 16 * TAU * 2), headTilt: -0.24 + 0.03 * Math.sin(k / 16 * TAU * 2 + 1), mouth: 'o' }),
      low: ['strike', 4, N1({ legPose: 'crouch', by: 3, mouth: 'o' })], step: ['strike', 5, N1({ legPose: 'lunge', by: 1, mouth: 'open', bend: 0.24 })], wide: ['strike', 5, N1({ legPose: 'wide', by: 1, mouth: 'open', bend: 0.16, headDx: 9, headDrop: 8, headTilt: -0.14 })],
      air: ['jump', 2, N1({ mouth: 'open' })], rest: ['cast', 0, N1({ legPose: 'plant', by: 1, mouth: 'open', look: 1.1 })], knee: ['kneel', 0, N1({ eyes: 'shut', mouth: 'o', headDrop: 15, bend: 0.36, drop: true })], up: ['kneel', 1, N1({ mouth: 'o' })],
      bow: ['cast', 0, N1({ legPose: 'plant', by: 2, bend: 0.4, headDrop: 12, headDx: 11, headTilt: -0.06, mouth: 'o', look: 1.1 })],
      reel: ['hurt', 0, N1({ legPose: 'lift', bend: 0.1, headTilt: 0.05, headDx: 7, headDrop: 7, eyes: 'shut', mouth: 'open' })], reel2: ['hurt', 1, N1({ legPose: 'plant', bend: 0.2 })], knock: ['knock', 0, N1({ bend: 0.14, headDx: 8, headDrop: 8, mouth: 'open' })], call: ['pose', 1, N1({ bend: 0.2, headDx: 9, headDrop: 8, headTilt: -0.12, mouth: 'open' })], dash: ['dash', 0, N1({})]
    },
    moves: {
      pole_jab: { fig: { w: 'low', s: 'step', c: 'step', f: 'step' }, fs: 0.2,
        w: { hx: -31, hy: -57, ox: -8, oy: -40, oz: 0.5, ou: 1, q2: 1, wr: -2.3, wk: 0.72, wf: 0.35, tw: -0.17, dx: -6, sq: 0.95 }, s: { hx: -20, hy: -47, hz: 0.3, ou: 1, q2: 1, wr: -2.0, wk: 1.0, wf: 0.7, tw: 0, sq: 1.03 },
        c: { hx: -13, hy: -36, hz: 0.7, oz: 0.6, ou: 1, q2: 1, wr: -1.86, wk: 1.62, wf: 1.1, tw: 0.15, dx: 6, dy: 4, sq: 1.05 }, f: { hx: -11, hy: -34, hz: 0.6, oz: 0.5, ou: 1, q2: 1, wr: -1.7, wk: 1.45, wf: 1, tw: 0.17, dx: 7, dy: 3 }, r: { hx: -25, hy: -37, ox: -14, oy: -30, ou: 1, q2: 1, wr: -1.6, tw: 0.04, sq: 0.95 } },
      bilge_sweep: { fig: { w: 'low', s: 'low', c: 'wide', f: 'wide' }, fs: 0.24,
        w: drawn({ hx: -15, hy: -39, hz: 0.2, ou: 1, q: 1, q2: 1, wr: -0.95, wk: 0.8, wf: 0.1, tw: -0.05, dx: 0, dy: 0, sq: 0.97 }, { hx: -25, hy: -30, wr: -0.22, wk: 0.86, tw: -0.27, dx: -10, dy: 5, sq: 0.86 }), s: { hx: -10, hy: -27, hz: 0.5, ou: 1, q: 1, q2: 1, wr: -1.2, wk: 0.95, wf: 0.5, tw: -0.05, sq: 0.92 },
        c: { hx: 0, hy: -27, hz: 0.7, oz: 0.5, ou: 1, q: 1, q2: 1, wr: -2.25, wk: 0.98, wf: 0.6, tw: 0.16, dx: 5, dy: 2, sq: 0.96 }, f: { hx: 6, hy: -31, hz: 0.5, ou: 1, q: 1, q2: 1, wr: -2.85, wk: 0.85, wf: 0.25, tw: 0.2, dx: 7 }, r: { hx: -25, hy: -37, ox: -14, oy: -30, ou: 1, q2: 1, wr: -1.6, tw: 0.03, sq: 0.95 } },
      heavy_oar: { fig: { w: 'wide', s: 'step', c: 'low', f: 'low' }, slam: 30, fs: 0.3,   // wr stays, wk goes through 0: the oar comes over his head at us, it does not turn round beside him
        w: drawn({ hx: -17, hy: -58, ox: -6, oy: -64, ou: 1, q: 1, q2: 1, wr: 1.1, wk: 0.54, wf: 0, sq: 1, tw: 0, dx: 1, dy: 1 }, { hx: -23, hy: -71, ox: -10, oy: -80, wr: 1.33, wk: 0.68, sq: 1.1, tw: -0.17, dx: -7, dy: -5 }), s: { hx: -14, hy: -62, hz: 0.5, ox: -6, oy: -60, ou: 1, q: 1, q2: 1, wr: 1.3, wk: -0.25, wf: 1.2, sq: 1.06, dy: -5 },
        c: { hx: -9, hy: -27, hz: 0.8, ox: -6, oy: -20, oz: 0.7, ou: 1, q: 1, q2: 1, wr: 1.34, wk: -1.1, wf: 1.2, sq: 0.88, dy: 4, tw: 0.08 }, f: { hx: -8, hy: -26, hz: 0.8, ox: -6, oy: -20, oz: 0.6, ou: 1, q: 1, q2: 1, wr: 1.34, wk: -1.1, wf: 1.1, sq: 0.92, dy: 3, tw: 0.08 }, r: { hx: -20, hy: -36, ox: -12, oy: -28, ou: 1, q: 0.6, q2: 1, wr: 1.42, wk: -0.62, wf: 0.6, tw: 0.07, sq: 0.92 } },
      the_fare: { fig: { w: null, get r() { return CNT.fig; } }, w: (s, A) => { const T = A.T; return T < 0.1 ? { ox: 34, oy: -64, oz: 0.3, tw: 0.05, sq: 1.04 } : T < 0.3 ? { ox: 36, oy: -56, oz: 0.3, tw: 0.04 } : { ox: 37, oy: -47 + 1.4 * Math.sin(A.t * 3), oz: 0.4, tw: 0.03 }; }, c: { ox: 37, oy: -47, oz: 0.4 }, r: count }
    },
    put, over, under
  };
  const OARED = { hx: -26, hy: -58, ox: 16, oy: -36, ou: 1, wr: -2.1, wk: 1, wf: 0 };
  SDM.charon = {   // aboard
    pole_jab: { as: 'pole_jab', w: drawn({ hx: -23, hy: -57, hz: 0, ou: 1, q2: 1, wr: -2.0, wk: 0.9, wf: 0.35, tw: 0.05, dx: 5, sq: 1.02 }, { hx: -41, hy: -71, wr: -2.78, wk: 0.62, tw: -0.4, dx: -14, sq: 0.86 }), s: { hx: -18, hy: -52, hz: 0.4, ou: 1, q2: 1, wr: -2.1, wk: 1.1, wf: 0.8, tw: 0 }, c: { hx: -12, hy: -44, hz: 0.7, oz: 0.6, ou: 1, q2: 1, wr: -1.9, wk: 2.0, wf: 1.3, tw: 0.15, dx: 4, sq: 1.04 }, f: { hx: -11, hy: -42, hz: 0.6, ou: 1, q2: 1, wr: -1.75, wk: 1.8, wf: 1.1, tw: 0.16, dx: 4 }, r: OARED },
    bilge_sweep: { as: 'bilge_sweep', w: drawn({ hx: -15, hy: -49, ou: 1, q: 1, q2: 1, wr: -1.05, wk: 0.84, tw: 0, dx: 2, sq: 1 }, { hx: -26, hy: -40, wr: -0.25, wk: 0.94, tw: -0.3, dx: -9, sq: 0.9 }), c: { hx: 2, hy: -40, hz: 0.6, ou: 1, q: 1, q2: 1, wr: -2.3, wk: 1.2, wf: 0.7, tw: 0.16 }, f: { hx: 6, hy: -42, ou: 1, q: 1, q2: 1, wr: -2.8, wk: 1, wf: 0.3, tw: 0.2 }, r: OARED },
    heavy_oar: { as: 'heavy_oar', w: drawn({ hx: -13, hy: -46, ox: -2, oy: -50, ou: 1, q: 1, q2: 1, wr: 0.74, wk: 0.44, sq: 0.9, tw: 0.15, dx: 8, dy: 4 }, { hx: -28, hy: -84, ox: -15, oy: -92, wr: 1.5, wk: 0.8, sq: 1.17, tw: -0.38, dx: -17, dy: -6 }), s: { hx: -14, hy: -64, hz: 0.5, ox: -6, oy: -60, ou: 1, q: 1, q2: 1, wr: 1.3, wk: 0.46, wf: 1.2, sq: 1.05 }, c: { hx: -9, hy: -36, hz: 0.8, ox: -6, oy: -28, oz: 0.7, ou: 1, q: 1, q2: 1, wr: 1.34, wk: 1.51, wf: 1.2, sq: 0.9, tw: 0.08 }, f: { hx: -8, hy: -35, hz: 0.8, ox: -6, oy: -28, ou: 1, q: 1, q2: 1, wr: 1.34, wk: 1.51, wf: 1.1, sq: 0.93, tw: 0.08 }, r: { hx: -22, hy: -46, ox: -12, oy: -34, ou: 1, q: 0.6, q2: 1, wr: 1.42, wk: 0.91, wf: 0.6 } },
    the_fare: { as: 'the_fare', face: 'ride', w: FT.charon.moves.the_fare.w, c: { ox: 37, oy: -47, oz: 0.4 }, r: count },
    ferry_ram: { as: 'ferry_ram', w: drawn({ hx: -19, hy: -58, tw: -0.02, dx: 0, sq: 1.02 }, { hx: -22, hy: -48, tw: 0.24, dx: 7, sq: 0.86 }), s: { hx: -26, hy: -64, ox: 20, oy: -40, wr: -2.0, tw: -0.08 }, c: { hx: -27, hy: -66, ox: 22, oy: -34, ou: 1, wr: -2.05, tw: -0.16, dx: -3, sq: 1.03 }, f: { hx: -27, hy: -62, ox: 22, oy: -34, ou: 1, wr: -2.05, tw: -0.1 }, r: OARED },
    bow_wave: { as: 'bow_wave', w: drawn({ hx: -19, hy: -54, ou: 1, q2: 1, wr: -1.9, wk: 1, tw: 0, dx: 0, sq: 1.02 }, { hx: -21, hy: -66, tw: 0.24, dx: 8, sq: 0.86 }), s: { hx: -22, hy: -66, ou: 1, q2: 1, wr: -1.9, wk: 1, sq: 1.04 }, c: { hx: -18, hy: -44, hz: 0.4, ou: 1, q2: 1, wr: -1.85, wk: 1, tw: -0.12, sq: 0.94 }, f: { hx: -19, hy: -46, ou: 1, q2: 1, wr: -1.85, wk: 1, tw: -0.08 }, r: OARED }
  };

  /* ============================================================ from behind: once he runs for you */
  function capBehind(c, D, P) {
    const sw = Math.sin((P.ph || 0) * TAU + 0.9) * 1.2, RIM = mix(FELT, '#E8D4A8', 0.3), far = K.TV.far;
    toon(c, (cc) => { cc.moveTo(-10.6, -66); cc.quadraticCurveTo(-13.6, -62, -12.6, -57); cc.lineTo(-15.4 + sw, -55); cc.lineTo(-11.4 + sw * 0.6, -53.6); cc.lineTo(-11 + sw, -49.6); cc.lineTo(-6 + sw * 0.6, -52); cc.lineTo(-2.6 + sw, -48.4); cc.lineTo(1.4 + sw * 0.6, -52); cc.lineTo(6 + sw, -48.8); cc.lineTo(9 + sw * 0.5, -52.8); cc.lineTo(14 + sw, -51.6); cc.lineTo(12 + sw * 0.4, -56); cc.lineTo(15.8 + sw, -58); cc.quadraticCurveTo(13.6, -62, 10.6, -66); cc.closePath(); }, D.hair, { sh: 1.4, lw: 1.6 });
    toon(c, (cc) => { cc.moveTo(-12.4, -64.6); cc.quadraticCurveTo(-14.4, -75, -9, -81); cc.quadraticCurveTo(-5, -85.8, 0, -84.2); cc.quadraticCurveTo(5.6, -85.4, 9.2, -80.6); cc.quadraticCurveTo(14, -75, 12.4, -64.6); cc.quadraticCurveTo(0, -60.6, -12.4, -64.6); cc.closePath(); }, FELT, { sh: 2.6, hl: null });
    if (!far) { tLine(c, (cc) => { cc.moveTo(-5, -83); cc.quadraticCurveTo(-7.6, -76, -6, -68); for (const [x, y] of [[-6.4, -79], [-7, -75.4], [-6.6, -71.8]]) { cc.moveTo(x - 1.9, y - 0.5); cc.lineTo(x + 1.9, y + 0.5); } }, dk(FELT, 0.45), 1.1); tLine(c, (cc) => { cc.moveTo(4, -80); cc.lineTo(6, -79); cc.moveTo(1, -75.6); cc.lineTo(3.4, -75.4); cc.moveTo(6, -73); cc.lineTo(8, -72.4); }, RIM, 1.2); }
    toon(c, (cc) => { cc.moveTo(-13.4, -68.6); cc.quadraticCurveTo(-15.8, -66, -13.4, -62.8); cc.quadraticCurveTo(0, -57.6, 13.4, -62.8); cc.quadraticCurveTo(15.8, -66, 13.4, -68.6); cc.quadraticCurveTo(0, -63.6, -13.4, -68.6); cc.closePath(); }, RIM, { sh: 1.4, lw: 1.8 });
  }
  /** The cloak from behind: the hump that hides half his head, the rags round his knees, and the pole slung across with the lantern on it. */
  function fromBehind(c, D, P) {
    if (P.closeup) return; const sw = Math.sin((P.ph || 0) * TAU) * 1.5, f = clamp(P.flare || 0, 0, 1), far = K.TV.far, w = 1 + 0.12 * f;
    toon(c, (cc) => { cc.moveTo(-11.4, -45); cc.quadraticCurveTo(-17.4, -57, -10, -63.6); cc.quadraticCurveTo(0, -70, 10, -63.6); cc.quadraticCurveTo(17.4, -57, 12.6, -45); cc.quadraticCurveTo(15.6 * w, -34, 18.6 * w + sw * 0.5, -22 - 5 * f); poly2(cc, [14.6 * w + sw * 0.4, -17.6 - 3 * f, 13.6 * w, -20.6, 9.4 + sw, -10.6 - 4 * f, 5 + sw * 0.6, -16.4, 0.8 + sw, -8.6 - 3 * f, -3.6 + sw * 0.5, -15.6, -8.4 + sw, -9.8 - 4 * f, -12 * w, -18.4, -15.6 * w + sw * 0.4, -15.4 - 3 * f, -18.4 * w + sw * 0.5, -24 - 5 * f]); cc.quadraticCurveTo(-15.6 * w, -34, -11.4, -45); cc.closePath(); }, D.cloth, { sh: 3.4 });
    if (!far) tLine(c, (cc) => { cc.moveTo(-6, -62); cc.quadraticCurveTo(-12, -44, -11 + sw * 0.4, -24); cc.moveTo(1, -64); cc.quadraticCurveTo(-1, -44, 0.6 + sw * 0.5, -20); cc.moveTo(7.4, -61); cc.quadraticCurveTo(12, -46, 10 + sw * 0.4, -26); }, FOLD, 1.5);
    tLine(c, (cc) => { cc.moveTo(-14, -52); cc.quadraticCurveTo(-14.6, -58.6, -8.6, -62.4); cc.quadraticCurveTo(-3, -66, 2, -66); }, LAMP, 1.6);
    c.save(); c.translate(7.4, -44); c.rotate(0.35); toon(c, (cc) => cc.roundRect(-4, -3.6, 8, 7.2, 1), D.cloth2, { sh: 1, lw: 1.2 }); if (!far) tLine(c, (cc) => { for (const q of [-2.2, 0.2, 2.6]) { cc.moveTo(q, -5); cc.lineTo(q, -2.6); } }, '#C9B78E', 0.9); c.restore();
    if (P.slung && !P.ghost) slungPole(c, P, sw);
  }
  function slungPole(c, P, sw) {
    stillPole(c, 0, -41, -2.02, 32, 33, { crook: -1, lamp: 0.08 * num(sw, 0) });
    if (!K.TV.far) { tInkLine(c, (cc) => { cc.moveTo(-3.4, -44.6); cc.lineTo(3.4, -47.6); cc.moveTo(2.6, -31.8); cc.lineTo(8, -34.6); }, '#8A6A44', 1.7); }   // two straps hold it
  }

  /* ============================================================ the Ferry: real perspective, she comes at us with her bow. hullPt(s, q, v): s -1 stern .. 1 bow, q 0 waterline .. 1 rail, v 1 the side we see, -1 the far side */
  const FERRY = { L: 150, B: 46, H0: 40, H1: 52, phi: 0.92, tau: 0.27, D: 420 };
  function proj(u, v, y) { const F = FERRY, cp = Math.cos(F.phi), sp = Math.sin(F.phi), X = -u * cp + v * sp, Z = u * sp + v * cp, k = F.D / (F.D - Z); return [X * k, (-y * Math.cos(F.tau) + Z * Math.sin(F.tau)) * k, k]; }
  function hullPt(s, q, v) {
    const F = FERRY, a = Math.abs(s), g = [F.L * s, v * F.B * Math.pow(Math.max(0, 1 - Math.pow(a, 2.6)), 0.75), F.H0 + F.H1 * Math.pow(a, 2.6)], w = [F.L * 0.82 * s, v * F.B * 0.6 * Math.pow(Math.max(0, 1 - a * a), 0.7), 0], b = Math.sin(Math.PI * q) * 5;
    return proj(K.lerp(w[0], g[0], q) + b * s, K.lerp(w[1], g[1], q) + v * b * (1 - a * a), K.lerp(w[2], g[2], q));
  }
  const hullLine = (q, v, s0, s1, n) => { const L = []; for (let i = 0; i <= n; i++) L.push(hullPt(K.lerp(s0, s1, i / n), q, v)); return L; };
  const lines = (cc, L, on) => L.forEach((p, i) => { if (i || on) cc.lineTo(p[0], p[1]); else cc.moveTo(p[0], p[1]); });
  function bowEye(c, s0, q0, v, ds, dq) {
    const at = (a, k, ox, oy) => hullPt(s0 + (ox || 0) * ds + Math.cos(a) * ds * k, q0 + (oy || 0) * dq + Math.sin(a) * dq * k, v), ring = (cc, k, ox, oy) => { for (let i = 0; i <= 20; i++) { const p = at(i / 20 * TAU, k, ox, oy); if (i) cc.lineTo(p[0], p[1]); else cc.moveTo(p[0], p[1]); } cc.closePath(); };
    const almond = (cc) => { const P = [[-1.25, 0.18], [-0.6, 0.72], [0.1, 0.86], [0.7, 0.5], [1.2, -0.1], [0.5, -0.78], [-0.3, -0.76], [-0.9, -0.34]].map(([x, y]) => hullPt(s0 + x * ds, q0 + y * dq, v)); smooth(cc, [].concat(...P.map((p) => [p[0], p[1]])), true, 0.9); };
    toon(c, almond, '#F3E8CC', { sh: 0, lw: 3 }); c.save(); c.beginPath(); almond(c); c.clip(); toon(c, (cc) => ring(cc, 0.56, 0.12, 0.02), LAMP, { sh: 0, lw: 2.2 }); c.fillStyle = TINK; c.beginPath(); ring(c, 0.26, 0.12, 0.02); c.fill(); c.fillStyle = '#FFFFFF'; c.beginPath(); ring(c, 0.1, -0.06, 0.26); c.fill(); c.restore();
    toon(c, (cc) => { const P = [[-1.5, 0.75], [-0.6, 1.3], [0.4, 1.24], [1.4, 0.3], [1.3, 0], [0.4, 0.78], [-0.5, 0.86]].map(([x, y]) => hullPt(s0 + x * ds, q0 + y * dq, v)); P.forEach((p, i) => (i ? cc.lineTo(p[0], p[1]) : cc.moveTo(p[0], p[1]))); cc.closePath(); }, '#27434A', { sh: 0, lw: 2.4 });
  }
  function ferryPost(c, e, RAIL) {
    const F = FERRY, L = F.L, U = e > 0 ? [[0.8, 0], [0.93, 26], [1.0, 58], [1.02, 92], [0.98, 120], [0.86, 138], [0.72, 134], [0.69, 120], [0.78, 114]] : [[0.94, 56], [1.02, 90], [1.08, 118], [1.2, 143], [1.42, 154], [1.66, 146], [1.72, 128], [1.56, 118]];
    const P = K.along(U.map(([u, y]) => { const p = proj(e * u * L, 0, y); return [p[0], p[1]]; }), 26).map((q, i) => [q[0], q[1], (e > 0 ? 9.6 : 7) * (1 - 0.56 * i / 26)]), z = P[26], r = e > 0 ? 7 : 5.4; ferryPost.last = P;
    toon(c, (cc) => circ(cc, z[0], z[1], r), RAIL, { sh: r * 0.3 });                                                                   // the curl ends in a turned knob
    K.band(c, P, mix(WOOD, '#C9A878', 0.25), { sh: true });
    toon(c, (cc) => circ(cc, z[0], z[1], r), RAIL, { sh: r * 0.3, lw: 2.6 }); tLine(c, (cc) => circ(cc, z[0], z[1], r * 0.4), dk(WOOD, 0.4), 1.6);
    tLine(c, (cc) => { for (let i = 3; i < 22; i += 3) { const q = P[i], a = Math.atan2(P[i + 1][1] - P[i - 1][1], P[i + 1][0] - P[i - 1][0]); cc.moveTo(q[0] - Math.sin(a) * q[2] * 0.7, q[1] + Math.cos(a) * q[2] * 0.7); cc.lineTo(q[0] + Math.sin(a) * q[2] * 0.7, q[1] - Math.cos(a) * q[2] * 0.7); } }, dk(WOOD, 0.4), 1.8);
  }
  const RAIL = mix(WOOD, '#C9A878', 0.42);
  function farSide(ctx) {
    toon(ctx, (c) => { lines(c, hullLine(1, -1, -1, 1, 26)); lines(c, hullLine(0, -1, 1, -1, 26), true); c.closePath(); }, mix(WOOD, '#C9A878', 0.12), { sh: 0 });
    for (const q of [0.34, 0.68]) tLine(ctx, (c) => lines(c, hullLine(q, -1, 0.3, 1, 12)), dk(WOOD, 0.4), 2.2);
    toon(ctx, (c) => { lines(c, hullLine(1, -1, -1, 1, 26)); lines(c, hullLine(1, 1, 1, -1, 26), true); c.closePath(); }, WOOD_DD, { sh: 0 });
    ctx.save(); ctx.beginPath(); lines(ctx, hullLine(1, -1, -1, 1, 26)); lines(ctx, hullLine(1, 1, 1, -1, 26), true); ctx.closePath(); ctx.clip();
    for (const s of [-0.76, -0.52, -0.28, -0.04, 0.2, 0.44, 0.66]) { const a = hullPt(s, 1, -1), b = hullPt(s, 0.3, -1); tInkLine(ctx, (c) => { c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }, WOOD_D, 5); } ctx.restore();
    ferryPost(ctx, -1, RAIL); tInkLine(ctx, (c) => lines(c, hullLine(1, -1, -1, 1, 26)), RAIL, 5); return null;
  }
  function nearSide(ctx) {
    const near = (c) => { lines(c, hullLine(1, 1, -1, 1, 30)); for (let i = 1; i <= 8; i++) { const p = hullPt(1, 1 - i / 8, 1); c.lineTo(p[0], p[1]); } lines(c, hullLine(0, 1, 1, -1, 26), true); c.closePath(); };
    toon(ctx, near, WOOD, { sh: 9 }); ctx.save(); ctx.beginPath(); near(ctx); ctx.clip();
    ctx.fillStyle = '#33565C'; ctx.beginPath(); lines(ctx, hullLine(1, 1, -1, 1, 30)); lines(ctx, hullLine(0.74, 1, 1, -1, 30), true); ctx.closePath(); ctx.fill();
    for (const q of [0.26, 0.5, 0.74]) tLine(ctx, (c) => lines(c, hullLine(q, 1, -1, 1, 26)), dk(WOOD, 0.45), 2.4);
    tLine(ctx, (c) => { for (const [s, q0, q1] of [[-0.6, 0.5, 0.74], [-0.15, 0.26, 0.5], [0.2, 0.5, 0.74], [0.44, 0, 0.26], [-0.4, 0, 0.26]]) { const a = hullPt(s, q0, 1), b = hullPt(s, q1, 1); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); } }, dk(WOOD, 0.45), 2);
    ctx.restore(); ctx.beginPath(); near(ctx); ctx.strokeStyle = TINK; ctx.lineWidth = 3.4; ctx.stroke();
    // a nailed patch, the eyes, the rail
    toon(ctx, (c) => { [[0.2, 0.26], [0.38, 0.3], [0.37, 0.62], [0.19, 0.58]].forEach(([s, q], i) => { const p = hullPt(s, q, 1); if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); }, '#9A7850', { sh: 1.6, lw: 2.2 });
    for (const [s, q] of [[0.225, 0.33], [0.355, 0.37], [0.35, 0.56], [0.215, 0.52]]) { const p = hullPt(s, q, 1); ctx.fillStyle = TINK; ctx.beginPath(); circ(ctx, p[0], p[1], 1.5); ctx.fill(); }
    bowEye(ctx, 0.66, 0.5, 1, 0.135, 0.24); bowEye(ctx, 0.8, 0.5, -1, 0.1, 0.24);
    tInkLine(ctx, (c) => lines(c, hullLine(1, 1, -1, 1, 30)), RAIL, 6);
    for (const s of [-0.3, -0.12, 0.06, 0.24, 0.41]) { const p = hullPt(s, 0.87, 1); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(0.1); ctx.scale(0.9, 1); coinFace(ctx, 5 * p[2], 0); ctx.restore(); }   // fares nailed under the rail
    ctx.save(); ctx.beginPath(); ctx.rect(52, -106, 60, 27); ctx.clip(); ferryPost(ctx, -1, RAIL); ctx.restore();   // both rails run in behind the stern post, an iron collar holds all three
    ctx.save(); ctx.translate(74, -79); ctx.rotate(0.13); toon(ctx, (c) => c.roundRect(-11, -4.6, 22, 9.2, 2.4), '#6B7480', { sh: 2.6, lw: 3 }); ctx.fillStyle = TINK; ctx.beginPath(); circ(ctx, -6, 0, 1.4); circ(ctx, 6, 0, 1.4); ctx.fill(); ctx.restore();
    ferryPost(ctx, 1, RAIL); const L = ferryPost.last, q = []; for (let i = 13; i < 24; i++) { const a = Math.atan2(L[i + 1][1] - L[i - 1][1], L[i + 1][0] - L[i - 1][0]), k = L[i][2] * 0.64; q.push(L[i][0] - Math.sin(a) * k, L[i][1] + Math.cos(a) * k); } tLine(ctx, (c) => smooth(c, q, false), LAMP, 2.2);   // the lantern's light on the bow
    const e1 = hullPt(0.66, 0.5, 1), e2 = hullPt(0.8, 0.5, -1); return { eyes: [e2[0], e2[1], e1[0], e1[1]] };
  }
  const RAILP = hullLine(1, 1, -1, 1, 24).map((p) => [p[0], p[1]]).sort((a, b) => a[0] - b[0]);
  const railY = (x) => { let i = 1; while (i < RAILP.length - 1 && RAILP[i][0] < x) i++; const a = RAILP[i - 1], b = RAILP[i]; return lerp(a[1], b[1], clamp((x - a[0]) / Math.max(0.01, b[0] - a[0]), 0, 1)); };
  const BOW = hullPt(1, 0, 1), MID = hullPt(-0.1, 0, 1), FK = 0.62, RS = 1.316;

  /* ------------------------------------------------------------ water that moves */
  /** Round foam, drops, bubbles L = [x, y, r, …]: the ink is the same discs g larger, filled. It looks like an outline and costs a quarter of one. */
  function discs(ctx, L, col, g) { for (const [c, w] of [[TINK, g], [col, 0]]) { ctx.beginPath(); for (let i = 0; i < L.length; i += 3) { const r = L[i + 2] + w; ctx.moveTo(L[i] + r, L[i + 1]); ctx.arc(L[i], L[i + 1], r, 0, TAU); } ctx.fillStyle = c; ctx.fill(); } }
  /** The dark water she rides on: a pool with a foam rim, the ripples run away behind her. w, h its half axes, a 0..1 how much of it has come. */
  function pool(ctx, C, x, y, w, h, t, calm, sl) {   // sl: how much it slants with her (the bow lies nearer than the stern)
    if (sl == null) sl = 0.4; if (w < 3) return; const n = 18, P = [], rim = (g, z, col) => { P.length = 0; for (let i = 0; i < n; i++) { const a = i / n * TAU, r = 1 + 0.045 * Math.sin(i * 2.4 + t * 2.6) + 0.03 * Math.sin(i * 5.1 - t * 3.7); P.push(x + Math.cos(a) * (w * r + g), y + Math.sin(a) * (h * r + z) - Math.cos(a) * h * sl); } ctx.beginPath(); smooth(ctx, P, true); ctx.fillStyle = col; ctx.fill(); };
    rim(3.2, 3.2, TINK); rim(-0.8, 0, C(FOAM)); rim(-3.4, -2.3, C(WATER));   // ink, foam, water: one inside the other
    if (calm) return; ctx.beginPath(); for (let i = 0; i < 6; i++) { const u = fract(t * 0.55 + i / 6), X0 = x + w * lerp(-0.1, 0.8, u) + (i % 2) * 9, Y0 = y + h * (lerp(0.55, -0.5, u) + (i % 2 ? 0.3 : -0.1)), l = w * 0.24 * Math.sin(u * PI); if (l < 2) continue; ctx.moveTo(X0 - l / 2, Y0 + l * 0.06); ctx.quadraticCurveTo(X0, Y0 - 5, X0 + l / 2, Y0 - l * 0.08); } line(ctx, C(WATER_L), 2.6);
  }
  /** The curls of the bow wave, each through its life u 0..1: it swells, leans over, rolls right over and falls apart in foam further out. L: [[x, y, size, side 1 / -1, u, seed], …]; all of them in three passes (outline and water, light, foam), that is a third of the work. */
  function curls(ctx, C, L, more) {
    const Q = L.map(([x, y, s, side, u, seed]) => { const up = ease(clamp(u / 0.4, 0, 1)), roll = seg(u, 0.12, 0.8), fall = ease(seg(u, 0.62, 1)), Hh = lerp(7, 27, up) * (1 - 0.72 * fall), r = lerp(5, 10.4, up) * (1 - 0.35 * fall) * (1 - 0.5 * seg(u, 0.9, 1)); return { x, y, s, side, u, seed, up, fall, cx: lerp(15, 41, u), cy: -Hh + r * 0.7, r, a1: -1.7 + 4.1 * roll }; }), a0 = -2.2, each = (f) => { for (const q of Q) { ctx.save(); ctx.translate(q.x, q.y); ctx.scale(q.side * q.s, q.s); f(q, q.cx, q.cy, q.r, q.a1); ctx.restore(); } };
    ctx.beginPath(); each((q, cx, cy, r, a1) => { ctx.moveTo(-15, 8); ctx.quadraticCurveTo(cx - r * 2.4, 3, cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); ctx.arc(cx, cy, r, a0, a1); ctx.arc(cx, cy, r * 0.42, a1, a0 + 0.9, true); ctx.quadraticCurveTo(cx - r * 0.55, 1, cx + r * 0.7, 7.5); ctx.quadraticCurveTo(cx - 14, 13, -15, 8); ctx.closePath(); }); inked(ctx, C(WATER), 6);
    ctx.beginPath(); each((q, cx, cy, r, a1) => { const w = (a1 - a0) * 0.6; ctx.moveTo(-6, 6); ctx.quadraticCurveTo(cx - r * 2, 1.5, cx + Math.cos(a0 + 0.35) * r * 0.74, cy + Math.sin(a0 + 0.35) * r * 0.74); ctx.arc(cx, cy, r * 0.74, a0 + 0.35, a0 + 0.35 + w); ctx.arc(cx, cy, r * 0.5, a0 + 0.35 + w, a0 + 0.8, true); ctx.quadraticCurveTo(cx - r * 0.9, 2, cx - 1, 7); ctx.closePath(); }); ctx.fillStyle = C(WATER_L); ctx.fill();
    const D = more || []; for (const q of Q) { const { cx, cy, r, a1 } = q, n = 6; for (let i = 0; i < n; i++) { const w = i / (n - 1), a = lerp(a0 - 0.15, a1, w), R0 = (2.8 + 3.3 * Math.sin(w * PI * 0.8 + 0.5)) * (0.45 + 0.6 * q.up) * (1 + 0.25 * Math.sin(q.seed + i * 2.1 + q.u * 9)) * (1 - 0.55 * seg(q.u, 0.88, 1)), X0 = lerp(cx + Math.cos(a) * r, cx + (w - 0.4) * 34, q.fall), Y0 = lerp(cy + Math.sin(a) * r, 5 - R0 * 0.5 - 3 * Math.sin(w * PI), q.fall); D.push(q.x + q.side * q.s * X0, q.y + q.s * Y0, q.s * R0); } }
    discs(ctx, D, C(FOAM), 3);
  }
  /** Water thrown up: drops that rise, fall and are gone. u 0..1 its life, R how far, w how wide it opens. */
  function spray(ctx, C, x, y, n, u, R, w, seed, r0) {
    if (!(u > 0 && u < 1)) return; const D = []; for (let i = 0; i < n; i++) { const h1 = hash(seed + i * 3.7), h2 = hash(seed + i * 7.3 + 1), a = -PI / 2 + ((i + 0.5) / n - 0.5) * w, v = R * (0.6 + 0.6 * h1), X0 = x + Math.cos(a) * v * u, Y0 = y + Math.sin(a) * v * 1.5 * u + R * 1.7 * u * u, r = (r0 || 3.4) * (0.6 + 0.7 * h2) * (1 - 0.7 * u), vx = Math.cos(a) * v, vy = Math.sin(a) * v * 1.5 + R * 3.4 * u, l = Math.hypot(vx, vy) || 1, ux = vx / l, uy = vy / l; const o = r0 > 4.6 ? 1 : 0, g = r * Math.min(1, 0.35 + u * 4), X1 = X0 + (h1 - 0.5) * R * 0.5 * o, Y1 = Y0 - (h2 - 0.5) * R * 0.3 * o; D.push(X1, Y1, g); if (o && i % 2) D.push(X1 + g * 0.9, Y1 + g * 0.6, g * 0.6); }
    discs(ctx, D, C(FOAM), 1.7);
  }
  /** Foam puffs along a line, always working. L: [[x, y, r], …] */
  function froth(ctx, C, L, t) { const D = []; for (let i = 0; i < L.length; i++) { const q = L[i]; D.push(q[0], q[1] + 1.2 * Math.sin(t * 5 + i * 2.3), q[2] * (0.86 + 0.2 * Math.sin(t * 7 + i * 1.9))); } discs(ctx, D, C(FOAM), 3); }
  const SIDEF = []; for (let i = 0; i < 6; i++) { const p = hullPt(lerp(-0.62, 0.5, i / 5), 0, 1); SIDEF.push([p[0], p[1] + 2, 5 + 3 * Math.sin(i / 5 * PI)]); }

  const FARS = [[64, -145.8, 112.5, -105.5], [9.3, -95.5, 66.8, -62], [-48.3, -63, 65.3, -33]], NEARS = [[-141.8, -148.8, -68.3, 42.3], [-69.3, -55.5, -20.8, 32.8], [-21.8, -37.5, 31.8, 21.5], [30.8, -47.5, 59.3, 3.5], [58.3, -106.5, 87.3, -11.5]];   // x0, y0, x1, y1
  MOUNTS.styx_ferry = { r() { /* RIG draws it */ }, box: { x0: -110, y0: -130, w: 220, h: 150 }, rate: 2, size: 230, fate: 'crumble', body: [0, -34, 80, 36] }; K.MOUNT_OF.charon = 'styx_ferry';
  RIG.styx_ferry = {
    h: 112, lw: 3.4, seat: [3, -26], tau: { wave: 0.12, spr: 0.03 }, mode: K.mtMode, rider: K.mtRider, crumble: true, sinks: true, hers: { ferry_ram: 1, bow_wave: 1, heavy_oar: 1, pole_jab: 1 }, kin: {}, brake: { by: 0 },
    // both sides cut into tight pictures that overlap by one unit: the empty corners and what the near side hides of the far one are left out (they cost as much as painted ones)
    pieces: Object.assign({}, ...[['far', farSide, FARS], ['near', nearSide, NEARS]].map(([n, draw, L]) => Object.assign({}, ...L.map(([x0, y0, x1, y1], i) => ({ [n + i]: { box: { x0, y0, w: x1 - x0, h: y1 - y0 }, draw } }))))),
    rest: K.mtRest({ step: 1, wave: 1, spr: 0 }),
    moves: {
      ferry_ram: { fs: 0.3, w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { by: 6 * e, bz: -62 * e, bx: 14 * e, pitch: 0.4 * e, roll: 0.02 * Math.sin(A.t * 17) * e, wave: 0.8 + 0.5 * e }; }, s: { pitch: 0.02, by: 4, bz: 4, wave: 1.3 }, c: { pitch: -0.08, by: 16, bz: 50, sx: 1.06, sy: 0.96, wave: 2, spr: 1 }, f: { pitch: 0.12, by: 4, bz: 42, wave: 1.7 }, r: { pitch: 0.03, by: 3, bz: 6, wave: 0.7 } },
      bow_wave: { fs: 0.3, w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1), h = Math.sqrt(e); return { by: 8 * h + 14 * e, bz: 12 * e, pitch: -0.16 * h - 0.23 * e, wave: 0.7 + 0.4 * e, roll: 0.015 * Math.sin(A.t * 15) * e }; }, s: { pitch: -0.02, by: 7, wave: 1.2 }, c: { pitch: 0.2, by: -5, bz: 8, wave: 1.9 }, f: { pitch: 0.1, by: -2, wave: 1.5 }, r: { by: 2, wave: 0.8 } },
      heavy_oar: { fs: 0.3, w: (s, A) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { by: 1 + 9 * e, bz: -38 * e, bx: 10 * e, pitch: 0.03 + 0.27 * e, roll: 0.02 + 0.13 * e + 0.012 * Math.sin(A.t * 13) * e, wave: 0.8 + 0.4 * e }; }, s: { by: -2, wave: 1.3 }, c: { by: 9, roll: -0.05, pitch: -0.07, bz: 8, wave: 1.8, spr: 1 }, f: { by: 4, roll: -0.02, bz: 4, wave: 1.4 }, r: { by: 1, wave: 0.8 } },   // he stands up for it: the stern goes down under him, then the whole boat drops into the blow
      pole_jab: { fs: 0.24, w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { by: 1 + 10 * e, bz: 10 - 72 * e, bx: 17 * e, roll: 0.21 * e - 0.03, pitch: 0.29 * e - 0.04, wave: 0.8 + 0.4 * e }; }, s: { by: -2, wave: 1.2 }, c: { by: 6, roll: -0.05, pitch: -0.05, bz: 10, wave: 1.6 }, f: { by: 3, roll: -0.02, bz: 5, wave: 1.2 }, r: { by: 1, wave: 0.8 } },   // he leans back over the stern and she heels with him, then the thrust carries both forward
      rider: { w: (s) => { const e = clamp(num(s.telegraph, 0), 0, 1); return { by: 1 + 6 * e, bz: -34 * e, bx: 6 * e, roll: 0.01 + 0.11 * e, pitch: 0.14 * e }; }, s: { by: -2 }, c: { by: 5, roll: -0.045, bz: 6 }, f: { by: 3, roll: -0.02 }, r: { by: 1 } }
    },
    aim(s, A, Q) {
      if (!K.mtAim(this, s, A, Q)) { if (A.M === 'broken') Object.assign(Q, { by: 8 + 1.5 * Math.sin(A.t * 2.4), roll: 0.13 + 0.05 * Math.sin(A.t * 2.4) * A.slow, pitch: -0.04, wave: 0.35 }); else if (A.M === 'roar') Object.assign(Q, { pitch: 0.16 + 0.015 * Math.sin(A.t * 21), by: -3, wave: 1.7 }); }
      K.mtLazy(this, s, A, Q);
    },
    draw(ctx, id, s, A, R, o) {
      // her pictures are the largest of all mounts: after a close-up they go back to a smaller size sooner than the common rule does (at 1.95 times too fine instead of 2.9), and so do his
      { const need = clamp(R.ps / 1.08, 0.25, 4), to = Math.pow(2, Math.ceil(2 * Math.log2(need * 4) - 1e-6) / 2) / 4; if (A.b > need * 1.95) { A.b = to; R.b = to; } if (A.rb && A.rb.b > need * 1.95) A.rb.b = to; }
      const v = A.v, t = A.t, g = A.slow, H = this.h, gone = num(o.gone, 0), rise = s.rise01 != null ? clamp(num(s.rise01, 1), 0, 1) : 1, C = (h) => K.rigCol(h, R.fl), wet = gone > 0 || rise < 1, low = gone > 0 ? ease(seg(gone, 0.03, 0.66)) * H * 1.12 : rise < 1 ? H * 1.12 * (1 - ease(seg(rise, 0.16, 1))) : 0, up = 1 - clamp(low / (H * 0.42), 0, 1), idle = !A.part && A.M !== 'broken' && !(gone > 0), wv = v.wave;
      // she comes up out of her own water and goes down in it: first the pool spreads, wider than she is long; she is cut off along the line where the water stands against her, foam lies on that line; when she is under, the pool closes
      const big = gone > 0 ? 1 - ease(seg(gone, 0.6, 0.99)) : ease(clamp(rise * 4, 0, 1)); A.wt = rise < 1 ? 1 : gone > 0 ? Math.min(1, gone * 7) : Math.max(0, num(A.wt, 0) - A.dt * 4); const z = ease(num(A.wt, 0)), PX = lerp(6, -8, z), PY = lerp(8, 11, z), PW = lerp(78, 99, z) * big, PH = lerp(13.4, 19, z) * big, SL = lerp(0.4, 0.72, z);
      const roll = (0.03 + 0.055 * Math.sin(t * 1.9)) * (A.M === 'broken' ? 0.3 : 0.5 + 0.5 * g) + v.roll + A.hitK * 0.05 * A.hitS, bob = 1.6 * Math.sin(t * 2.7 + 0.8) * g, D1 = idle ? deck(t) : null, ga = ctx.globalAlpha; A.bank = roll + v.pitch;
      A.dw = lerp(num(A.dw, 0), D1 ? D1.walk : A.part === 'w' ? -0.5 : 0.1, 1 - Math.exp(-A.dt / 0.12));
      pool(ctx, C, PX, PY, PW * (1 + 0.04 * wv), PH, t, R.far, SL); if (wet) rings(ctx, PX, PY, PW, PH, t);
      ctx.save(); if (wet) { ctx.save(); waterLine(ctx, PX, PY, PW, PH, SL, t); ctx.lineTo(PX + PW * 1.2, -420); ctx.lineTo(PX - PW * 1.2, -420); ctx.closePath(); ctx.clip(); ctx.translate(0, low); } const k = FK * (1 + v.bz * 0.0065); ctx.translate(v.bx + A.hitK * 5 * A.hitS, v.by + bob + v.bz * 0.2); ctx.scale(k * v.sx, k * v.sy);
      ctx.save(); ctx.translate(66, -8); ctx.rotate(v.pitch * 0.8); ctx.translate(-66, 8); ctx.rotate(roll);
      for (let i = 0; i < FARS.length; i++) K.rigPut(ctx, R, 'far' + i, 0, 0, 0, 1); A.fm = ctx.getTransform ? ctx.getTransform() : null; A.pl && (A.pl.on = false);
      if (o.rider) { A.sdSkip = 0; K.mtSeat(ctx, id, s, A, R, [1 + 14 * A.dw, -56 - (D1 ? 2.6 * D1.step : 0), 0], -roll * 0.6 - v.pitch * 0.5, null, RS); }
      let e = null; for (let i = 0; i < NEARS.length; i++) e = K.rigPut(ctx, R, 'near' + i, 0, 0, 0, 1); if (num(s.telegraph, 0) > 0.02 || num(s.thrall, 1) > 0.05) K.mtEyes(ctx, e, s, 9);
      const L = A.pl; if (o.rider && L && L.on && ctx.getTransform) overRail(ctx, C, A, R, L, t);
      ctx.restore(); if (wet) { ctx.restore(); frontLip(ctx, C, PX, PY, PW, PH, t, SL, low / H); ctx.translate(v.bx, v.by + bob); ctx.scale(FK, FK); }
      if (up > 0.02) bowWater(ctx, C, t, wv * up, A, R, v.pitch);
      if ((A.part === 'c' || A.part === 'f') && A.M.indexOf('ferry_ram') === 0) { spray(ctx, C, BOW[0] - 6, BOW[1] - 6, 11, A.since / 0.55, 92, 2.9, 3, 7); spray(ctx, C, BOW[0] + 50, BOW[1] - 2, 7, (A.since - 0.05) / 0.5, 62, 2.4, 9, 5.4); } ctx.restore();   // the bow throws the water up
      ctx.globalAlpha = ga; K.rigOut(s, 0.95, 0);
    }
  };
  function rings(ctx, x, y, w, h, t) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const u = fract(t * 0.7 + i / 3), k = 0.35 + 0.6 * u; ctx.moveTo(x + w * k, y); ctx.ellipse(x, y, Math.max(0.1, w * k), Math.max(0.1, h * k), 0, 0, TAU); } line(ctx, WATER_L, 2); }
  /** Where the water stands against her: a curved line through the pool from its near left end to its far right one. */
  function waterLine(ctx, x, y, w, h, sl, t) { ctx.beginPath(); for (let i = 0; i <= 14; i++) { const u = i / 14, X0 = x + lerp(-0.99, 0.99, u) * w, Y0 = y + h * (0.12 + 0.34 * Math.sin(u * PI)) + Math.cos(u * PI) * h * sl + 1.3 * Math.sin(i * 1.7 + t * 6) * Math.sin(u * PI); if (i) ctx.lineTo(X0, Y0); else ctx.moveTo(X0, Y0); } }
  /** The near part of the pool over her bottom, with the foam that works along her side: she sinks into the water, not through a floor. deep: how far she is down, 1 = under (bubbles come up). */
  function frontLip(ctx, C, x, y, w, h, t, sl, deep) {
    if (w < 6) return; waterLine(ctx, x, y, w, h, sl, t); const e = (a) => [x + Math.cos(a) * w * 0.97, y + Math.sin(a) * h * 0.92 - Math.cos(a) * h * sl]; for (let i = 0; i <= 10; i++) { const q = e(i / 10 * PI); ctx.lineTo(q[0], q[1]); } ctx.closePath(); ctx.fillStyle = C(WATER); ctx.fill();
    ctx.beginPath(); for (let i = 1; i < 7; i++) { const a = i / 7 * PI, p = e(a - 0.12), q = e(a + 0.12); ctx.moveTo(x + (p[0] - x) * 0.9, y + (p[1] - y) * 0.8); ctx.lineTo(x + (q[0] - x) * 0.9, y + (q[1] - y) * 0.8); } line(ctx, C(WATER_L), 2);
    const D = [], f = clamp(1.25 - Math.abs(deep - 0.45), 0.35, 1), span = lerp(0.86, 0.42, clamp(deep, 0, 1)); for (let i = 0; i < 13; i++) { const u = 0.5 + (i / 12 - 0.5) * span, X0 = x + lerp(-0.99, 0.99, u) * w, Y0 = y + h * (0.12 + 0.34 * Math.sin(u * PI)) + Math.cos(u * PI) * h * sl; D.push(X0, Y0 + 1.4 * Math.sin(t * 8 + i * 2), (2.6 + 3 * hash(i * 5.3)) * f * (0.8 + 0.3 * Math.sin(t * 9 + i * 2))); } discs(ctx, D, C(FOAM), 2);
    if (deep > 0.6) { const B0 = []; for (let i = 0; i < 6; i++) { const u = fract(t * 1.7 + i * 0.37), q = Math.sin(u * PI); if (q < 0.15) continue; B0.push(x + (hash(i * 7) - 0.5) * w * 1.1, y - 2 - 4 * u + (hash(i * 3) - 0.5) * h * 0.8, 3.2 * q * (0.7 + 0.6 * hash(i))); } discs(ctx, B0, C(FOAM), 1.5); }
  }
  /** What hangs out over the near rail: the lower part of the pole, once more, and the water where it goes in. */
  function overRail(ctx, C, A, R, L, t) {
    const m = ctx.getTransform(), d = m.a * m.d - m.b * m.c || 1, inv = (X0, Y0) => { const x = X0 - m.e, y = Y0 - m.f; return [(m.d * x - m.c * y) / d, (m.a * y - m.b * x) / d]; }, S = inv(L.sx, L.sy), W = inv(L.wx, L.wy), kk = L.k / Math.hypot(m.a, m.b), n = 24; let c = -1; for (let i = 0; i <= n; i++) { const u = i / n, x = lerp(W[0], S[0], u), y = lerp(W[1], S[1], u); if (y > railY(x) - 2) { c = u; break; } }
    if (c < 0 || c > 0.97) return; const x0 = lerp(W[0], S[0], c), y0 = lerp(W[1], S[1], c), dx = S[0] - x0, dy = S[1] - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, wS = L.w0 * kk, wC = lerp(1.55 * kk, wS, c), wat = L.water, end = wat ? 1 : 1;
    ctx.beginPath(); ctx.moveTo(x0 + nx * wC, y0 + ny * wC); ctx.lineTo(x0 + dx * end + nx * wS, y0 + dy * end + ny * wS); ctx.lineTo(x0 + dx * end - nx * wS, y0 + dy * end - ny * wS); ctx.lineTo(x0 - nx * wC, y0 - ny * wC); ctx.closePath(); const q0 = wS / 1.55, ux = dx / l, uy = dy / l, shoe = () => { ctx.moveTo(S[0] + ux * 6 * q0, S[1] + uy * 6 * q0); ctx.lineTo(S[0] - ux * 5 * q0 + nx * 2.7 * q0, S[1] - uy * 5 * q0 + ny * 2.7 * q0); ctx.lineTo(S[0] - ux * 5 * q0 - nx * 2.7 * q0, S[1] - uy * 5 * q0 - ny * 2.7 * q0); ctx.closePath(); }; if (!wat) shoe(); ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.strokeStyle = TINK; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = C(POLE); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x0 + nx * wC * 0.4, y0 + ny * wC * 0.4); ctx.lineTo(x0 + dx * 0.96 + nx * wS * 0.4, y0 + dy * 0.96 + ny * wS * 0.4); line(ctx, C('#BA9A6E'), 1.4);
    if (!wat) { ctx.beginPath(); shoe(); ctx.fillStyle = C('#8E8C9A'); ctx.fill(); }
    const was = A.inWat; A.inWat = wat; if (was !== undefined && was !== wat) { A.splT = t; A.splX = S[0]; A.splY = S[1]; } if (wat) froth(ctx, C, [[S[0] - 11, S[1] + 2, 5], [S[0] - 3, S[1] + 3, 6.4], [S[0] + 7, S[1] + 2.4, 6], [S[0] + 14, S[1] + 1, 4]], t); else { spray(ctx, C, S[0], S[1] + 4, 4, fract(t * 2.6), 12, 0.7, 2, 2.6); }
    if (A.splT != null) { const u = (t - A.splT) / 0.5; if (u >= 0 && u < 1) spray(ctx, C, num(A.splX, S[0]), Math.max(4, num(A.splY, S[1])), 6, u, 34, 1.8, 7, 4); }
  }
  /** The wave she rides on: water at her bow and side, and two curls that turn over without end, one going while the next one comes. */
  function bowWater(ctx, C, t, k, A, R, pitch) {
    const b = BOW, dy = 4 - pitch * 26, q = clamp(k, 0, 2.2), z = lerp(0.62, 1.06, clamp(q / 1.6, 0, 1)); if (q < 0.03) return;
    ctx.beginPath(); smooth(ctx, [b[0] - 45, b[1] + 6, b[0] - 30, b[1] - 4, b[0] + 10, b[1] - 6, b[0] + 62, b[1] - 3, b[0] + 84, b[1] + 3, b[0] + 66, b[1] + 11, b[0] + 20, b[1] + 14, b[0] - 28, b[1] + 13], true); inked(ctx, C(WATER), 6.4); ctx.beginPath(); ctx.moveTo(b[0] - 34, b[1] + 8.4); ctx.quadraticCurveTo(b[0] + 16, b[1] + 13, b[0] + 70, b[1] + 7); line(ctx, FOAM, 2.6);
    const sp = 1.05 + 0.5 * clamp(q - 1, 0, 1); A.cu = num(A.cu, 0) + A.dt * sp; const T = A.cu;
const L = []; for (const [side, s0, ox, ph] of [[-1, 0.86, 3, 0.3], [1, 1.08, -2, 0]]) for (const j of [0, 1]) { const u = fract(T + ph + j * 0.5), n = Math.floor(T + ph + j * 0.5); if (j === 1 && R.far) continue; L.push([b[0] + ox, b[1] + dy, s0 * z * (0.92 + 0.14 * hash(n * 3 + side)), side, u, n + side * 5]); } const M = []; for (let i = 0; i < SIDEF.length; i++) { const e = SIDEF[i]; M.push(e[0], e[1] + 3 + 1.2 * Math.sin(t * 5 + i * 2.3), e[2] * clamp(q, 0.3, 1.2) * (0.86 + 0.2 * Math.sin(t * 7 + i * 1.9))); } curls(ctx, C, L, M);   // the foam along her side goes into the same two fills
  }

  /* ============================================================ what he throws and strikes */
  /** Water where something heavy hits it: a dark pool, a low heap of round foam that is thrown up and out, breaks into single bubbles and sinks; round drops fly on their own arcs. e 0..1 its life, w how wide, h how high. */
  function crown(ctx, C, x, y, w, h, e, seed) {
    if (!(e > 0 && e < 1) || w < 3) return; const lw = clamp(w * 0.08, 1.4, 4), o = 1 - (1 - e) * (1 - e) * (1 - e), up = e < 0.3 ? Math.sin(e / 0.3 * PI / 2) : 1 - Math.pow((e - 0.3) / 0.7, 2), n = 6, L = [], put = (r1, dx, dy, g) => { ctx.beginPath(); for (const q of L) { if (q[2] * r1 < w * 0.045) continue; const r = q[2] * r1 + g; ctx.moveTo(q[0] + dx * q[2] + r, q[1] + dy * q[2]); ctx.arc(q[0] + dx * q[2], q[1] + dy * q[2], r, 0, TAU); } };
    ctx.beginPath(); ctx.ellipse(x, y + 1, w * (0.3 + 0.42 * o) * (1 - 0.6 * seg(e, 0.72, 1)), w * 0.12 * (0.5 + 0.5 * o) * (1 - 0.7 * seg(e, 0.65, 1)), 0, 0, TAU); inked(ctx, C(WATER), lw * 2);
    for (let i = 0; i < n; i++) { const f = i / (n - 1) * 2 - 1, j = hash(seed * 1.7 + i * 3.1), r = w * (0.13 + 0.07 * (1 - f * f) + 0.04 * j) * Math.min(1, 0.45 + e * 4) * (1 - Math.pow(e, 2.2) * (0.75 + 0.25 * j)); L.push([x + f * w * (0.26 + 0.42 * o), y - r * 0.5 - h * 0.62 * up * (1 - 0.72 * f * f) * (0.7 + 0.45 * j), r]); if (Math.abs(f) < 0.7 && e < 0.62) L.push([x + f * w * (0.22 + 0.34 * o), y - r * 0.35 - h * 0.2 * up, r * 1.15]); }
    put(1, 0, 0, lw); ctx.fillStyle = TINK; ctx.fill(); put(1, 0, 0, 0); ctx.fillStyle = C(WATER_L); ctx.fill(); put(0.78, -0.12, -0.2, 0); ctx.fillStyle = C(FOAM); ctx.fill();
    const D = []; for (let i = 0; i < 6; i++) { const f = (i - 2.5) / 2.5 + 0.3 * (hash(seed + i * 9) - 0.5), v = 1.1 + 0.6 * hash(seed + i * 4), X0 = x + f * w * (0.3 + 1.0 * e), Y0 = y - h * (v * 2.7 * e - 3.1 * e * e), r = w * (0.05 + 0.03 * hash(seed + i * 2)) * (1 - 0.5 * e); if (Y0 > y || e < 0.06 || e > 0.86) continue; D.push(X0, Y0, r); } discs(ctx, D, C(FOAM), lw * 0.75);
  }
  /** Where the oar goes this time, told by the picture of the lane (the man reads it, FT.charon.put); the second lane is hit a blink later. */
  X.lane('heavy_oar', (ctx, kind, u, s) => {
    const T = num(s.t, 0), l = num(s.lane, 1), now = num(s.now, 0), q = s.q; if (now - OAR.t > 0.6 || now < OAR.t) { OAR.t = now; OAR.lanes = []; } if (!q) return; if (OAR.lanes.indexOf(l) < 0) { OAR.lanes.push(l); OAR.lanes.sort(); }
    const late = OAR.lanes.indexOf(l) > 0 ? 0.07 : 0, a = T - late, W = Math.abs(q[6] - q[0]), at = (m, v) => [lerp(lerp(q[0], q[6], m), lerp(q[2], q[4], m), v), lerp(lerp(q[1], q[7], m), lerp(q[3], q[5], m), v)];
    if (ctx.getTransform) { const p = at(0.5, 0.2), m = ctx.getTransform(); OAR.pt[l] = [m.a * p[0] + m.c * p[1] + m.e, m.b * p[0] + m.d * p[1] + m.f]; OAR.seen = performance.now(); } if (a < 0) return;
    const run = ease(clamp(a / 0.08, 0, 1)), n = 9, edge = (off, k, amp) => { const P = []; for (let i = 0; i <= n; i++) { const v = i / n * run; P.push(at(0.5 + off * k * (0.7 + 0.6 * hash(i * 7.7 + l * 3 + off * 9)) * Math.sin((0.1 + 0.9 * i / n) * PI * 0.97) + amp * (hash(i * 3.1 + l) - 0.5), v)); } return P; };
    const scar = (k, col, lw) => { const A1 = edge(-0.17, k, 0.05), B1 = edge(0.17, k, 0.05); ctx.beginPath(); A1.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); for (let i = n; i >= 0; i--) ctx.lineTo(B1[i][0], B1[i][1]); ctx.closePath(); if (lw) inked(ctx, col, lw); else { ctx.fillStyle = col; ctx.fill(); } };
    ctx.save(); ctx.globalAlpha *= 1 - seg(u, 0.6, 1); ctx.beginPath(); for (let i = 1; i < 7; i++) { const v = i / 7; if (v > run) continue; for (const sd of [-1, 1]) { const p = at(0.5 + sd * 0.12, v), g = at(0.5 + sd * (0.24 + 0.07 * hash(i + sd)), v + 0.04 * (hash(i * 5 + sd) - 0.4)), e = at(0.5 + sd * (0.36 + 0.12 * hash(i * 3 + sd)), v + 0.07 * (hash(i * 3 + sd) - 0.3)); ctx.moveTo(p[0], p[1]); ctx.lineTo(g[0], g[1]); ctx.lineTo(e[0], e[1]); } } line(ctx, TINK, Math.max(1.6, W * 0.024));
    scar(1, WATER_D, Math.max(2.6, W * 0.04)); scar(0.45, '#12262C'); ctx.restore(); if (s.reduced) return;
    ctx.save(); for (let i = 3; i >= 0; i--) { const v = i / 3 * 0.9 + 0.05, e = (a - 0.02 * (3 - i)) / 0.5, p = at(0.5, v), z = lerp(1, 0.44, v) * W / 110; crown(ctx, (c) => c, p[0], p[1] + 2, 58 * z, 62 * z * (0.85 + 0.3 * hash(i + l * 5)), e, i * 3 + l); } ctx.restore();   // a row of splashes along it
  });
  /** Bilge Sweep, Bow Wave: a sheet of dark water runs out over the whole circle that hurts while it hurts; its crest breaks in foam and falls flat; it dries in pools. The second Bow Wave comes back. */
  { const other = X.FX.venom_wave; X.FX.venom_wave = function (ctx, x, y, s, p, sd) {
    if (s.pal !== 'charon' || !X.onRoad) return other.apply(this, arguments); X.warpOn(s); const life = num(s.life, 0.55), T = p * life, R = num(s.r, 190), back = s.move === 'bow_wave' && num(s.n, 0) % 2 === 1, out = clamp(T / 0.14, 0, 1), o1 = 1 - Math.pow(1 - out, 2), rr = R * (back ? lerp(1, 0.3, ease(clamp(T / 0.3, 0, 1))) : lerp(0.2, 1, o1)), dry = clamp((T - 0.16) / Math.max(0.1, life - 0.16), 0, 1), ga = ctx.globalAlpha, Gk = ga * X.LENS.near, u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), FL = X.FLAT, rnd = X.rnd; if (Gk <= 0.004) return;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const y0 = num(s.ry0, y - R), y1 = num(s.ry1, y + R), hy = Math.min(R, Math.max(y1 - y, y - y0)), fr = back ? R : rr, road = (X0, Y0) => X.onRoad(x + X0, X.roadLat(s, y + Y0));
    const pools = (k) => { ctx.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 2.39996 + sd, d = Math.sqrt((i + 0.5) / 26), cx = Math.cos(a) * d * fr, cy = Math.sin(a) * d * hy * fr / R, m = (0.33 - 0.3 * Math.min(1, dry * (0.8 + 0.6 * rnd(sd, i)))) * fr * k; if (m < 2) continue; for (let j = 0; j <= 10; j++) { const b = j * TAU / 10, w = 1 + 0.14 * Math.sin(b * 3 + i); let X0 = cx + Math.cos(b) * m * w, Y0 = cy + Math.sin(b) * m * w * 0.8; const l = Math.hypot(X0, Y0); if (l > fr) { X0 *= fr / l; Y0 *= fr / l; } const q = road(X0, Y0); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); } };
    pools(1); ctx.globalAlpha = Gk * lerp(0.82, 0.5, dry); ctx.fillStyle = WATER_D; ctx.fill(); if (dry < 0.85) { pools(0.56); ctx.globalAlpha = Gk * 0.6 * (1 - dry); ctx.fillStyle = WATER; ctx.fill(); }
    const fall = clamp((T - (back ? 0.2 : 0.12)) / 0.16, 0, 1), H = 34 * Math.min(1, 0.35 + out) * (1 - fall * fall); if (H > 1) for (const sg of [1, -1]) {
      const nb = sg > 0 ? 5 : 8, L = []; for (let i = 0; i <= nb * 6; i++) { const v = i / (nb * 6), Y0 = lerp(Math.max(y0 - y, -rr * 0.98), Math.min(y1 - y, rr * 0.98), v), X0 = sg * Math.sqrt(Math.max(0, rr * rr - Y0 * Y0)), q = X.onRoad(x + X0, y + Y0), b = Math.abs(Math.sin(v * nb * PI)), j = Math.min(nb - 1, Math.floor(v * nb)); L.push(q[0], q[1], q[2], H * (0.62 + 0.38 * b) * (0.9 + 0.14 * Math.sin(v * 21 + sd))); void j; }
      const lip = (k) => { ctx.beginPath(); for (let i = 0; i < L.length; i += 4) { if (i) ctx.lineTo(L[i], L[i + 1]); else ctx.moveTo(L[i], L[i + 1]); } for (let i = L.length - 4; i >= 0; i -= 4) { const h = L[i + 3] * k * L[i + 2]; ctx.lineTo(L[i] + (FL > 0 ? h / FL : 0), L[i + 1] - (FL > 0 ? 0 : h)); } ctx.closePath(); };
      ctx.globalAlpha = Gk; lip(1); ctx.strokeStyle = TINK; ctx.lineWidth = 4.4 * u1; ctx.stroke(); ctx.fillStyle = WATER; ctx.fill(); lip(0.6); ctx.fillStyle = WATER_L; ctx.fill();
      ctx.beginPath(); for (let i = 0; i < L.length; i += 4) { const h = L[i + 3] * L[i + 2], r = (2.2 + 2.2 * rnd(sd + 2, i)) * L[i + 2] * (0.5 + 0.5 * (1 - fall)) * (0.85 + 0.3 * Math.sin(T * 40 + i)), ex = FL > 0 ? 1 / Math.max(0.3, FL) : 1, X0 = L[i] + (FL > 0 ? h / FL : 0), Y0 = L[i + 1] - (FL > 0 ? 0 : h); ctx.moveTo(X0 + r * ex, Y0); ctx.ellipse(X0, Y0, r * ex, r, 0, 0, TAU); } ctx.strokeStyle = TINK; ctx.lineWidth = 2.8 * u1; ctx.stroke(); ctx.fillStyle = FOAM; ctx.fill();   // the crest breaks in foam
      ctx.beginPath(); for (let i = 0; i + 8 < L.length; i += 12) { ctx.moveTo(L[i], L[i + 1]); ctx.lineTo(L[i + 4], L[i + 5]); ctx.lineTo(L[i + 8], L[i + 9]); } ctx.strokeStyle = X.MAG; ctx.lineWidth = 3 * u1; ctx.stroke();   // the edge that hurts, as every such wave has it
    }
    ctx.globalAlpha = ga;
  }; }
  /** The coin: rolls down the lane on its edge, owl and head in turn; a column of light shows where the fare is. While it flies out and back it spins small. */
  X.PJ.fare_coin = (ctx, x, y, ang, s, sub, H) => {
    const fly = s.fly == null ? 1 : clamp(num(s.fly, 1), 0, 1), back = num(s.back, 0) > 0 ? clamp(num(s.back, 0), 0, 1) : null, gone = num(s.gone, 0), T = num(s.t, 0), ground = fly >= 1 && back == null && !(gone > 0), h = num(H && H.alt, 22), R0 = 20, r = ground ? R0 : lerp(R0 * 0.42, R0, back == null ? fly : 1 - back), gy = y + 22, roll = num(s.roll, T * 9), hop = ground ? Math.abs(Math.sin(roll * 0.5)) * 1.6 : 0, cy = ground ? gy - r - hop : y - (back == null ? 0 : 0); void h;
    if (gone > 0) {   // nobody took it: it tips over, rattles, lies on the road and passes
      const u = clamp(gone / 0.42, 0, 1), f = 1 - (1 - u) * (1 - u), w = u < 1 ? 0 : 0.16 * Math.exp(-(gone - 0.42) * 7) * Math.sin(gone * 42); ctx.save(); ctx.globalAlpha *= clamp((2.6 - gone) / 0.4, 0, 1); ctx.fillStyle = 'rgba(20,14,26,0.34)'; ctx.beginPath(); ell(ctx, x, gy + 1, R0 * (0.5 + 0.55 * f), 3 + 4.6 * f, 0); ctx.fill();
      if (u < 0.5) { ctx.save(); ctx.globalAlpha *= 1 - u * 2; const g = ctx.createLinearGradient(0, gy, 0, gy - 120); g.addColorStop(0, 'rgba(255,224,120,0.6)'); g.addColorStop(1, 'rgba(255,214,90,0)'); ctx.fillStyle = g; ctx.fillRect(x - 16, gy - 120, 32, 120); ctx.restore(); }
      ctx.translate(x, gy - 1); ctx.rotate(w); ctx.scale(1, lerp(1, 0.36, f)); ctx.beginPath(); ell(ctx, 0, 5.4 * f - R0 * (1 - f), R0, R0, 0); ctx.fillStyle = '#B8781E'; ctx.strokeStyle = TINK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.fill(); coinAt(ctx, 0, -R0 * (1 - f), R0, lerp(Math.cos(roll * 0.36) < 0 ? PI + 0.8 : 0.8, Math.cos(roll * 0.36) < 0 ? PI : 0, f), 0); ctx.restore(); return;
    }
    if (ground) {
      ctx.save(); const a = 0.75 + 0.25 * Math.sin(T * 7), g = ctx.createLinearGradient(0, gy, 0, gy - 120); g.addColorStop(0, 'rgba(255,224,120,' + 0.62 * a + ')'); g.addColorStop(0.55, 'rgba(255,214,90,' + 0.24 * a + ')'); g.addColorStop(1, 'rgba(255,214,90,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x - 19, gy); ctx.lineTo(x - 15, gy - 120); ctx.lineTo(x + 15, gy - 120); ctx.lineTo(x + 19, gy); ctx.quadraticCurveTo(x, gy + 7, x - 19, gy); ctx.fill();
      ctx.fillStyle = '#FFF6C8'; ctx.beginPath(); for (let i = 0; i < 5; i++) { const u = fract(T * 0.9 + i / 5), X0 = x + (hash(i * 3.3) - 0.5) * 30, Y0 = gy - 8 - 104 * u, q = 3.2 * Math.sin(u * PI); ctx.moveTo(X0, Y0 - q * 1.7); ctx.lineTo(X0 + q * 0.6, Y0); ctx.lineTo(X0, Y0 + q * 1.7); ctx.lineTo(X0 - q * 0.6, Y0); ctx.closePath(); } ctx.fill(); ctx.restore();
      ctx.save(); ctx.strokeStyle = '#FFF2B0'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(x, gy, 22 + 3 * a, 6.4, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = 'rgba(20,14,26,0.34)'; ctx.beginPath(); ell(ctx, x, gy, 4 + 13 * Math.abs(Math.cos(roll * 0.36)), 4, 0); ctx.fill(); ctx.restore();
    }
    const q = ground ? roll * 0.36 : roll * 1.5; coinAt(ctx, x, cy, r, q, ground ? 0.07 * Math.sin(roll * 0.36) : 0.25 * Math.sin(T * 9));
    if (ground && Math.abs(Math.cos(q)) > 0.985) { ctx.save(); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); K.star(ctx, x - 9, cy - 11, 7, 2, 4); ctx.fill(); ctx.restore(); }
  };
  X.HAND_SHOT.fare_coin = 'o'; X.RIB.fare_coin = 0;
  /** Paid: the coin's light bursts, drops of gold fall. */
  X.FX.coin_glint = (ctx, x, y, s, p, seed) => {
    const u = clamp(num(p, num(s.t, 0)), 0, 1), r = num(s.r, 26), e = 1 - (1 - u) * (1 - u), a = 1 - u * u; ctx.save(); ctx.translate(x, y - 12); ctx.globalAlpha *= a; K.haze(ctx, 0, 0, r * 1.5, GOLD, 0.6 * a);
    ctx.strokeStyle = '#FFF2B0'; ctx.lineWidth = 3.4 * (1 - u) + 0.6; ctx.beginPath(); ctx.ellipse(0, 10, r * (0.5 + 0.9 * e), r * (0.16 + 0.3 * e), 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const b = i / 8 * TAU + 0.3, R0 = r * (0.35 + 0.75 * e), R1 = R0 + r * 0.55 * (1 - u), w = 2.6 * (1 - u) + 0.4, C = Math.cos(b), S = Math.sin(b) * 0.8; ctx.moveTo(C * R0 - S * w, S * R0 + C * w); ctx.lineTo(C * R1, S * R1); ctx.lineTo(C * R0 + S * w, S * R0 - C * w); ctx.closePath(); } inked(ctx, GOLD, 2.6);
    for (let i = 0; i < 3; i++) { const h1 = hash(num(seed, 1) + i * 5.3), v = -PI / 2 + (i - 1) * 0.6, d = r * (0.7 + 0.5 * h1); coinAt(ctx, Math.cos(v) * d * e * 1.1, Math.sin(v) * d * e * 1.6 + 60 * u * u, 4.4, u * 14 + i * 2, 0); } ctx.restore();
  };

  /* ============================================================ his betrayal, and how he joins: on foot, live */
  const SC = { fig: 'rest', v: {}, x: null, y: 0, coin: null, purse: false }, mixv = (a, b, u) => { const r = {}; for (const k in b) r[k] = lerp(a[k] == null ? 0 : a[k], b[k], u); return r; };
  Object.assign(FT.charon.figs, {
    ch_offer: ['cast', 0, hook({ legPose: 'plant', by: 0, mouth: 'o', look: 0.4 })], ch_no1: ['cast', 0, hook({ legPose: 'plant', by: 0, mouth: 'o', eyes: 'shut', headDx: 9, headTilt: -0.32 })], ch_no2: ['cast', 0, hook({ legPose: 'plant', by: 0, mouth: 'o', eyes: 'shut', headDx: 15, headTilt: -0.14 })],
    ch_push: ['strike', 5, hook({ legPose: 'lunge', by: 1, mouth: 'open', bend: 0.24 })], ch_purse: ['cast', 0, hook({ legPose: 'plant', by: 0, mouth: 'o', headTilt: 0.1, headDx: 6, headDrop: 14, look: -0.9 })]
  });
  FT.charon.moves.ch_scene = { fig: { get c() { return SC.fig; } }, c: () => SC.v };
  { const put0 = FT.charon.put, over0 = FT.charon.over;
    FT.charon.put = (ctx, N, D, s, A, v, W, O) => {
      if (N.move !== 'ch_scene' || !SC.pole) return put0(ctx, N, D, s, A, v, W, O); const Q = SC.pole; W[0] = v.hx; W[1] = v.hy; const a = Math.atan2(W[1] - Q[1], W[0] - Q[0]), dn = Math.hypot(W[0] - Q[0], W[1] - Q[1]), up = Math.max(12, LEN - dn * num(Q[3], 1)); if (v.q2 > 0.5) { O[0] = lerp(W[0], Q[0], 0.36); O[1] = lerp(W[1], Q[1], 0.36); }
      shaft(ctx, N, Q[0], Q[1], W[0] + Math.cos(a) * up, W[1] + Math.sin(a) * up, 1.55 * num(Q[2], 1), 1.55, Math.cos(a) > 0.25 ? -1 : 1, true); hangLamp(ctx, N, s, A, v, 0.95, 0); A.grip = a;
    };
    FT.charon.over = (ctx, N, D, s, A, v, W, O) => { over0(ctx, N, D, s, A, v, W, O); if (N.move !== 'ch_scene') return; if (v.q2 > 0.5) ftPut(ctx, N, 'ch_fist', O[0], O[1], num(A.grip, -1.6) + PI / 2, 0.84); if (SC.purse) ftPut(ctx, N, 'ch_purse', O[0], O[1] + 1, 0.05 * Math.sin(A.t * 9), 1.25); if (SC.coin) coinAt(ctx, O[0] - 3, O[1] - 5, 6, SC.coin * 5, 0.2); }; }
  FT_PIECE.ch_purse = [{ x0: -9, y0: -8, w: 18, h: 22 }, (c) => { toon(c, (cc) => { cc.moveTo(-2.4, -1); cc.quadraticCurveTo(-7.6, 4, -6, 9.6); cc.quadraticCurveTo(0, 13.4, 6, 9.6); cc.quadraticCurveTo(7.6, 4, 2.4, -1); cc.lineTo(4.8, -4.8); cc.lineTo(1.2, -3.4); cc.lineTo(-0.6, -5.4); cc.lineTo(-4.8, -4.4); cc.closePath(); }, '#7A4E30', { sh: 2, lw: 1.7 }); c.fillStyle = '#2A1810'; c.beginPath(); ell(c, 0, -3, 3.2, 1.2, 0); c.fill(); tLine(c, (cc) => { cc.moveTo(-3.4, -0.7); cc.lineTo(3.4, -0.7); }, '#E8C46A', 1.5); }];
  /** Paints what draw draws, tinted to the pale gold of those who have joined you: k 0..1. */
  let GC = null;
  function gild(ctx, k, draw) {
    const m = k > 0.01 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const z = Math.hypot(m.a, m.b) || 1, W = Math.min(900, Math.ceil(200 * z)), H = Math.min(1200, Math.ceil(180 * z));
    if (!GC || GC.width < W || GC.height < H) { GC = document.createElement('canvas'); GC.width = W; GC.height = H; } const g = GC.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(m.a, m.b, m.c, m.d, W / 2, H - 26 * z); draw(g);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.6 * k; g.fillStyle = '#FFE3A0'; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; ctx.save(); ctx.setTransform(1, 0, 0, 1, m.e, m.f); ctx.globalAlpha *= 1 - 0.12 * k; ctx.drawImage(GC, 0, 0, W, H, -W / 2, -(H - 26 * z), W, H); ctx.restore();
  }
  function sceneCharon(ctx, x, y, s, old) {
    const st = num(s.sceneT, 0), t = num(s.t, 0), join = s.scene === 'join', Z = s._cha || (s._cha = {}); let thr = 0, tint = 0, mir = 1, run = false, art = null, tossed = null; SC.coin = null; SC.purse = false; SC.pole = [-27, 2, 1];
    const B0 = (G.DATA && G.DATA.SCENES && G.DATA.SCENES.betray) || {}; if (!join && st >= num(B0.awayAt, 3.4)) return old.call(G.ART, ctx, 'charon', x, y, s);   // the ferry has sunk by now (core.js, betrayMount): he runs up the free road
    ctx.save(); ctx.translate(x, y);
    if (join) {
      const ri = num(s.riseAt, 1), up = clamp(num(s.rise, 0), 0, 1); thr = st < ri ? 1 - seg(st, 0.4, ri) : 0; tint = up;
      if (up > 0) { const a = Math.sin(up * PI * 0.8); ctx.save(); ctx.globalAlpha *= 0.4 * a; ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.moveTo(-30, 2); ctx.lineTo(30, 2); ctx.lineTo(17, -170 * up); ctx.lineTo(-17, -170 * up); ctx.closePath(); ctx.fill(); ctx.restore(); K.haze(ctx, 0, -8, 62, '#FFD77A', 0.65 * a); }
      if (st < 0.3) { SC.fig = 'reel'; SC.v = { hx: -29, hy: -52, ox: 26, oy: -56, tw: -0.12 * (1 - st / 0.3), sq: 1.02 }; }
      else if (st < 0.74) { const u = ease(seg(st, 0.3, 0.6)); SC.fig = 'knee'; SC.v = mixv({ hx: -28, hy: -44, ox: 20, oy: -40, sq: 0.9, tw: 0 }, { hx: -24, hy: -36, ox: 2, oy: -27, sq: 1, tw: 0.02 }, u); }            // down on one knee; the hand goes to the purse
      else if (st < 1.06) { const u = ease(seg(st, 0.74, 0.86)); SC.fig = 'knee'; SC.v = mixv({ hx: -24, hy: -36, ox: 2, oy: -27, sq: 1 }, { hx: -24, hy: -36, ox: 20, oy: -46, sq: 1, tw: 0.03 }, u); SC.coin = 0.02 + 0.05 * Math.sin(st * 9); }   // he holds a coin up to the light and looks at it
      else { const u = ease(seg(st, 1.06, 1.22)), f = seg(st, 1.3, 1.36); SC.fig = u < 0.5 ? 'up' : 'ch_offer'; SC.v = mixv({ hx: -24, hy: -36, ox: 20, oy: -46, sq: 0.97 }, { hx: -26, hy: -41, ox: 28, oy: -42 - 20 * Math.sin(f * PI), sq: 1, tw: 0.03 }, u); if (st < 1.33) SC.coin = 0.02; else tossed = clamp((st - 1.33) / 0.5, 0, 1); }   // stands up, and flips it to you
    } else {
      const hand = num(B0.handAt, 0.5), take = num(B0.takeAt, 1.5), turn = num(B0.turnAt, 2), away = num(B0.awayAt, 3.4), hit = num(s.hitAt, 2.9), W0 = turn + 0.42; mir = num(s.dirX, 1) > 0 ? -1 : 1;
      const warm = seg(st, hand, hand + 0.4) * (1 - seg(st, turn - 0.08, turn + 0.04)), cold = seg(st, turn, turn + 0.12) * (1 - seg(st, away, away + 0.7)); if (warm > 0.01 || cold > 0.01) { const ga = ctx.globalAlpha; ctx.globalAlpha = 1; ctx.fillStyle = warm > 0.01 ? 'rgba(255,196,110,' + (0.13 * warm).toFixed(3) + ')' : 'rgba(58,6,30,' + (0.4 * cold).toFixed(3) + ')'; ctx.fillRect(-2200, -2400, 4400, 4200); ctx.globalAlpha = ga; }
      thr = clamp(1 - seg(st, hand - 0.2, hand + 0.2) + seg(st, turn, turn + 0.1), 0, 1); const REST = { hx: -26, hy: -41, ox: 23, oy: -33, sq: 1, tw: 0 }, PALM = { hx: -26, hy: -41, ox: 30, oy: -41, sq: 1, tw: 0.03 };
      const e = KP.rx == null ? [46, 6] : [clamp(Math.abs(KP.rx) - 7, 22, 84), clamp(-KP.ry, -20, 74) - 30];   // where your chest is, from him
      if (num(s.alt, 0) > 2) { SC.fig = 'air'; SC.v = { hx: -26, hy: -54, ox: 27, oy: -58, sq: 1.05 }; SC.pole = [-30, -6, 1]; }
      else if (st < hand + 0.35) run = true;
      else if (st < turn) { const u = ease(seg(st, hand + 0.35, hand + 0.6)), w = Math.sin(t * 5); SC.fig = 'ch_offer'; SC.v = mixv(REST, Object.assign({}, PALM, { oy: -41 + 1.2 * w - (st > take ? 3 * Math.sin(seg(st, take, take + 0.3) * PI) : 0) }), u); art = { hand: 1 }; }                                        // the fare, please
      else if (st < W0) { const u = seg(st, turn, W0), q = Math.sin(u * 3 * PI); SC.fig = u < 0.12 ? 'ch_offer' : q > 0 ? 'ch_no1' : 'ch_no2'; SC.v = Object.assign({}, PALM, { tw: 0.03 + 0.05 * q, oy: -41 + 6 * u }); art = u < 0.7 ? { hand: 1 } : null; }             // nothing in it: he shakes his head
      else if (st < hit - 0.05) { const u = ease(seg(st, W0, hit - 0.12)), w = Math.sin(t * 58) * 0.35 * u; SC.fig = 'low'; SC.v = mixv({ hx: -26, hy: -41, sq: 1, tw: 0.02 }, { hx: -34 + w, hy: -44, sq: 0.95, tw: -0.15, dx: -6 }, u); SC.v.q2 = 1; SC.v.ou = 0; SC.pole = [lerp(-27, 14 + w, u), lerp(2, -32, u), 1.2]; }
      else { const u = st - hit, k = u < 0 ? 0.8 : u < 0.16 ? 1 : 1 - ease(seg(u, 0.16, 0.36)); if (u < 0.3) { SC.fig = 'ch_push'; SC.v = { hx: lerp(-12, -2, k), hy: -38, q2: 1, ou: 0, tw: 0.16 * k, dx: 8 * k, sq: 1 + 0.04 * k }; SC.pole = [lerp(16, e[0], k), lerp(-26, e[1], k), 1.4]; } else { const v = ease(seg(u, 0.3, 0.42)); SC.fig = 'ch_purse'; SC.v = mixv({ hx: -18, hy: -40, ox: 6, oy: -24, sq: 1, tw: 0.03 }, { hx: -26, hy: -41, ox: 15, oy: -42, sq: 1, tw: 0 }, v); SC.purse = true; } }   // and into the purse he looks, already elsewhere
    }
    ctx.scale(mir, 1); const F = Z.s || (Z.s = { uid: 78, view: 'front' }); F.t = t; F.attack = run ? null : 'ch_scene'; F.duelPose = run ? null : 'active'; F.attackT = run ? 0 : 0.2; F.telegraph = 0; F.scene = s.scene; F.sceneT = st; F.reduced = s.reduced; F.speed = run ? num(s.speed, 300) : 0; F.lean = 0; F.art = art;
    K.footShadow(ctx, 1, 0); gild(ctx, tint, (c) => { K.ftFigure(c, 'charon', F, 1, thr, num(s.flash, 0)); });
    if (tossed != null && tossed < 1) { const u = tossed; coinAt(ctx, 26 + 10 * u, -52 - 70 * Math.sin(u * PI * 0.72) + 70 * u * u, 6 + 13 * u, u * 22, 0.2); }
    ctx.restore();
  }
  { const old = G.ART.drawRival; G.ART.drawRival = function (ctx, id, x, y, s) { if (id !== 'charon' || !s || (s.scene !== 'join' && s.scene !== 'betray')) return old.apply(this, arguments); const ga = ctx.globalAlpha; ctx.save(); try { sceneCharon(ctx, x, y, s, old); } catch (e) { K.report(e); } ctx.restore(); ctx.globalAlpha = ga; }; }
  K.BETRAY_POSE.charon = ['strike', 4, 'strike', 5]; K.CU_FACE.charon = { ery: 2.4, tilt: 0.06, mouth: 'o', own: 1 };
  /* The Oar: the butt of the pole, on your breastbone. You go up in an arc, over and over, and head first into a pool of his river that has opened in the road; a splash; then one hand comes up, waves for the ferry and goes down among the bubbles.
   * All of it lies between the runner and the edge of the picture (room = what there is on that side), at least 25 units inside it. */
  const KP = { rx: null, ry: 0 }, DROP = 0.5, PIT = 8;
  const pitX = (s, away) => away * clamp(num(away > 0 ? s.roomR : s.roomL, 162) - 62, 46, 108);
  /** Where he is in the air: the middle of his body and how far he has turned. */
  const flown = (v, X0) => { const u = clamp(v / DROP, 0, 1), sg = X0 < 0 ? -1 : 1, w = Math.max(0, v - DROP) / 0.15; return { x: X0 * (1 - Math.pow(1 - u, 1.35)), y: lerp(-40, PIT - 46, u * u) - 92 * Math.sin(u * PI) * (1 - 0.15 * u) + 128 * Math.min(1.2, w), a: sg * (0.25 * u + 2.8 * ease(u)) }; };
  KILL_X.kill_oar = {
    before(v, o) { KP.rx = num(o.rx, 0); KP.ry = num(o.ry, -70); return v > -0.5 ? { anim: 'kneel', animT: 0.6, view: 'back', dx: v > -0.2 ? Math.sin(v * 60) * 0.8 : 0 } : {}; },
    victim(v, o, away, V) {
      V.anim = 'hurt'; V.animT = v < 0.1 ? 0 : 0.6; V.view = 'back'; const q = flown(v, pitX(o, away)); V.rot = q.a; V.dx = q.x - 42 * Math.sin(q.a); V.dy = q.y + 42 * Math.cos(q.a); if (v >= DROP - 0.03) { V.hide = true; V.alpha = 0; }   // from here on he is drawn below, cut off by the water
    },
    draw(ctx, layer, x, y, v, s) {
      KP.rx = num(s.rx, KP.rx == null ? 60 : KP.rx); KP.ry = num(s.ry, KP.ry); if (s.reduced) return; const away = K.awayOf ? K.awayOf(s, s.rx) : num(s.away, num(s.rx, 0) > 0 ? -1 : 1), X0 = pitX(s, away), C = (c) => c, t = num(s.t, 0); ctx.translate(x, y); ctx.scale(num(s.scale, 1), num(s.scale, 1)); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const hit = Math.max(0, v - DROP), g = ease(seg(v, 0.04, 0.34)) * (1 + 0.12 * Math.sin(Math.min(1, hit / 0.3) * PI)), PW = 37 * g, PH = 10.5 * g;
      if (layer === 'back') { if (g > 0) { pool(ctx, C, X0, PIT, PW, PH, t, false, 0.1); rings(ctx, X0, PIT, PW, PH, t); } return; }
      if (v > -0.02 && v < 0.24) { const u = clamp(v / 0.24, 0, 1), rr = 8 + 26 * u; ctx.save(); ctx.translate(0, -34); ctx.beginPath(); for (let i = 0; i < 7; i++) { const b = i / 7 * TAU + 0.4, c = Math.cos(b), n = Math.sin(b), w = 4 * (1 - u); ctx.moveTo(c * rr - n * w, n * rr + c * w); ctx.lineTo(c * (rr + 22 * (1 - u)), n * (rr + 22 * (1 - u))); ctx.lineTo(c * rr + n * w, n * rr - c * w); ctx.closePath(); } inked(ctx, '#CFF0EA', 3); ctx.restore(); }   // the blow on the chest
      if (v < DROP - 0.03) return;
      const id = String(s.runnerId || s.victimId || 'alkaios'), D = TOON[id] || TOON.charon, above = () => { ctx.beginPath(); ctx.ellipse(X0, PIT + 1, Math.max(1, PW * 0.92), PH * 0.62, 0, 0, PI); ctx.lineTo(X0 - 130, PIT + 1); ctx.lineTo(X0 - 130, -260); ctx.lineTo(X0 + 130, -260); ctx.lineTo(X0 + 130, PIT + 1); ctx.closePath(); ctx.clip(); };
      if (hit < 0.17) { const q = flown(v, X0); ctx.save(); above(); ctx.translate(q.x - 42 * Math.sin(q.a), q.y + 42 * Math.cos(q.a)); ctx.rotate(q.a); G.ART.drawRunner(ctx, id, 0, 0, { anim: 'hurt', animT: 0.6, view: 'back', t, onFoot: true, rim: 2.4, px: s.px, exact: true }); ctx.restore(); }
      // one hand: up out of the water, it waves twice, then it goes down slowly
      const up = ease(seg(hit, 0.34, 0.56)) * (1 - 0.72 * ease(seg(hit, 1.2, 2.2))), wave = 0.3 * Math.sin((hit - 0.5) * 13) * seg(hit, 0.5, 0.6) * (1 - 0.6 * seg(hit, 0.95, 1.3));
      if (up > 0.01) { const hx = X0 - away * 6; ctx.save(); above(); ctx.translate(hx, PIT + 4 + 40 * (1 - up)); ctx.rotate(wave * 0.6); const sk = D.skin; ctx.beginPath(); ctx.moveTo(0, 6); ctx.lineTo(0, -21); line(ctx, TINK, 13.4); line(ctx, celOf(sk), 8.8); ctx.beginPath(); ctx.moveTo(-1, 6); ctx.lineTo(-1, -21); line(ctx, sk, 5.8); ctx.translate(0, -27); ctx.rotate(-PI / 2 + wave); ctx.scale(1.32, 1.32); charonHand(ctx, D, 'palm', 0); ctx.restore(); }
      const B = []; if (hit > 0.2) for (let i = 0; i < 7; i++) { const T0 = hit * 1.25 + i * 0.31, u = fract(T0), n = Math.floor(T0) * 5 + i, q = u < 0.8 ? Math.sin(u / 0.8 * PI / 2) : 0; if (q > 0.1) B.push(X0 + (hash(n * 3.1) - 0.5) * PW * 1.25, PIT + (hash(n * 1.7) - 0.4) * PH * 0.9 - 1.5 * u, (2 + 2.8 * hash(n * 2.3)) * q); }
      if (up > 0.02) for (let i = 0; i < 5; i++) B.push(X0 - away * 6 + (i - 2) * 5.2, PIT + 4.6 + 1.2 * Math.sin(t * 7 + i * 2) - Math.abs(i - 2) * 0.7, 2.6 + (i % 2)); if (B.length) discs(ctx, B, FOAM, 1.7);
      if (hit > 0.01) { crown(ctx, C, X0, PIT + 1, 38, 50, (hit - 0.01) / 0.66, 4); spray(ctx, C, X0, PIT - 4, 9, hit / 0.62, 74, 1.5, 6, 4.2); }
    }
  };
  /* ============================================================ as a hero */
  if (X.hero) X.hero('charon', '#1F3A40', 'ferry_pole'); if (K.BANNER) K.BANNER.charon = '#1F3A40';
  K.FINISH.charon = [{ sy: 0.9, tilt: -0.1, w: { a: 1.5, e: -1.5, len: 0.9 }, o: { a: 1.1, e: 0.9 }, legs: 'crouch' }, { sy: 1.1, tilt: 0.1, w: { a: 1.62, e: 0, len: 1.1 }, o: { a: 1.3, e: 0.2 }, legs: 'lunge' }];   // the butt of the pole, straight out
  K.ULT_POSE.charon = [
    { legs: 'wide', sy: 1.06, w: { a: 2.6, e: 0.3 }, o: { a: 2.2, e: 0.6 }, mouth: 'open' }, { legs: 'crouch', sy: 0.86, w: { a: 0.7, e: 0.8 }, o: { a: 0.5, e: 1.0 }, mouth: 'grit' },
    { legs: 'lunge', sy: 1.04, lean: 0.18, w: { a: 1.9, e: 0.1, fwd: true, len: 0.9 }, o: { a: 1.5, e: 0.3 }, mouth: 'roar', aura: 1 }, { legs: 'wide', w: { a: 1.4, e: 0.7 }, o: { a: 0.8, e: 0.7 }, mouth: 'smirk' }];
  // his pole in the arm that strikes (K.actProp comes with Sisyphus; without it the game draws an empty hand)
  /** The one pole he has, drawn while he strikes: from his back into the live hand (it turns once round his shoulder, the shoe comes forward), out to the point of the blow and back into its straps. The lantern hangs on it all the time.
   * H the hand (art_chars.js), A the attack (v 0..1 into the hand, 1..2 the blow, 2..3 back), o.rim > 0: only the white line round it. */
  const HP = { t: -9, a: 0, w: 0, x: 0, y: 0 }, HPN = { mode: 'n', far: false, b: 1, ps: 1, flash: 0, sad: true, calm: true }, SL = [0, -41, 1.122, 32, 33];
  function heroPole(c, H, A, o) {
    const v = A.v, stab = A.kind === 'stab', Z = o.aim(c, stab ? v : 0.5), u = v < 0.9 ? ease(v / 0.9) : v > 2.3 ? 1 - ease((v - 2.3) / 0.7) : 1, N = HPN; N.mode = o.mode; N.far = o.far; N.b = o.b; N.ps = o.b;
    const L1 = Math.hypot(Z.x - H.x, Z.y - H.y) || 1; let a1 = stab ? Math.atan2(Z.y - H.y, Z.x - H.x) : H.pa; while (a1 > SL[2]) a1 -= TAU; while (a1 < SL[2] - TAU) a1 += TAU;
    const a = lerp(SL[2], a1, u), dn = lerp(SL[3], stab ? Math.max(14, L1) : 30, u), up = lerp(SL[4], stab ? clamp(66 - L1, 13, 36) : 30, u), gx = lerp(SL[0], H.x, u), gy = lerp(SL[1], H.y, u), cx = Math.cos(a), sy = Math.sin(a), S = [gx + cx * dn, gy + sy * dn], C = [gx - cx * up, gy - sy * up], wS = 1.55 * lerp(1, Z.k, u);
    const now = num(A.now, 0), dt = now - HP.t; if (o.rim > 0) {
      const x = C[0] - cx * 7.4, y = C[1] - sy * 7.4; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = 'rgba(255,255,255,0.92)'; c.lineWidth = 3.1 + 3.7 + o.rim * 2; c.beginPath(); c.moveTo(S[0] + cx * 3, S[1] + sy * 3); c.lineTo(C[0], C[1]); c.lineTo(x - sy * 5, y + cx * 5); c.stroke();
      const q = HP.a, lx = x - sy * 6.6, ly = y + cx * 6.6; c.lineWidth = 15 + o.rim * 2; c.beginPath(); c.moveTo(lx - Math.sin(q) * 11, ly + Math.cos(q) * 11); c.lineTo(lx - Math.sin(q) * 18, ly + Math.cos(q) * 18); c.stroke(); return;
    }
    if (stab && v > 1.05 && v < 1.95) {   // the light of the poke, along the pole
      const g = (v - 1.05) / 0.9, gold = o.stab.gold, hv = o.stab.heavy, x0 = lerp(0.1, 0.72, g), X0 = gx + cx * dn * x0, Y0 = gy + sy * dn * x0, xm = gx + cx * dn * lerp(x0, 1, 0.62), ym = gy + sy * dn * lerp(x0, 1, 0.62), w = (hv ? 14 : 9.5) * (1 - g * 0.7) * (0.6 + 0.4 * Z.k), ex = S[0] + cx * 5, ey = S[1] + sy * 5;
      c.beginPath(); c.moveTo(X0, Y0); c.quadraticCurveTo(xm - sy * w, ym + cx * w, ex, ey); c.quadraticCurveTo(xm + sy * w, ym - cx * w, X0, Y0); c.closePath(); inked(c, hv || gold ? '#FFD766' : '#BFE3E2', 3);
    }
    shaft(c, N, S[0], S[1], C[0], C[1], Math.max(1, wS), 1.55, -1, true); if (stab && (o.stab.heavy || o.stab.gold) && u > 0.5) { c.beginPath(); c.moveTo(S[0] + cx * 6 * Z.k, S[1] + sy * 6 * Z.k); c.lineTo(S[0] - cx * 7 * Z.k - sy * 4 * Z.k, S[1] - sy * 7 * Z.k + cx * 4 * Z.k); c.lineTo(S[0] - cx * 7 * Z.k + sy * 4 * Z.k, S[1] - sy * 7 * Z.k - cx * 4 * Z.k); c.closePath(); inked(c, GOLD, 3); }
    // the lantern stays behind when the pole goes, swings past and calms down
    if (dt < 0 || dt > 0.12) { HP.a = HP.w = 0; HP.x = LR[0]; HP.y = LR[1]; HP.t = now; } else if (dt > 0) { const q = Math.min(0.05, dt), to = clamp((LR[0] - HP.x) / q * 0.0026, -1.1, 1.1); for (let i = 0; i < 2; i++) { HP.w += ((to - HP.a) * 90 - HP.w * 6) * q / 2; HP.a = clamp(HP.a + HP.w * q / 2, -1.2, 1.2); } HP.x = LR[0]; HP.y = LR[1]; HP.t = now; }
    const la = HP.a * clamp((3 - v) / 0.3, 0, 1); if (!o.far) K.haze(c, LR[0] - Math.sin(la) * 15, LR[1] + Math.cos(la) * 15, 21, LAMP, 0.4); ftPut(c, N, 'ch_lamp', LR[0], LR[1], la, 1);
  }
  heroPole.layer = (v, over) => v < 0.5 || v > 2.55 || over;             // on his back it lies over the cloak
  K.ACT_OF.ferry_pole = K.ACT_OF.golden_obol = ['stab', 'pole', 0, heroPole];
  K.ACT_OF.styx_swell = K.ACT_OF.last_crossing = ['pulse', 'pole', 0, heroPole];
  X.MOUNT.styx_ferry = ['charon', (g) => { g.lineJoin = 'round'; g.lineCap = 'round'; K.withToon('n', 3.2, () => { g.save(); g.translate(50, 70); g.scale(0.36, 0.36); farSide(g); nearSide(g); const t = 0.35; bowWater(g, (c) => c, t, 1.5, { cu: 0.2, dt: 0 }, NONE, 0); g.restore(); }); }];
  /** Last Crossing: he sets the pole down, dark water runs over the whole road; his ferry comes from behind you, all three lanes wide, over you (you stand in her) and away up the road; behind her it drains off. */
  X.UP_AB.last_crossing = [4, 2.4];
  /** What draw paints, as one picture, see-through: piece by piece every overlap would show. Not as fine as the rest, for it is there for a moment only. B = [x0, y0, x1, y1]: where it lies (css px). */
  let SEE = null;
  function seeThrough(ctx, a, B, draw) {
    const m = a < 0.97 && ctx.getTransform ? ctx.getTransform() : null; if (!m) { draw(ctx); return; } const q = 2.8;
    const x0 = Math.max(0, Math.floor((m.a * B[0] + m.e) / q)), y0 = Math.max(0, Math.floor((m.d * B[1] + m.f) / q)), x1 = Math.min(Math.ceil(ctx.canvas.width / q), Math.ceil((m.a * B[2] + m.e) / q)), y1 = Math.min(Math.ceil(ctx.canvas.height / q), Math.ceil((m.d * B[3] + m.f) / q)), w = x1 - x0, h = y1 - y0; if (w < 2 || h < 2) return;
    if (!SEE) SEE = document.createElement('canvas'); if (SEE.width < w || SEE.height < h) { SEE.width = Math.max(SEE.width, w); SEE.height = Math.max(SEE.height, h); } const g = SEE.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.setTransform(m.a / q, m.b / q, m.c / q, m.d / q, m.e / q - x0, m.f / q - y0); draw(g);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha *= a; ctx.drawImage(SEE, 0, 0, w, h, x0 * q, y0 * q, w * q, h * q); ctx.restore();
  }
  X.WFX.ab_last_crossing = (ctx, s) => {
    const t = s.age, UW = G.WEAPONS_KIT && G.WEAPONS_KIT.UW, W = (UW && UW.ferry) || { from: 0.4, to: 1.5, dry: 1.6, x0: -150, x1: 150, bow: 80 }, L = [300, 510], wide = num(s.W, 390) > num(s.H, 844) ? 1200 : 960; if (t < 0 || t > 2.4) return;
    const come = ease(seg(t, 0.02, W.from)), dry = ease(seg(t, W.dry - 0.1, 2.36)), Q = (x, y, a) => X.at3(s, x, y, a || 0).slice(), near = s.hx - 215;
    let bow = UW && UW.bow ? UW.bow(t, wide) : null; if (bow == null) bow = lerp(W.x0, wide + W.x1, (t - W.from) / (W.to - W.from)) + W.bow + 9000 * Math.pow(Math.max(0, t - W.to), 2);   // she rows on, away up the road, until she is tiny; the water runs off behind her
    const far = Math.max(s.hx + 640, bow + 60);
    if (!s.front && come > 0 && dry < 1) {   // the water: it runs out from his feet, up the road and to both edges, in round tongues
      const x1 = lerp(lerp(s.hx + 20, far, come), s.hx + 190, dry), x0 = dry > 0 ? lerp(near, s.hx + 150, dry) : lerp(s.hx - 20, near, Math.min(1, come * 1.6)), n = 16, A1 = [], B1 = [], c0 = (L[0] + L[1]) / 2, half = (L[1] - L[0]) / 2 * Math.min(1, come * 2.4) * (1 - 0.35 * dry);
      for (let i = 0; i <= n; i++) { const v = dry > 0 ? 0.5 - 0.5 * Math.cos(i / n * PI) : i / n, x = lerp(x0, x1, v), r = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v * 2 - 1), come > 0.96 && v < 0.5 ? (dry > 0.02 ? 3 : 40) : 5)), 0.5), hf = half * r, j = 4 * Math.sin(i * 0.9 + t * 8) * r * (1 + 2 * dry); A1.push(Q(x, c0 - hf - j)); B1.push(Q(x, c0 + hf + j * 0.8)); }
      const path = () => { ctx.beginPath(); A1.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); for (let i = n; i >= 0; i--) ctx.lineTo(B1[i][0], B1[i][1]); ctx.closePath(); };
      ctx.save(); ctx.lineJoin = 'round'; ctx.globalAlpha *= 0.94; path(); ctx.strokeStyle = TINK; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = FOAM; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = WATER_D; ctx.fill(); ctx.save(); ctx.clip();
      ctx.beginPath(); for (let i = 0; i < 18; i++) { const u = fract(i / 18 + t * 0.35), x = lerp(near, far, u * u), y = lerp(L[0] + 14, L[1] - 14, hash(i * 7.1)), p = Q(x, y), w = (20 + 14 * hash(i * 3.7)) * p[2]; if (x > x1 || x < x0 + 20) continue; ctx.moveTo(p[0] - w, p[1]); ctx.quadraticCurveTo(p[0], p[1] - 5 * p[2], p[0] + w, p[1]); } line(ctx, WATER_L, 2.4); ctx.restore(); ctx.restore();
    }
    // where the boss strikes stays to be seen: his marks lie on the water, and she is see-through before the hero as long as there are any
    if (!s.front) s._mk = X.marksOver ? X.marksOver(ctx) : 0; if (t < 0.05) s._see = 1; const see = s._see = lerp(num(s._see, 1), num(s._mk, 0) ? (s.front ? 0.34 : 0.55) : 1, s.front ? 0.3 : 0.2);
    if (t < W.from - 0.02) return; const e0 = Q(Math.max(s.hx - 240, bow - 330), L[0], 0), e1 = Q(Math.max(s.hx - 240, bow - 330), L[1], 0), e2 = Q(bow, 405, 190), wd = Math.abs(e1[0] - e0[0]);
    seeThrough(ctx, see, [Math.min(e0[0], e1[0]) - wd * 0.12, Math.min(e2[1], e0[1] - 190 * e0[2]) - 20, Math.max(e0[0], e1[0]) + wd * 0.12, e0[1] + 60 * e0[2]], (c) => greatFerry(c, s, Q, bow, t, 1 - seg(t, 2.28, 2.4), L));
  };
  /** The great ferry seen from behind and above, built of cross sections in places of the world, open to the top: floor, ribs, benches with two shades on them, both walls, her stern board, a shade that punts, the lantern on the bow. What lies nearer than the hero is drawn after him (s.front). */
  function greatFerry(ctx, s, Q, bow, t, a, L) {
    const LEN2 = 330, c0 = (L[0] + L[1]) / 2, HW = (L[1] - L[0]) / 2 * 0.96, zc = s.hx - 262, U = (x) => 1 - (bow - x) / LEN2, lo = Math.max(0, U(s.front ? zc : Math.max(zc, s.hx - 8))), hi = Math.min(1, s.front ? U(s.hx + 4) : 1); if (hi - lo < 0.012 || a <= 0) return;
    const rock = 0.06 * Math.sin(t * 9), sec = (u) => { const x = bow - LEN2 * (1 - u), w = HW * (u > 0.55 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.55) / 0.45, 2))) : lerp(0.8, 1, Math.sin(u / 0.55 * PI / 2))), h = 50 + 34 * Math.pow(Math.max(0, u - 0.6) / 0.4, 2) + 14 * Math.pow(Math.max(0, 0.3 - u) / 0.3, 2), f = w * 0.8; return { u, x, w, h, a: Q(x, c0 - f, 7), b: Q(x, c0 + f, 7), A: Q(x, c0 - w, h * (1 + rock)), B: Q(x, c0 + w, h * (1 - rock)) }; };
    const n = 12, P = []; for (let i = 0; i <= n; i++) P.push(sec(lerp(lo, hi, i / n))); const k = P[0].A[2], lw = clamp(5 * k, 2.4, 9), on = (u) => u >= lo && u <= hi, band = (I, J) => { ctx.beginPath(); P.forEach((p, i) => (i ? ctx.lineTo(p[I][0], p[I][1]) : ctx.moveTo(p[I][0], p[I][1]))); for (let i = n; i >= 0; i--) ctx.lineTo(P[i][J][0], P[i][J][1]); ctx.closePath(); }, mid = (p, q, v) => [lerp(p[0], q[0], v), lerp(p[1], q[1], v)];
    ctx.save(); ctx.globalAlpha *= a; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    { const F = []; for (const p of P) for (const sd of [-1, 1]) { const q = Q(p.x, c0 + sd * (p.w + 7), 5); F.push([q[0], q[1], (7 + 5 * hash(Math.round(p.u * 20) + sd * 3)) * q[2]]); } froth(ctx, (c) => c, F, t * 1.6); }   // foam along both sides, outside her
    band('a', 'b'); inked(ctx, WOOD_DD, lw); ctx.beginPath(); for (const v of [0.24, 0.5, 0.76]) P.forEach((p, i) => { const q = mid(p.a, p.b, v); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); line(ctx, WOOD_D, 2.6 * k);
    for (const [I, J, col] of [['a', 'A', mix(WOOD, '#C9A878', 0.16)], ['b', 'B', WOOD]]) { band(I, J); inked(ctx, col, lw); ctx.beginPath(); for (const v of [0.36, 0.68]) P.forEach((p, i) => { const q = mid(p[I], p[J], v); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); line(ctx, dk(WOOD, 0.4), lw * 0.45); }
    for (let j = 8; j >= 1; j--) { const u = j / 9; if (!on(u)) continue; const p = sec(u); ctx.beginPath(); ctx.moveTo(p.A[0], p.A[1]); ctx.lineTo(p.a[0], p.a[1]); ctx.lineTo(p.b[0], p.b[1]); ctx.lineTo(p.B[0], p.B[1]); line(ctx, TINK, 11 * p.A[2]); line(ctx, WOOD_D, 6.4 * p.A[2]); }
    if (on(1)) { const e = P[n], b = Q(bow, c0, 92), u = Q(bow + 8, c0, 152), z = b[2]; ctx.beginPath(); ctx.moveTo((e.A[0] + e.B[0]) / 2, (e.A[1] + e.B[1]) / 2 + 26 * z); ctx.quadraticCurveTo(b[0], b[1], u[0], u[1]); ctx.quadraticCurveTo(u[0] + 16 * z, u[1] - 14 * z, u[0] + 22 * z, u[1] + 6 * z); line(ctx, TINK, 15 * z); line(ctx, RAIL, 10 * z); K.haze(ctx, u[0] + 22 * z, u[1] + 24 * z, 62 * z, LAMP, 0.7); ctx.save(); ctx.translate(u[0] + 22 * z, u[1] + 6 * z); ctx.rotate(0.3 * Math.sin(t * 7)); ctx.scale(z * 1.7, z * 1.7); lantern(ctx); ctx.restore(); }
    for (const [u, sd] of [[0.72, 0.3], [0.52, -0.42], [0.3, 0.45]]) { if (!on(u) || !on(u + 0.045)) continue;   // a bench, and who sits on it
      const p = sec(u), q = sec(u + 0.045), z = p.A[2], B1 = [mid(p.a, p.A, 0.45), mid(p.b, p.B, 0.45), mid(q.b, q.B, 0.45), mid(q.a, q.A, 0.45)];
      if (u > 0.4) { const g = mid(B1[3], B1[2], 0.5 + sd * 0.5); shadeBack(ctx, g[0], g[1] + 4 * z, z * 1.15, 0.05 * Math.sin(t * 6 + u * 20), 0); }
      ctx.beginPath(); B1.forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]))); ctx.closePath(); inked(ctx, mix(WOOD, '#D8BC90', 0.35), lw); ctx.beginPath(); ctx.moveTo(B1[0][0], B1[0][1] + 5 * z); ctx.lineTo(B1[1][0], B1[1][1] + 5 * z); line(ctx, WOOD_D, 6 * z); }
    ctx.beginPath(); for (const I of ['A', 'B']) P.forEach((p, i) => (i ? ctx.lineTo(p[I][0], p[I][1]) : ctx.moveTo(p[I][0], p[I][1]))); line(ctx, TINK, 15 * k); line(ctx, RAIL, 9.4 * k); line(ctx, mix(RAIL, '#FFE9C0', 0.4), 2.6 * k);
    if (on(0.13)) { const p = sec(0.13), z = p.A[2], pu = Math.sin(t * 8), g = Q(p.x, c0 - p.w * 0.42, 22), w = Q(p.x - 34, c0 - p.w - 16, 0); ctx.beginPath(); ctx.moveTo(g[0] + 6 * z, g[1] - (118 + 8 * pu) * z); ctx.lineTo(w[0], w[1]); line(ctx, TINK, 9 * z); line(ctx, POLE, 5 * z); shadeBack(ctx, g[0], g[1], z * 1.62, -0.14 - 0.1 * pu, 1); }
    if (on(0) && lo <= 0) {   // her stern board, broad and bellied, the coins of the dead nailed on it, and the wake
      const p = sec(0), z = p.A[2], l = Q(p.x, c0 - p.w * 0.66, 0), r = Q(p.x, c0 + p.w * 0.66, 0), m = [(p.A[0] + p.B[0]) / 2, (p.A[1] + p.B[1]) / 2], dy = l[1] - p.A[1], at = (v, w) => { const X0 = lerp(lerp(p.A[0], l[0], w), lerp(p.B[0], r[0], w), v), Y0 = lerp(lerp(p.A[1], l[1], w), lerp(p.B[1], r[1], w), v); return [X0, Y0 - dy * 0.2 * (1 - w) * Math.sin(v * PI) + dy * 0.12 * w * Math.sin(v * PI)]; };
      ctx.beginPath(); for (let i = 0; i <= 10; i++) { const q = at(i / 10, 0); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.quadraticCurveTo(p.B[0] + 5 * z, lerp(p.B[1], r[1], 0.6), r[0], r[1]); for (let i = 10; i >= 0; i--) { const q = at(i / 10, 1); ctx.lineTo(q[0], q[1]); } ctx.quadraticCurveTo(p.A[0] - 5 * z, lerp(p.A[1], l[1], 0.6), p.A[0], p.A[1]); ctx.closePath(); inked(ctx, mix(WOOD, '#C9A878', 0.12), lw * 1.2);
      ctx.beginPath(); for (const w of [0.42, 0.72]) for (let i = 0; i <= 10; i++) { const q = at(0.02 + 0.96 * i / 10, w); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } line(ctx, dk(WOOD, 0.45), lw * 0.5);
      ctx.beginPath(); for (let i = 0; i <= 10; i++) { const q = at(i / 10, 0); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } line(ctx, TINK, 15 * z); line(ctx, RAIL, 9.4 * z); for (const v of [0.14, 0.32, 0.5, 0.68, 0.86]) { const q = at(v, 0.24); ctx.beginPath(); ctx.arc(q[0], q[1], 6.4 * z, 0, TAU); inked(ctx, GOLD, 4 * z); }
      const F = []; for (let i = 0; i <= 8; i++) { const q = at(i / 8, 1); F.push([q[0], q[1] + 2 * z, (7 + 6 * hash(i * 5)) * z]); } froth(ctx, (c) => c, F, t * 1.8); void m;
      ctx.beginPath(); for (const sd of [-1, 1]) for (const g of [0, 1]) { const x0 = p.x - 14 - 30 * g, a0 = Q(x0, c0 + sd * p.w * (0.62 - 0.3 * g)), a1 = Q(Math.max(zc + 40, x0 - 150), c0 + sd * p.w * (1.05 - 0.4 * g)), a2 = Q(Math.max(zc + 40, x0 - 75), c0 + sd * p.w * (0.72 - 0.3 * g)); ctx.moveTo(a0[0], a0[1]); ctx.quadraticCurveTo(a2[0], a2[1], a1[0], a1[1]); } line(ctx, FOAM, 4 * z);
    }
    ctx.restore();
  }
  /** One of the dead from behind: a hood, round shoulders, rags; pale light along the edge. st: standing (longer, arms at the pole). */
  function shadeBack(ctx, x, y, z, lean, st) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(lean); ctx.scale(z, z); const h = st ? 62 : 40; if (st) { ctx.beginPath(); ctx.moveTo(8, -h * 0.66); ctx.quadraticCurveTo(20, -h * 0.74, 6, -h - 8); ctx.moveTo(-8, -h * 0.66); ctx.quadraticCurveTo(-15, -h * 0.5, -10, -h * 0.4); ctx.lineCap = 'round'; line(ctx, TINK, 8); line(ctx, '#3E6E78', 5); }
    const nk = h - 12, sh = h - 19; ctx.beginPath(); ctx.moveTo(1, -h - 9); ctx.quadraticCurveTo(10.5, -h - 7, 9.6, -nk - 5); ctx.quadraticCurveTo(9.4, -nk, 7.4, -nk + 1); ctx.quadraticCurveTo(17, -sh - 5, 17, -sh * 0.45); ctx.lineTo(19, 0); ctx.lineTo(12, -4); ctx.lineTo(6, 2); ctx.lineTo(-1, -4); ctx.lineTo(-8, 2); ctx.lineTo(-13, -4); ctx.lineTo(-19, 0); ctx.lineTo(-17, -sh * 0.45); ctx.quadraticCurveTo(-17, -sh - 5, -7.4, -nk + 1); ctx.quadraticCurveTo(-9.4, -nk, -9.6, -nk - 5); ctx.quadraticCurveTo(-10, -h - 6, 1, -h - 9); ctx.closePath(); inked(ctx, '#2F5A66', 4.4);
    ctx.beginPath(); ctx.moveTo(-7.4, -nk + 1); ctx.quadraticCurveTo(0, -nk + 7, 7.4, -nk + 1); ctx.moveTo(-6, -sh * 0.62); ctx.lineTo(-8, -6); ctx.moveTo(5, -sh * 0.7); ctx.lineTo(7, -7); ctx.moveTo(2.4, -h - 5); ctx.lineTo(3, -nk - 5); line(ctx, '#1E3F4A', 2); ctx.beginPath(); ctx.moveTo(-14.6, -sh * 0.4); ctx.quadraticCurveTo(-14.6, -sh * 0.98, -7.6, -nk + 3.4); ctx.moveTo(-7.4, -nk - 4); ctx.quadraticCurveTo(-7.6, -h - 4, -0.6, -h - 6.4); line(ctx, '#9FE8E0', 2); ctx.restore();
  }
  /** For the pictures of the weapons (art_weapons.js). */
  K.CH = { stillPole, lantern, coinFace, coinAt, curls, spray, froth, crown, pool, inked, line, charonHand, slungPole, WATER, WATER_L, WATER_D, FOAM, LAMP, LAMP_L, POLE, GOLD, farSide, nearSide, bowWater };
  void SDM; void RVFX; void NONE;
})(window.G);

/* ======================================================================== art_weapons ======================================================================== */
/* ART (package 6), Underworld: the pictures of the six new weapons, their icons, the icons of the three ultimates and traits, and what plays round Sisyphus, Charon and Persephone when Summon shows them.
 * Sisyphus: Loyal Stone (King of the Hill), The Boulder. Charon: Ferry Pole (Golden Obol), Styx Swell. Persephone: Bloom Bolts (Eternal Spring), Thorn Bed. What a seed opens into (bloom_flower) lies in art_kit.js, the glint of the coin and the ultimates with the figures.
 * Uses K.stoneBall / K.stoneBaked (art_sisyphus.js) and K.CH (art_charon.js: water, pole, lantern, coin); each has a plain stand-in here, so the file also runs alone. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;
  const X = G.ART && G.ART.FXKIT, K = G.ART && G.ART.KIT; if (!X || !K) return;
  const { num, clamp, clamp01, lerp, eOut, rnd, TAU, PI } = X, INK = X.INK || '#1A1020', CH = K.CH || {}, WATER = CH.WATER || '#2E6E78', WATER_L = CH.WATER_L || '#4E9CA2', WATER_D = CH.WATER_D || '#1F4E58', FOAM = CH.FOAM || '#D3EFEA', POLE = CH.POLE || '#8C6A42', GOLD = '#FFC83D';
  const PINK = ['#F28AB0', '#C9547F', '#FBC3D6'], GILT = ['#FFC93F', '#D08A1C', '#FFEBA0'], LEAF = ['#5E9A4A', '#3A6A30', '#9CCB7A'], TWIG = '#A67C52';
  const seg = (v, a, b) => clamp01((v - a) / (b - a)), fr = (v) => v - Math.floor(v), backOut = (u) => { u = clamp01(u) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
  const inked = (g, col, w) => { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w; g.stroke(); if (col) { g.fillStyle = col; g.fill(); } }, line = (g, col, w) => { g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const clear = (fn) => (K.withToon ? K.withToon('n', 2.4, fn) : fn());

  /* ============================================================ things */
  /** The stone: his own when he is there. */
  const ball = (g, x, y, r, roll, o) => {
    if (K.stoneBall) { K.stoneBall(g, x, y, r, roll, o); return; } g.beginPath(); g.arc(x, y, r, 0, TAU); inked(g, '#E6DEC6', 5); g.beginPath(); g.arc(x + Math.cos(roll) * r * 0.4, y + Math.sin(roll) * r * 0.4, r * 0.3, 0, TAU); g.fillStyle = '#7E9A5A'; g.fill();
  };
  const baked = (g, x, y, r, roll, lw) => { if (K.stoneBaked) clear(() => { K.stoneBaked(g, x, y, r, roll, { lw, yaw: 0.35 }); }); else ball(g, x, y, r, roll); };
  const puffs = (ctx, x, y, r, T, n, col, sd) => { const px = K.pxScale ? K.pxScale(ctx) : 1; for (let i = 0; i < n; i++) { const u = fr(T * 2.3 + i / n + sd); X.puffLive(ctx, x + (i - (n - 1) / 2) * r * 0.95 * (0.75 + 0.5 * u), y + 3 * u - r * 0.1, r * (0.34 + 0.14 * rnd(sd * 9, i)), i + sd, u, col, px); } };
  /** One petal, out along +x. */
  const petal = (g, len, w) => { g.moveTo(0, 0); g.bezierCurveTo(len * 0.25, -w, len * 0.85, -w * 1.05, len, -w * 0.16); g.quadraticCurveTo(len * 0.9, 0, len, w * 0.16); g.bezierCurveTo(len * 0.85, w * 1.05, len * 0.25, w, 0, 0); g.closePath(); };
  /** A flower seen from the front: five petals; two of them bare twigs (half the year) unless it is the golden one. */
  function bloom(g, x, y, r, a, C, gold, lw, open) {
    open = open == null ? 1 : open; g.save(); g.translate(x, y); g.scale(1, 0.94);
    for (const i of [1, 3, 0, 2, 4]) {
      g.save(); g.rotate(a + i / 5 * TAU); const L = r * (0.45 + 0.55 * open);
      if ((i === 1 || i === 3) && !gold) { const tw = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.96, 0); g.moveTo(L * 0.44, 0); g.lineTo(L * 0.8, -L * 0.27); g.moveTo(L * 0.6, 0); g.lineTo(L * 0.88, L * 0.22); }; tw(); line(g, INK, lw * 2.2); tw(); line(g, TWIG, lw * 1.1); }
      else { const w = L * (0.2 + 0.28 * open); g.beginPath(); petal(g, L, w); inked(g, C[0], lw * 1.7); g.beginPath(); g.moveTo(L * 0.1, 0); g.quadraticCurveTo(L * 0.6, w * 0.95, L * 0.98, w * 0.12); g.quadraticCurveTo(L * 0.6, w * 0.4, L * 0.1, 0); g.fillStyle = C[1]; g.fill(); g.beginPath(); g.ellipse(L * 0.62, -w * 0.34, L * 0.2, w * 0.22, 0, 0, TAU); g.fillStyle = C[2]; g.fill(); }
      g.restore();
    }
    g.beginPath(); g.arc(0, 0, r * 0.27, 0, TAU); inked(g, gold ? '#FFF6D0' : '#FFD23F', lw * 1.7); g.restore();
  }
  const leaf = (g, x, y, a, L, k) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); petal(g, L, L * 0.34); inked(g, LEAF[0], k * 1.7); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, L * 0.36, L, 0); g.lineTo(0, 0); g.fillStyle = LEAF[1]; g.fill(); g.restore(); };
  /** A shoot of thorns: it goes up along a bow, k 0..1 how much of it is out of the road. dead: brown and hanging. col: the flower at its end. */
  function cane(g, o) {
    const n = 14, L = o.len * o.k, P = []; let x = o.x || 0, y = 0, a = o.a0; if (L < 1.5) return; for (let i = 0; i <= n; i++) { P.push([x, y, a]); a += o.bow / n * (0.4 + 1.2 * i / n) + (o.dead || 0) * (i / n) * 0.13 * Math.sign(o.bow); x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; }
    const W = (i) => o.w * (1 - 0.72 * i / n) * (0.55 + 0.45 * o.k), sk = o.dead ? mix(o.dead) : LEAF[0], path = () => { g.beginPath(); for (let i = 0; i <= n; i++) { const p = P[i], w = W(i); g[i ? 'lineTo' : 'moveTo'](p[0] + Math.sin(p[2]) * w, p[1] - Math.cos(p[2]) * w); } for (let i = n; i >= 0; i--) { const p = P[i], w = W(i); g.lineTo(p[0] - Math.sin(p[2]) * w, p[1] + Math.cos(p[2]) * w); } g.closePath(); };
    const T = [], out = clamp01((o.k - 0.55) / 0.45) * (o.th == null ? 1 : o.th); if (out > 0) for (let i = 2; i < n; i += 2) { const p = P[i], s = (i / 2) % 2 ? 1 : -1, b = p[2] + s * (1.25 - 0.25 * o.snap), l = o.w * 2.7 * out * (1 - 0.3 * i / n), w = W(i); const bx = p[0] - Math.sin(p[2]) * -s * w * 0.2, by = p[1] + Math.cos(p[2]) * -s * w * 0.2; T.push([bx + Math.cos(p[2]) * o.w * 0.62, by + Math.sin(p[2]) * o.w * 0.62, bx + Math.cos(b) * l, by + Math.sin(b) * l, bx - Math.cos(p[2]) * o.w * 0.62, by - Math.sin(p[2]) * o.w * 0.62]); }
    if (T.length) { g.beginPath(); for (const t of T) { g.moveTo(t[0], t[1]); g.lineTo(t[2], t[3]); g.lineTo(t[4], t[5]); g.closePath(); } inked(g, o.dead ? '#8C7358' : '#F3E3C0', 3); }
    path(); inked(g, sk, 3.2); g.beginPath(); for (let i = 1; i < n; i++) { const p = P[i], w = W(i) * 0.36; g[i > 1 ? 'lineTo' : 'moveTo'](p[0] + Math.sin(p[2]) * w, p[1] - Math.cos(p[2]) * w); } line(g, o.dead ? '#A88F70' : LEAF[2], Math.max(0.9, o.w * 0.34));
    const e = P[n]; if (o.leaf && o.k > 0.4 && !o.dead) { const m = P[5]; leaf(g, m[0], m[1], m[2] - 1.2, 11 * clamp01((o.k - 0.4) / 0.4), 1.2); }
    if (o.col && o.k > 0.3) { if (o.dead) { if (o.dead < 0.5) bloom(g, e[0], e[1], o.fr * 0.75, 0.4, ['#B98A7A', '#8C6458', '#CDA898'], false, 1.1, 0.25); } else bloom(g, e[0], e[1], o.fr * (0.5 + 0.5 * o.k), 0.3 + o.bow, o.col, false, 1.15, clamp01((o.k - 0.35) / 0.4) * (1 - 0.3 * o.snap)); }
  }
  const mix = (d) => (d < 0.4 ? '#7C8A4C' : '#806A4C');
  /** A coin: Charon's own (owl on one side, head on the other), or a plain one. */
  const coin = (g, x, y, r, turn) => { if (CH.coinAt) clear(() => CH.coinAt(g, x, y, r, turn, 0.2)); else { const w = Math.max(0.16, Math.abs(Math.cos(turn))); g.beginPath(); g.ellipse(x, y, r * w, r, 0.2, 0, TAU); inked(g, GOLD, 3); g.beginPath(); g.ellipse(x, y, r * w * 0.62, r * 0.62, 0.2, 0, TAU); line(g, '#B87E12', r * 0.12); } };
  /** The pole lying from (x0, y0) to its iron shoe (x1, y1), w0 and w1 half as thick as it is there. */
  function pole(g, x0, y0, x1, y1, w0, w1, lw, shoe) {
    const a = Math.atan2(y1 - y0, x1 - x0), L = Math.hypot(x1 - x0, y1 - y0), h = Math.min(L * 0.4, w1 * 6.4), w = lerp(w1, w0, h / Math.max(1, L)); g.save(); g.translate(x0, y0); g.rotate(a); g.beginPath(); g.moveTo(0, -w0); g.lineTo(L - h * 0.8, -w); g.lineTo(L - h * 0.8, w); g.lineTo(0, w0); g.closePath(); inked(g, POLE, lw * 2);
    g.beginPath(); g.moveTo(w0, -w0 * 0.34); g.lineTo(L - h, -w * 0.34); line(g, '#BA9A6E', w0 * 0.42); g.beginPath(); for (let i = 1; i < 6; i++) { const u = i / 6.2, q = L * u, z = lerp(w0, w, u); g.moveTo(q, z * 0.1); g.lineTo(q + z * 1.5, z * 0.34); } line(g, '#5E4528', w0 * 0.26);
    g.beginPath(); g.moveTo(L, 0); g.lineTo(L - h, -w * 1.9); g.lineTo(L - h * 0.86, 0); g.lineTo(L - h, w * 1.9); g.closePath(); inked(g, shoe || '#9A98A8', lw * 2); g.beginPath(); g.moveTo(L - w * 0.6, 0); g.lineTo(L - h * 0.92, -w * 1.2); g.lineTo(L - h * 0.8, 0); g.closePath(); g.fillStyle = shoe ? '#FFEBA0' : '#D6D4E0'; g.fill();
    if (h > 5) { g.beginPath(); for (const q of [1.08, 1.24]) { g.moveTo(L - h * q, -w); g.lineTo(L - h * q + w * 0.4, w); } line(g, INK, lw * 2.1); line(g, '#D9C49A', lw * 1.1); } g.restore();
  }

  /* ============================================================ the shots */
  /** Loyal Stone: turns over and over, the wind it makes curls round it; the King of the Hill wears a hoop of gold and grows with every hit (s.scale). */
  X.PJ.loyal_stone = (ctx, x, y, ang, s) => {
    const T = num(s.t, 0), k = num(s.scale, 1), r = 12.5 * k, a = num(s.angle, T * 13), dir = num(s.vx, 1) < 0 ? -1 : 1, q = X.warpOn ? 1 : 1; void q;
    ctx.save(); ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 2; i++) { const b = -a * dir * 0.8 + i * PI + 0.6, R = r + 4.4 * k; ctx.moveTo(x + Math.cos(b) * R, y + Math.sin(b) * R); ctx.arc(x, y, R, b, b + 1.05); } line(ctx, INK, 4.2 * k); line(ctx, s.evolved ? '#FFE28A' : '#F7F2E2', 2 * k);
    ball(ctx, x, y, r, dir * a * 0.9, { yaw: 0.4, w: 13, lw: 2.4 });
    if (s.evolved) { const c = Math.cos(a * 0.9), h = Math.abs(c) * r * 0.92, up = c < 0 ? -1 : 1, hoop = () => { ctx.beginPath(); ctx.ellipse(x, y, r * 0.99, Math.max(0.6, h), 0.42, up > 0 ? 0 : PI, up > 0 ? PI : TAU); }; hoop(); line(ctx, INK, 5.2 * k); hoop(); line(ctx, GOLD, 3 * k); hoop(); ctx.save(); ctx.translate(-0.4 * k, -0.7 * k); line(ctx, '#FFF0B0', 0.9 * k); ctx.restore(); }
    ctx.restore();
  };
  X.PJ.hill_king = X.PJ.loyal_stone; X.RIB.loyal_stone = X.RIB.hill_king = 1;

  /** The seed: a drop with a round head, its stripes run round it as it turns, two small leaves at the tail beat. */
  const seedFly = (g, P, f) => {
    const w = f / 4 * TAU; for (const sd of [-1, 1]) { g.save(); g.translate(-8, sd * 0.8); g.rotate(PI - sd * (0.42 + 0.34 * Math.sin(w + (sd > 0 ? 0 : 2)))); g.beginPath(); petal(g, 9.4, 2.7); inked(g, sd < 0 ? P.cD : P.c, 2.6); g.restore(); }
    const body = () => { g.beginPath(); g.moveTo(-9.6, 0); g.bezierCurveTo(-5, -1.4, -2.4, -5.8, 3.4, -5.6); g.bezierCurveTo(8.2, -5.4, 11, -2.6, 11, 0); g.bezierCurveTo(11, 2.6, 8.2, 5.4, 3.4, 5.6); g.bezierCurveTo(-2.4, 5.8, -5, 1.4, -9.6, 0); g.closePath(); }; body(); inked(g, P.a, 3); g.save(); body(); g.clip(); g.fillStyle = P.aD; g.beginPath(); g.ellipse(2, 5.6, 11, 3.6, 0, 0, TAU); g.fill();
    g.beginPath(); for (let i = 0; i < 3; i++) { const v = Math.sin(w + i * TAU / 3), c = Math.cos(w + i * TAU / 3); if (c < -0.1) continue; g.moveTo(-8, 0); g.quadraticCurveTo(1, v * 7.4, 10, v * 1.6); } g.strokeStyle = P.b; g.lineWidth = 1.5; g.stroke(); g.fillStyle = P.aL; g.beginPath(); g.ellipse(4.6, -2.7, 3, 1.25, 0.1, 0, TAU); g.fill(); g.restore();
  };
  X.def('u_seed', 40, 22, 21, 11, 4, seedFly, X.pal(PINK, ['#7A2C52', '#5A1C3A', '#C9547F'], [LEAF[0], LEAF[1], LEAF[2]]), { fit: 26 }); X.def('u_seedgold', 40, 22, 21, 11, 4, seedFly, X.pal(GILT, ['#8A5A1E', '#6A4210', '#D08A1C'], [LEAF[0], LEAF[1], LEAF[2]]), { fit: 26 });
  { const a = X.flyer('u_seed', 4, 18, { turn: 1 }), b = X.flyer('u_seedgold', 4, 18, { turn: 1 }); 
    /** A seed is flung off the flower at her side and swings in over the road onto its way: at first big, with a sliver of leaf green behind it. */
    X.PJ.bloom_seed = (ctx, x, y, ang, s, sub, H) => {
      const T = num(s.t, 0), u = !s.hostile && !s.air ? clamp01(T / 0.28) : 1, dr = s.evolved ? b : a; if (u >= 1) { dr(ctx, x, y, ang, s, sub, H); return; }
      const off = (q) => [24 * Math.pow(1 - q, 1.5) + 9 * Math.sin(q * PI), 6 * Math.pow(1 - q, 1.6) - 16 * Math.sin(q * PI)], o = off(u), w = off(Math.max(0, u - 0.35)), bx = x + w[0] + 2, by = y + w[1] + 32 * Math.min(u / 0.35, 1), ex = x + o[0], ey = y + o[1] + 6, L = Math.hypot(ex - bx, ey - by) || 1, nx = -(ey - by) / L * 3.6, ny = (ex - bx) / L * 3.6, k = 1.12 - 0.12 * u;
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.quadraticCurveTo((bx + ex) / 2 + nx + 3, (by + ey) / 2 + ny, ex + nx, ey + ny); ctx.lineTo(ex - nx, ey - ny); ctx.quadraticCurveTo((bx + ex) / 2 - nx + 3, (by + ey) / 2 - ny, bx, by); ctx.closePath(); line(ctx, INK, 2.6); ctx.fillStyle = s.evolved ? '#FFE28A' : '#CFE99A'; ctx.fill();
      ctx.save(); ctx.translate(ex, ey); ctx.scale(k, k); dr(ctx, 0, 0, Math.atan2(ey - by, ex - bx), s, sub, H); ctx.restore();
    };
    X.PJ.bloom_bolts = X.PJ.eternal_spring = X.PJ.bloom_seed; }

  /** Ferry Pole: one long poke. The pole runs out of his hand to the point and back, a slim light goes with it; where it lands, water jumps off the shoe. The heavy poke of the Golden Obol: a shoe of gold. */
  X.PJ.ferry_pole = (ctx, x, y, ang, s) => {
    const L = s.lp, life = num(s.life, -1), mx = num(s.maxLife, num(s.life0, -1)), p = typeof s.t01 === 'number' ? clamp01(s.t01) : mx > 0 && life >= 0 ? clamp01(1 - life / mx) : clamp01(num(s.t, 0) / 0.22), heavy = !!s.heavy; if (!L || !L[1]) return;
    const shade = s.cRef && s.cRef.world && s.cRef.world.isShade, P = L[1], H = L[0], hw = Math.max(1, num(s.hw, 14)), kT = clamp(Math.hypot(L[3][0] - L[2][0], L[3][1] - L[2][1]) / (hw * 2), 0.15, 1.2), go = X.eOut3(clamp01(p * 3.4)) * (1 - X.eIn2 ? 1 : 1), home = seg(p, 0.5, 0.9), f0 = go * (1 - home * home), f = f0 * kT / ((1 - f0) + f0 * kT), bt = 22, dx = P[0] - H[0], dy = P[1] - H[1], full = Math.hypot(dx, dy) || 1, ux = dx / full, uy = dy / full, len = Math.max(20, full * f), Q = [H[0] + ux * len, H[1] + uy * len], kt = lerp(1, kT, f);
    // he runs and has a live arm: the one pole he has is in it (heroPole) and goes to this point; here only the water that jumps off the shoe
    const SP = G.ART.stabPoint, now = num(s.now, num(X.now, 0)), held = SP && !shade && Math.abs(now - SP.run) < 0.09 && ctx.getTransform; if (held) { const m = ctx.getTransform(); SP.x = m.a * P[0] + m.c * P[1] + m.e; SP.y = m.b * P[0] + m.d * P[1] + m.f; SP.k = kT; SP.at = now; SP.heavy = heavy; SP.gold = !!s.evolved; }
    ctx.save(); if (!held && L[5]) { ctx.beginPath(); ctx.moveTo(L[5][0], L[5][1]); ctx.lineTo(H[0], H[1]); line(ctx, INK, 12); line(ctx, '#B98F70', 7.6); }
    if (!held && p < 0.5) { const u = p / 0.5, q = lerp(0.12, 0.72, u), w = (heavy ? 15 : 10) * (1 - u * 0.7) * (0.6 + 0.4 * kt), a = [H[0] + ux * len * q, H[1] + uy * len * q], m = [H[0] + ux * len * lerp(q, 1, 0.62), H[1] + uy * len * lerp(q, 1, 0.62)], e = [Q[0] + ux * 5, Q[1] + uy * 5]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0] - uy * w, m[1] + ux * w, e[0], e[1]); ctx.quadraticCurveTo(m[0] + uy * w, m[1] - ux * w, a[0], a[1]); ctx.closePath(); inked(ctx, heavy ? '#FFD766' : '#BFE3E2', 3); }   // the light of the poke
    if (!held) pole(ctx, H[0] - ux * bt, H[1] - uy * bt, Q[0], Q[1], 2.7, Math.max(1.1, 2.5 * kt), 1.6, heavy || s.evolved ? GOLD : null);
    const e = seg(p, 0.2, 0.85); if (e > 0 && e < 1 && X.dropP) { const k = Math.max(0.6, kT) * (heavy ? 1.35 : 1); ctx.beginPath(); for (let i = 0; i < 6; i++) { const b = Math.atan2(uy, ux) + (i - 2.5) * 0.62, v = 17 + 9 * rnd(3, i), X0 = P[0] + Math.cos(b) * v * e * k * 1.5, Y0 = P[1] + Math.sin(b) * v * e * k * 1.5 + 26 * e * e * k; X.dropP(ctx, X0, Y0, (2.4 - 1.5 * e) * k, Math.atan2(Math.sin(b) * v * 1.5 + 52 * e, Math.cos(b) * v * 1.5)); } inked(ctx, heavy ? '#FFE28A' : FOAM, 2.4); }
    ctx.restore();
  };
  X.PJ.golden_obol = X.PJ.ferry_pole; X.RIB.ferry_pole = X.RIB.golden_obol = 0;

  /* The blows of a duel in which no shot flies (ATTACK against a boss): his own weapon goes to the boss and leaves its own mark on him, in place of the general arc. FXKIT.BLOWS, core.js (blowShow) and the Ocean's art_weapons say how.
   * s.bLead seconds of lunge before it, s.bLast the last blow, s.bHit 1 a hit, 2 it rings off a shield; s.sx, s.sy, s.sk the place on him. */
  { const PLACE = (s, up) => { const H = X.at3(s, s.hx, s.hy, up + num(s.hz, 0)); return [H, [num(s.sx, H[0]), num(s.sy, H[1] - 90), Math.max(0.2, num(s.sk, H[2]))]]; }, ring = (g, T, u, r0, r1, col, w) => { if (u <= 0 || u >= 1) return; const p = () => { g.beginPath(); g.arc(T[0], T[1], lerp(r0, r1, eOut(u)) * T[2], 0, TAU); }; p(); line(g, INK, (w * (1 - u) + 1.4) * 1.9 * T[2]); p(); line(g, col, (w * (1 - u) + 0.3) * T[2]); };
    const drops = (g, T, u, n, R, r, col) => { if (u <= 0 || u >= 1) return; g.beginPath(); for (let i = 0; i < n; i++) { const a = -PI / 2 + (i / (n - 1) - 0.5) * 4.4, d = R * (0.65 + 0.5 * rnd(3, i)) * eOut(u) * T[2]; X.dropP(g, T[0] + Math.cos(a) * d, T[1] + Math.sin(a) * d + 44 * u * u * T[2], r * (1 - 0.6 * u) * T[2], a + 0.5 * u); } inked(g, col, 2.6 * T[2]); };
    const chips = (g, T, u, n, R, r, col) => { if (u <= 0 || u >= 1) return; g.beginPath(); for (let i = 0; i < n; i++) { const a = -PI / 2 + (i / (n - 1) - 0.5) * 4.2, d = R * (0.6 + 0.6 * rnd(7, i)) * eOut(u) * T[2], x = T[0] + Math.cos(a) * d, y = T[1] + Math.sin(a) * d + 46 * u * u * T[2], z = r * (0.7 + 0.6 * rnd(9, i)) * (1 - 0.6 * u) * T[2], w = i + u * 7; for (let j = 0; j < 4; j++) g[j ? 'lineTo' : 'moveTo'](x + Math.cos(w + j * 1.5) * z, y + Math.sin(w + j * 1.5) * z); g.closePath(); } inked(g, col, 2.6 * T[2]); };
    const clank = (g, T, u) => { if (u <= 0 || u >= 1) return; g.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + 0.3, r0 = (13 + 20 * u) * T[2], r1 = r0 + 13 * (1 - u) * T[2]; g.moveTo(T[0] + Math.cos(a) * r0, T[1] + Math.sin(a) * r0); g.lineTo(T[0] + Math.cos(a) * r1, T[1] + Math.sin(a) * r1); } line(g, INK, 5.6 * T[2] * (1 - u) + 1); line(g, '#FFFFFF', 3 * T[2] * (1 - u)); };
    /** Charon: the pole out of his hand into the boss (heroPole draws it, this says where), dark water of the Styx jumps off the shoe; at the last blow a crown of it and the gold of a coin. */
    X.WFX.blow_pole = (ctx, s) => {
      const h = s.age - num(s.bLead, 0); if (h < 0) return; const [H, T0] = PLACE(s, 50), last = !!s.bLast, sd = last ? 0 : num(s.bI, 0) % 2 ? 1 : -1, k = T0[2], T = [T0[0] + sd * 15 * k, T0[1] + (last ? 0 : 5) * k, k], SP = G.ART.stabPoint, hit = num(s.bHit, 0), end = last ? 0.42 : 0.3; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
      if (SP && ctx.getTransform) { const m = ctx.getTransform(); SP.x = m.a * T[0] + m.c * T[1] + m.e; SP.y = m.b * T[0] + m.d * T[1] + m.f; SP.k = clamp(k / H[2] * 1.15, 0.3, 1); SP.at = num(s.now, 0); SP.heavy = last; SP.gold = /obol/.test(s.bW || ''); }
      if (hit === 2) clank(ctx, T, seg(h, 0, 0.18)); else if (hit) { const u = seg(h, 0, end), q = last ? 1.35 : 1, v = seg(u, 0.42, 1); ctx.beginPath(); if (v <= 0) { for (let j = 0; j <= 16; j++) { const a = j / 16 * TAU, r = (15 + 25 * eOut(u)) * q * k * (j % 2 ? 0.62 : 1.02 + 0.22 * rnd(5, j)); ctx[j ? 'lineTo' : 'moveTo'](T[0] + Math.cos(a) * r, T[1] + Math.sin(a) * r * 0.86); } ctx.closePath(); inked(ctx, WATER_L, 3.4 * k); ctx.beginPath(); ctx.ellipse(T[0], T[1], (8 + 15 * eOut(u)) * q * k, (7 + 12 * eOut(u)) * q * k, 0, 0, TAU); ctx.fillStyle = FOAM; ctx.fill(); } else { for (let j = 0; j < 8; j++) { const a = j / 8 * TAU, r = (15 + 25 * eOut(u)) * q * k * (0.96 + 0.5 * v + 0.2 * rnd(5, j * 2)); X.dropP(ctx, T[0] + Math.cos(a) * r, T[1] + Math.sin(a) * r * 0.86 + 24 * v * v * k, 7 * (1 - v) * q * k, a); } inked(ctx, WATER_L, 3.2 * k * (1 - 0.6 * v)); } if (last) ring(ctx, T, seg(h, 0, 0.3), 20, 56, GOLD, 5); drops(ctx, T, seg(h, 0, end), last ? 11 : 8, last ? 72 : 52, 5, FOAM); }
      ctx.restore();
    };
    /** Sisyphus: he throws the stone with all he has; it strikes, chips fly, it springs off and comes back to him, as ever. */
    X.WFX.blow_stone = (ctx, s) => {
      const h = s.age - num(s.bLead, 0); if (h < 0) return; const [H, T] = PLACE(s, 56), k = T[2], hit = num(s.bHit, 0), end = 0.44, back = seg(h, 0.1, end), e = back * back * (3 - 2 * back), x = lerp(T[0], H[0] + 15 * H[2], e), y = lerp(T[1], H[1] + 4 * H[2], e) - 52 * k * Math.sin(back * PI), r = lerp(27 * k, 11 * H[2], e), jolt = h < 0.1 ? 1 - h / 0.1 : 0; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
      if (h < 0.11) { const u = h / 0.11, x0 = lerp(H[0] + 16 * H[2], T[0], u * 0.9), y0 = lerp(H[1] - 16 * H[2], T[1], u * 0.9), a = Math.atan2(T[1] - y0, T[0] - x0), nx = -Math.sin(a) * 24 * k, ny = Math.cos(a) * 24 * k; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(T[0] + nx, T[1] + ny); ctx.lineTo(T[0] - nx, T[1] - ny); ctx.closePath(); inked(ctx, '#F7EBC4', 3); }
      if (hit === 1) { const u = seg(h, 0, 0.26); ctx.save(); ctx.globalAlpha *= 1 - u * u * u; ctx.beginPath(); for (let i = 0; i < 7; i++) { const b = i / 7 * TAU + 0.2, l = (44 + 20 * rnd(4, i)) * k * eOut(clamp01(u * 2.4)), m = b + (i % 2 ? 0.28 : -0.28); ctx.moveTo(T[0] + Math.cos(b) * 12 * k, T[1] + Math.sin(b) * 12 * k); ctx.lineTo(T[0] + Math.cos(m) * l * 0.55, T[1] + Math.sin(m) * l * 0.55); ctx.lineTo(T[0] + Math.cos(b) * l, T[1] + Math.sin(b) * l); } line(ctx, INK, 7 * k); line(ctx, '#F2C14E', 3.2 * k); ctx.restore(); const px = K.pxScale ? K.pxScale(ctx) : 1; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + 0.4, d = (22 + 30 * eOut(u)) * k; X.puffLive(ctx, T[0] + Math.cos(a) * d * 1.15, T[1] + Math.sin(a) * d * 0.8 - 8 * u * k, (9 + 3 * (j % 2)) * k, j, 0.15 + 0.85 * u, 'dust', px); } chips(ctx, T, seg(h, 0, 0.32), 12, 84, 7, '#D8CDB0'); } else if (hit === 2) clank(ctx, T, seg(h, 0, 0.2));
      ctx.translate(x, y); ctx.scale(1 + 0.12 * jolt, 1 - 0.12 * jolt); ball(ctx, 0, 0, r, -h * (s.reduced ? 3 : 15), { yaw: 0.4, w: 13, lw: 2.8 }); ctx.restore();
    };
    /** Persephone: a bramble runs out of her staff to the boss and a great flower springs open on him; its petals fly. */
    X.WFX.blow_bloom = (ctx, s) => {
      const h = s.age - num(s.bLead, 0); if (h < 0) return; const [H, T] = PLACE(s, 62), k = T[2], gold = /eternal/.test(s.bW || ''), hit = num(s.bHit, 0), end = 0.44, home = seg(h, 0.24, end), S = [H[0] + 30 * H[2], H[1] - 4 * H[2]], n = 14, P = [], out = 1 - home * home; ctx.save(); ctx.lineJoin = ctx.lineCap = 'round';
      for (const q of [0, 1]) { const L = []; for (let i = 0; i <= n; i++) { const u = i / n * out, w = Math.sin(u * PI) * (q ? -10 : 34) + 5 * Math.sin(u * 9 + q * 3 - h * 14) * Math.sin(u * PI); L.push([lerp(S[0], T[0], u) + w * k, lerp(S[1], T[1], u) + (q ? -12 : 6) * Math.sin(u * PI) * k, lerp(H[2], k, u)]); } P.push(L); }
      for (const L of P) { ctx.beginPath(); for (let i = 1; i < n; i++) { const a = Math.atan2(L[i + 1][1] - L[i - 1][1], L[i + 1][0] - L[i - 1][0]) + (i % 2 ? 1.2 : -1.2), z = L[i][2]; ctx.moveTo(L[i][0] - Math.sin(a) * 2.4 * z, L[i][1] + Math.cos(a) * 2.4 * z); ctx.lineTo(L[i][0] + Math.cos(a) * 11 * z, L[i][1] + Math.sin(a) * 11 * z); ctx.lineTo(L[i][0] + Math.sin(a) * 2.4 * z, L[i][1] - Math.cos(a) * 2.4 * z); ctx.closePath(); } inked(ctx, '#F3E3C0', 2.8 * k); const p = () => { ctx.beginPath(); L.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); }; p(); line(ctx, INK, 10.4 * k); p(); line(ctx, LEAF[0], 6.4 * k); ctx.save(); ctx.translate(-1.2 * k, -1.2 * k); p(); line(ctx, LEAF[2], 2 * k); ctx.restore(); for (const i of [4, 9]) leaf(ctx, L[i][0], L[i][1], Math.atan2(L[i + 1][1] - L[i][1], L[i + 1][0] - L[i][0]) - 1.1, 13 * L[i][2], 1.5); }
      if (hit === 2) clank(ctx, T, seg(h, 0, 0.2)); else if (hit) { const C = gold ? GILT : PINK, u = seg(h, 0, 0.3); ring(ctx, T, seg(h, 0, 0.26), 24, 60, gold ? '#FFEBA0' : '#CFE99A', 5); if (home < 1) bloom(ctx, T[0], T[1], (30 + 8 * backOut(clamp01(h / 0.12))) * k * (1 - 0.8 * home), 0.3 + h * 1.4, C, true, 2.2 * k, 0.55 + 0.45 * clamp01(h / 0.08)); for (let i = 0; i < 8; i++) { if (u >= 1) break; const a = -PI / 2 + (i / 7 - 0.5) * 4.6, d = (26 + 56 * eOut(u) * (0.7 + 0.5 * rnd(6, i))) * k; ctx.save(); ctx.translate(T[0] + Math.cos(a) * d, T[1] + Math.sin(a) * d + 34 * u * u * k); ctx.rotate(a + u * 5); ctx.beginPath(); petal(ctx, 15 * k * (1 - 0.6 * u), 5 * k * (1 - 0.6 * u)); inked(ctx, i % 2 ? C[0] : C[2], 2.6 * k); ctx.restore(); } }
      ctx.restore();
    };
    Object.assign(X.UP_FX, { blow_pole: 1, blow_stone: 1, blow_bloom: 1 });
    Object.assign(X.BLOWS || (X.BLOWS = {}), { charon: { fx: 'blow_pole', w: 'ferry_pole', last: 'ferry_pole', h: 80, skip: 0.02 }, sisyphus: { fx: 'blow_stone', w: 'loyal_stone', last: 'loyal_stone', h: 86, keep: false, ring: '#E6DEC6' }, persephone: { fx: 'blow_bloom', w: 'bloom_bolts', last: 'bloom_bolts', h: 86 } }); }

  /** The Boulder: heaved over his shoulder it drops on the road, rolls away, stands and rocks at the far end, and rolls home. */
  X.PJ.the_boulder = (ctx, x, y, ang, s) => {
    const W = num(s.width, 80), R = W * 0.5, T = num(s.fxT, 1), up = clamp01(T / 0.15), st = num(s.stage, 0), n = num(s.t, 0), r = R * (0.62 + 0.38 * eOut(up)), rock = st === 1 ? 0.16 * Math.sin(num(s.waitT, 0) * 21) * (1 - num(s.waitT, 0) / 0.3) : 0, al = clamp01(num(s.life, 9) / 0.12), hit = T > 0.15 ? Math.max(0, 1 - (T - 0.15) / 0.2) : 0, bounce = Math.abs(Math.sin(num(s.roll, 0) * 1.5)) * R * 0.05, alt = (1 - up * up) * 40 + (hit > 0 ? Math.sin(hit * PI) * 5 : 0) + bounce, y0 = y + 4;
    if (up < 1 && T < 0.02) return; ctx.save(); ctx.globalAlpha *= al; const rolls = st !== 1 && up >= 1, away = st === 0;
    ctx.fillStyle = 'rgba(26,16,32,0.3)'; ctx.beginPath(); ctx.ellipse(x, y0, r * (0.94 - alt * 0.006), r * 0.2, 0, 0, TAU); ctx.fill();
    if (rolls && !away) puffs(ctx, x, y0 - 1, R * 0.8, n, 3, 'dust', 0.31);
    const sq = hit > 0.6 ? (hit - 0.6) * 0.3 : 0; ctx.translate(x, y0 - alt); ctx.scale(1 + sq, 1 - sq); ball(ctx, 0, -r, r, (away || st === 1 ? -1 : 1) * num(s.roll, 0) + rock + (1 - up) * 1.4, { lw: 3, w: rolls ? (away ? -11 : 11) : 0, yaw: 0.15 }); ctx.setTransform; ctx.restore();
    ctx.save(); ctx.globalAlpha *= al; if (rolls && away) puffs(ctx, x, y0 + 2, R * 0.9, n, 4, 'dust', 0.77); if (hit > 0) for (let i = 0; i < 6; i++) { const v = 1 - hit, sg = i % 2 ? 1 : -1; X.puffLive(ctx, x + sg * R * (0.6 + 0.8 * v * (0.6 + 0.4 * rnd(4, i))), y0 - 3 * i * 0.4, R * 0.24, i, v, 'dust', K.pxScale ? K.pxScale(ctx) : 1); }
    if (rolls) { ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = fr(n * 3.1 + i * 0.27), sg = i % 2 ? 1 : -1, X0 = x + sg * R * (0.86 + 0.3 * u), Y0 = y0 - 2 - R * 0.55 * Math.sin(u * PI) * (0.6 + 0.4 * rnd(6, i)), q = R * 0.075 * (1 - u * 0.5); ctx.moveTo(X0 + q, Y0 - q); ctx.lineTo(X0 + q * 0.6, Y0 + q); ctx.lineTo(X0 - q, Y0 + q * 0.5); ctx.lineTo(X0 - q * 0.6, Y0 - q); ctx.closePath(); } inked(ctx, '#CFC5A8', 2.4); }   // grit thrown up at its sides
    ctx.restore();
  };
  X.RIB.the_boulder = 0;

  /** Styx Swell: dark water stands up out of the lane in a step's time and runs up it as a breaker: a long back, a crest that leans over to the outer side, hooks, breaks and hooks again, foam fingers on it, foam at its foot, wet road behind it; at the end it falls flat. */
  X.PJ.styx_swell = (ctx, x, y, ang, s) => {
    const W = num(s.width, 70), T = num(s.fxT, 1), n = num(s.t, 0) + num(s.uid, 0) * 0.37, rise = eOut(clamp01(T / 0.15)), al = clamp01(num(s.life, 9) / 0.25), g = Math.min(rise, 0.1 + 0.9 * al), h = W / 2 * (0.72 + 0.36 * rise), H = clamp(W * 0.62, 26, 62) * g; if (g <= 0.02) return;
    const wy = num(s.wy, num(s.y, 405)), side = wy < 380 ? -1 : 1, u = fr(n * 1.9), c = Math.sin(u * PI), hook = eOut(u), lift = 1 + 0.06 * Math.sin(n * 7);
    ctx.save(); ctx.translate(x, y + 2); ctx.globalAlpha *= 0.3 + 0.7 * al; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const ga = ctx.globalAlpha;
    { const l = H * 0.62; ctx.beginPath(); ctx.moveTo(-h * 0.96, 0); ctx.quadraticCurveTo(-h * 0.98, l, -h * 0.3, l * 1.04); ctx.quadraticCurveTo(h * 0.98, l * 1.1, h * 0.96, 0); ctx.closePath(); ctx.globalAlpha = ga * 0.55; ctx.fillStyle = WATER_D; ctx.fill(); ctx.globalAlpha = ga * 0.85; ctx.beginPath(); for (let i = 0; i < 4; i++) { const v = fr(n * 2.4 + i * 0.29), X0 = h * (-0.62 + 0.42 * i), Y0 = l * (0.2 + 0.72 * v), w = h * 0.13 * Math.sin(v * PI); ctx.moveTo(X0 - w, Y0); ctx.quadraticCurveTo(X0, Y0 + 3, X0 + w, Y0); } line(ctx, WATER_L, 2.2); ctx.globalAlpha = ga; }   // the wet road behind it
    ctx.scale(side, 1); const cx = h * (0.3 + 0.1 * hook), cy = -H * lift, tx = h * (0.72 + 0.2 * hook), ty = -H * (0.86 - 0.36 * hook) * lift, ix = h * (0.42 + 0.05 * hook), iy = -H * 0.42;
    const edge = (v) => { const a = 1 - v, p = [[-h, 2], [-h * 0.5, -H * 0.12], [-h * 0.32, cy * 0.98], [cx, cy]]; return [a * a * a * p[0][0] + 3 * a * a * v * p[1][0] + 3 * a * v * v * p[2][0] + v * v * v * p[3][0], a * a * a * p[0][1] + 3 * a * a * v * p[1][1] + 3 * a * v * v * p[2][1] + v * v * v * p[3][1]]; }, over = (v) => { const a = 1 - v; return [a * a * cx + 2 * a * v * (tx + h * 0.04) + v * v * tx, a * a * cy + 2 * a * v * (cy * 1.02) + v * v * ty]; };
    const body = () => { ctx.beginPath(); ctx.moveTo(-h, 2); ctx.bezierCurveTo(-h * 0.5, -H * 0.12, -h * 0.32, cy * 0.98, cx, cy); ctx.quadraticCurveTo(tx + h * 0.04, cy * 1.02, tx, ty); ctx.quadraticCurveTo(ix + h * 0.12, cy * 0.82, ix, iy); ctx.quadraticCurveTo(ix + h * 0.02, -H * 0.06, h, 3); ctx.quadraticCurveTo(0, 10, -h, 2); ctx.closePath(); };
    body(); inked(ctx, WATER, 5.4); ctx.save(); body(); ctx.clip();
    ctx.beginPath(); ctx.moveTo(-h * 0.7, 8); ctx.bezierCurveTo(-h * 0.1, -H * 0.1, h * 0.02, cy * 0.86, tx, cy * 0.9); ctx.lineTo(h * 1.2, cy); ctx.lineTo(h * 1.2, 12); ctx.closePath(); ctx.fillStyle = WATER_D; ctx.fill();   // the hollow under the crest
    ctx.beginPath(); for (let i = 0; i < 5; i++) { const v = fr(n * 1.5 + i * 0.2), l = 0.2 * Math.sin(v * PI), d = 0.1 + 0.17 * (i % 3), a = edge(clamp01(v - l)), m = edge(v), b = edge(clamp01(v + l)), sh = (q) => [q[0] + h * d * 1.2, q[1] + H * d * 0.7]; const A = sh(a), M = sh(m), B = sh(b); ctx.moveTo(A[0], A[1]); ctx.quadraticCurveTo(M[0], M[1], B[0], B[1]); } line(ctx, WATER_L, 3.2); ctx.restore();   // the water climbs its back into the crest
    const C = []; for (let i = 0; i < 5; i++) { const q = edge(0.5 + 0.125 * i); C.push([q[0] - H * 0.02, q[1] - H * 0.02, (H * 0.045 + 0.7) * (0.8 + 0.16 * i) * (0.9 + 0.2 * Math.sin(n * 11 + i * 2))]); } for (let i = 0; i <= 4; i++) { const q = over(i / 4); C.push([q[0], q[1], (H * 0.1 + 1) * (0.95 + 0.22 * Math.sin(n * 10 + i * 1.9))]); }
    for (let i = 0; i < 7; i++) { const f = i / 6; C.push([h * (-0.94 + 1.9 * f), 4 + 3.5 * Math.sin(f * PI) + Math.sin(n * 9 + i * 2), (H * 0.075 + 1.2) * (0.75 + 0.5 * rnd(31, i)) * (0.85 + 0.2 * Math.sin(n * 8 + i * 2.6))]); }
    const dots = (k, dx, dy) => { ctx.beginPath(); for (const q of C) { const r = q[2] * k, X0 = q[0] + dx * side * q[2], Y0 = q[1] + dy * q[2]; ctx.moveTo(X0 + r, Y0); ctx.arc(X0, Y0, r, 0, TAU); } }; dots(1, 0, 0); inked(ctx, '#A9D6D4', 4.6); dots(1, 0, 0); ctx.fillStyle = '#A9D6D4'; ctx.fill(); dots(0.76, -0.12, -0.2); ctx.fillStyle = FOAM; ctx.fill();
    ctx.beginPath(); for (let i = 0; i < 5; i++) { const v = fr(u + i * 0.2), r = (H * 0.045 + 0.9) * (1 - v * 0.45), X0 = tx + h * (0.02 + 0.3 * v) * (0.4 + 0.9 * rnd(37, i)), Y0 = ty - H * (0.12 + 0.75 * v * (0.5 + rnd(38, i))) + H * 1.25 * v * v; if (Y0 > 2) continue; ctx.moveTo(X0 + r, Y0); ctx.arc(X0, Y0, r, 0, TAU); } inked(ctx, FOAM, 2.8); void c;   // drops off the hook
    ctx.restore();
  };
  X.RIB.styx_swell = 0;

  /** Thorn Bed, five stages: the ground breaks and buds stand in it; they open into flowers; the stems shoot up and turn to thorns; at every hurt the canes snap inward; at the end they go brown, hang and sink away. */
  const bram = (v) => (g, P, f) => {
    const sw = [0, 0, 0, 0, 0, 0, 0, -0.09, 0.02, 0.1][f] || 0, k = [0.1, 0.3, 0.55, 0.85, 1.08, 1][f] || 1, th = f < 3 ? 0 : f === 3 ? 0.5 : f === 4 ? 1.25 : 1, sn = f === 8 ? 1 : 0, dead = f > 9 ? (f - 9) / 3 : 0, kk = dead ? 1 - 0.22 * dead : k, o = (q) => cane(g, Object.assign({ k: kk, th, snap: sn, dead }, q));
    if (v) { o({ x: 5, len: 44, a0: -1.05 + sw, bow: -1.9 - 0.5 * sn, w: 3, col: null, leaf: 1 }); o({ x: -4, len: 58, a0: -1.85 + sw, bow: 1.7 + 0.5 * sn + sw, w: 3.7, col: PINK, fr: 8.5 }); }
    else { o({ x: -5, len: 48, a0: -2.15 + sw, bow: 2.3 + 0.5 * sn, w: 3.2, col: PINK, fr: 8, leaf: 1 }); o({ x: 4, len: 60, a0: -1.3 + sw, bow: -1.5 - 0.6 * sn + sw, w: 3.8, col: null }); }
    g.beginPath(); for (let i = -2; i <= 2; i++) { const r = 3.4 - Math.abs(i) * 0.5; g.moveTo(i * 4.4 + r, 1); g.arc(i * 4.4, 1, r, 0, TAU); } inked(g, '#4A3A2E', 2.4); g.fill();
  };
  X.def('u_bramA', 76, 84, 38, 76, 13, bram(0), X.pal(LEAF), { fit: 64 }); X.def('u_bramB', 76, 84, 38, 76, 13, bram(1), X.pal(LEAF), { fit: 64 });
  const SPOTS = []; for (let i = 0; i < 17; i++) { const r = Math.sqrt((i + 0.35) / 17), a = i * 2.39996 + 0.7; SPOTS.push([Math.cos(a) * r, Math.sin(a) * r, r, i]); } SPOTS.sort((a, b) => b[0] - a[0]);   // the far ones first
  X.PJ.thorn_bed = (ctx, x, y, ang, s) => {
    const Z = X.zoneAge(s), a = num(Z.age, 1), left = num(Z.left, 9), R = num(s.radius, num(s.r, 95)), sd = (num(s.uid, 0) * 7) % 97, FL = X.FLAT, u1 = 1 / (X.LENS.k > 0 ? X.LENS.k : 1.6), out = backOut(a / 0.2), dry = left < 0.4 ? 1 - left / 0.4 : 0, ga = ctx.globalAlpha; if (a <= 0) return; X.warpOn(s);
    const rim = (k) => (b, i) => R * k * out * (0.93 + 0.09 * Math.sin(b * 5 + sd) + 0.05 * (rnd(sd, i) - 0.5)) * (1 - 0.35 * dry); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.globalAlpha = ga * (1 - dry * 0.8); X.blobPath(ctx, s, x, y, 26, rim(1)); ctx.globalAlpha *= 0.8; ctx.fillStyle = '#3B4A2C'; ctx.fill(); ctx.globalAlpha = ga * (1 - dry); ctx.strokeStyle = INK; ctx.lineWidth = 4 * u1; ctx.stroke(); ctx.strokeStyle = LEAF[2]; ctx.lineWidth = 1.7 * u1; ctx.stroke(); X.blobPath(ctx, s, x, y, 20, rim(0.72)); ctx.globalAlpha = ga * 0.7 * (1 - dry); ctx.fillStyle = '#53683A'; ctx.fill();
    ctx.globalAlpha = ga * (1 - dry); ctx.beginPath(); for (let i = 0; i < 9; i++) { const b = i * TAU / 9 + sd, L = eOut(clamp01(a / 0.16 - 0.2)); let q = X.onRoad(x + Math.cos(b) * R * 0.2, X.roadLat(s, y + Math.sin(b) * R * 0.2)); ctx.moveTo(q[0], q[1]); for (let j = 1; j < 4; j++) { const c = b + (rnd(sd + i, j) - 0.5) * 0.5, d = R * (0.2 + 0.24 * j * L); q = X.onRoad(x + Math.cos(c) * d, X.roadLat(s, y + Math.sin(c) * d)); ctx.lineTo(q[0], q[1]); } } ctx.strokeStyle = '#22291A'; ctx.lineWidth = 2.4 * u1; ctx.stroke();   // the road breaks open
    const tick = fr(a / 0.5), n = Math.round(clamp(R / 95, 0.7, 1.3) * 13), kS = 0.8; let c = 0;
    for (const p of SPOTS) {
      if (p[3] >= n) continue; const t = a - 0.05 - 0.13 * p[2] - 0.05 * rnd(sd, p[3]); if (t < 0) continue; let f; if (left < 0.4) f = left > 0.28 ? 10 : left > 0.15 ? 11 : 12; else if (t < 0.36) f = Math.min(5, Math.floor(t / 0.06)); else f = tick < 0.14 ? 8 : 6 + [0, 1, 0, 3][Math.floor(fr(a * 1.7 + rnd(sd, p[3] + 40)) * 4)];
      const X0 = x + p[0] * R * 0.86, Y0 = X.roadLat(s, y + p[1] * R * 0.86); ctx.globalAlpha = ga; X.standAt(ctx, (p[3] + c) % 2 ? 'u_bramA' : 'u_bramB', f, X0, Y0, kS * (0.8 + 0.3 * rnd(sd, p[3] + 9)), 0, -30 * dry * dry); c += 1;
    }
    if (tick < 0.4 && a > 0.4 && left > 0.4) for (let i = 0; i < 4; i++) { const b = rnd(sd + Math.floor(a / 0.5), i) * TAU, d = R * 0.6 * Math.sqrt(rnd(sd + 3 + Math.floor(a / 0.5), i)), u = tick / 0.4, q = X.onRoad(x + Math.cos(b) * d, X.roadLat(s, y + Math.sin(b) * d)), h = (16 + 34 * u - 22 * u * u) * q[2], r = 3.4 * q[2] * (1 - 0.5 * u), X1 = q[0] + (FL > 0 ? h / FL : 0), Y1 = q[1] - (FL > 0 ? 0 : h) + (i - 1.5) * 9 * u; ctx.beginPath(); ctx.ellipse(X1, Y1, r * (FL > 0 ? 1 / Math.max(0.3, FL) : 1), r * 0.66, 0, 0, TAU); ctx.globalAlpha = ga * (1 - u * u); inked(ctx, i % 2 ? PINK[0] : LEAF[2], 2.2 * u1); }   // torn petals and leaves jump up at each snap
    ctx.globalAlpha = ga;
  };
  X.RIB.thorn_bed = 0;

  /* ============================================================ the icons */
  const curlArrow = (g, x, y, r, a0, a1, col, w) => { const tip = (b) => [x + Math.cos(b) * r, y + Math.sin(b) * r]; const sg = a1 > a0 ? 1 : -1, e = tip(a1), d = a1 + sg * PI / 2, h = w * 2.1, hd = () => { g.beginPath(); g.moveTo(e[0] + Math.cos(d) * h * 1.25, e[1] + Math.sin(d) * h * 1.25); g.lineTo(e[0] + Math.cos(a1) * h, e[1] + Math.sin(a1) * h); g.lineTo(e[0] - Math.cos(a1) * h, e[1] - Math.sin(a1) * h); g.closePath(); }; g.beginPath(); g.arc(x, y, r, a0, a1, sg < 0); line(g, INK, w + 3.2); hd(); inked(g, col, 3.2); g.beginPath(); g.arc(x, y, r, a0, a1, sg < 0); line(g, col, w); };
  const crownPic = (g, x, y, w, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w * 1.12, -w * 1.05); g.lineTo(-w * 0.45, -w * 0.5); g.lineTo(0, -w * 1.3); g.lineTo(w * 0.45, -w * 0.5); g.lineTo(w * 1.12, -w * 1.05); g.lineTo(w, 0); g.quadraticCurveTo(0, w * 0.3, -w, 0); g.closePath(); inked(g, GOLD, 3); g.beginPath(); g.moveTo(-w * 0.8, -w * 0.16); g.quadraticCurveTo(0, w * 0.08, w * 0.8, -w * 0.16); line(g, '#B87E12', 1.4); g.fillStyle = '#D8432E'; g.beginPath(); g.arc(0, -w * 0.42, w * 0.2, 0, TAU); g.fill(); g.restore(); };
  X.def('u_stone', 56, 52, 28, 26, 1, (g) => { curlArrow(g, 0, 1, 20.5, -2.5, 0.5, '#FFF3D0', 3.2); curlArrow(g, 0, 1, 20.5, 0.95, 2.95, '#D8C79A', 3.2); baked(g, 0, 1, 14.5, 0.5, 2.6); }, X.pal(LEAF), { fit: 46 });
  X.def('u_king', 56, 56, 28, 30, 1, (g) => { curlArrow(g, 0, 3, 21, 1.1, 2.7, '#FFE28A', 3); baked(g, 0, 3, 17, 0.5, 2.8); crownPic(g, -4, -12.5, 10, -0.22); }, X.pal(LEAF), { fit: 48 });
  X.def('u_boulder', 72, 60, 36, 34, 1, (g) => { g.beginPath(); g.moveTo(-32, 20); g.lineTo(33, 20); line(g, INK, 5); line(g, '#C9BBA0', 2.2); g.beginPath(); for (const q of [[-24, 14, 6], [-29.5, 17, 4], [-17, 17, 4.6]]) { g.moveTo(q[0] + q[2], q[1]); g.arc(q[0], q[1], q[2], 0, TAU); } inked(g, '#E8DCC8', 3); g.fill(); baked(g, 4, -2, 21.5, 0.9, 3); g.beginPath(); for (const q of [[-8, -21, 0], [-13, -12, 1]]) { g.moveTo(-22 - q[2] * 5, q[1]); g.lineTo(-29 - q[2] * 3, q[1] + 1); } g.moveTo(-22, -20); g.lineTo(-33, -18); g.moveTo(-23, -10); g.lineTo(-31, -8.6); line(g, INK, 5); line(g, '#FFF3D0', 2.4); }, X.pal(LEAF), { fit: 62 });
  const polePic = (g, gold) => {   // the crook and the lantern hang upright, whatever the pole does
    pole(g, 16, -17, -22, 25, 2.7, 2.7, 1.5, gold ? GOLD : null); const hook = () => { g.beginPath(); g.moveTo(15.4, -16.4); g.quadraticCurveTo(23, -27, 14.6, -28.4); g.quadraticCurveTo(7.4, -28.4, 7.2, -21.6); }; hook(); line(g, INK, 8.2); hook(); line(g, POLE, 5); g.save(); g.translate(7.2, -20.6); g.scale(1.25, 1.25); if (CH.lantern) clear(() => CH.lantern(g)); else { g.beginPath(); g.rect(-4, 2, 8, 11); inked(g, '#FF8A2E', 2.4); } g.restore();
  };
  X.def('u_pole', 60, 64, 30, 32, 1, (g) => polePic(g, false), X.pal(LEAF), { fit: 60 }); X.def('u_obol', 64, 64, 30, 32, 1, (g) => { polePic(g, true); coin(g, 15, 13, 12.5, 0.12); }, X.pal(LEAF), { fit: 60 });
  X.def('u_swell', 72, 56, 36, 34, 1, (g) => {   // a dark wave that turns over
    const body = () => { g.beginPath(); g.moveTo(-33, 18); g.bezierCurveTo(-25, 14, -19, 4, -14, -8); g.bezierCurveTo(-7, -25, 13, -32, 26, -19); g.bezierCurveTo(31, -13, 29, -5, 22, -4); g.bezierCurveTo(24, -11, 17, -15, 11, -11); g.bezierCurveTo(2, -4, 8, 12, 33, 18); g.closePath(); }; body(); inked(g, WATER, 5); g.save(); body(); g.clip(); g.beginPath(); g.moveTo(-40, 24); g.bezierCurveTo(-20, 18, -14, 8, -9, -4); g.bezierCurveTo(-4, -14, 4, -18, 12, -16); g.bezierCurveTo(-4, -8, 0, 14, 40, 22); g.lineTo(40, 30); g.lineTo(-40, 30); g.closePath(); g.fillStyle = WATER_D; g.fill(); g.beginPath(); for (const q of [[-24, 13, -10, -14, 9, -22], [-14, 14, -5, -6, 8, -16]]) { g.moveTo(q[0], q[1]); g.quadraticCurveTo(q[2] - 4, q[3] + 6, q[4], q[5]); } line(g, WATER_L, 2.4); g.restore();
    g.beginPath(); for (const q of [[-8, -20, 4], [0, -25.6, 4.8], [9, -27.6, 5], [18.4, -25, 5.2], [26, -18.4, 5], [28.6, -10, 4.4], [24, -4, 3.6]]) { g.moveTo(q[0] + q[2], q[1]); g.arc(q[0], q[1], q[2], 0, TAU); } inked(g, FOAM, 3.6); g.fill(); g.beginPath(); for (const q of [[-26, 18, 4.6], [-16, 20, 5.4], [-5, 20.6, 5.8], [7, 20.6, 5.8], [18, 20, 5.2], [27.6, 18.6, 4.4]]) { g.moveTo(q[0] + q[2], q[1]); g.arc(q[0], q[1], q[2], 0, TAU); } inked(g, FOAM, 3.6); g.fill(); g.beginPath(); X.dropP(g, 17, 4, 2.6, 1.3); X.dropP(g, 27, 5, 2, 1.1); inked(g, FOAM, 2.2);
  }, X.pal(LEAF), { fit: 66 });
  const seedPic = (gold) => (g, P) => { g.save(); g.translate(-13, 14); g.rotate(-PI / 4); g.scale(1.12, 1.12); seedFly(g, P, 0); g.restore(); g.beginPath(); g.moveTo(-6, 7); g.quadraticCurveTo(0, 3, 4, -3); line(g, INK, 5.6); line(g, LEAF[0], 2.6); leaf(g, 0, 3, 0.5, 11, 1.3); bloom(g, 7, -8, 18, -PI / 2, gold ? GILT : PINK, gold, 1.5); };
  X.def('u_bloom', 60, 60, 30, 30, 1, seedPic(false), X.pal(PINK, ['#7A2C52', '#5A1C3A', '#C9547F'], LEAF), { fit: 54 }); X.def('u_spring', 60, 60, 30, 30, 1, seedPic(true), X.pal(GILT, ['#8A5A1E', '#6A4210', '#D08A1C'], LEAF), { fit: 54 });
  X.def('u_thorns', 76, 72, 38, 56, 1, (g) => { g.beginPath(); g.ellipse(0, 6, 30, 7, 0, 0, TAU); inked(g, '#4A5A34', 4); const o = { k: 1, th: 1, snap: 0, dead: 0 }; cane(g, Object.assign({ x: 14, len: 58, a0: -0.95, bow: -2.5, w: 4.2 }, o)); cane(g, Object.assign({ x: -14, len: 62, a0: -2.2, bow: 2.4, w: 4.4, col: PINK, fr: 11 }, o)); cane(g, Object.assign({ x: 0, len: 38, a0: -1.7, bow: 0.7, w: 4.2, leaf: 1 }, o)); }, X.pal(LEAF), { fit: 66 });
  X.weaponIcon('loyal_stone', ['u_stone', 0, 0, 70, 'A']); X.weaponIcon('hill_king', ['u_king', 0, 0, 62, 'A'], true); X.weaponIcon('the_boulder', ['u_boulder', 0, 0, 78, 'B']);
  X.weaponIcon('ferry_pole', ['u_pole', 0, 0, 76, 'A']); X.weaponIcon('golden_obol', ['u_obol', 0, 0, 66, 'A'], true); X.weaponIcon('styx_swell', ['u_swell', 0, 0, 78, 'B']);
  X.weaponIcon('bloom_bolts', ['u_bloom', 0, 0, 74, 'A']); X.weaponIcon('eternal_spring', ['u_spring', 0, 0, 64, 'A'], true); X.weaponIcon('thorn_bed', ['u_thorns', 0, 0, 78, 'B']);
  if (X.hero) { if (!(X.RUNNER_A || {}).sisyphus) X.hero('sisyphus', (X.BANNER || {}).sisyphus || '#8A6A3A', 'loyal_stone'); if (!(X.RUNNER_A || {}).persephone) X.hero('persephone', '#5E9A4A', 'bloom_bolts'); if (!(X.RUNNER_A || {}).charon) X.hero('charon', '#1F3A40', 'ferry_pole'); }

  /* ---- ultimates and traits, in a box of 100 x 100 */
  const once = (T, id, row) => { if (T && !T[id]) T[id] = row; };
  once(X.ABIL, 'the_whole_hill', ['sisyphus', (g) => {   // the slope, and more stones coming down it than anybody asked for
    g.beginPath(); g.moveTo(4, 90); g.lineTo(4, 34); g.quadraticCurveTo(30, 38, 52, 62); g.quadraticCurveTo(70, 80, 97, 84); g.lineTo(97, 90); g.closePath(); inked(g, '#7E9A5A', 6); g.beginPath(); g.moveTo(6, 88); g.lineTo(6, 58); g.quadraticCurveTo(34, 62, 56, 82); g.lineTo(60, 88); g.closePath(); g.fillStyle = '#5C7440'; g.fill(); g.beginPath(); for (const q of [[56, 26, 64, 12], [66, 32, 76, 20], [30, 14, 36, 4]]) { g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); } line(g, INK, 7); line(g, '#FFF3D0', 3.4);
    baked(g, 24, 24, 13, 0.4, 3.4); baked(g, 52, 42, 16.5, 1.3, 3.6); baked(g, 80, 62, 20, 2.4, 3.8); g.beginPath(); for (const q of [[58, 84, 5], [66, 87, 6], [95, 86, 5]]) { g.moveTo(q[0] + q[2], q[1]); g.arc(q[0], q[1], q[2], 0, TAU); } inked(g, '#E8DCC8', 4); g.fill();
  }]);
  once(X.ABIL, 'last_crossing', ['charon', (g) => {   // the ferry comes straight at you on dark water, her lantern lit
    g.beginPath(); g.arc(50, 30, 20, 0, TAU); g.fillStyle = 'rgba(255,190,90,0.34)'; g.fill(); const post = () => { g.beginPath(); g.moveTo(50, 60); g.lineTo(50, 24); g.quadraticCurveTo(50, 6, 64, 8); g.quadraticCurveTo(74, 11, 70, 20); }; post(); line(g, INK, 13); post(); line(g, '#A9885A', 8); g.save(); g.translate(69, 20); g.scale(1.9, 1.9); if (CH.lantern) clear(() => CH.lantern(g)); g.restore();
    const hull = () => { g.beginPath(); g.moveTo(10, 44); g.quadraticCurveTo(28, 54, 50, 40); g.quadraticCurveTo(72, 54, 90, 44); g.bezierCurveTo(86, 68, 72, 82, 50, 90); g.bezierCurveTo(28, 82, 14, 68, 10, 44); g.closePath(); }; hull(); inked(g, '#76593C', 7); g.save(); hull(); g.clip(); g.fillStyle = '#5A4632'; g.fillRect(50, 30, 50, 70); for (const y of [56, 68, 80]) { g.beginPath(); g.moveTo(8, y - 4); g.quadraticCurveTo(50, y + 8, 92, y - 4); line(g, '#3E2E20', 2.4); } g.restore(); g.beginPath(); g.moveTo(50, 40); g.lineTo(50, 89); line(g, INK, 9); line(g, '#A9885A', 5); g.beginPath(); g.moveTo(10, 44); g.quadraticCurveTo(28, 54, 50, 40); g.quadraticCurveTo(72, 54, 90, 44); line(g, INK, 9.5); line(g, '#A9885A', 5);
    for (const sd of [-1, 1]) { const x = 50 + sd * 21; g.beginPath(); g.moveTo(x - 9, 64); g.quadraticCurveTo(x, 55, x + 9, 64); g.quadraticCurveTo(x, 72, x - 9, 64); inked(g, '#F1E4C4', 4); g.beginPath(); g.arc(x, 64, 3.6, 0, TAU); inked(g, '#FF8A2E', 2); }
    g.beginPath(); g.moveTo(12, 99); g.lineTo(-3, 90); g.lineTo(-3, 80); g.quadraticCurveTo(12, 70, 24, 82); g.quadraticCurveTo(38, 92, 50, 84); g.quadraticCurveTo(62, 92, 76, 82); g.quadraticCurveTo(88, 70, 103, 80); g.lineTo(103, 90); g.lineTo(88, 99); g.quadraticCurveTo(50, 112, 12, 99); g.closePath(); inked(g, WATER, 6); g.beginPath(); for (const q of [[6, 77, 5.5], [16, 77, 6], [26, 83, 5.4], [38, 87, 4.6], [50, 85, 4.6], [62, 87, 4.6], [74, 83, 5.4], [84, 77, 6], [94, 77, 5.5]]) { g.moveTo(q[0] + q[2], q[1]); g.arc(q[0], q[1], q[2], 0, TAU); } inked(g, FOAM, 4); g.fill();
  }]);
  const crystal = (g, len, w) => { g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.5, -w); g.lineTo(len, 0); g.lineTo(len * 0.5, w); g.closePath(); inked(g, '#C9E6F5', 5); g.beginPath(); g.moveTo(len * 0.06, 0); g.lineTo(len * 0.5, w * 0.92); g.lineTo(len * 0.95, 0); g.closePath(); g.fillStyle = '#7FB0D0'; g.fill(); g.beginPath(); g.moveTo(len * 0.12, 0); g.lineTo(len * 0.5, -w * 0.7); line(g, '#FFFFFF', 2); };
  once(X.ABIL, 'spring_and_winter', ['persephone', (g) => {   // one flower: petals on the left, ice on the right
    for (const a of [-1.15, -0.38, 0.38, 1.15]) { g.save(); g.translate(50, 50); g.rotate(a); g.translate(4, 0); crystal(g, 42, 9); g.restore(); }
    for (const a of [-1.15, -0.38, 0.38, 1.15]) { g.save(); g.translate(50, 50); g.rotate(PI + a); g.beginPath(); petal(g, 45, 15); inked(g, PINK[0], 5.4); g.beginPath(); g.moveTo(6, 0); g.quadraticCurveTo(28, 14, 44, 2); g.quadraticCurveTo(28, 6, 6, 0); g.fillStyle = PINK[1]; g.fill(); g.beginPath(); g.ellipse(28, -5, 9, 3, 0, 0, TAU); g.fillStyle = PINK[2]; g.fill(); g.restore(); }
    g.beginPath(); g.arc(50, 50, 12.5, 0, TAU); inked(g, '#FFD23F', 6); g.save(); g.beginPath(); g.arc(50, 50, 12.5, 0, TAU); g.clip(); g.fillStyle = '#EAF7FF'; g.fillRect(50, 30, 20, 40); g.restore(); g.beginPath(); g.moveTo(50, 38); g.lineTo(50, 62); line(g, INK, 2.6);
  }]);
  once(X.TRAIT, 'never_gives_up', ['sisyphus', (g) => {   // the stone, the slope, and two hands that push it up once more
    g.beginPath(); g.moveTo(2, 92); g.lineTo(98, 48); g.lineTo(98, 96); g.lineTo(2, 96); g.closePath(); inked(g, '#7E9A5A', 6); baked(g, 60, 36, 27, 0.7, 4.2);
    for (const q of [[2, 74, 30, 47], [14, 90, 40, 62]]) { g.beginPath(); g.moveTo(q[0], q[1]); g.lineTo(q[2], q[3]); line(g, INK, 19); line(g, '#D79A6B', 12); const a = Math.atan2(q[3] - q[1], q[2] - q[0]); g.save(); g.translate(q[2], q[3]); g.rotate(a); g.beginPath(); g.ellipse(2, 0, 9, 8.4, 0, 0, TAU); inked(g, '#D79A6B', 5); g.beginPath(); for (const v of [-3, 0.6, 4]) { g.moveTo(3, v); g.lineTo(10, v - 0.4); } line(g, '#8A5636', 2.2); g.restore(); }
    curlArrow(g, 60, 36, 38, -2.7, -1.1, '#FFE28A', 6);
  }]);
  once(X.TRAIT, 'the_fare_trait', ['charon', (g) => {   // an open hand, and what belongs in it
    g.beginPath(); g.moveTo(98, 100); g.lineTo(62, 100); g.quadraticCurveTo(56, 86, 44, 80); g.quadraticCurveTo(18, 76, 6, 60); g.quadraticCurveTo(6, 51, 18, 55); g.quadraticCurveTo(34, 64, 46, 62); g.quadraticCurveTo(62, 56, 74, 62); g.quadraticCurveTo(80, 52, 90, 54); g.quadraticCurveTo(96, 58, 92, 68); g.quadraticCurveTo(92, 82, 98, 100); g.closePath(); inked(g, '#B98F70', 7); g.beginPath(); g.moveTo(20, 67); g.quadraticCurveTo(32, 74, 46, 72); g.moveTo(30, 74); g.quadraticCurveTo(40, 79, 52, 78); g.moveTo(66, 70); g.quadraticCurveTo(74, 74, 76, 84); line(g, '#7A5640', 3); g.beginPath(); g.moveTo(58, 101); g.lineTo(60, 90); g.lineTo(99, 82); g.lineTo(101, 101); g.closePath(); inked(g, '#1F3A40', 6);
    coin(g, 42, 32, 24, 0.1); g.beginPath(); for (const q of [[74, 24, 8], [12, 38, 6]]) { g.moveTo(q[0], q[1] - q[2]); g.lineTo(q[0] + q[2] * 0.3, q[1] - q[2] * 0.3); g.lineTo(q[0] + q[2], q[1]); g.lineTo(q[0] + q[2] * 0.3, q[1] + q[2] * 0.3); g.lineTo(q[0], q[1] + q[2]); g.lineTo(q[0] - q[2] * 0.3, q[1] + q[2] * 0.3); g.lineTo(q[0] - q[2], q[1]); g.lineTo(q[0] - q[2] * 0.3, q[1] - q[2] * 0.3); g.closePath(); } inked(g, '#FFF6D0', 3.4);
  }]);
  once(X.TRAIT, 'half_the_year', ['persephone', (g) => {   // a round year: the green half and the white half
    const half = (a0, a1) => { g.beginPath(); g.arc(50, 50, 42, a0, a1); g.bezierCurveTo(78, 34, 22, 66, 50, 92); g.closePath(); };
    g.beginPath(); g.arc(50, 50, 42, 0, TAU); inked(g, '#DDF0FA', 7); g.save(); g.beginPath(); g.arc(50, 50, 42, 0, TAU); g.clip(); g.beginPath(); g.moveTo(50, 6); g.bezierCurveTo(78, 34, 22, 66, 50, 94); g.lineTo(0, 100); g.lineTo(0, 0); g.closePath(); inked(g, '#7DB55F', 5); g.restore(); void half;
    const sf = () => { g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + PI / 6, c = Math.cos(a), n = Math.sin(a); g.moveTo(68, 52); g.lineTo(68 + c * 19, 52 + n * 19); for (const z of [-1, 1]) { g.moveTo(68 + c * 11.5, 52 + n * 11.5); g.lineTo(68 + Math.cos(a + z * 0.5) * 17.5, 52 + Math.sin(a + z * 0.5) * 17.5); } } }; sf(); line(g, INK, 7.4); sf(); line(g, '#8FC4E4', 3.8); bloom(g, 31, 48, 17, -PI / 2, PINK, true, 2.6); g.beginPath(); g.arc(50, 50, 42, 0, TAU); line(g, INK, 5);
  }]);

  /* ============================================================ in the hands of a hero who is not yet drawn (the figures' own files come first) */
  { const A = K.ACT_OF; if (A) { if (!A.loyal_stone) A.loyal_stone = A.hill_king = ['throw', 'gaze']; if (!A.the_boulder) A.the_boulder = ['pulse', 'gaze']; if (!A.ferry_pole) A.ferry_pole = A.golden_obol = ['throw', 'gaze']; if (!A.styx_swell) A.styx_swell = ['pulse', 'gaze']; if (!A.bloom_bolts) A.bloom_bolts = ['cast', 'gaze']; if (!A.eternal_spring) A.eternal_spring = A.bloom_bolts; if (!A.thorn_bed) A.thorn_bed = ['pulse', 'gaze']; } }

  /* ============================================================ Summon shows them. L 0 behind the figure, 1 before it; feet (0, 0), he is 72 high; e.u 0..1 since the blow (below 0: the wind-up), e.step 1, 2, 4 for the two who strike */
  const RV = K.RVFX; if (!RV) return;
  /** Sisyphus: the stone rolls round him as a dog would; at the last blow it jumps, and lands by his foot. */
  RV.stone_roll = (c, e, L) => {
    const big = e.step === 4 && e.u >= 0, a = e.t * 2.6 + 0.6, u = clamp01(e.u), hop = big ? Math.sin(clamp01(u * 1.6) * PI) * 34 : Math.abs(Math.sin(e.t * 5.2)) * 1.6, x = Math.cos(a) * 33, z = Math.sin(a), y = z * 9, r = 12 * (1 + 0.14 * z); if ((z < 0) !== (L === 0)) return;
    c.fillStyle = 'rgba(26,16,32,0.3)'; c.beginPath(); c.ellipse(x, y + 2, r * (1 - hop * 0.012), 3.6, 0, 0, TAU); c.fill(); const sg = -Math.sign(Math.sin(a)) || 1, px = K.pxScale ? K.pxScale(c) : 1; if (hop < 3) for (let i = 0; i < 3; i++) { const v = fr(e.t * 1.9 + i / 3); X.puffLive(c, x - sg * (r * 0.8 + 13 * v), y - 1 - 4 * v, 6, i, v, 'dust', px); }
    ball(c, x, y - r + 2 - hop, r, 0.4 + e.t * 0.9, { yaw: -x * 0.07, lw: 2.4, w: 5 }); if (big && u > 0.62 && u < 1) for (let i = 0; i < 4; i++) X.puffLive(c, x + (i - 1.5) * 11, y + 1, 7, i, (u - 0.62) / 0.38, 'dust', px);
  };
  /** Charon: with every blow the coin goes up from the open hand, turning, and falls back into it. */
  RV.coin_flip = (c, e, L) => {
    if (!L) return; const x0 = e.ox - e.sd * 5, y0 = e.oy - 6; if (e.u < 0) { coin(c, x0, y0 - 1.5 * e.w, 7.2, 0.3); return; } const u = clamp01(e.u * 1.12), h = Math.sin(u * PI) * 58, x = x0 - e.sd * 10 * Math.sin(u * PI), y = y0 - h, turn = u * 21;
    for (let i = 3; i > 0; i--) { const v = u - i * 0.035; if (v <= 0 || u >= 1) continue; const h1 = Math.sin(v * PI) * 58; c.beginPath(); c.ellipse(x0 - e.sd * 10 * Math.sin(v * PI), y0 - h1, 4.6 - i, 6 - i, 0, 0, TAU); const ga = c.globalAlpha; c.globalAlpha = ga * (0.5 - i * 0.12); c.fillStyle = GOLD; c.fill(); c.globalAlpha = ga; }
    coin(c, x, y, 8.4, turn); const f = Math.abs(Math.cos(turn)); if (u > 0.3 && u < 0.75 && f > 0.86) { const r = 11 * (f - 0.86) / 0.14; c.beginPath(); for (let i = 0; i < 8; i++) { const b = i * PI / 4 - PI / 2, q = i % 2 ? r * 0.28 : r; c[i ? 'lineTo' : 'moveTo'](x + 5 + Math.cos(b) * q, y - 5 + Math.sin(b) * q); } c.closePath(); inked(c, '#FFF6D0', 2.2); }
    if (u >= 1) { const v = clamp01((e.u - 0.89) / 0.11); c.beginPath(); for (let i = 0; i < 5; i++) { const b = -PI / 2 + (i - 2) * 0.5; c.moveTo(x0 + Math.cos(b) * (8 + 4 * v), y0 + Math.sin(b) * (8 + 4 * v)); c.lineTo(x0 + Math.cos(b) * (11 + 7 * v), y0 + Math.sin(b) * (11 + 7 * v)); } line(c, INK, 3.4); line(c, '#FFE28A', 1.6); }
  };
  /** Charon: he stands on black water; each blow sends rings over it, the last one throws it up. */
  RV.dark_ripples = (c, e, L) => {
    const T = e.t; if (!L) {
      const edge = (k) => { c.beginPath(); for (let i = 0; i <= 26; i++) { const b = i / 26 * TAU, q = k * (1 + 0.045 * Math.sin(b * 5 + T * 2.2) + 0.03 * Math.sin(b * 3 - T * 3)); c[i ? 'lineTo' : 'moveTo'](Math.cos(b) * 38 * q, 3 + Math.sin(b) * 10 * q); } c.closePath(); }; edge(1); inked(c, WATER_D, 4.6); c.save(); edge(1); c.clip();
      for (let i = 0; i < 3; i++) { const u = fr(T * 0.55 + i / 3); c.beginPath(); c.ellipse(0, 3, 6 + 34 * u, 1.6 + 9 * u, 0, 0, TAU); const ga = c.globalAlpha; c.globalAlpha = ga * (1 - u) * 0.9; line(c, WATER_L, 2.2); c.globalAlpha = ga; } if (e.u >= 0) { const u = e.u; c.beginPath(); c.ellipse(0, 3, 10 + 31 * eOut(u), 2.6 + 8 * eOut(u), 0, 0, TAU); const ga = c.globalAlpha; c.globalAlpha = ga * (1 - seg(u, 0.6, 1)); line(c, FOAM, 3.4 * (1 - 0.5 * u)); c.globalAlpha = ga; } c.restore(); edge(1); const ga = c.globalAlpha; c.globalAlpha = ga * 0.8; line(c, FOAM, 1.5); c.globalAlpha = ga; return;
    }
    if (e.step === 4 && e.u >= 0) for (const q of [[-27, 4, 19, 0], [28, 3, 20, 0.05], [2, 10, 16, 0.12]]) { const v = (e.u - q[3]) / 0.8; if (v > 0 && v < 1) { if (CH.crown) CH.crown(c, (h) => h, q[0], q[1], q[2], q[2] * 0.95, v, q[2]); else if (X.burstLiquid) X.burstLiquid(c, q[0], q[1], q[2], v, [WATER_L, WATER, FOAM], q[2]); } }
  };
  /** Persephone: petals and leaves climb round her in a screw, more of them with every cast. */
  RV.petal_spiral = (c, e, L) => {
    const go = e.u < 0 ? 0.35 * e.w : 0.35 + 0.65 * Math.sin(clamp01(e.u * 1.1) * PI * 0.92), n = 15; for (let i = 0; i < n; i++) {
      const v = fr(e.t * 0.52 + i / n), a = i * 2.4 + e.t * 2.9 + v * 5.4, z = Math.sin(a); if ((z < 0) !== (L === 0)) continue; const R = (24 + 22 * Math.sin(v * PI)) * (0.72 + 0.28 * go), x = Math.cos(a) * R, y = 2 - v * 86 + z * 8, k = Math.sin(clamp01(v * 1.05) * PI) * (0.45 + 0.55 * go) * (1 + 0.16 * z), kind = i % 5; if (k < 0.08) continue;
      c.save(); c.translate(x, y); c.rotate(a * 1.3 + i); c.scale(k, k * (0.55 + 0.45 * Math.abs(Math.cos(e.t * 5 + i * 1.7)))); c.beginPath(); petal(c, 11.5, kind === 3 ? 3.2 : 4.6); inked(c, kind === 3 ? LEAF[0] : kind === 4 ? '#F4EBD0' : kind === 1 ? '#D8432E' : PINK[0], 2.6); c.beginPath(); c.moveTo(2, 0); c.lineTo(8, 0); line(c, kind === 3 ? LEAF[1] : 'rgba(90,20,50,0.45)', 1.1); c.restore();
    }
  };
  /** Persephone: at the last cast the green goes: a ring of ice breaks out of the ground round her feet and stands; before that only the frost creeps up. */
  RV.frost_ring = (c, e, L) => {
    const last = !!e.last, u = e.u; if (!last || u < 0) { if (!L && u >= 0) { const q = eOut(clamp01(u * 1.4)), ga = c.globalAlpha; c.globalAlpha = ga * (1 - seg(u, 0.6, 1)); c.beginPath(); c.ellipse(0, 2, 14 + 24 * q, 3.6 + 6.4 * q, 0, 0, TAU); line(c, INK, 4); line(c, '#DDF2FC', 2); c.globalAlpha = ga; } return; }
    if (!L) { const q = eOut(clamp01(u * 2.6)), ga = c.globalAlpha; c.globalAlpha = ga * (1 - seg(u, 0.84, 1)); c.beginPath(); for (let i = 0; i < 36; i++) { const b = i / 36 * TAU, k = (i % 2 ? 0.86 : 1.06) * q; c[i ? 'lineTo' : 'moveTo'](Math.cos(b) * 41 * k, 3 + Math.sin(b) * 11 * k); } c.closePath(); inked(c, '#C9E6F5', 3.4); c.beginPath(); c.ellipse(0, 3, 28 * q, 7.2 * q, 0, 0, TAU); c.fillStyle = '#EDF9FF'; c.fill(); c.globalAlpha = ga; }
    const n = 11; for (let i = 0; i < n; i++) { const b = i / n * TAU + 0.24, z = Math.sin(b); if ((z < 0) !== (L === 0)) continue; const d = 0.05 + 0.13 * Math.abs(Math.sin(i * 2.7)), k = backOut((u - d) / 0.2) * (1 - X.eIn2(seg(u, 0.84, 1))); if (u < d || k < 0.03) continue; const h = (13 + 9 * rnd(5, i)) * k * (1 + 0.16 * z), w = 4 + 1.6 * rnd(6, i), x = Math.cos(b) * 37, y = 3 + z * 9.5, t = Math.cos(b) * 7 * k; c.beginPath(); c.moveTo(x - w, y); c.lineTo(x - w * 0.5 + t * 0.6, y - h * 0.72); c.lineTo(x + t, y - h); c.lineTo(x + w * 0.72 + t * 0.5, y - h * 0.6); c.lineTo(x + w, y); c.closePath(); inked(c, '#BFE0F2', 3.2); c.beginPath(); c.moveTo(x + w * 0.1, y); c.lineTo(x + t, y - h); c.lineTo(x + w * 0.72 + t * 0.5, y - h * 0.6); c.lineTo(x + w, y); c.closePath(); c.fillStyle = '#7FB0D0'; c.fill(); c.beginPath(); c.moveTo(x - w * 0.5, y - 2); c.lineTo(x - w * 0.25 + t * 0.6, y - h * 0.62); line(c, '#FFFFFF', 1.3); }
  };
  // the three that lie or roll on the road are shots of the kit (X.PJ); who asks for them as effects too gets the same pictures
  for (const k of ['the_boulder', 'styx_swell', 'thorn_bed']) if (!X.FX[k]) X.FX[k] = (ctx, x, y, s) => X.PJ[k](ctx, x, y, 0, s);
})(window.G);

/* ======================================================================== art_kit ======================================================================== */
/* KIT (package 3), Underworld: two small pictures that nobody else has on his list.
 * light_pole: the Ferry Pole's poke at a flyer (the light of a spear, light_stab, is always red, gold or violet). At the end of this file.
 * bloom_flower: the flower a seed of the Bloom Bolts opens into where it hits or lands.
 * A bud with its leaves springs up, five petals fold open one after the other round a golden heart, two of the five are bare twigs (half the year), then the petals close and drop off.
 * 0.4 s; s.r = its radius, s.h = how high over the road (a flyer's height), s.turn 0..1 so that no two stand alike, s.evolved: the gold of the Eternal Spring. */
(function (G) {
  'use strict';
  if (!(G.RIVAL_PACKS || []).some((p) => p.world === 'underworld' && p.ready)) return;
  const X = G.ART && G.ART.FXKIT; if (!X) return;
  const { INK, TAU, clamp01, eOut3, rnd } = X, num = X.num;
  const PINK = ['#F28AB0', '#FBC3D6', '#C9547F'], GOLD = ['#FFC93F', '#FFEBA0', '#D08A1C'], WOOD = '#A67C52';
  /** One petal from the middle outward: open 0 (folded up, thin) .. 1 (flat, full). */
  const petal = (g, len, wide) => { g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * 0.25, -wide, len * 0.85, -wide * 1.05, len, -wide * 0.16); g.quadraticCurveTo(len * 0.9, 0, len, wide * 0.16); g.bezierCurveTo(len * 0.85, wide * 1.05, len * 0.25, wide, 0, 0); g.closePath(); };
  if (!X.FX.bloom_flower) X.FX.bloom_flower = function (g, x, y, s, p, sd) {
    const r = num(s.r, 12) * (s.big ? 2.9 : 1.9), C = s.evolved ? GOLD : PINK, t0 = num(s.turn, 0) * TAU, up = eOut3(clamp01(p / 0.3)), out = clamp01((p - 0.66) / 0.34), high = num(s.h, 0) > 0;
    const cx = x + 1.5 * Math.sin(t0) * up, cy = high ? y - s.h * (s.big ? 0.72 : 1) : y - 6 - 9 * up * (1 - 0.35 * out), lw = Math.max(1.2, r * 0.13);
    g.save(); g.lineJoin = g.lineCap = 'round';
    if (!high) {   // on the road it stands on a stalk with two leaves; in the sky it opens round what it met
      const h = (y - cy); g.strokeStyle = INK; g.lineWidth = lw * 2.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x - 2, y - h * 0.5, cx, cy); g.stroke(); g.strokeStyle = '#4E8A3C'; g.lineWidth = lw * 1.1; g.stroke();
      for (const q of [-1, 1]) { const L = r * 0.62 * up * (1 - 0.6 * out); g.save(); g.translate(x, y - h * 0.32); g.rotate(q < 0 ? Math.PI + 0.5 - 0.25 * up : -0.5 + 0.25 * up); petal(g, L, L * 0.34); g.fillStyle = q < 0 ? '#5E9A4A' : '#7DB55F'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw * 0.8; g.stroke(); g.restore(); }
    }
    g.translate(cx, cy); g.scale(1, 0.86);
    for (let k = 0; k < 5; k++) {   // each petal opens a little after the one before it
      const i = (k * 2) % 5, o = eOut3(clamp01((p - 0.06 - 0.045 * i) / 0.26)); if (o <= 0) continue;
      const bare = i === 1 || i === 3, shut = out * (0.7 + 0.5 * rnd(sd, i)), a = t0 + i / 5 * TAU + (1 - o) * 0.9, fall = out * out * r * (0.5 + 0.8 * rnd(sd, i + 7)), len = r * (0.35 + 0.65 * o) * (1 - 0.45 * clamp01(shut)), wide = len * (0.16 + 0.32 * o) * (1 - 0.7 * clamp01(shut));
      g.save(); g.translate(0, bare ? 0 : fall); g.rotate(a + (bare ? 0 : out * (rnd(sd, i + 3) - 0.5) * 1.6)); if (!bare && out > 0) g.translate(fall * 0.45, 0);
      if (bare && !s.evolved) { const twig = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(len * 0.92, 0); g.moveTo(len * 0.45, 0); g.lineTo(len * 0.78, -len * 0.26); g.moveTo(len * 0.6, 0); g.lineTo(len * 0.86, len * 0.22); g.stroke(); }; if (out < 0.95) { g.strokeStyle = INK; g.lineWidth = lw * 2; twig(); g.strokeStyle = WOOD; g.lineWidth = lw * 1.05; twig(); } }
      else { petal(g, len, wide); g.fillStyle = C[0]; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); g.beginPath(); g.ellipse(len * 0.6, -wide * 0.25, len * 0.22, wide * 0.3, 0, 0, TAU); g.fillStyle = C[1]; g.fill(); g.strokeStyle = C[2]; g.lineWidth = lw * 0.6; g.beginPath(); g.moveTo(len * 0.2, 0); g.lineTo(len * 0.5, 0); g.stroke(); }
      g.restore();
    }
    const c = r * 0.27 * up * (1 - out); if (c > 0.6) { g.beginPath(); g.arc(0, 0, c, 0, TAU); g.fillStyle = s.evolved ? '#FFF6D0' : '#FFD23F'; g.fill(); g.strokeStyle = INK; g.lineWidth = lw; g.stroke(); }
    g.restore();
  };
  /** The point of the pole as a ray of river light: the iron shoe in front, dark water streaming off it in two strands that wind round each other, three drops thrown behind. s.t = seconds of flight. */
  if (!X.PJ.light_pole) X.PJ.light_pole = function (g, x, y, ang, s) {
    const k = num(s.scale, 1), T = X.tOf(s), gold = !!s.evolved || /obol/.test(String(s.source || '')), C = gold ? ['#FFF1B8', '#FFC93F'] : ['#D9FBF1', '#3FB7A8'], A = g.globalAlpha;
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(k, k); g.lineJoin = g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const u = (T * 5 + i / 3) % 1; g.globalAlpha = A * (1 - u); g.beginPath(); g.ellipse(-40 - 26 * u, (i - 1) * (4 + 7 * u), 4.2 - 2 * u, 2.6 - 1.2 * u, 0, 0, TAU); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); g.fillStyle = C[1]; g.fill(); }
    g.globalAlpha = A;
    const strand = (d) => { g.beginPath(); for (let i = 0; i <= 10; i++) { const u = i / 10, w = Math.sin(T * 26 + u * 7) * d * 7 * (1 - u * 0.8); g[i ? 'lineTo' : 'moveTo'](-46 + 56 * u, w); } };
    for (const d of [-1, 1]) { strand(d); g.strokeStyle = INK; g.lineWidth = 8.5; g.stroke(); }
    for (const d of [-1, 1]) { strand(d); g.strokeStyle = d < 0 ? C[1] : C[0]; g.lineWidth = 4.4; g.stroke(); }
    g.beginPath(); g.moveTo(28, 0); g.lineTo(9, -8); g.lineTo(-4, -4.5); g.lineTo(-4, 4.5); g.lineTo(9, 8); g.closePath(); g.strokeStyle = INK; g.lineWidth = 5; g.stroke(); g.fillStyle = gold ? '#FFC93F' : '#8E98A8'; g.fill();
    g.beginPath(); g.moveTo(24, -0.6); g.lineTo(9, -5); g.lineTo(-1, -2.6); g.lineTo(-1, 0); g.closePath(); g.fillStyle = gold ? '#FFF1B8' : '#D5DCE6'; g.fill();
    g.restore(); g.globalAlpha = A;
  };
})(window.G);
