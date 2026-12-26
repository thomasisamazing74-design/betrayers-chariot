window.G = window.G || {};
/* ROAD TO OLYMPUS - art_road.js: G.ART_ROAD, the pictures of the road between the bosses (ROADPLAN.md, package R3): fallen columns, low walls, the banner cart and its cloth.
 * Loaded behind art_fx.js. Called only from core.js, block "ROAD": roadItems, drawRoadItem, drawRoadFlat. The road must also work when this file is missing (plain boxes there).
 * Nothing here changes the game or draws from its random generator.
 * Units: world units, origin = the middle of the road on the ground, x to the right (lane middles at -80.5, 0, 80.5: lat, times the camera's 1.15), y up is negative. */
(function (G) {
  'use strict';
  const RD = {}, INK = '#1A1020', TAU = Math.PI * 2, LANE = 80.5;
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), lerp = (a, b, t) => a + (b - a) * t;
  const util = () => (G.ART && G.ART.util) || null;
  /* World 1's paint: pale limestone, so that it stands out from the brown road. The other worlds: PAINT2 to PAINT4, further down. */
  const PAINT = { top: '#FFF7E4', body: '#EFDDBB', low: '#CDAF82', deep: '#A98760', line: '#8A6A4C', cut: '#FFFBF0', cutLow: '#E3CBA0', moss: '#8E9B4C', mossLow: '#6C7A38', dust: '#D8B684', dust2: '#F3DDB6', blue: '#2FD4FF' };

  /* ---- small tools: every shape is filled, shaded inside its own outline, then inked */
  function shape(c, path, fill, lw, inside) {
    c.beginPath(); path(c); c.closePath(); c.fillStyle = fill; c.fill();
    if (inside) { c.save(); c.clip(); inside(c); c.restore(); }
    if (lw) { c.beginPath(); path(c); c.closePath(); c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
  }
  const poly = (P) => (c) => { for (let i = 0; i < P.length; i++) (i ? c.lineTo(P[i][0], P[i][1]) : c.moveTo(P[i][0], P[i][1])); };
  function line(c, P, lw, col) { c.beginPath(); poly(P)(c); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
  /** A broken stone: an uneven block with a light top face and a dark underside. */
  function rock(c, x, y, w, h, k, P) {
    const j = (i) => ((Math.sin(k * 12.9898 + i * 78.233) * 43758.5453) % 1 + 1) % 1, a = [];
    const N = 7; for (let i = 0; i < N; i++) { const t = -Math.PI + i / (N - 1) * Math.PI, q = 0.82 + 0.3 * j(i); a.push([x + Math.cos(t) * w / 2 * q, y + Math.sin(t) * h * q]); }
    a[0][1] = y; a[N - 1][1] = y;
    shape(c, poly(a), P.body, 2, (g) => { g.fillStyle = P.top; g.beginPath(); poly([[x - w, y - h * 2], [x + w, y - h * 2], [x + w * 0.4, y - h * 0.62], [x - w * 0.1, y - h * 0.5], [x - w * 0.6, y - h * 0.66]])(g); g.fill(); g.fillStyle = P.low; g.beginPath(); poly([[x + w * 0.1, y - h * 0.45], [x + w, y - h * 0.8], [x + w, y + 2], [x - w * 0.2, y + 2]])(g); g.fill(); });
  }
  function moss(c, x, y, s, P) {
    shape(c, (g) => { g.moveTo(x - 7 * s, y); g.quadraticCurveTo(x - 8 * s, y - 4 * s, x - 4 * s, y - 4 * s); g.quadraticCurveTo(x - 2 * s, y - 8 * s, x + 1 * s, y - 5 * s); g.quadraticCurveTo(x + 6 * s, y - 6 * s, x + 7 * s, y); g.quadraticCurveTo(x + 3 * s, y + 3 * s, x, y + 1 * s); g.quadraticCurveTo(x - 4 * s, y + 3 * s, x - 7 * s, y); }, P.moss, 1.5);
    line(c, [[x - 3 * s, y - 1.5 * s], [x - 1 * s, y - 2.6 * s]], 1, P.mossLow);
  }
  function groundShadow(c, x0, x1, d) { c.fillStyle = 'rgba(60,30,24,0.32)'; c.beginPath(); c.ellipse((x0 + x1) / 2, 1, (x1 - x0) / 2 + 3, d || 7, 0, 0, TAU); c.fill(); }

  /* ---- a fluted column lying across the road, seen from the side: radius 15, so 30 high */
  const RAD = 15, FLUTE = [28, 52, 76, 100, 124, 148].map((d) => -RAD - RAD * Math.cos(d * Math.PI / 180));
  /** One length of it from x0 to x1. l, r: how it ends: 'cap' (the round cut face is seen), 'break' (broken off), 'joint' (goes on). bow: the drum's belly. */
  function drum(c, x0, x1, l, r, P, k) {
    const jag = (x, s, i) => (i % 2 ? [[x + s * 2, -2 * RAD], [x + s * 5, -2 * RAD + 4], [x - s * 1, -2 * RAD + 12], [x + s * 2.5, -11], [x + s * 7, -6], [x + s * 4, 0]] : [[x - s * 3, -2 * RAD], [x + s * 1, -2 * RAD + 9], [x + s * 6, -2 * RAD + 14], [x + s * 1.5, -9], [x + s * 2, -4], [x - s * 1, 0]]);
    const path = (g) => {
      g.moveTo(x0, -2 * RAD); g.lineTo(x1, -2 * RAD);
      if (r === 'break') jag(x1, 1, k).slice(1).forEach((p) => g.lineTo(p[0], p[1])); else g.bezierCurveTo(x1 + 6, -2 * RAD + 1, x1 + 6, -1, x1, 0);
      g.lineTo(x0, 0);
      if (l === 'break') jag(x0, -1, k + 1).reverse().slice(1).forEach((p) => g.lineTo(p[0], p[1])); else g.bezierCurveTo(x0 - 6, -1, x0 - 6, -2 * RAD + 1, x0, -2 * RAD);
    };
    shape(c, path, P.body, 3, (g) => {
      if (P.skin) { P.skin(g, x0, x1); return; }
      const a = x0 - 12, w = x1 - x0 + 24;
      g.fillStyle = P.top; g.fillRect(a, -2 * RAD, w, 7); g.fillStyle = P.low; g.fillRect(a, -12.4, w, 12.4); g.fillStyle = P.deep; g.fillRect(a, -4.6, w, 4.6);
      FLUTE.forEach((y, i) => { g.fillStyle = i < 2 ? P.low : i < 4 ? P.deep : P.line; g.globalAlpha = i < 2 ? 0.75 : 0.85; g.fillRect(a, y - 0.8, w, i === 2 || i === 3 ? 1.9 : 1.5); g.globalAlpha = 1; if (i > 0 && i < 4) { g.fillStyle = P.top; g.globalAlpha = 0.8; g.fillRect(a, y + 1.1, w, 1); g.globalAlpha = 1; } });
    });
    for (const [q, x, s] of [[l, x0, -1], [r, x1, 1]]) {
      if (q === 'cap') {   // the round face turned a little to the camera
        shape(c, (g) => g.ellipse(x, -RAD, 5.6, RAD, 0, 0, TAU), P.cut, 2.4, (g) => { g.fillStyle = P.cutLow; g.beginPath(); g.ellipse(x + 1.6 * s, -RAD + 5, 5.4, RAD - 1, 0, 0, TAU); g.fill(); });
        c.fillStyle = P.line; c.beginPath(); c.ellipse(x, -RAD, 1.4, 2.6, 0, 0, TAU); c.fill();
      } else if (q === 'break') {   // the fresh stone inside the break
        const J = jag(x, s, s > 0 ? k : k + 1);
        shape(c, poly(J.concat([[x - s * 6, -2], [x - s * 4, -10], [x - s * 8, -RAD - 2], [x - s * 6, -2 * RAD + 6], [x - s * 7, -2 * RAD]])), P.cut, 2, (g) => { g.fillStyle = P.cutLow; g.fillRect(x - 14, -13, 28, 14); });
      }
    }
  }
  /** The seam between two drums, and a crack. */
  function seam(c, x) { c.beginPath(); c.moveTo(x, -2 * RAD); c.bezierCurveTo(x + 6, -2 * RAD + 1, x + 6, -1, x, 0); c.strokeStyle = INK; c.lineWidth = 2.4; c.stroke(); c.beginPath(); c.moveTo(x + 3, -2 * RAD + 2); c.bezierCurveTo(x + 8, -2 * RAD + 3, x + 8, -3, x + 3, -2); c.strokeStyle = 'rgba(255,250,236,0.75)'; c.lineWidth = 1.3; c.stroke(); }
  function crack(c, x, P) { line(c, [[x, -30], [x + 3, -24], [x - 1, -19], [x + 4, -13], [x + 1, -8]], 1.8, INK); line(c, [[x + 3, -24], [x + 9, -22]], 1.3, P.line); }

  /* ---- the tiles, one lane wide (from -40 to 40). They are laid side by side: cap | broken, or one alone */
  const TILE = {
    /** The end with the capital, outside on the left; goes on to the right. */
    cap(c, P) {
      groundShadow(c, -44, 42);
      drum(c, -24, 42, 'joint', 'joint', P, 1); seam(c, 12);
      // neck, echinus and the square plate, all lying on their side
      shape(c, poly([[-28, -31], [-24, -31], [-24, 0], [-28, 0]]), P.low, 2.4);
      shape(c, (g) => { g.moveTo(-28, -30); g.quadraticCurveTo(-35, -31, -38, -37); g.lineTo(-38, 1); g.quadraticCurveTo(-35, 0, -28, 0); }, P.body, 2.6, (g) => { g.fillStyle = P.top; g.beginPath(); poly([[-40, -40], [-26, -32], [-26, -26], [-40, -28]])(g); g.fill(); g.fillStyle = P.low; g.fillRect(-40, -13, 16, 16); g.fillStyle = P.deep; g.fillRect(-40, -5, 16, 8); });
      shape(c, poly([[-46, -39], [-38, -39.5], [-38, 2], [-46, 2]]), P.body, 2.8, (g) => { g.fillStyle = P.top; g.fillRect(-47, -40, 10, 8); g.fillStyle = P.low; g.fillRect(-47, -13, 10, 16); });
      moss(c, -16, -29, 0.9, P); moss(c, 26, 1, 0.8, P);
    },
    /** Goes on to the left; broken off on the right, beside the open lane. */
    end(c, P) {
      groundShadow(c, -42, 38);
      drum(c, -42, 25, 'joint', 'break', P, 2); seam(c, -20); crack(c, 2, P);
      rock(c, 35, 3, 12, 8, 3, P); rock(c, 24, 5, 8, 5, 5, P); moss(c, -31, -29, 0.7, P);
    },
    end2(c, P) {
      groundShadow(c, -42, 38);
      c.save(); c.translate(-14, 0); drum(c, -28, 14, 'joint', 'joint', P, 1); c.restore(); crack(c, -24, P);
      c.save(); c.translate(17, 0); c.rotate(0.05); drum(c, -12, 11, 'cap', 'break', P, 4); c.restore();   // the last drum has slipped
      rock(c, 37, 4, 10, 7, 8, P); moss(c, 8, 1, 0.8, P);
    },
    /** Alone in its lane, open road on the right (and on the left). */
    one(c, P) {
      groundShadow(c, -42, 40);
      drum(c, -33, 24, 'break', 'cap', P, 3); seam(c, -8); crack(c, -23, P);
      rock(c, -36, 4, 11, 7, 2, P); rock(c, 33, 3, 9, 7, 6, P); moss(c, 8, -29, 0.9, P);
    },
    one2(c, P) {
      groundShadow(c, -42, 40);
      // a drum on its flat face beside a short length of column
      shape(c, (g) => { g.moveTo(-38, -24); g.lineTo(-38, -1); g.bezierCurveTo(-36, 5, -8, 5, -6, -1); g.lineTo(-6, -24); }, P.body, 3, (g) => { g.fillStyle = P.low; g.fillRect(-14, -26, 10, 32); g.fillStyle = P.deep; for (const x of [-34, -29.5, -24, -18, -12.5, -8.5]) g.fillRect(x, -24, 1.5, 28); g.fillStyle = P.top; for (const x of [-32, -27, -21]) g.fillRect(x, -24, 1.4, 27); });
      shape(c, (g) => g.ellipse(-22, -24, 16, 6, 0, 0, TAU), P.cut, 2.6, (g) => { g.fillStyle = P.cutLow; g.beginPath(); g.ellipse(-20, -22, 12, 3.6, 0, 0, TAU); g.fill(); }); c.fillStyle = P.line; c.beginPath(); c.ellipse(-22, -24, 2.6, 1.2, 0, 0, TAU); c.fill();
      drum(c, 0, 29, 'cap', 'break', P, 5); crack(c, 14, P); rock(c, 38, 4, 9, 6, 9, P); moss(c, -35, 2, 0.8, P);
    },
    /** What is left of a stone he ran into. */
    rubble(c, P) {
      c.globalAlpha = 0.8; groundShadow(c, -40, 40, 6); c.globalAlpha = 1;
      rock(c, -26, 0, 22, 13, 11, P); rock(c, 18, -1, 25, 15, 12, P); rock(c, -4, 3, 17, 9, 13, P); rock(c, 33, 4, 11, 7, 14, P); rock(c, -37, 4, 9, 6, 15, P); rock(c, 6, 6, 8, 5, 16, P);
    },
    /** A low wall, one lane of it: two courses of blocks and cap stones, the edge painted blue. */
    wall(c, P) { wall(c, P, 0); }, wall2(c, P) { wall(c, P, 1); },
    wallend(c, P) {   // the end stone beside the road
      groundShadow(c, -12, 12); shape(c, poly([[-10, -26], [10, -26], [11, 2], [-11, 2]]), P.body, 3, (g) => { g.fillStyle = P.low; g.fillRect(-12, -10, 24, 13); g.fillStyle = P.top; g.fillRect(-12, -26, 24, 4); });
      shape(c, poly([[-13, -32], [13, -32], [13, -25], [-13, -25]]), P.top, 2.8);
    },
  };
  function wall(c, P, v) {
    groundShadow(c, -43, 43, 8);
    const box = (x0, x1, y0, y1, k) => shape(c, poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), k % 3 === 1 ? P.cutLow : P.body, 2.4, (g) => { g.fillStyle = P.top; g.fillRect(x0, y0, x1 - x0, 2.6); g.fillStyle = P.low; g.fillRect(x0, y1 - 3.6, x1 - x0, 4); });
    const lo = v ? [-41, -8, 18, 41] : [-41, -20, 12, 41], hi = v ? [-41, -24, 5, 41] : [-41, -4, 24, 41];
    for (let i = 0; i < 3; i++) box(lo[i], lo[i + 1], -8, 2, i + v); for (let i = 0; i < 3; i++) box(hi[i], hi[i + 1], -17, -8, i + 2);
    // cap stones, a little wider than the wall; their edge is the blue the game uses for "jump"
    shape(c, poly([[-41, -26], [41, -26], [41, -17], [-41, -17]]), P.blue, 0, (g) => { g.fillStyle = '#B8F3FF'; g.fillRect(-42, -26, 84, 2.6); g.fillStyle = '#1493C8'; g.fillRect(-42, -19.4, 84, 3); });
    line(c, [[-41, -26], [41, -26]], 3, INK); line(c, [[-41, -17], [41, -17]], 2.4, INK); line(c, [[v ? -14 : 9, -26], [v ? -14 : 9, -17]], 2, INK);
    if (v) { moss(c, 26, 2, 0.8, P); line(c, [[-30, -8], [-27, -4], [-30, 0]], 1.4, P.line); } else moss(c, -30, 3, 0.9, P);
  }

  /* ==== the other three worlds (ROADPLAN step 7): the same eight tiles, the same outline a hero runs into (one lane wide, 30 high; the wall 26 with its blue edge), other things ====
   * underworld: toppled pillars of the Broken Gates, black and square, with an iron chain; ocean: a ship's mast, coral, starfish, a wall of planking; olympus: white marble with gold bands, a statue's wing, a balustrade. */
  const PAINT2 = { top: '#B3A6DE', edge: '#EDE6FF', body: '#40345F', low: '#2A2144', deep: '#1A142E', line: '#120D22', cut: '#8F7FBE', cutLow: '#5E4F8C', moss: '#CFC7E8', mossLow: '#8D83B4', dust: '#8E86B8', dust2: '#B9B2DC', blue: '#2FD4FF', iron: '#C3CADB', ironHi: '#F2F5FB', ironLow: '#7C859F', bone: '#F0E6CF', boneLow: '#C4B48F' };
  const PAINT3 = { top: '#D39A66', body: '#9C6440', low: '#6E4129', deep: '#4B2A1C', line: '#3A1F15', cut: '#F0CB95', cutLow: '#CE9C64', moss: '#FF8A5C', mossLow: '#D85A38', dust: '#EAD3A0', dust2: '#FFF3D2', blue: '#2FD4FF', coral: '#FF7A4F', coralHi: '#FFB48E', coralLow: '#CC4A30', rope: '#F1DDAE', ropeLow: '#B7935A', shell: '#FFF4E2', shellLow: '#D9BFA0', reef: '#C9B9A6', star: '#FFB13D' };
  const PAINT4 = { top: '#FFFFFF', body: '#E6ECF8', low: '#AFBBD6', deep: '#8492B8', line: '#66749E', cut: '#FFFFFF', cutLow: '#CBD5EA', moss: '#FFD766', mossLow: '#C98A1E', dust: '#E9E2CC', dust2: '#FFFFFF', blue: '#2FD4FF', gold: '#FFC83D', goldHi: '#FFF0B0', goldLow: '#C07E16' };

  /* ---- underworld */
  /** A square pillar lying across the road: its top face, its front with a sunk panel and a key pattern. l, r as in drum(). */
  function pillar(c, x0, x1, l, r, P, k) {
    const jag = (x, s, i) => (i % 2 ? [[x + s * 1, -30], [x + s * 5, -24], [x - s * 1, -17], [x + s * 4, -10], [x + s * 1, -5], [x + s * 5, 0]] : [[x - s * 2, -30], [x + s * 3, -22], [x + s * 6, -15], [x - s * 1, -9], [x + s * 3, -4], [x, 0]]);
    const L = l === 'break' ? jag(x0, -1, k + 1) : [[x0, -30], [x0, 0]], Q = r === 'break' ? jag(x1, 1, k) : [[x1, -30], [x1, 0]];
    shape(c, poly(L.concat(Q.slice().reverse())), P.body, 3, (g) => {
      const a = x0 - 12, w = x1 - x0 + 24;
      g.fillStyle = P.top; g.fillRect(a, -31, w, 8); g.fillStyle = P.edge; g.fillRect(a, -31, w, 6.2); g.fillStyle = P.line; g.fillRect(a, -23, w, 1.6);
      g.fillStyle = P.low; g.fillRect(a, -19, w, 14); g.fillStyle = P.deep; g.fillRect(a, -19, w, 2.2); g.fillStyle = P.deep; g.fillRect(a, -4.4, w, 5); g.fillStyle = P.cutLow; g.fillRect(a, -5.6, w, 1.3);
      g.strokeStyle = P.cutLow; g.lineWidth = 1.9; g.lineJoin = 'miter'; g.beginPath(); for (let x = Math.ceil(a / 13) * 13; x < a + w; x += 13) { g.moveTo(x, -7.6); g.lineTo(x, -14.6); g.lineTo(x + 8, -14.6); g.lineTo(x + 8, -10.4); g.lineTo(x + 4.4, -10.4); } g.stroke();
    });
    for (const [q, x, s] of [[l, x0, -1], [r, x1, 1]]) {
      if (q === 'break') { const J = jag(x, s, s > 0 ? k : k + 1); shape(c, poly(J.concat([[x - s * 5, -2], [x - s * 3, -9], [x - s * 8, -16], [x - s * 5, -23], [x - s * 7, -30]])), P.cut, 2, (g) => { g.fillStyle = P.cutLow; g.fillRect(x - 14, -13, 28, 14); g.fillStyle = '#C9BDE8'; g.fillRect(x - 14, -31, 28, 6); }); }
      else if (q === 'cap') shape(c, poly([[x - 1, -30], [x + s * 6, -27], [x + s * 6, 2], [x - 1, 0]]), P.low, 2.4, (g) => { g.fillStyle = P.deep; g.fillRect(x - 8, -12, 16, 16); });
    }
  }
  function joint2(c, x, P) { line(c, [[x, -30], [x, 0]], 2.4, INK); line(c, [[x + 2, -29], [x + 2, -24]], 1.3, '#C9BDE8'); }
  /** An iron chain along the points p (x, y): links seen flat and from the side in turn. */
  function chain(c, p, P, s) {
    const S = s || 1, len = [0]; for (let i = 1; i < p.length; i++) len.push(len[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    const tot = len[len.length - 1], n = Math.max(2, Math.round(tot / (5.4 * S)));
    const at = (d) => { let i = 1; while (i < p.length - 1 && len[i] < d) i++; const u = (d - len[i - 1]) / Math.max(0.01, len[i] - len[i - 1]); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * u, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * u, Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0])]; };
    for (const pass of [1, 0]) for (let i = pass; i <= n; i += 2) {
      const q = at(tot * i / n); c.save(); c.translate(q[0], q[1]); c.rotate(q[2]); c.scale(S, S);
      if (pass) { shape(c, (g) => g.rect(-4.6, -1.5, 9.2, 3), P.ironLow, 1.5); c.fillStyle = P.iron; c.fillRect(-3.6, -1, 7.2, 1); }
      else { c.lineWidth = 5; c.strokeStyle = INK; c.beginPath(); c.ellipse(0, 0, 4.2, 2.9, 0, 0, TAU); c.stroke(); c.lineWidth = 2.3; c.strokeStyle = P.iron; c.beginPath(); c.ellipse(0, 0, 4.2, 2.9, 0, 0, TAU); c.stroke(); c.lineWidth = 1.1; c.strokeStyle = P.ironHi; c.beginPath(); c.ellipse(0, 0, 4.4, 3.1, 0, Math.PI * 1.1, Math.PI * 1.8); c.stroke(); }
      c.restore();
    }
  }
  /** The keeper's mark of the gates: a skull in relief, bone on black. */
  function skull(c, x, y, s, P) {
    c.save(); c.translate(x, y); c.scale(s, s);
    shape(c, (g) => { g.moveTo(-6.4, 1); g.bezierCurveTo(-8.6, -9, 8.6, -9, 6.4, 1); g.lineTo(4, 3); g.lineTo(3.6, 7); g.lineTo(-3.6, 7); g.lineTo(-4, 3); }, P.bone, 2, (g) => { g.fillStyle = P.boneLow; g.fillRect(1.5, -9, 8, 18); g.fillStyle = P.bone; g.beginPath(); g.ellipse(-0.6, -2, 5, 5.4, 0, 0, TAU); g.fill(); });
    c.fillStyle = INK; for (const q of [-2.8, 2.8]) { c.beginPath(); c.ellipse(q, 0, 1.9, 2.1, 0, 0, TAU); c.fill(); } c.beginPath(); poly([[0, 2], [1.1, 4], [-1.1, 4]])(c); c.fill(); c.fillRect(-1.7, 5, 0.9, 2.2); c.fillRect(0.7, 5, 0.9, 2.2);
    c.restore();
  }
  const TILE2 = {
    cap(c, P) {
      groundShadow(c, -46, 42); pillar(c, -24, 42, 'joint', 'joint', P, 1); joint2(c, 21, P);
      const step = (x0, x1, h) => shape(c, poly([[x0, -h], [x1, -h], [x1, 2], [x0, 2]]), P.body, 2.8, (g) => { g.fillStyle = P.top; g.fillRect(x0, -h - 1, x1 - x0, 8); g.fillStyle = P.edge; g.fillRect(x0, -h - 1, x1 - x0, 6.2); g.fillStyle = P.low; g.fillRect(x0, -14, x1 - x0, 17); g.fillStyle = P.deep; g.fillRect(x0, -5, x1 - x0, 8); });
      step(-30, -23, 34); step(-47, -29, 39); skull(c, -38, -18, 1.06, P);
      chain(c, [[-4, 3], [-3, -12], [-1, -29], [6, -34], [12, -29], [13, -12], [16, 3], [26, 6]], P);
    },
    end(c, P) {
      groundShadow(c, -42, 38); pillar(c, -42, 25, 'joint', 'break', P, 2); joint2(c, -16, P); line(c, [[2, -30], [5, -24], [1, -18], [6, -12], [3, -6]], 1.8, INK);
      chain(c, [[-34, 3], [-33, -14], [-31, -30], [-25, -33], [-20, -29], [-19, -10], [-16, 4], [-4, 6]], P);
      rock(c, 35, 3, 12, 9, 3, P); rock(c, 25, 5, 8, 5, 5, P);
    },
    end2(c, P) {
      groundShadow(c, -42, 38); pillar(c, -42, 0, 'joint', 'joint', P, 1); line(c, [[-24, -30], [-21, -24], [-25, -18], [-20, -12]], 1.8, INK);
      c.save(); c.translate(17, 1); c.rotate(0.06); pillar(c, -13, 10, 'cap', 'break', P, 4); c.restore();
      chain(c, [[-40, 5], [-30, 2], [-18, 6], [-6, 3], [6, 6], [18, 4], [30, 7], [38, 5]], P);
    },
    one(c, P) {
      groundShadow(c, -42, 40); pillar(c, -33, 24, 'break', 'cap', P, 3); joint2(c, 2, P);
      chain(c, [[-26, 3], [-25, -14], [-23, -30], [-16, -34], [-9, -29], [-8, -12], [-5, 3]], P); chain(c, [[8, 4], [9, -14], [11, -30], [16, -33], [20, -29], [21, -10], [24, 5], [35, 6]], P);
      rock(c, -37, 4, 10, 7, 2, P);
    },
    one2(c, P) {   // a gravestone that has sunk to one side, and a piece of the pillar
      groundShadow(c, -42, 40);
      c.save(); c.translate(-21, 1); c.rotate(-0.09);
      shape(c, (g) => { g.moveTo(-15, 0); g.lineTo(-15, -20); g.bezierCurveTo(-15, -38, 15, -38, 15, -20); g.lineTo(15, 0); }, P.body, 3, (g) => { g.fillStyle = P.edge; g.beginPath(); g.ellipse(0, -31, 17, 6.5, 0, 0, TAU); g.fill(); g.fillStyle = P.low; g.fillRect(-10, -25, 20, 26); g.beginPath(); g.ellipse(0, -24, 10, 7, 0, 0, TAU); g.fill(); g.fillStyle = P.deep; g.fillRect(-16, -5, 32, 6); g.fillStyle = P.cutLow; g.fillRect(-7, -8.6, 14, 1.6); });
      skull(c, 0, -18, 1.06, P); c.restore();
      pillar(c, 5, 30, 'cap', 'break', P, 5); chain(c, [[-6, 6], [4, 3], [10, -12], [12, -30], [18, -33], [22, -28], [23, -10], [26, 5], [38, 6]], P);
    },
    rubble(c, P) {
      c.globalAlpha = 0.8; groundShadow(c, -40, 40, 6); c.globalAlpha = 1;
      rock(c, -26, 0, 22, 13, 11, P); rock(c, 18, -1, 25, 15, 12, P); rock(c, -4, 3, 17, 9, 13, P); rock(c, 33, 4, 11, 7, 14, P); rock(c, -38, 4, 9, 6, 15, P); chain(c, [[-20, 6], [-10, 8], [-2, 5]], P, 0.9); chain(c, [[8, 7], [18, 5], [28, 9]], P, 0.9);
    },
    wall(c, P) { wallUnder(c, P, 0); }, wall2(c, P) { wallUnder(c, P, 1); },
    wallend(c, P) { groundShadow(c, -12, 12); shape(c, poly([[-10, -28], [10, -28], [11, 2], [-11, 2]]), P.body, 3, (g) => { g.fillStyle = P.top; g.fillRect(-12, -29, 24, 6); g.fillStyle = P.low; g.fillRect(-12, -12, 24, 15); }); shape(c, poly([[-13, -34], [0, -42], [13, -34], [13, -27], [-13, -27]]), P.top, 2.8, (g) => { g.fillStyle = P.body; g.fillRect(-14, -31, 28, 5); }); skull(c, 0, -14, 0.9, P); },
  };
  /** The blue cap stones of a low wall: the same in every world, because blue is the sign for "jump". */
  function blueCap(c, P, x) {
    shape(c, poly([[-41, -26], [41, -26], [41, -17], [-41, -17]]), P.blue, 0, (g) => { g.fillStyle = '#B8F3FF'; g.fillRect(-42, -26, 84, 2.6); g.fillStyle = '#1493C8'; g.fillRect(-42, -19.4, 84, 3); });
    line(c, [[-41, -26], [41, -26]], 3, INK); line(c, [[-41, -17], [41, -17]], 2.4, INK); if (x != null) line(c, [[x, -26], [x, -17]], 2, INK);
  }
  function wallUnder(c, P, v) {
    groundShadow(c, -43, 43, 8);
    const cut = v ? [-41, -22, 9, 41] : [-41, -8, 22, 41];
    for (let i = 0; i < 3; i++) shape(c, poly([[cut[i], -17], [cut[i + 1], -17], [cut[i + 1], 2], [cut[i], 2]]), (i + v) % 2 ? P.body : P.low, 2.4, (g) => { g.fillStyle = P.top; g.fillRect(cut[i], -17, 60, 3); g.fillStyle = P.deep; g.fillRect(cut[i], -3, 60, 6); });
    for (const x of v ? [-31, 25] : [-24, 32]) { c.strokeStyle = INK; c.lineWidth = 4.6; c.beginPath(); c.arc(x, -9, 3.4, 0, TAU); c.stroke(); c.strokeStyle = P.iron; c.lineWidth = 2; c.beginPath(); c.arc(x, -9, 3.4, 0, TAU); c.stroke(); }
    const a = v ? -31 : -24, b = v ? 25 : 32; chain(c, [[a, -6], [a + 12, 0], [(a + b) / 2, 2], [b - 12, 0], [b, -6]], P, 0.86); if (v) skull(c, -3, -9, 0.74, P);
    blueCap(c, P, v ? -14 : 9);
  }

  /* ---- ocean */
  const mastSkin = (P) => (g, x0, x1) => {
    const a = x0 - 12, w = x1 - x0 + 24; g.fillStyle = P.top; g.fillRect(a, -30, w, 7); g.fillStyle = P.low; g.fillRect(a, -13, w, 13); g.fillStyle = P.deep; g.fillRect(a, -4.6, w, 4.6);
    for (const [y, col, o] of [[-26.5, P.cut, 0], [-20, P.low, 7], [-15.5, P.line, 3], [-9, P.line, 11], [-24, P.low, 5]]) { g.strokeStyle = col; g.lineWidth = 1.3; g.beginPath(); for (let x = a; x <= a + w; x += 6) { const Y = y + 1.1 * Math.sin((x + o) * 0.21); if (x === a) g.moveTo(x, Y); else g.lineTo(x, Y); } g.stroke(); }
    for (let x = Math.ceil(a / 37) * 37 + 9; x < a + w; x += 37) { g.strokeStyle = P.line; g.lineWidth = 1.4; g.beginPath(); g.ellipse(x, -19, 4.4, 2, 0, 0, TAU); g.stroke(); g.fillStyle = P.deep; g.beginPath(); g.ellipse(x, -19, 1.6, 0.9, 0, 0, TAU); g.fill(); }
  };
  /** A rope wound round the mast between x0 and x1. */
  function winding(c, x0, x1, P) {
    const n = Math.max(2, Math.round((x1 - x0) / 4.4)), w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) { const x = x0 + w * i; shape(c, (g) => { g.moveTo(x, -31.5); g.lineTo(x + w, -31.5); g.bezierCurveTo(x + w + 6, -30, x + w + 6, -1, x + w, 1.5); g.lineTo(x, 1.5); g.bezierCurveTo(x + 6, -1, x + 6, -30, x, -31.5); }, P.rope, 1.7, (g) => { g.fillStyle = P.ropeLow; g.fillRect(x - 1, -11, w + 9, 14); g.strokeStyle = P.ropeLow; g.lineWidth = 1; g.beginPath(); for (let y = -29; y < -11; y += 5) { g.moveTo(x + 2, y + 3); g.lineTo(x + w + 6, y); } g.stroke(); }); }
  }
  /** Coral: branches that fork twice, thick and round at the ends. */
  function coral(c, x, y, s, k, P) {
    const B = [], go = (X, Y, an, l, w, d) => { const x1 = X + Math.cos(an) * l, y1 = Y + Math.sin(an) * l; B.push([X, Y, x1, y1, w]); if (d) for (const q of [-1, 1]) go(x1, y1, an + q * (0.42 + 0.16 * (((k * 7 + d * 3 + q) % 3 + 3) % 3)), l * 0.72, w * 0.78, d - 1); };
    for (const q of [-1, 0, 1]) go(x + q * 3 * s, y, -Math.PI / 2 + q * 0.55 + 0.08 * Math.sin(k + q), 9 * s, 5 * s, 2);
    c.lineCap = 'round'; for (const [g, col, o] of [[3, INK, 0], [0, P.coral, 0], [-0.62, P.coralHi, -0.8]]) { c.strokeStyle = col; for (const b of B) { c.lineWidth = g < 0 ? Math.max(0.8, b[4] * 0.32) : b[4] + g; c.beginPath(); c.moveTo(b[0] + o, b[1] + o); c.lineTo(b[2] + o, b[3] + o); c.stroke(); } }
  }
  /** A round head of brain coral with its furrows. */
  function knob(c, x, y, w, h, P, k) { shape(c, (g) => { g.moveTo(x - w / 2, y); g.bezierCurveTo(x - w / 2 - 2, y - h * 1.3, x + w / 2 + 2, y - h * 1.3, x + w / 2, y); }, P.coral, 2.4, (g) => { g.fillStyle = P.coralLow; g.fillRect(x - w, y - h * 0.34, w * 2, h); g.strokeStyle = P.coralLow; g.lineWidth = 1.6; g.beginPath(); for (let i = -2; i <= 2; i++) { const X = x + i * w * 0.19; g.moveTo(X, y); g.bezierCurveTo(X - 4, y - h * 0.4, X + 5, y - h * 0.6, X + i * -1.2 + (k % 3) - 1, y - h); } g.stroke(); g.fillStyle = P.coralHi; g.beginPath(); g.ellipse(x - w * 0.16, y - h * 0.78, w * 0.2, h * 0.12, -0.2, 0, TAU); g.fill(); }); }
  function starfish(c, x, y, r, a, P) { c.save(); c.translate(x, y); c.scale(1, 0.62); c.rotate(a); shape(c, (g) => { for (let i = 0; i < 10; i++) { const q = i * Math.PI / 5 - Math.PI / 2, R = i % 2 ? r * 0.46 : r; if (i) g.lineTo(Math.cos(q) * R, Math.sin(q) * R); else g.moveTo(Math.cos(q) * R, Math.sin(q) * R); } }, P.star, 2.2, (g) => { g.fillStyle = '#FFE08A'; for (let i = 0; i < 5; i++) { const q = i * TAU / 5 - Math.PI / 2; for (const d of [0.25, 0.5, 0.72]) { g.beginPath(); g.arc(Math.cos(q) * r * d, Math.sin(q) * r * d, r * 0.09, 0, TAU); g.fill(); } } }); c.restore(); }
  function barnacles(c, x, y, k, P) { for (let i = 0; i < 5; i++) { const X = x + ((k * 17 + i * 29) % 16) - 8, Y = y + ((k * 11 + i * 13) % 9) - 4, r = 2.1 + ((k + i) % 3) * 0.6; shape(c, (g) => g.ellipse(X, Y, r, r * 0.86, 0, 0, TAU), P.shell, 1.4); c.fillStyle = P.line; c.beginPath(); c.ellipse(X, Y, r * 0.42, r * 0.34, 0, 0, TAU); c.fill(); } }
  function sea3(P) { return P.skin ? P : Object.assign(P, { skin: mastSkin(P) }); }
  /** The sawn end of the mast: rings of the wood. */
  function rings(c, x, P) { c.strokeStyle = P.cutLow; c.lineWidth = 1.3; for (const q of [0.78, 0.5, 0.24]) { c.beginPath(); c.ellipse(x, -15, 5.6 * q, 15 * q, 0, 0, TAU); c.stroke(); } }
  const TILE3 = {
    cap(c, P) {
      sea3(P); groundShadow(c, -44, 42); drum(c, -34, 42, 'cap', 'joint', P, 1); rings(c, -34, P);
      shape(c, (g) => { g.moveTo(-25, -31.5); g.lineTo(-17, -31.5); g.bezierCurveTo(-11, -30, -11, -1, -17, 1.5); g.lineTo(-25, 1.5); g.bezierCurveTo(-19, -1, -19, -30, -25, -31.5); }, '#8C93A6', 2.2, (g) => { g.fillStyle = '#C9CFDC'; g.fillRect(-26, -32, 16, 8); g.fillStyle = '#5D6478'; g.fillRect(-26, -12, 16, 14); });      // the iron hoop
      winding(c, 6, 20, P); coral(c, -3, 3, 0.95, 2, P); barnacles(c, 32, -20, 3, P); starfish(c, 30, 1, 8, 0.4, P);
    },
    end(c, P) {
      sea3(P); groundShadow(c, -42, 38); drum(c, -42, 24, 'joint', 'break', P, 2);
      for (const [y, l] of [[-25, 9], [-17, 13], [-7, 8]]) shape(c, poly([[24, y - 2.4], [24 + l, y + 0.6], [24, y + 3]]), P.cut, 1.8);      // splinters
      winding(c, -30, -19, P); barnacles(c, 4, -18, 5, P); coral(c, 13, 4, 0.8, 5, P); knob(c, 34, 5, 13, 8, P, 1);
    },
    end2(c, P) {
      sea3(P); groundShadow(c, -42, 38); drum(c, -42, 12, 'joint', 'break', P, 3); for (const [y, l] of [[-24, 8], [-14, 11]]) shape(c, poly([[12, y - 2.4], [12 + l, y + 0.6], [12, y + 3]]), P.cut, 1.8);
      starfish(c, -24, -20, 9, 0.2, P); coral(c, 27, 4, 1.05, 3, P); knob(c, 12, 5, 12, 8, P, 2); knob(c, -8, 5, 10, 6, P, 4);
    },
    one(c, P) {
      sea3(P); groundShadow(c, -42, 40); drum(c, -33, 24, 'break', 'cap', P, 3); rings(c, 24, P); winding(c, -14, -3, P); coral(c, -26, 4, 0.9, 4, P); barnacles(c, 9, -19, 2, P); starfish(c, 34, 2, 7.5, 0.9, P);
    },
    one2(c, P) {   // a reef that has grown round a plank
      sea3(P); groundShadow(c, -42, 40);
      c.save(); c.translate(4, -13); c.rotate(-0.16); shape(c, poly([[-38, -5], [30, -6], [35, -1], [31, 5], [-38, 6]]), P.body, 2.8, (g) => { g.fillStyle = P.top; g.fillRect(-40, -7, 80, 4); g.fillStyle = P.low; g.fillRect(-40, 2, 80, 6); g.strokeStyle = P.line; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-34, 0); g.lineTo(10, -1); g.moveTo(-4, 2.4); g.lineTo(27, 1); g.stroke(); }); c.fillStyle = '#5D6478'; for (const x of [-30, 22]) { c.beginPath(); c.arc(x, 0, 2, 0, TAU); c.fill(); } c.restore();
      coral(c, -25, 4, 1.1, 1, P); knob(c, -5, 5, 24, 18, P, 3); coral(c, 17, 4, 0.9, 6, P); knob(c, 31, 5, 13, 10, P, 5);
    },
    rubble(c, P) {
      c.globalAlpha = 0.8; groundShadow(c, -40, 40, 6); c.globalAlpha = 1;
      for (const [x, y, a, l] of [[-24, 0, 0.3, 26], [16, 1, -0.25, 30], [-4, 5, 0.06, 20], [32, 5, 0.5, 14]]) { c.save(); c.translate(x, y); c.rotate(a); shape(c, poly([[-l / 2, -5], [l / 2 - 5, -6], [l / 2 + 2, -3], [l / 2 - 4, 0], [-l / 2, 1]]), P.body, 2.2, (g) => { g.fillStyle = P.top; g.fillRect(-20, -7, 40, 3); g.fillStyle = P.cut; g.fillRect(l / 2 - 7, -7, 12, 9); }); c.restore(); }
      knob(c, 4, -2, 10, 7, P, 1); knob(c, -36, 5, 9, 6, P, 2);
    },
    wall(c, P) { wallSea(c, P, 0); }, wall2(c, P) { wallSea(c, P, 1); },
    wallend(c, P) {   // a mooring post with its rope
      groundShadow(c, -12, 12); shape(c, poly([[-9, -32], [9, -32], [10, 2], [-10, 2]]), P.body, 3, (g) => { g.fillStyle = P.top; g.fillRect(-10, -33, 7, 36); g.fillStyle = P.low; g.fillRect(3, -33, 9, 36); g.strokeStyle = P.line; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-1, -28); g.lineTo(-2, -12); g.moveTo(4, -22); g.lineTo(3, 0); g.stroke(); });
      shape(c, (g) => g.ellipse(0, -32, 9.4, 3.6, 0, 0, TAU), P.cut, 2.6); c.strokeStyle = P.cutLow; c.lineWidth = 1.2; c.beginPath(); c.ellipse(0, -32, 4.6, 1.7, 0, 0, TAU); c.stroke();
      for (const y of [-20, -15.5, -11]) shape(c, poly([[-11, y - 1], [11, y - 3], [11.4, y + 1.6], [-11, y + 3.4]]), P.rope, 1.7);
    },
  };
  function wallSea(c, P, v) {
    groundShadow(c, -43, 43, 8);
    for (const [y0, y1, col] of [[-9, 2, P.low], [-17, -8, P.body]]) shape(c, poly([[-41, y0], [41, y0], [41, y1], [-41, y1]]), col, 2.4, (g) => { g.fillStyle = y0 < -10 ? P.top : P.body; g.fillRect(-42, y0, 84, 3); g.strokeStyle = P.line; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-36, y0 + 5.4); g.lineTo(-8, y0 + 5); g.moveTo(4, y0 + 6.4); g.lineTo(33, y0 + 5.8); g.stroke(); });
    const j = v ? [-20, 22] : [-4, 30]; line(c, [[j[0], -17], [j[0], -8]], 2, INK); line(c, [[j[1], -8], [j[1], 2]], 2, INK); c.fillStyle = '#C9CFDC'; for (const x of [j[0] - 4, j[0] + 4]) { c.beginPath(); c.arc(x, -12.6, 1.5, 0, TAU); c.fill(); }
    if (v) { coral(c, -29, 5, 0.62, 3, P); barnacles(c, 8, -3, 4, P); } else { knob(c, 23, 5, 15, 9, P, 3); starfish(c, -23, -5, 7, 0.5, P); }
    blueCap(c, P, v ? 12 : -16);
  }

  /* ---- olympus */
  /** A gold band round a column, x0 to x1. */
  function band4(c, x0, x1, P, h) { const H = h || 0; shape(c, (g) => { g.moveTo(x0, -31.4 - H); g.lineTo(x1, -31.4 - H); g.bezierCurveTo(x1 + 6.4, -30, x1 + 6.4, -1, x1, 1.4); g.lineTo(x0, 1.4); g.bezierCurveTo(x0 + 6.4, -1, x0 + 6.4, -30, x0, -31.4 - H); }, P.gold, 2.4, (g) => { g.fillStyle = P.goldHi; g.fillRect(x0 - 2, -33 - H, x1 - x0 + 12, 9); g.fillStyle = P.goldLow; g.fillRect(x0 - 2, -12, x1 - x0 + 12, 15); g.fillStyle = '#FFFFFF'; g.fillRect(x0 - 2, -28, x1 - x0 + 12, 2); }); }
  function scroll(c, x, y, r, s, P) { shape(c, (g) => g.arc(x, y, r, 0, TAU), P.gold, 2.4, (g) => { g.fillStyle = P.goldHi; g.beginPath(); g.arc(x - 1.4, y - 1.8, r * 0.72, 0, TAU); g.fill(); g.fillStyle = P.gold; g.beginPath(); g.arc(x + 0.4, y + 0.6, r * 0.66, 0, TAU); g.fill(); }); c.strokeStyle = P.goldLow; c.lineWidth = 1.7; c.beginPath(); for (let i = 0; i <= 18; i++) { const a = i * 0.52, R = r * 0.74 * (1 - i / 21); c[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R * s, y + Math.sin(a) * R); } c.stroke(); }
  /** A wing broken off a statue: three rows of feathers. */
  function wing(c, x, y, s, P) {
    c.save(); c.translate(x, y); c.scale(s, s);
    for (const [n, l, w, y0, col, lo] of [[5, 30, 7.4, -3, P.low, P.deep], [5, 23, 6.4, -10, P.body, P.low], [4, 14, 6, -17, P.top, P.body]]) for (let i = 0; i < n; i++) { c.save(); c.translate(-13 + i * 3, y0 - i * 2.6); c.rotate(-0.12 - i * 0.16); shape(c, (g) => { g.moveTo(0, -w / 2); g.lineTo(l * 0.8, -w / 2); g.quadraticCurveTo(l * 1.12, 0, l * 0.74, w / 2); g.lineTo(0, w / 2); }, col, 1.9, (g) => { g.fillStyle = lo; g.fillRect(0, 0.4, l * 1.2, w); g.fillStyle = col; g.fillRect(0, -1, l * 0.9, 2); }); c.restore(); }
    shape(c, (g) => { g.moveTo(-18, 3); g.bezierCurveTo(-22, -14, -10, -30, 3, -31); g.bezierCurveTo(7, -26, -4, -18, -8, 3); }, P.gold, 2.4, (g) => { g.fillStyle = P.goldHi; g.beginPath(); g.ellipse(-13, -13, 3, 14, 0.5, 0, TAU); g.fill(); g.fillStyle = P.goldLow; g.fillRect(-24, -3, 24, 8); });
    c.restore();
  }
  const TILE4 = {
    cap(c, P) {
      groundShadow(c, -46, 42); drum(c, -24, 42, 'joint', 'joint', P, 1); band4(c, 12, 19, P);
      shape(c, poly([[-29, -34], [-22, -32], [-22, 0], [-29, 2]]), P.gold, 2.6, (g) => { g.fillStyle = P.goldHi; g.fillRect(-30, -35, 10, 11); g.fillStyle = P.goldLow; g.fillRect(-30, -10, 10, 14); });
      shape(c, poly([[-37, -36], [-29, -34], [-29, 2], [-37, 3]]), P.body, 2.6, (g) => { g.fillStyle = P.low; g.fillRect(-38, -13, 12, 18); }); scroll(c, -33, -30, 8.4, 1, P); scroll(c, -33, -4.5, 7.6, -1, P);
      shape(c, poly([[-47, -40], [-40, -40.6], [-40, 3], [-47, 3]]), P.top, 2.8, (g) => { g.fillStyle = P.low; g.fillRect(-48, -13, 10, 18); });
    },
    end(c, P) {
      groundShadow(c, -42, 38); drum(c, -42, 25, 'joint', 'break', P, 2); band4(c, -26, -19, P); crack(c, 3, P); rock(c, 35, 3, 12, 8, 3, P); rock(c, 25, 5, 8, 5, 5, P); scroll(c, 12, 2, 5.4, 1, P);
    },
    end2(c, P) {
      groundShadow(c, -42, 38); c.save(); c.translate(-14, 0); drum(c, -28, 14, 'joint', 'joint', P, 1); c.restore(); band4(c, -34, -28, P); crack(c, -16, P);
      c.save(); c.translate(17, 0); c.rotate(0.05); drum(c, -12, 11, 'cap', 'break', P, 4); band4(c, -7, -1, P); c.restore(); rock(c, 37, 4, 10, 7, 8, P);
    },
    one(c, P) { groundShadow(c, -42, 40); drum(c, -33, 24, 'break', 'cap', P, 3); band4(c, -14, -7, P); band4(c, 9, 14, P); crack(c, -24, P); rock(c, -37, 4, 11, 7, 2, P); rock(c, 35, 3, 9, 7, 6, P); },
    one2(c, P) { groundShadow(c, -42, 40); drum(c, -34, -6, 'cap', 'break', P, 5); band4(c, -25, -19, P); wing(c, 14, 2, 0.98, P); rock(c, -1, 5, 9, 6, 9, P); },
    rubble(c, P) {
      c.globalAlpha = 0.8; groundShadow(c, -40, 40, 6); c.globalAlpha = 1;
      rock(c, -26, 0, 22, 13, 11, P); rock(c, 18, -1, 25, 15, 12, P); rock(c, -4, 3, 17, 9, 13, P); rock(c, 33, 4, 11, 7, 14, P); rock(c, -37, 4, 9, 6, 15, P); for (const [x, a] of [[-13, 0.3], [27, -0.4], [6, 1.2]]) { c.save(); c.translate(x, 4); c.rotate(a); shape(c, poly([[-7, -3], [6, -4], [8, 0], [-6, 2]]), P.gold, 1.9, (g) => { g.fillStyle = P.goldHi; g.fillRect(-8, -5, 18, 3); }); c.restore(); }
    },
    wall(c, P) { wallGold(c, P, 0); }, wall2(c, P) { wallGold(c, P, 1); },
    wallend(c, P) {   // a pedestal with a gold globe
      groundShadow(c, -12, 12); shape(c, poly([[-10, -25], [10, -25], [11, 2], [-11, 2]]), P.body, 3, (g) => { g.fillStyle = P.top; g.fillRect(-12, -26, 24, 6); g.fillStyle = P.low; g.fillRect(2, -20, 10, 24); g.fillStyle = P.gold; g.fillRect(-12, -5, 24, 3.4); });
      shape(c, poly([[-13, -30], [13, -30], [13, -24], [-13, -24]]), P.top, 2.6); shape(c, (g) => g.arc(0, -36, 7, 0, TAU), P.gold, 2.6, (g) => { g.fillStyle = P.goldLow; g.fillRect(-8, -34, 16, 8); g.fillStyle = P.goldHi; g.beginPath(); g.arc(-2, -38.6, 3, 0, TAU); g.fill(); });
    },
  };
  function wallGold(c, P, v) {
    groundShadow(c, -43, 43, 8); c.fillStyle = P.deep; c.fillRect(-41, -17, 82, 14); c.fillStyle = P.line; c.fillRect(-41, -17, 82, 4);
    for (let i = 0; i < 4; i++) { const x = -31 + i * 20.6; shape(c, (g) => { g.moveTo(x - 4, -17); g.lineTo(x + 4, -17); g.bezierCurveTo(x + 1.5, -13, x + 7.4, -9, x + 5.4, -4); g.lineTo(x - 5.4, -4); g.bezierCurveTo(x - 7.4, -9, x - 1.5, -13, x - 4, -17); }, P.top, 2, (g) => { g.fillStyle = P.low; g.fillRect(x + 1, -18, 8, 16); g.fillStyle = P.gold; g.fillRect(x - 5, -14.4, 10, 2.2); }); }
    shape(c, poly([[-41, -5], [41, -5], [41, 2], [-41, 2]]), P.body, 2.4, (g) => { g.fillStyle = P.top; g.fillRect(-42, -5, 84, 2.4); g.fillStyle = P.low; g.fillRect(-42, -0.6, 84, 4); });
    blueCap(c, P, v ? 14 : -10); for (const x of v ? [-22, 32] : [-28, 26]) { shape(c, poly([[x, -25], [x + 4, -21.5], [x, -18], [x - 4, -21.5]]), P.gold, 1.8); }
  }
  /* Which of them is on the road: core.js names the world once a frame (RD.frame). */
  const WORLDS = { mortal_road: { T: TILE, P: PAINT }, underworld: { T: TILE2, P: PAINT2 }, ocean: { T: TILE3, P: PAINT3 }, olympus: { T: TILE4, P: PAINT4 } };
  let NOW = 'mortal_road', LOOK = WORLDS.mortal_road;

  /* ---- pictures kept ready: three sizes of each tile, at most one new one a frame */
  const SIZES = [1.35, 2.7, 5.4];
  let built = 0;
  function tile(name, px) {
    const U = util(); let i = 0;
    while (i < SIZES.length - 1 && px > SIZES[i] * 1.06) i++;
    const all = HAVE[NOW] || (HAVE[NOW] = {}), own = all[name] || (all[name] = []), P = LOOK.P, T = LOOK.T;
    let e = own[i];
    if (e && e.canvas && e.canvas.width > 0) { U.cache(e.nm, 112, 62, NOOP, e.o); return e; }   // the second call only marks it as used (the cache throws out what nobody asked for)
    if (built >= 1) for (let d = 1; d < 3; d++) { const q = own[i + d] || own[i - d]; if (q && q.canvas && q.canvas.width > 0) return q; }
    built++;
    const o = { res: SIZES[i], ax: 56, ay: 48 }, nm = 'road:' + NOW + ':' + name;
    e = U && U.cache ? U.cache(nm, 112, 62, (c) => T[name](c, P), o) : null;
    if (e) { e.nm = nm; e.o = o; own[i] = e; }
    return e;
  }
  const HAVE = {}, NOOP = () => {};
  function put(ctx, name, x, flip, px, rot) {
    const e = tile(name, px), U = util(); if (!e || !U) return;
    if (rot) { ctx.save(); ctx.translate(x, 0); ctx.rotate(rot); U.blit(ctx, e, 0, 0, 1, flip); ctx.restore(); } else U.blit(ctx, e, x, 0, 1, flip);
  }
  /** Called once a frame by roadItems with the world: the next new picture may be painted; what the stage will need is painted ahead, one a frame. */
  RD.frame = (world) => { built = 0; if (world !== NOW && WORLDS[world]) { NOW = world; LOOK = WORLDS[world]; warmI = 0; dress(); } };
  let warmI = 0;
  RD.warm = (px) => { const N = Object.keys(TILE); if (built || !util()) return; for (; warmI < N.length * SIZES.length; warmI++) { const nm = N[warmI % N.length], i = Math.floor(warmI / N.length); if (SIZES[i] > px * 2.1 && i > 0) continue; if (!(HAVE[NOW] && HAVE[NOW][nm] && HAVE[NOW][nm][i])) { tile(nm, SIZES[i]); warmI++; return; } } };

  /** The pieces a hit throws up: five uneven stones, each on its own arc; u: 0..1 of 0.6 s. */
  function chunks(ctx, x, u, seed) {
    const P = LOOK.P;
    for (let i = 0; i < 6; i++) {
      const a = ((seed * 7 + i * 37) % 100) / 100, dir = i % 2 ? 1 : -1, X = x + dir * (10 + 62 * a) * u + (i - 2.5) * 9, up = (46 + 44 * ((seed * 13 + i * 61) % 100) / 100), Y = -12 - up * 4 * u * (1 - u) * 0.9 + 14 * u, s = (9 + 9 * a) * (1 - 0.35 * u);
      ctx.save(); ctx.translate(X, Math.min(0, Y)); ctx.rotate(dir * u * (2 + 3 * a)); rock(ctx, 0, s * 0.5, s * 1.5, s, seed + i, P); ctx.restore();
    }
    ctx.globalAlpha *= 1 - u;
    for (let i = 0; i < 4; i++) { const X = x + (i - 1.5) * (18 + 26 * u); ctx.fillStyle = i % 2 ? P.dust2 : P.dust; ctx.beginPath(); ctx.arc(X, -4 - 10 * u * (1 + i % 2), 7 + 12 * u, 0, TAU); ctx.fill(); }
  }
  /** One row of stones. s: { open: [bool x 3], seed, hit: null | { lane, t: s since then }, px, reduced } */
  RD.drawRow = (ctx, s) => {
    const o = s.open, h = s.hit ? s.hit.lane : -1, v = s.seed & 1, rot = [0.012, -0.014, 0.008, -0.01][s.seed & 3];
    const lay = [];
    if (o[0] && !o[1] && !o[2]) lay.push([v ? 'end2' : 'end', 1, true], ['cap', 2, true]);
    else if (o[2] && !o[1] && !o[0]) lay.push([v ? 'end2' : 'end', 1, false], ['cap', 0, false]);
    else for (let i = 0; i < 3; i++) if (!o[i]) lay.push([(i + v) & 1 ? 'one2' : 'one', i, i === 2 || (i === 1 && v)]);
    for (const [nm, lane, fl] of lay) put(ctx, lane === h ? 'rubble' : nm, (lane - 1) * LANE, fl, s.px, lay.length === 1 || nm.slice(0, 3) === 'one' ? rot : 0);
    if (h >= 0 && s.hit.t < 0.6 && !s.reduced) { ctx.save(); chunks(ctx, (h - 1) * LANE, s.hit.t / 0.6, s.seed); ctx.restore(); }
    return true;
  };
  /** A low wall over the whole road. */
  RD.drawWall = (ctx, s) => {
    const h = s.hit ? s.hit.lane : -1;
    put(ctx, 'wallend', -LANE * 1.5 - 7, false, s.px, 0); put(ctx, 'wallend', LANE * 1.5 + 7, true, s.px, 0);
    for (let i = 0; i < 3; i++) put(ctx, i === h ? 'rubble' : (i + s.seed) & 1 ? 'wall2' : 'wall', (i - 1) * LANE, false, s.px, 0);
    if (h >= 0 && s.hit.t < 0.6 && !s.reduced) { ctx.save(); chunks(ctx, (h - 1) * LANE, s.hit.t / 0.6, s.seed); ctx.restore(); }
    return true;
  };
  /** The blue strip on the road before a low wall. P(x, y): world -> css px [sx, sy]; x: the wall; t: s, for the arrows. */
  RD.drawStrip = (ctx, P, x, t, reduced) => {
    const top = 300, bot = 510, x1 = x - 9, x0 = x - 41, quad = (a, b, y0, y1) => { const p = P(a, y0), q = P(a, y1), r = P(b, y1), s = P(b, y0); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo(r[0], r[1]); ctx.lineTo(s[0], s[1]); ctx.closePath(); };
    ctx.fillStyle = INK; quad(x0 - 3, x1 + 3, top, bot); ctx.fill();
    ctx.fillStyle = PAINT.blue; quad(x0, x1, top + 1, bot - 1); ctx.fill();
    ctx.fillStyle = '#E9FCFF';
    const n = 6, w = (bot - top) / n, m = reduced ? 0 : 5 * Math.sin(t * 7);
    for (let i = 0; i < n; i++) { const y = top + w * (i + 0.5), a = x0 + 8 + m, b = x1 - 8 + m, A = [P(a, y - 12), P(b, y), P(a, y + 12), P(a + 7, y + 12), P(b + 6, y), P(a + 7, y - 12)]; ctx.beginPath(); A.forEach((p, k) => (k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }
  };
  /* ==== the rival's banner: a two-wheeled cart seen from behind, a mast, the crossbar that is the health bar, the cloth, three ropes that pull it (ROADPLAN B6) ====
   * All of it is drawn from curves each time (one on the road at most), so that wheels turn, cloth waves, ropes whip and nothing is a picture that slides.
   * s: { t (s), px, css (css px per unit), reduced, color, sign (the rival's id), go: s since go or -1, left: 0..1, vy: u/s sideways, roll: metres rolled, jerk, hit, twitch, lurch: s since the last one (or 99),
   *      snap: [s since the left, the right, the mast rope snapped, or -1], sway (0..1), rope: [x, y] of the far end of the ropes, end: null | 'win' | 'miss', endT, seed } */
  let WOOD = { hi: '#C98F55', body: '#9A6236', low: '#6E4226', deep: '#4A2B1A' }, BRONZE = { hi: '#FFE3A1', body: '#D9A047', low: '#9C6A28' }, ROPE = '#E2C48D'; const GOLD = '#FFC83D';
  /** A row of n little shapes along the hem of the cloth: each goes from u to u1 across, v 0.98 up to 0.74. */
  function hemRow(c, w, n, f) { c.beginPath(); for (let i = 0; i < n; i++) { const u = -1 + 2 * i / n, u1 = -1 + 2 * (i + 1) / n; f((a, v) => warp(w, u + (u1 - u) * a, v), i); } c.fill(); }   // SPEED: all in one filling
  /* What the cart is made of in each world, what sits on top of the mast (top), what is nailed to the board (nail), and the pattern of the hem (hem). The health bar and the rival's colour and sign are the same everywhere. */
  const CART = {
    mortal_road: { wood: WOOD, bronze: BRONZE, rope: ROPE },
    underworld: { wood: { hi: '#7A6AA6', body: '#4A3D6E', low: '#2A2144', deep: '#120D22' }, bronze: { hi: '#FFF8E6', body: '#E2D5B4', low: '#A8977A' }, rope: '#C3CADB', links: true,
      top(c) { shape(c, poly([[-5, -141], [5, -141], [3, -146], [-3, -146]]), '#A8977A', 1.8); skull(c, 0, -152, 1.12, PAINT2); },
      nail(c) { chain(c, [[-19, -31], [-10, -24], [0, -22], [10, -24], [19, -31]], PAINT2, 0.74); },
      hem(c, w) { c.fillStyle = '#E2D5B4'; hemRow(c, w, 9, (p) => { const a = p(0.08, 0.79), b = p(0.92, 0.79), m = p(0.5, 0.95); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(m[0], m[1]); c.closePath(); }); } },
    ocean: { wood: { hi: '#C4EAE2', body: '#5FA9A4', low: '#397179', deep: '#1D4650' }, bronze: { hi: '#FFF4E2', body: '#F6BC9C', low: '#CF7F60' }, rope: '#F1DDAE',
      top(c) { shape(c, (g) => { g.moveTo(-3, -139); g.bezierCurveTo(-15, -147, -11, -160, 0, -160); g.bezierCurveTo(11, -160, 15, -147, 3, -139); }, '#FF9A72', 2.4, (g) => { g.strokeStyle = '#FFF4E2'; g.lineWidth = 1.6; g.beginPath(); for (const q of [-9, -4.5, 0, 4.5, 9]) { g.moveTo(0, -139); g.quadraticCurveTo(q * 0.8, -148, q, -158); } g.stroke(); }); },
      nail(c) { c.save(); c.beginPath(); poly([[-21, -30], [21, -30], [20, -19], [-20, -19]])(c); c.clip(); for (let r = 0; r < 2; r++) for (let i = -4; i <= 4; i++) { const x = i * 7 + (r ? 3.5 : 0), y = -29 + r * 5; c.beginPath(); c.arc(x, y, 4.2, 0, Math.PI); c.closePath(); c.fillStyle = r ? WOOD.hi : WOOD.body; c.fill(); c.strokeStyle = WOOD.deep; c.lineWidth = 1.2; c.stroke(); } c.restore(); coral(c, -21, -18, 0.42, 3, PAINT3); },
      hem(c, w) { c.fillStyle = '#EAFBFF'; hemRow(c, w, 7, (p) => { const a = p(0, 0.93), b = p(0.55, 0.76), m = p(0.95, 0.83), n = p(0.62, 0.85), e = p(1, 0.93); c.moveTo(a[0], a[1]); c.quadraticCurveTo(p(0.15, 0.77)[0], p(0.15, 0.77)[1], b[0], b[1]); c.quadraticCurveTo(p(0.95, 0.74)[0], p(0.95, 0.74)[1], m[0], m[1]); c.quadraticCurveTo(n[0], n[1] - 2, n[0], n[1]); c.quadraticCurveTo(p(0.7, 0.92)[0], p(0.7, 0.92)[1], e[0], e[1]); c.closePath(); }); } },
    olympus: { wood: { hi: '#FFFFFF', body: '#E2E8F6', low: '#A9B6D4', deep: '#66749E' }, bronze: { hi: '#FFF0B0', body: '#FFC83D', low: '#C07E16' }, rope: '#FFD766',
      top(c) { for (const q of [-1, 1]) for (let i = 0; i < 3; i++) shape(c, (g) => { g.moveTo(q * 3, -146 + i * 2.6); g.quadraticCurveTo(q * (13 - i * 2), -158 + i * 4, q * (19 - i * 4), -153 + i * 4.4); g.quadraticCurveTo(q * (13 - i * 2), -146 + i * 3, q * 3, -143 + i * 2.6); }, i ? '#E2E8F6' : '#FFFFFF', 1.7); shape(c, (g) => g.arc(0, -147, 6.6, 0, TAU), GOLD, 2.4, (g) => { g.fillStyle = '#FFF0B0'; g.beginPath(); g.arc(-1.6, -149, 3.2, 0, TAU); g.fill(); }); },
      nail(c) { c.strokeStyle = GOLD; c.lineWidth = 1.9; c.lineJoin = 'miter'; c.beginPath(); for (let x = -17; x < 14; x += 11.4) { c.moveTo(x, -20); c.lineTo(x, -28); c.lineTo(x + 8.4, -28); c.lineTo(x + 8.4, -22.6); c.lineTo(x + 4.2, -22.6); } c.stroke(); },
      hem(c, w) { c.fillStyle = '#FFFFFF'; hemRow(c, w, 8, (p) => { const a = p(0.5, 0.75), b = p(0.9, 0.85), m = p(0.5, 0.95), d = p(0.1, 0.85); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(m[0], m[1]); c.lineTo(d[0], d[1]); c.closePath(); }); } },
  };
  let CARTL = CART.mortal_road;
  function dress() { CARTL = CART[NOW] || CART.mortal_road; WOOD = CARTL.wood; BRONZE = CARTL.bronze; ROPE = CARTL.rope; }
  const BAR_Y = -124, CLOTH_TOP = -117, CLOTH_H = 57, CLOTH_W = 34;
  function mix(a, b, u) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * u)).join(',') + ')'; }
  const tones = {};
  function tone(col) { return tones[col] || (tones[col] = { body: col, hi: mix(col, '#FFFFFF', 0.24), low: mix(col, '#1A1020', 0.28), deep: mix(col, '#1A1020', 0.52) }); }
  /** The rival's sign on the cloth, about 34 x 30 round (0, 0): one plain gold shape each, as on a painted vase. */
  const SIGN = {
    deianira(g) { g.moveTo(-9, 13); g.bezierCurveTo(-20, -4, -13, -15, 0, -15); g.bezierCurveTo(13, -15, 20, -4, 9, 13); g.lineTo(3, 13); g.bezierCurveTo(11, -2, 9, -8, 0, -8); g.bezierCurveTo(-9, -8, -11, -2, -3, 13); g.closePath(); },   // the centaur's horseshoe
    atalanta(g) { g.moveTo(0, -7); g.bezierCurveTo(8, -13, 17, -7, 15, 3); g.bezierCurveTo(13, 12, 6, 16, 0, 13); g.bezierCurveTo(-6, 16, -13, 12, -15, 3); g.bezierCurveTo(-17, -7, -8, -13, 0, -7); g.closePath(); g.moveTo(1, -9); g.quadraticCurveTo(2, -17, 12, -17); g.quadraticCurveTo(10, -9, 1, -9); g.closePath(); },   // the golden apple
    medea(g) { g.moveTo(-4, -15); g.bezierCurveTo(14, -20, 18, -4, 2, 0); g.bezierCurveTo(-7, 3, -3, 9, 14, 8); g.lineTo(14, 14); g.bezierCurveTo(-14, 18, -18, 2, -2, -4); g.bezierCurveTo(8, -8, 4, -12, -2, -9); g.lineTo(-13, -8); g.lineTo(-13, -13); g.closePath(); },   // the serpent
    circe(g) { g.moveTo(-14, -14); g.lineTo(14, -14); g.bezierCurveTo(14, -1, 9, 4, 3, 5); g.lineTo(3, 10); g.lineTo(10, 14); g.lineTo(-10, 14); g.lineTo(-3, 10); g.lineTo(-3, 5); g.bezierCurveTo(-9, 4, -14, -1, -14, -14); g.closePath(); },   // the goblet
    penthesilea(g) { g.moveTo(-17, -9); g.quadraticCurveTo(-9, -4, -5, -10); g.quadraticCurveTo(0, -4, 5, -10); g.quadraticCurveTo(9, -4, 17, -9); g.bezierCurveTo(18, 8, 8, 14, 0, 14); g.bezierCurveTo(-8, 14, -18, 8, -17, -9); g.closePath(); },   // the Amazons' shield
    ariadne(g) { for (const [a, b, c, d] of [[-15, -15, 30, 5], [-15, -15, 5, 30], [-15, 10, 30, 5], [10, -5, 5, 20], [-5, -5, 20, 5], [-5, -5, 5, 10]]) g.rect(a, b, c, d); },   // the maze
    pandora(g) { g.moveTo(-7, -15); g.lineTo(7, -15); g.lineTo(5, -9); g.bezierCurveTo(18, -4, 14, 9, 6, 14); g.lineTo(-6, 14); g.bezierCurveTo(-14, 9, -18, -4, -5, -9); g.closePath(); },   // the jar
    orpheus(g) { g.moveTo(-14, -15); g.bezierCurveTo(-8, -10, -16, 0, -10, 8); g.lineTo(-7, 14); g.lineTo(7, 14); g.lineTo(10, 8); g.bezierCurveTo(16, 0, 8, -10, 14, -15); g.lineTo(9, -15); g.bezierCurveTo(4, -9, 10, 0, 5, 6); g.lineTo(3, 6); g.lineTo(3, -8); g.lineTo(-3, -8); g.lineTo(-3, 6); g.lineTo(-5, 6); g.bezierCurveTo(-10, 0, -4, -9, -9, -15); g.closePath(); },   // the lyre
    ares(g) { g.moveTo(0, -18); g.lineTo(6, -8); g.lineTo(2.5, -5); g.lineTo(2.5, 3); g.lineTo(10, 3); g.lineTo(10, 7); g.lineTo(2.5, 7); g.lineTo(2.5, 15); g.lineTo(-2.5, 15); g.lineTo(-2.5, 7); g.lineTo(-10, 7); g.lineTo(-10, 3); g.lineTo(-2.5, 3); g.lineTo(-2.5, -5); g.lineTo(-6, -8); g.closePath(); },   // the sword
    hades(g) { g.moveTo(-11, -16); g.lineTo(-6, -8); g.lineTo(-6, -2); g.quadraticCurveTo(-5, 2, 0, 2); g.quadraticCurveTo(5, 2, 6, -2); g.lineTo(6, -8); g.lineTo(11, -16); g.lineTo(11, -1); g.quadraticCurveTo(10, 6, 2.5, 7); g.lineTo(2.5, 16); g.lineTo(-2.5, 16); g.lineTo(-2.5, 7); g.quadraticCurveTo(-10, 6, -11, -1); g.closePath(); },   // the bident
    poseidon(g) { g.moveTo(0, -18); g.lineTo(4, -10); g.lineTo(2.5, -10); g.lineTo(2.5, 0); g.lineTo(8.5, 0); g.lineTo(8.5, -8); g.lineTo(7, -8); g.lineTo(11, -15); g.lineTo(15, -8); g.lineTo(13, -8); g.lineTo(13, 5); g.lineTo(2.5, 5); g.lineTo(2.5, 16); g.lineTo(-2.5, 16); g.lineTo(-2.5, 5); g.lineTo(-13, 5); g.lineTo(-13, -8); g.lineTo(-15, -8); g.lineTo(-11, -15); g.lineTo(-7, -8); g.lineTo(-8.5, -8); g.lineTo(-8.5, 0); g.lineTo(-2.5, 0); g.lineTo(-2.5, -10); g.lineTo(-4, -10); g.closePath(); },   // the trident
    zeus(g) { g.moveTo(4, -18); g.lineTo(-12, 3); g.lineTo(-2, 3); g.lineTo(-6, 17); g.lineTo(12, -5); g.lineTo(2, -5); g.lineTo(9, -18); g.closePath(); },   // the thunderbolt
  };
  /* The cloth's outline in its own measure: u -1..1 across, v 0 (crossbar)..1 (hem). Four stages: whole, one tear, two, rags. */
  const CLOTH = [
    [[-1, 0], [1, 0], [1, 0.5], [1.02, 1], [0.68, 0.94], [0.34, 1], [0, 0.94], [-0.34, 1], [-0.68, 0.94], [-1.02, 1], [-1, 0.5]],
    [[-1, 0], [1, 0], [1, 0.5], [1.02, 1], [0.78, 0.95], [0.6, 0.98], [0.5, 0.74], [0.56, 0.62], [0.44, 0.4], [0.42, 0.66], [0.34, 0.76], [0.36, 1], [0, 0.94], [-0.34, 1], [-0.68, 0.94], [-1.02, 1], [-1, 0.5]],
    [[-1, 0], [1, 0], [1, 0.5], [1.02, 0.9], [0.86, 0.82], [0.72, 0.94], [0.58, 0.7], [0.62, 0.56], [0.44, 0.24], [0.42, 0.56], [0.3, 0.72], [0.34, 1], [0.02, 0.92], [-0.24, 1], [-0.3, 0.8], [-0.46, 0.7], [-0.4, 0.55], [-0.6, 0.6], [-0.74, 0.5], [-0.7, 0.42], [-0.98, 0.34]],
    [[-1, 0], [1, 0], [0.98, 0.3], [0.9, 0.62], [0.76, 0.46], [0.66, 0.6], [0.6, 0.3], [0.46, 0.14], [0.42, 0.42], [0.3, 0.86], [0.22, 0.66], [0.1, 0.78], [0.06, 0.4], [-0.06, 0.16], [-0.14, 0.46], [-0.2, 0.92], [-0.32, 0.72], [-0.46, 0.84], [-0.5, 0.36], [-0.66, 0.12], [-0.72, 0.38], [-0.86, 0.56], [-0.98, 0.26]],
  ];
  // the edges cut into short pieces, so that each of them can wave
  for (let n = 0; n < CLOTH.length; n++) { const P = CLOTH[n], o = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], k = Math.max(1, Math.ceil(Math.hypot((q[0] - p[0]) * CLOTH_W, (q[1] - p[1]) * CLOTH_H) / 13)); for (let j = 0; j < k; j++) o.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); }); CLOTH[n] = o; }
  /** Where a point of the cloth is now. w: { t, open, flap, push, h } */
  function warp(w, u, v) {
    const f = w.flap * v, a = w.t * 8.5 - v * 2.4 + u * 1.7;
    return [u * (CLOTH_W + 2.2 * v * Math.sin(w.t * 5.2 + 0.6)) + f * 2.4 * Math.sin(a * 0.8 + 1) + w.push * v, CLOTH_TOP + v * CLOTH_H * w.open - f * v * (3.2 + 4.6 * Math.sin(a)) - Math.abs(w.push) * v * v * 0.35];
  }
  function clothPath(c, P, w) { c.beginPath(); for (let i = 0; i < P.length; i++) { const q = warp(w, P[i][0], P[i][1]); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } c.closePath(); }
  function band(c, w, u0, u1, v0, v1, on) { if (!on) c.beginPath(); for (let i = 0; i <= 5; i++) { const q = warp(w, u0 + (u1 - u0) * i / 5, v0); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); } for (let i = 5; i >= 0; i--) { const q = warp(w, u0 + (u1 - u0) * i / 5, v1); c.lineTo(q[0], q[1]); } c.closePath(); }
  /** The cloth (or a torn-off half of it): colour, folds that wander with the wind, the gold hem, the sign; everything stops at the torn edge. */
  function paintCloth(c, P, w, T, sign, lw) {
    clothPath(c, P, w); c.fillStyle = T.body; c.fill(); c.save(); c.clip();
    for (const hi of [0, 1]) { c.fillStyle = hi ? T.hi : T.low; for (let i = 0; i < 4; i++) { const u = -0.86 + i * 0.52 + 0.07 * Math.sin(w.t * 3.1 + i * 2) * w.flap; band(c, w, u + (hi ? 0.2 : 0), u + (hi ? 0.27 : 0.17), 0, 1.05, i); } c.fill(); }   // SPEED: the four dark folds in one filling, the four light ones in another (they never touch)
    c.fillStyle = T.deep; band(c, w, -1.1, 1.1, 0, 0.07); c.fill();
    const f = SIGN[sign];
    if (f) { const m = warp(w, 0, 0.45), r = warp(w, 0.4, 0.45); c.save(); c.translate(m[0], m[1]); c.rotate(Math.atan2(r[1] - m[1], r[0] - m[0])); c.scale(0.98, 0.98 * Math.max(0.05, w.open)); c.beginPath(); f(c); c.strokeStyle = T.deep; c.lineWidth = 4; c.lineJoin = 'round'; c.stroke(); c.fillStyle = sign === 'zeus' || sign === 'ariadne' ? '#7A3B1E' : sign === 'circe' || sign === 'orpheus' ? '#8E5BB0' : '#FFD766'; c.fill(); c.restore(); }
    c.fillStyle = '#B87A1E'; band(c, w, -1.1, 1.1, 0.78, 0.95); c.fill(); c.fillStyle = GOLD; band(c, w, -1.1, 1.1, 0.8, 0.9); c.fill(); if (CARTL.hem) CARTL.hem(c, w);
    c.restore(); clothPath(c, P, w); c.strokeStyle = INK; c.lineWidth = lw || 2.6; c.lineJoin = 'round'; c.stroke();
  }
  /** One length of rope: ink under it, the strands on it. */
  function rope(c, P, w) { const p = (g) => { g.beginPath(); g.moveTo(P[0][0], P[0][1]); if (P.length === 3) g.quadraticCurveTo(P[1][0], P[1][1], P[2][0], P[2][1]); else g.bezierCurveTo(P[1][0], P[1][1], P[2][0], P[2][1], P[3][0], P[3][1]); }; c.lineCap = 'round'; p(c); c.strokeStyle = INK; c.lineWidth = w + 2.4; c.stroke(); p(c); c.strokeStyle = CARTL.links ? '#3A3350' : ROPE; c.lineWidth = w; c.stroke(); if (CARTL.links) { c.lineCap = 'butt'; c.setLineDash([w * 1.5, w * 0.7]); p(c); c.strokeStyle = ROPE; c.stroke(); c.setLineDash([]); c.lineCap = 'round'; } }
  /** A rope from (x, y): taut to the far end; once snapped it whips back over the outside and hangs down, frayed. */
  function pull(c, s, x, y, side, since) {
    if (since < 0) {   // taut: it goes up the road and fades out there
      const X = s.rope[0] + x * 0.55, Y = s.rope[1], a0 = c.globalAlpha, sag = s.go < 0 ? 9 : 0.7 * Math.sin(s.t * 60 + x), at = (u) => [x + (X - x) * u, y + (Y - y) * u + sag * 4 * u * (1 - u)];
      [[0, 0.55, 1], [0.55, 0.8, 0.7], [0.8, 1, 0.3]].forEach(([p, q, al]) => { c.globalAlpha = a0 * al; const A = at(p), B = at(q); rope(c, [A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], B], 3.8 - 1.6 * p); }); c.globalAlpha = a0;
      return;
    }
    const u = s.reduced ? 1 : clamp01(since / 0.3), e = 1 - (1 - u) * (1 - u), L = 50, sw = s.reduced ? 0 : 0.3 * Math.exp(-since * 2.2) * Math.sin(since * 11) + 0.05 * Math.sin(s.t * 4 + side), an = -Math.PI / 2 + Math.PI * e, lag = an - (1 - e) * 1.5;
    const d = (a, l) => [x + side * (Math.cos(a) * l + 3) + (u >= 1 ? Math.sin(sw) * l : 0), y + Math.sin(a) * l], E = d(an, L), M = d(lag + (1 - e) * 0.4, L * 0.36), N = d(lag + (1 - e) * 0.9, L * 0.74);
    rope(c, [[x, y], M, N, E], 3.4);
    c.strokeStyle = ROPE; c.lineWidth = 1.1; c.beginPath(); for (let i = -1; i <= 1; i++) { c.moveTo(E[0], E[1]); c.lineTo(E[0] + i * 3.4 + Math.cos(an) * 4 * side, E[1] + Math.sin(an) * 6 + (i ? 0 : 1.5)); } c.stroke();
    if (since < 0.12 && !s.reduced) { c.strokeStyle = '#FFFFFF'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4, r0 = 4 + since * 60, r1 = r0 + 7; c.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); c.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } c.stroke(); }
  }
  /** A wheel seen from behind: the tread with its studs running down, the hub outside. side: -1 | 1; hop: how far it is off the ground. */
  function wheel(c, x, side, roll, hop) {
    const r = 16, y = -r - hop;
    shape(c, (g) => g.ellipse(x, y, 6.4, r, 0, 0, TAU), WOOD.low, 2.6, (g) => {
      g.fillStyle = WOOD.body; g.fillRect(x - 3.2, y - r, 6.4, r * 2); g.fillStyle = BRONZE.body; g.fillRect(x - 7, y - r, 3.2, r * 2); g.fillRect(x + 3.8, y - r, 3.2, r * 2);
      g.fillStyle = INK; for (let i = 0; i < 7; i++) { const a = ((roll / r + i / 7 * TAU) % TAU + TAU) % TAU; if (a > Math.PI) continue; const Y = y - Math.cos(a) * r; g.fillRect(x - 5, Y - 1.1, 10, 1 + 1.6 * Math.sin(a)); }
    });
    shape(c, poly([[x + side * 6, y - 4], [x + side * 11, y - 2.6], [x + side * 11, y + 2.6], [x + side * 6, y + 4]]), BRONZE.body, 2, (g) => { g.fillStyle = BRONZE.hi; g.fillRect(x - 12, y - 5, 24, 3); });
  }
  function dustUnder(c, x, t, k) { for (let i = 0; i < 3; i++) { const u = ((t * 2.6 + i / 3 + k) % 1 + 1) % 1; c.globalAlpha = 0.6 * (1 - u); c.fillStyle = i % 2 ? LOOK.P.dust2 : LOOK.P.dust; c.beginPath(); c.arc(x + (i - 1) * 6 * u + 8 * k * u, -2 + 9 * u, 3 + 9 * u, 0, TAU); c.fill(); } c.globalAlpha = 1; }
  /** The stiff part of the cart never changes its shape, so it is two pictures, the mast and the board with its corners (SPEED: up to 130 drawings a frame before), made in steps of 1.4 of their size. */
  function paintMast(ctx) {
    // mast with its bronze rings and the point on top
    shape(ctx, poly([[-3.4, -139], [3.4, -139], [4.2, -36], [-4.2, -36]]), WOOD.body, 2.6, (g) => { g.fillStyle = WOOD.hi; g.fillRect(-3.6, -140, 2.4, 106); g.fillStyle = WOOD.low; g.fillRect(1.6, -140, 3, 106); });
    for (const y of [-58, -137]) shape(ctx, poly([[-5.4, y], [5.4, y], [5.4, y + 5], [-5.4, y + 5]]), BRONZE.body, 2, (g) => { g.fillStyle = BRONZE.hi; g.fillRect(-6, y, 5, 2.4); });
    if (CARTL.top) CARTL.top(ctx); else shape(ctx, (g) => { g.moveTo(0, -157); g.quadraticCurveTo(7, -147, 2.6, -139); g.lineTo(-2.6, -139); g.quadraticCurveTo(-7, -147, 0, -157); }, BRONZE.body, 2.4, (g) => { g.fillStyle = BRONZE.hi; g.beginPath(); g.ellipse(-2, -147, 1.8, 5.4, 0.2, 0, TAU); g.fill(); });
  }
  function paintBoard(ctx, T) {   // a board with planks, a rail in the rival's colour, bronze corners
    shape(ctx, (g) => { g.moveTo(-23, -40); g.quadraticCurveTo(-24, -45, -18, -45); g.lineTo(18, -45); g.quadraticCurveTo(24, -45, 23, -40); g.lineTo(21, -18); g.lineTo(-21, -18); }, WOOD.body, 3, (g) => {
      g.fillStyle = WOOD.hi; g.fillRect(-25, -46, 50, 5); g.fillStyle = WOOD.low; g.fillRect(-25, -25, 50, 8); g.fillStyle = T.body; g.fillRect(-25, -40, 50, 9); g.fillStyle = T.low; g.fillRect(-25, -33, 50, 2.4); g.fillStyle = GOLD; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 9 - 3, -35.5); g.lineTo(i * 9, -39); g.lineTo(i * 9 + 3, -35.5); g.lineTo(i * 9, -32.6); g.closePath(); g.fill(); }
      if (!CARTL.nail) { g.strokeStyle = WOOD.deep; g.lineWidth = 1.4; g.beginPath(); for (const x of [-12, 0, 11]) { g.moveTo(x, -31); g.lineTo(x, -17); } g.stroke(); }
    });
    if (CARTL.nail) CARTL.nail(ctx);
    for (const q of [-1, 1]) shape(ctx, poly([[q * 23, -31], [q * 17, -31], [q * 15, -18], [q * 21, -18]]), BRONZE.body, 1.8, (g) => { g.fillStyle = BRONZE.low; g.fillRect(-24, -22, 48, 5); });
  }
  function cartBody(ctx, T, px) {
    const U = util(), ok = U && U.cache && U.blit; let r = 0.95; while (r < 5.4 && r * 1.04 < (px || 2)) r *= Math.SQRT2; r = Math.round(r * 1000) / 1000;
    const pic = (key, w, h, ay, fn) => { const e = ok ? U.cache('road:' + NOW + ':cart:' + key, w, h, (c) => { c.lineCap = 'butt'; c.lineJoin = 'round'; fn(c, T); }, { res: r, ax: w / 2, ay }) : null; if (e && e.canvas && e.canvas.width > 1) U.blit(ctx, e, 0, 0, 1); else fn(ctx, T); };
    pic('mast', 48, 128, 162, paintMast); pic(T.body, 64, 35, 48, paintBoard);
  }
  RD.drawCart = (ctx, s) => {
    const T = tone(s.color || '#8E1B2C'), calm = !!s.reduced, go = s.go >= 0, gone = s.end === 'win', a0 = ctx.globalAlpha;
    const jk = calm ? 0 : Math.exp(-s.jerk * 11), rat = calm ? 0 : Math.exp(-s.hit * 9) * (go ? 0.4 : 1), lu = calm ? 0 : Math.max(0, 1 - s.lurch / 0.22), jolt = calm || !go ? 0 : Math.max(0, 1 - s.go / 0.3);
    const run = s.roll, bump = calm ? 0 : Math.abs(Math.sin(run * 0.17)) * (go ? 1.5 : 0.8) + 3.2 * lu * Math.sin(Math.min(1, s.lurch / 0.22) * Math.PI), hopL = bump + Math.max(0, jolt * 5 * Math.sin(s.go * 40)) + rat * 2.4 * Math.max(0, Math.sin(s.t * 70)), hopR = bump * 0.6 + Math.max(0, -jolt * 5 * Math.sin(s.go * 40)) + rat * 2.4 * Math.max(0, -Math.sin(s.t * 70));
    let lean = calm ? 0 : -Math.max(-0.13, Math.min(0.13, s.vy / 1900)) + 0.045 * s.sway * Math.sin(s.t * 13) + rat * 0.035 * Math.sin(s.t * 60) + jk * 0.03 * (s.seed & 1 ? 1 : -1);
    if (gone && !calm) lean += 0.07 * Math.sin(s.endT * 30) * Math.exp(-s.endT * 3);
    ctx.fillStyle = 'rgba(60,30,24,0.36)'; ctx.beginPath(); ctx.ellipse(0, 2, 41, 8, 0, 0, TAU); ctx.fill();
    if (go && !calm && !(s.end === 'miss')) { dustUnder(ctx, -28, s.t, -1); dustUnder(ctx, 28, s.t + 0.4, 1); ctx.globalAlpha = a0; }
    // under everything: the axle and the wheels
    ctx.save(); ctx.rotate(lean * 0.35);
    shape(ctx, poly([[-26, -19 - hopL], [26, -19 - hopR], [26, -13 - hopR], [-26, -13 - hopL]]), WOOD.low, 2.4);
    wheel(ctx, -29, -1, run * 10, hopL); wheel(ctx, 29, 1, run * 10 + 7, hopR);
    ctx.restore();
    ctx.save(); ctx.translate(0, -16 - (hopL + hopR) / 2); ctx.rotate(lean); ctx.translate(0, 16);
    // the ropes start in front of the mast, so they are behind the cloth
    if (!gone || s.endT < 0.35) { pull(ctx, s, -39, BAR_Y, -1, s.snap[0]); pull(ctx, s, 39, BAR_Y, 1, s.snap[1]); pull(ctx, s, 0, -141, 1, s.snap[2]); }
    cartBody(ctx, T, s.px);
    // the cloth: rolled up and tied until go, then it drops open; what is left of it shows how far he is
    const w = { t: s.t, open: 1, flap: calm ? 0 : 0.75 + 0.5 * s.sway + 0.7 * lu, push: calm ? 0 : (s.seed & 1 ? -7 : 7) * jk };
    if (!gone) {
      const d = go ? (calm ? 1 : clamp01(s.go / 0.24)) : 0, drop = d >= 1 ? 1 + (calm ? 0 : 0.1 * Math.exp(-(s.go - 0.24) * 9) * Math.sin((s.go - 0.24) * 26)) : d * d, L = s.left;
      if (drop > 0.02) { w.open = drop; w.flap *= d; paintCloth(ctx, CLOTH[L > 0.76 ? 0 : L > 0.5 ? 1 : L > 0.25 ? 2 : 3], w, T, s.sign); }
      if (d < 1) {   // the roll, thinner the more of it hangs down
        const y = CLOTH_TOP + 6 + d * d * CLOTH_H, h = 7.5 * (1 - 0.75 * d);
        shape(ctx, (g) => { g.moveTo(-CLOTH_W + 3, y - h); g.lineTo(CLOTH_W - 3, y - h); g.bezierCurveTo(CLOTH_W + 4, y - h, CLOTH_W + 4, y + h, CLOTH_W - 3, y + h); g.lineTo(-CLOTH_W + 3, y + h); g.bezierCurveTo(-CLOTH_W - 4, y + h, -CLOTH_W - 4, y - h, -CLOTH_W + 3, y - h); }, T.body, 2.6, (g) => { g.fillStyle = T.hi; g.fillRect(-40, y - h, 80, h * 0.55); g.fillStyle = T.low; g.fillRect(-40, y + h * 0.35, 80, h); g.fillStyle = GOLD; g.fillRect(-40, y + h * 0.05, 80, 1.8); });
        for (const q of [-1, 1]) { ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.ellipse(q * (CLOTH_W - 1), y, 2.2, h * 0.5, 0, 0, TAU); ctx.stroke(); }
        if (!go) for (const x of [-19, 0, 19]) rope(ctx, [[x - 1, BAR_Y], [x + 3, y], [x, y + h + 1]], 2.2);
      }
    } else {   // shreds are left on the bar
      for (let i = 0; i < 5; i++) { const x = -28 + i * 14, l = 9 + 6 * ((i * 7 + s.seed) % 3), sw = calm ? 0 : 5 * Math.sin(s.t * 16 + i); shape(ctx, poly([[x - 5, CLOTH_TOP], [x + 5, CLOTH_TOP], [x + 2 + sw, CLOTH_TOP + l], [x - 1 + sw * 0.6, CLOTH_TOP + l * 0.6]]), T.body, 2); }
    }
    bar(ctx, s, jk, go && !gone);
    ctx.restore();
    // what a hit throws off
    if (!calm && s.hits) for (const h of s.hits) { const u = (s.t - h.t) / 0.34; if (u >= 0 && u < 1) (h.go ? threads : sparks)(ctx, u, h.k, T); }
  };
  /** The crossbar is his health: gold on near-black, it runs out from right to left; what a hit took off is white for a moment. */
  function bar(c, s, jk, lit) {
    const hh = Math.max(9, 8 / Math.max(0.2, s.css || 1)) / 2, y = BAR_Y - (hh - 4.5), tw = s.reduced ? 0 : 1.6 * Math.exp(-s.twitch * 16) * (s.seed & 1 ? 1 : -1), X = -36, L = clamp01(s.left);
    const dt = Math.max(0, Math.min(0.1, s.t - (s.ghostT == null ? s.t : s.ghostT))); s.ghostT = s.t;
    if (s.ghost == null || s.ghost < L || !lit) s.ghost = L; else if (s.jerk > 0.08) s.ghost = Math.max(L, s.ghost - 2.6 * dt);
    c.save(); c.translate(0, tw);
    shape(c, (g) => { g.moveTo(-40, y - hh - 3); g.lineTo(40, y - hh - 3); g.lineTo(40, y + hh + 3); g.lineTo(-40, y + hh + 3); }, lit ? '#241410' : WOOD.low, 3, lit ? null : (g) => { g.fillStyle = WOOD.body; g.fillRect(-41, y - hh - 3, 82, hh + 2); g.fillStyle = WOOD.hi; g.fillRect(-41, y - hh - 2, 82, 2.4); });
    if (lit) {
      const miss = s.end === 'miss';
      if (s.ghost > L + 0.004 && !miss) { c.fillStyle = '#FFFFFF'; c.fillRect(X + 72 * L, y - hh, 72 * (s.ghost - L), hh * 2); }
      const w = L > 0 ? Math.max(5, 72 * L) : 0, on = s.reduced ? 1 : clamp01(s.go / 0.18);      // a rest is always seen: an empty bar is a broken banner
      if (miss && w) { const q = s.endT < 0.12 ? 1 : clamp01((0.34 - s.endT) / 0.16), al = c.globalAlpha; c.fillStyle = GOLD; c.fillRect(X, y - hh, w, hh * 2); c.globalAlpha = al * q; c.fillStyle = '#FFFFFF'; c.fillRect(X - 1.5 * q, y - hh - 2.5 * q, w + 3 * q, hh * 2 + 5 * q); c.globalAlpha = al; }      // lost: what is left of it lights up once
      else if (w > 0.3) { c.fillStyle = jk > 0.55 ? '#FFF3C4' : GOLD; c.fillRect(X, y - hh, w * on, hh * 2); c.fillStyle = '#FFE999'; c.fillRect(X, y - hh, w * on, hh * 0.7); c.fillStyle = '#D98E17'; c.fillRect(X, y + hh * 0.5, w * on, hh * 0.5); }
      if (!s.reduced && s.go < 0.42 && s.go > 0.12) { const g = (s.go - 0.12) / 0.3; c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); poly([[X + 72 * g - 5, y + hh], [X + 72 * g + 1, y - hh], [X + 72 * g + 8, y - hh], [X + 72 * g + 2, y + hh]])(c); c.closePath(); c.fill(); }
    }
    for (const q of [-1, 1]) shape(c, (g) => g.ellipse(q * 41.5, y, 5, hh + 4.6, 0, 0, TAU), BRONZE.body, 2.4, (g) => { g.fillStyle = BRONZE.hi; g.beginPath(); g.ellipse(q * 41.5 - 1.4, y - 3, 2, 3, 0, 0, TAU); g.fill(); });
    c.restore();
  }
  /** Threads that fly off the cloth: four, each curling on its own arc. */
  function threads(c, u, k, T) {
    const x0 = ((k * 37) % 40) - 20, y0 = -100 + (k * 23) % 26; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const a = -2.6 + i * 0.7 + ((k * 13 + i * 7) % 10) / 14, r = 12 + 34 * u * (1 + 0.24 * i), x = x0 + Math.cos(a) * r, y = y0 + Math.sin(a) * r * 0.8 + 38 * u * u, b = a + u * 5 * (i % 2 ? 1 : -1), l = 4.5 + i * 0.7; c.globalAlpha = 1 - u * u; for (const [w, col] of [[3.4, INK], [1.7, i === 3 ? GOLD : T.hi]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(x - Math.cos(b) * l, y - Math.sin(b) * l); c.quadraticCurveTo(x + Math.sin(b) * 5, y - Math.cos(b) * 5, x + Math.cos(b) * l, y + Math.sin(b) * l); c.stroke(); } }
    c.globalAlpha = 1;
  }
  /** Before go: a knock on wood and bronze. */
  function sparks(c, u, k) {
    const x0 = ((k * 29) % 30) - 15, y0 = -112 + (k * 17) % 60; c.lineCap = 'round'; c.globalAlpha = 1 - u;
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + k, r = 5 + 26 * u, l = 8 * (1 - u) + 1; c.strokeStyle = i % 2 ? '#FFFFFF' : '#FFD766'; c.lineWidth = 2.6 * (1 - u) + 0.6; c.beginPath(); c.moveTo(x0 + Math.cos(a) * r, y0 + Math.sin(a) * r); c.lineTo(x0 + Math.cos(a) * (r + l), y0 + Math.sin(a) * (r + l)); c.stroke(); }
    c.globalAlpha = 1;
  }
  /* The rip: from top to bottom, along a jagged line; two halves with the same line on them. */
  const RIP = [[0.04, 0], [-0.08, 0.14], [0.1, 0.27], [-0.04, 0.41], [0.12, 0.55], [-0.1, 0.69], [0.06, 0.83], [-0.02, 0.97]];
  const HALF = [-1, 1].map((q) => { const o = [[q, 0], [q * 0.5, 0]].concat(RIP), hem = q < 0 ? [[-0.34, 0.9], [-0.68, 0.95], [-0.96, 0.8]] : [[0.3, 0.95], [0.62, 0.86], [0.98, 0.94]]; return o.concat(hem, [[q * 0.98, 0.5], [q, 0.25]]); });
  /** The torn cloth. s: { u: 0..1 of its flight, t, color, sign, seed }; the caller moves it past him. */
  RD.drawHalves = (ctx, s) => {
    const T = tone(s.color || '#8E1B2C'), u = s.u, a0 = ctx.globalAlpha;
    ctx.globalAlpha = a0 * clamp01((1 - u) / 0.35);
    for (const i of [0, 1]) { const q = i ? 1 : -1, e = u * (2 - u); ctx.save(); ctx.translate(q * (4 + 74 * e), -90 - 26 * Math.sin(u * Math.PI) + 10 * u); ctx.rotate(q * (0.15 + 1.5 * e)); ctx.scale(1, 1 - 0.25 * Math.sin(u * 7 + i)); ctx.translate(-q * 15, 90); paintCloth(ctx, HALF[i], { t: s.t * 1.9 + i, open: 1, flap: 0.8 + 2.6 * u, push: q * 9 * Math.sin(u * 9) }, T, s.sign, 2.8); ctx.restore(); }
    ctx.globalAlpha = a0;
  };
  /** The piece of cloth that flies to the rival's face (ui.js), centred on (0, 0), about 34 wide: it folds over and opens again. */
  RD.drawScrap = (ctx, s) => {
    const T = tone(s.color || '#8E1B2C'), k = Math.cos(s.u * 9), f = Math.sin(s.u * 14), P = [[-16, -12 + 3 * f], [-4, -15 - 2 * f], [9, -11 + 3 * f], [17, -13 - 2 * f], [13, -2 + 2 * f], [18, 8 - 3 * f], [7, 6 + 3 * f], [2, 14 - 2 * f], [-6, 8 + 3 * f], [-17, 11 - 3 * f], [-13, 0]];
    ctx.save(); ctx.scale(Math.max(0.22, Math.abs(k)), 1); shape(ctx, poly(P), k < 0 ? T.low : T.body, 2.6, (g) => { g.fillStyle = k < 0 ? T.deep : T.hi; g.fillRect(-9, -20, 4, 40); g.fillRect(6, -20, 3, 40); g.fillStyle = GOLD; g.beginPath(); poly([[-20, 5 + 2 * f], [20, 1 - 3 * f], [20, 6 - 3 * f], [-20, 10 + 2 * f]])(g); g.fill(); }); ctx.restore();
  };
  RD._worlds = WORLDS; RD._tiles = TILE; RD._paint = PAINT; RD._lerp = lerp; RD._clamp01 = clamp01;
  RD.SIGN = SIGN;   // RIVALS (S1): the worlds' own rivals bring their signs, RD.SIGN.<id> = (g) => a closed path, about 34 x 30 round (0, 0)
  G.ART_ROAD = RD;
})(window.G);
