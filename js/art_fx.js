/* BETRAYER'S ROAD: js/art_fx.js
 * Procedural canvas art for projectiles (every weapon, Apotheosis, enemy shot and boss attack),
 * effects, telegraphs, pickups, allies (summons) and icons. CONTRACT.md: G.ART (art_fx part).
 * DUEL §3.10, §4.4 and §4.7 add the duel FX kinds, relic tints and decals, and the Loom art (urn, shards, spindle, thread, icons).
 * ECONOMY §1.2, §9.5 add the Fate Thread pickups (fate_thread, fate_skein), their effects (fate_collect, fate_skein_burst),
 * the training icons (drawIcon 'train' atk|spc|ult|oath, 'ui' train) and the optional train_up / train_max effects.
 * Plain browser JS, no modules. Static parts are pre-rendered to small offscreen canvases.
 */
window.G = window.G || {};
(() => {
  'use strict';
  const G = window.G;
  G.ART = G.ART || {};
  const ART = G.ART;

  // ---------------------------------------------------------------- constants
  const TAU = Math.PI * 2;
  const PI = Math.PI;
  const HAS_DOM = typeof document !== 'undefined' && typeof document.createElement === 'function';
  const DPR = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
  const OS = Math.max(2, Math.min(3, Math.round(DPR * 1.5)));   // sprite oversample

  // RESTYLE §2.1: the cartoon ink (G.DATA.CARTOON.ink)
  const INK = (G.DATA && G.DATA.CARTOON && typeof G.DATA.CARTOON.ink === 'string') ? G.DATA.CARTOON.ink : '#1A1020';
  const MAG = '#FF3D7F';
  const MAG_D = '#A3214F';
  const MAG_L = '#FF9FC2';
  const WHITE = '#FFFFFF';
  const TEAL = '#5CF2D6';
  const TELE = '#FF3B3B';
  const SAFE = '#6BE36B';
  const GOLD = '#FFD54A';
  const GOLD_RIM = '#B8860B';
  const SPIRIT = '#FFE9A8';
  const HAZ = '#7A1F4A';

  // One light direction for the whole game: the light comes from the upper left.
  const LX = 0.55, LY = 0.83;
  let inkMul = 1;          // icons draw thicker ink
  let inkCol = INK;        // spectral hostile sprites use a magenta ink
  let ICON = false;        // true while drawing an icon (no streaks or halos)
  const iw = (w) => w * inkMul;
  // RESTYLE §2.1 cartoon outline: projectiles and fx sprites get ~1.6x the old ink (about 2.0 world units)
  const SPRITE_INK = 1.6;

  const perfNow = (typeof performance !== 'undefined' && performance && typeof performance.now === 'function')
    ? () => performance.now() : () => Date.now();
  const clock = () => perfNow() / 1000;

  const EMPTY = Object.freeze({});
  const NOD = [];
  const DASH_AIM = [7, 6];
  const DASH_PATH = [2, 9];
  const DASH_RING = [10, 7];
  const DASH_SHORT = [4, 4];

  // ---------------------------------------------------------------- small helpers
  function num(v, d) { return (typeof v === 'number' && v === v && v !== Infinity && v !== -Infinity) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function eOut(t) { return 1 - (1 - t) * (1 - t); }
  function eOut3(t) { const u = 1 - t; return 1 - u * u * u; }
  function hashi(n) {
    n |= 0;
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    n ^= n >>> 16;
    return (n >>> 0) / 4294967296;
  }
  function rnd(seed, i) { return hashi((seed * 374761393 + i * 668265263) | 0); }
  const SH = new Map();
  function strHash(s) {
    let h = SH.get(s);
    if (h !== undefined) return h;
    h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h >>>= 0;
    if (SH.size < 4000) SH.set(s, h);
    return h;
  }
  function angU(a) { a = num(a, 0); return (a > 13 || a < -13) ? a * PI / 180 : a; }
  function sprU(a, d) { a = num(a, d); return a > TAU + 0.01 ? a * PI / 180 : a; }
  function viewW() { const v = G.DATA && G.DATA.VIEW; return (v && num(v.w, 0)) || 960; }
  function viewH() { const v = G.DATA && G.DATA.VIEW; return (v && num(v.h, 0)) || 540; }
  function lanesY() { const v = G.DATA && G.DATA.VIEW; return (v && Array.isArray(v.lanes) && v.lanes.length === 3) ? v.lanes : LANES_DEF; }
  const LANES_DEF = [335, 405, 475];
  function roadTop() { const v = G.DATA && G.DATA.VIEW; return (v && num(v.roadTop, 0)) || 300; }
  function roadBottom() { const v = G.DATA && G.DATA.VIEW; return (v && num(v.roadBottom, 0)) || 510; }

  const WARNED = new Set();
  function warnOnce(key, e) {
    if (WARNED.has(key) || WARNED.size > 60) return;
    WARNED.add(key);
    try { console.warn('[art_fx] ' + key + ': ' + (e && e.message ? e.message : e)); } catch (_) { /* no console */ }
  }

  function mk(w, h) {
    if (!HAS_DOM) return null;
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.ceil(w));
    c.height = Math.max(1, Math.ceil(h));
    return c;
  }
  function hexRgb(h) {
    if (typeof h !== 'string' || h[0] !== '#') return [255, 255, 255];
    if (h.length === 4) return [parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16), parseInt(h[3] + h[3], 16)];
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  }
  function rgba(hex, a) { const c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; }

  // ---------------------------------------------------------------- path helpers
  function pC(g, x, y, r) { g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU); }
  function pE(g, x, y, rx, ry, rot) {
    rot = rot || 0;
    g.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
    g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, TAU);
  }
  function pR(g, x, y, w, h, r) {
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arcTo(x + w, y, x + w, y + r, r);
    g.lineTo(x + w, y + h - r); g.arcTo(x + w, y + h, x + w - r, y + h, r);
    g.lineTo(x + r, y + h); g.arcTo(x, y + h, x, y + h - r, r);
    g.lineTo(x, y + r); g.arcTo(x, y, x + r, y, r); g.closePath();
  }
  function pP(g, a) { g.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) g.lineTo(a[i], a[i + 1]); g.closePath(); }
  // a soft 4-point sparkle
  function pStar(g, x, y, r, ri, rot) {
    rot = rot || 0;
    for (let k = 0; k < 4; k++) {
      const a = rot + k * PI / 2 - PI / 2, b = a + PI / 4;
      const tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r;
      if (k === 0) g.moveTo(tx, ty);
      const na = a + PI / 2;
      g.quadraticCurveTo(x + Math.cos(b) * ri, y + Math.sin(b) * ri, x + Math.cos(na) * r, y + Math.sin(na) * r);
    }
    g.closePath();
  }

  // A form: base fill, a shadow plane away from the light, a light edge toward it, then the ink outline.
  // Paths must not overlap themselves (each subpath starts with moveTo).
  function form(g, path, base, shadow, light, inkW, sd, ld) {
    g.beginPath(); path(g); g.fillStyle = base; g.fill();
    if ((shadow && sd) || (light && ld)) {
      g.save(); g.beginPath(); path(g); g.clip();
      if (shadow && sd) {
        g.beginPath(); path(g); g.save(); g.translate(-LX * sd, -LY * sd); path(g); g.restore();
        g.fillStyle = shadow; g.fill('evenodd');
      }
      if (light && ld) {
        g.beginPath(); path(g); g.save(); g.translate(LX * ld, LY * ld); path(g); g.restore();
        g.fillStyle = light; g.fill('evenodd');
      }
      g.restore();
    }
    if (inkW > 0) { g.beginPath(); path(g); g.lineWidth = inkW; g.strokeStyle = inkCol; g.stroke(); }
  }
  function F(g, path, P, k, inkW, sd, ld) { form(g, path, P[k], P[k + 'D'], P[k + 'L'], inkW, sd, ld); }
  function inkLine(g, path, w) { g.beginPath(); path(g); g.lineWidth = w; g.strokeStyle = inkCol; g.stroke(); }
  // an outlined thick stroke: limbs, handles, stems
  function limb(g, pts, w, base, light) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
    g.strokeStyle = inkCol; g.lineWidth = w + iw(2.2); g.stroke();
    g.strokeStyle = base; g.lineWidth = w; g.stroke();
    if (light) {
      g.save(); g.translate(-LX * w * 0.22, -LY * w * 0.22);
      g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
      g.strokeStyle = light; g.lineWidth = w * 0.32; g.stroke(); g.restore();
    }
  }
  function limbQ(g, x0, y0, cx, cy, x1, y1, w, base, light) {
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1);
    g.strokeStyle = inkCol; g.lineWidth = w + iw(2.2); g.stroke();
    g.strokeStyle = base; g.lineWidth = w; g.stroke();
    if (light) {
      g.save(); g.translate(-LX * w * 0.22, -LY * w * 0.22);
      g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1);
      g.strokeStyle = light; g.lineWidth = w * 0.32; g.stroke(); g.restore();
    }
  }
  function ringS(g, x, y, r, w, col) {
    g.beginPath(); g.arc(x, y, r, 0, TAU);
    g.strokeStyle = inkCol; g.lineWidth = w + iw(2); g.stroke();
    g.strokeStyle = col; g.lineWidth = w; g.stroke();
  }
  function halo(g, x, y, rx, ry, col, a) {
    g.save(); g.translate(x, y); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.4, rgba(col, a * 0.45)); gr.addColorStop(1, rgba(col, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, TAU); g.fill(); g.restore();
  }
  function streak(g, x0, x1, w, col, a) {
    if (ICON) return;
    const gr = g.createLinearGradient(x0, 0, x1, 0);
    gr.addColorStop(0, rgba(col, 0)); gr.addColorStop(1, rgba(col, a));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x1, -w / 2); g.lineTo(x0, 0); g.lineTo(x1, w / 2); g.closePath(); g.fill();
  }

  // ---------------------------------------------------------------- palettes
  // Every palette uses the same role keys, so a hostile palette can recolour any weapon shape (boss kits, §7.1).
  function pal(a, b, c, extra) {
    b = b || a; c = c || b;
    const p = { a: a[0], aD: a[1], aL: a[2], b: b[0], bD: b[1], bL: b[2], c: c[0], cD: c[1], cL: c[2], core: WHITE, glow: a[0], hostile: false };
    if (extra) for (const k in extra) p[k] = extra[k];
    return p;
  }
  const K = {
    bronze: ['#C9862B', '#8A5A1E', '#F2C46D'],
    bronzeHi: ['#D9A048', '#8A5A1E', '#FFE08A'],
    wood: ['#8E5C32', '#55341A', '#C08A56'],
    shaft: ['#A8723E', '#64401F', '#D8A46A'],
    gold: ['#FFD54A', '#B8860B', '#FFF3B0'],
    goldDeep: ['#E0A040', '#8A5A1E', '#F2C46D'],
    ivory: ['#EDE4CC', '#B3A78A', '#FFFFFF'],
    white: ['#F5F5F0', '#BDB8AA', '#FFFFFF'],
    silver: ['#E6EEF5', '#9AA6B4', '#FFFFFF'],
    venom: ['#7CFF6B', '#2F9A2A', '#E0FFD8'],
    robe: ['#CFF5C2', '#6FBF5E', '#F4FFF0'],
    violet: ['#5B2A86', '#36154F', '#8A5AB8'],
    leaf: ['#5E9A3A', '#2E5A1E', '#9CD46A'],
    hunter: ['#3E7A3A', '#22481F', '#6FAE5E'],
    clay: ['#B5532E', '#7A3018', '#D9784A'],
    seagreen: ['#1F7A74', '#0E4A46', '#7FD8C8'],
    pink: ['#F4A6B8', '#C87088', '#FFE0EA'],
    lilac: ['#B06BFF', '#6A2EB0', '#E8D0FF'],
    purple: ['#8E5BFF', '#4B2A99', '#D4BDFF'],
    sky: ['#9CC8F0', '#4A7AB0', '#E0F0FF'],
    spirit: ['#FFE9A8', '#D9B866', '#FFF9E6'],
    threadRed: ['#D3242E', '#8A1018', '#F0707A'],
    grape: ['#6B2E7A', '#3A1446', '#A060B8'],
    frog: ['#6BCB3A', '#2E7A1E', '#C8F59A'],
    brew: ['#24401F', '#0E1A0D', '#7CFF6B'],
    cork: ['#8A5A2E', '#5A3A1E', '#B88050'],
    orange: ['#FFB347', '#D8641E', '#FFE2A0'],
    ember: ['#B8361E', '#6E1A0A', '#E8703A'],
    hostile: [MAG, MAG_D, MAG_L],
    hostile2: ['#E8306E', '#8A1A42', '#FFB8D0'],
    hostile3: ['#FF5A92', '#B02A5C', '#FFD0E0'],
  };
  const HOST = pal(K.hostile, K.hostile2, K.hostile3, { core: WHITE, glow: MAG, hostile: true });

  const PL = {
    club: pal(K.wood, K.gold),
    labours: pal(['#8A5A2E', '#4E3018', '#C08A50'], K.gold, null, { band: true, glow: '#FFD54A' }),
    spear: pal(K.bronze, K.shaft),
    discus: pal(K.bronzeHi),
    hoplon: pal(K.bronze, ['#A86A22', '#6E4414', '#D9A050'], K.gold),
    robe: pal(K.robe, K.violet, K.gold, { glow: '#7CFF6B' }),
    shirt: pal(K.orange, K.ember, K.gold, { glow: '#FF9A3A', fire: true }),
    dart: pal(K.venom, K.shaft, K.hunter),
    vial: pal(K.brew, K.cork),
    arrow: pal(K.bronze, K.shaft, K.white),
    moon: pal(['#E8EEF8', '#8C9AB8', '#FFFFFF'], ['#C8D4EA', '#7A88A8', '#FFFFFF'], ['#BFD8FF', '#7A98C8', '#FFFFFF'], { glow: '#CFE0FF' }),
    tusk: pal(K.ivory, K.shaft, ['#5A3A22', '#2E1E10', '#8A6A4A']),
    apple: pal(['#FFC83A', '#D9881A', '#FFF0A0'], K.wood, K.leaf),
    reticle: pal(K.hunter, K.gold),
    tooth: pal(K.ivory, ['#C8BCA0', '#8A7E64', '#E8DEC4']),
    orb: pal(K.purple, null, null, { glow: '#9B6BFF' }),
    cauldron: pal(K.bronze, K.frog),
    tuft: pal(['#FFD66B', '#C9962B', '#FFF3C0']),
    wand: pal(K.seagreen, K.pink, null, { core: '#E9F7EF', glow: '#7FE8D0' }),
    sorcery: pal(K.gold, K.pink, ['#7FD8C8', '#1F7A74', '#E0FFF8'], { core: WHITE, glow: '#FFC0D8' }),
    goblet: pal(K.goldDeep, ['#D9A8F0', '#9A5AC0', '#F4E0FF']),
    woven: pal(K.seagreen, ['#D8E4E8', '#98A8AE', '#FFFFFF']),
    flower: pal(['#F5F8F2', '#C0CCBC', '#FFFFFF'], K.gold, K.leaf),
    labrys: pal(K.bronze, K.wood, K.silver),
    cyclone: pal(K.bronzeHi, K.wood, ['#BFE4FF', '#6A9AC8', '#FFFFFF'], { glow: '#9CD4FF' }),
    pelta: pal(K.silver, K.bronze),
    spiritP: pal(K.spirit, ['#F2D88A', '#C9A85A', '#FFF6D8'], null, { ink: '#8E6A2A' }),
    horn: pal(K.bronze, K.spirit),
    thread: pal(K.threadRed, K.gold),
    star: pal(['#FFD66B', '#C9962B', '#FFF6D0'], null, null, { core: '#FFFDF0', glow: '#FFE08A' }),
    vine: pal(K.leaf, K.grape, ['#4A6A2A', '#2A3E16', '#7A9A4A']),
    gift: pal(['#F5ECD9', '#C8B896', '#FFFFFF'], ['#E05A9B', '#9A2A64', '#FF9AC8'], K.gold),
    hope: pal(['#FFF2B0', '#E0B850', '#FFFFFF'], null, null, { glow: '#FFE9A0' }),
    lyre: pal(['#FFD66B', '#B8901E', '#FFF3C0'], ['#B07A3A', '#6E4418', '#D9A866'], ['#FFF6D8', '#D9C89A', '#FFFFFF']),
    lyreGods: pal(['#FFF0A0', '#C9A030', '#FFFFFF'], ['#6FAE3E', '#3A6A1E', '#A8DC78'], ['#FFFFFF', '#D9C89A', '#FFFFFF'], { glow: '#FFF3C0' }),
    note: pal(['#FFD66B', '#B8901E', '#FFF6C0']),
    lament: pal(K.sky, ['#FFD66B', '#B8901E', '#FFF6C0']),
    echo: pal(K.spirit, null, null, { ink: '#8E6A2A' }),
    serpent: pal(['#FFC24A', '#B8761E', '#FFF0A0'], ['#FFE8A0', '#D9B060', '#FFFFFF'], ['#FF8A2A', '#B8501A', '#FFD0A0']),
    sown: pal(['#C98A40', '#8A5A1E', '#F2C46D'], K.clay, K.gold),
    army: pal(K.clay, K.bronzeHi, K.gold),
    pig: pal(K.pink, ['#E07A94', '#9A4A60', '#FFC0D0']),
    gpig: pal(K.gold, ['#E0A040', '#8A5A1E', '#FFE08A']),
    ball: pal(K.threadRed, K.gold),
    jar: pal(['#C2622D', '#7A3A18', '#E0905A'], ['#1A1A1A', '#000000', '#3A3A3A'], ['#B06BFF', '#6A2EB0', '#E8D0FF']),
    lion: pal(['#E0A040', '#8A5A1E', '#FFD27A'], ['#B8762A', '#6E4414', '#E0A050']),
    rider: pal(['#8FB8B0', '#4E7470', '#C8E8E0'], ['#7AA49C', '#40605C', '#B8DCD4'], K.hostile, { ink: MAG_D, hostile: true, glow: MAG }),
    chaosF: pal(['#C8A0FF', '#7A4AC8', '#F0E4FF'], null, null, { glow: '#C8A0FF' }),
  };
  // wisps of the Jar of Ills (§4.8): Burn, Frost, Shock, plus All the Gifts' Gold and Woe
  const WISP = {
    ill: pal(K.lilac, null, null, { glow: '#B06BFF' }),
    burn: pal(['#FF8A2A', '#C8501A', '#FFE0A0'], null, null, { glow: '#FF9A3A' }),
    frost: pal(['#9CE0FF', '#4A8AC8', '#FFFFFF'], null, null, { glow: '#BFEFFF' }),
    shock: pal(['#FFF27A', '#C8A02A', '#FFFFFF'], null, null, { glow: '#FFF6A0', zig: true }),
    gold: pal(K.gold, null, null, { glow: '#FFE08A' }),
    // the player's woes: a violet body with an amber core and a gold trail (warm = the player's, §14.1)
    woe: pal(['#8A5AC8', '#4A2A78', '#D8C0FF'], null, null, { glow: '#FFC848', core: '#FFE08A', trail: '#FFC83A' }),
  };
  const WOE = pal(['#6A54A0', '#3A2C5C', '#9A88C8'], ['#FFB020', '#B8760B', '#FFE08A'], null, { glow: '#FFD54A', core: '#FFF6D0', rim: '#FFC848' });
  const PF = {
    fire: { a: '#FF7A1A', b: '#FFB347', core: '#FFF4C8', ol: '#7A2A0A', glow: '#FF8A2A' },
    gold: { a: '#FFB020', b: '#FFD54A', core: '#FFFCE8', ol: '#7A4A0A', glow: '#FFD54A' },
    mag: { a: MAG, b: '#FF9FC2', core: WHITE, ol: '#5A0F2A', glow: MAG },
    teal: { a: '#26B39C', b: TEAL, core: '#EFFFFB', ol: '#0B3B35', glow: TEAL },
    green: { a: '#3FCF4A', b: '#7CFF6B', core: '#F0FFE8', ol: '#14501A', glow: '#7CFF6B' },
  };

  // ---------------------------------------------------------------- emblems
  // Each emblem draws one object in world units, centred on (0, 0), pointing +x when it has a direction.
  function knot(g, x, y, r, P) {
    g.beginPath(); pE(g, x, y, r, r * 0.75, 0.3); g.fillStyle = P.aD; g.fill();
    g.beginPath(); pE(g, x - 0.35, y - 0.35, r * 0.45, r * 0.3, 0.3); g.fillStyle = P.aL; g.fill();
  }
  function clubPath(q) {
    q.moveTo(-20, -2.1); q.quadraticCurveTo(-5, -3.1, 5, -5.4);
    q.bezierCurveTo(13, -8.2, 21, -6.6, 21.2, 0); q.bezierCurveTo(21, 6.6, 13, 8.2, 5, 5.4);
    q.quadraticCurveTo(-5, 3.1, -20, 2.1); q.bezierCurveTo(-22.2, 1.6, -22.2, -1.6, -20, -2.1); q.closePath();
  }
  function E_club(g, P) {
    form(g, clubPath, P.a, P.aD, P.aL, 0, 4.2, 1.3);
    g.save(); g.beginPath(); clubPath(g); g.clip();
    g.globalAlpha = 0.55; g.strokeStyle = P.aD; g.lineWidth = 0.7;
    g.beginPath(); g.moveTo(-18, -0.7); g.quadraticCurveTo(0, -1.8, 15, -3.2); g.moveTo(-14, 1); g.quadraticCurveTo(2, 1.8, 13, 3.2); g.stroke();
    g.globalAlpha = 1;
    if (P.band) {
      g.fillStyle = P.b; g.fillRect(-8, -7, 2.8, 14); g.fillRect(1.2, -8, 2.8, 16);
      g.fillStyle = P.bL; g.fillRect(-8, -7, 1, 14); g.fillRect(1.2, -8, 1, 16);
      g.fillStyle = P.bD; g.fillRect(-5.8, -7, 0.6, 14); g.fillRect(3.4, -8, 0.6, 16);
    }
    g.restore();
    inkLine(g, clubPath, iw(1.5));
    knot(g, 10, -2.6, 1.8, P); knot(g, 15.5, 2.8, 1.5, P); knot(g, -0.5, 1.2, 1.2, P);
  }
  function E_flame(g, P, f) {
    const sw = f === 0 ? -1.4 : (f === 1 ? 0.2 : 1.6);
    const p = (q) => {
      q.moveTo(0, 6); q.bezierCurveTo(-6.2, 6, -6.6, -0.5, -3.4, -4.2);
      q.quadraticCurveTo(-1 + sw * 0.6, -7.5, sw * 1.3, -12.5);
      q.quadraticCurveTo(3 + sw * 0.4, -6.5, 4.2, -3.6); q.bezierCurveTo(6.8, -0.5, 6.2, 6, 0, 6); q.closePath();
    };
    g.beginPath(); p(g); g.fillStyle = P.a; g.fill(); g.lineWidth = iw(1); g.strokeStyle = P.ol || inkCol; g.stroke();
    g.save(); g.translate(0, 2.2); g.scale(0.66, 0.66); g.beginPath(); p(g); g.fillStyle = P.b; g.fill(); g.restore();
    g.save(); g.translate(0, 3.7); g.scale(0.34, 0.36); g.beginPath(); p(g); g.fillStyle = P.core; g.fill(); g.restore();
  }
  function E_labours(g, P, f) {
    // Twelve Labours: the club banded in gold, its head wreathed in golden fire
    for (let k = 0; k < 3; k++) {
      g.save(); g.translate(17 + (k === 1 ? 4 : 0), (k - 1) * 6.5); g.rotate((k - 1) * 0.9 + PI / 2); g.scale(0.75, 0.75);
      E_flame(g, PF.gold, (f + k) % 3); g.restore();
    }
    E_club(g, P);
  }
  function E_spear(g, P, len, headLen, headW) {
    const h = len / 2, hx = h - headLen;
    if (!P.hostile) streak(g, -h - 18, -h + 4, 2.6, WHITE, 0.35);
    form(g, (q) => pR(q, -h, -1.25, len - headLen + 2, 2.5, 1.2), P.b, P.bD, P.bL, iw(1.1), 1.1, 0.6);
    form(g, (q) => pP(q, [-h + 0.5, -1.7, -h - 4.5, 0, -h + 0.5, 1.7]), P.a, P.aD, P.aL, iw(1), 1, 0.5);
    form(g, (q) => { q.moveTo(hx, 0); q.quadraticCurveTo(hx + headLen * 0.45, -headW, h, 0); q.quadraticCurveTo(hx + headLen * 0.45, headW, hx, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), headW * 0.7, 0.7);
    g.strokeStyle = P.hostile ? WHITE : P.aD; g.lineWidth = 0.6; g.beginPath(); g.moveTo(hx + 1.5, 0); g.lineTo(h - 1.5, 0); g.stroke();
    form(g, (q) => pR(q, hx - 1.8, -1.9, 2.6, 3.8, 0.8), P.a, P.aD, P.aL, iw(0.8), 0.8, 0.4);
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-h + 2, 0); g.lineTo(hx - 3, 0); g.stroke(); }
  }
  function E_discus(g, P, f) {
    form(g, (q) => pE(q, 0, 0, 13, 11.5, 0), P.a, P.aD, P.aL, iw(1.4), 4.5, 1.3);
    g.strokeStyle = P.aD; g.lineWidth = 0.9; g.beginPath(); pE(g, 0, 0, 8.6, 7.6, 0); g.stroke();
    g.strokeStyle = P.aL; g.globalAlpha = 0.8; g.lineWidth = 0.9;
    g.beginPath(); g.ellipse(0, 0, 9.8, 8.7, 0, PI * 1.02, PI * 1.55); g.stroke(); g.globalAlpha = 1;
    const o = (f || 0) * TAU / 12;
    g.strokeStyle = P.aD; g.lineWidth = 1.2; g.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = o + k * TAU / 4;
      g.moveTo(Math.cos(a) * 9.6, Math.sin(a) * 8.5); g.lineTo(Math.cos(a) * 12, Math.sin(a) * 10.6);
    }
    g.stroke();
    form(g, (q) => pE(q, 0, 0, 3.2, 2.9, 0), P.aL, P.a, WHITE, iw(0.8), 1.2, 0.6);
  }
  function E_hoplon(g, P) {
    form(g, (q) => pC(q, 0, 0, 14), P.a, P.aD, P.aL, iw(1.5), 4, 1.3);
    form(g, (q) => pC(q, 0, 0, 10.8), P.b, P.bD, P.bL, iw(0.9), 3, 0.9);
    g.fillStyle = P.aL;
    for (let k = 0; k < 8; k++) { const a = k * TAU / 8 + 0.2; g.beginPath(); g.arc(Math.cos(a) * 12.4, Math.sin(a) * 12.4, 0.8, 0, TAU); g.fill(); }
    g.beginPath();
    for (let k = 0; k < 16; k++) { const a = k * TAU / 16 - PI / 2, r = k % 2 ? 3 : 7.6; if (k) g.lineTo(Math.cos(a) * r, Math.sin(a) * r); else g.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    g.closePath(); g.fillStyle = P.c; g.fill(); g.lineWidth = iw(0.6); g.strokeStyle = inkCol; g.stroke();
    form(g, (q) => pC(q, 0, 0, 2.2), P.cL, P.c, WHITE, iw(0.6), 0.8, 0.5);
  }
  function robePath(f) {
    const ph = f * 2.1;
    const w = (k) => Math.sin(ph + k * 1.3) * 1.5;
    return (q) => {
      q.moveTo(-6, -9); q.lineTo(6, -9);
      q.quadraticCurveTo(11, -9.5 + w(0) * 0.4, 15.5, -5 + w(1)); q.lineTo(13.5, -0.6 + w(1));
      q.quadraticCurveTo(10.5, -2.6, 8.4, -2.8); q.quadraticCurveTo(10, 3, 9.4, 9 + w(2));
      q.quadraticCurveTo(6, 11.4 + w(3), 2.6, 9.4 + w(4)); q.quadraticCurveTo(-0.6, 12 + w(5), -3.8, 9.2 + w(6));
      q.quadraticCurveTo(-7, 11.2 + w(7), -9.4, 8.4 + w(8)); q.quadraticCurveTo(-10.2, 3, -8.4, -2.8);
      q.quadraticCurveTo(-10.5, -2.6, -13.5, -0.6 + w(9)); q.lineTo(-15.5, -5 + w(9));
      q.quadraticCurveTo(-11, -9.5, -6, -9); q.closePath();
    };
  }
  function E_robe(g, P, f) {
    f = f || 0;
    if (P.fire && !ICON) {
      for (let k = 0; k < 3; k++) { g.save(); g.translate(-8 + k * 8, -9); g.scale(0.55, 0.55); E_flame(g, PF.fire, (f + k) % 3); g.restore(); }
    }
    const p = robePath(f), ph = f * 2.1;
    form(g, p, P.a, P.aD, P.aL, 0, 5, 1.2);
    g.save(); g.beginPath(); p(g); g.clip();
    g.fillStyle = P.b; g.beginPath(); g.moveTo(-14, 5.6);
    for (let x = -14; x <= 14; x += 2) g.lineTo(x, 5.6 + Math.sin(ph + x * 0.4) * 0.8);
    g.lineTo(14, 15); g.lineTo(-14, 15); g.closePath(); g.fill();
    g.fillStyle = P.c; for (let x = -10; x <= 10; x += 3.2) g.fillRect(x, 7.3 + Math.sin(ph + x * 0.4) * 0.8, 1.6, 1.6);
    g.strokeStyle = P.aD; g.globalAlpha = 0.65; g.lineWidth = 0.8; g.beginPath();
    g.moveTo(-3, -5); g.quadraticCurveTo(-4, 1, -2.5, 5.5); g.moveTo(3.2, -5); g.quadraticCurveTo(4.4, 1, 3, 5.5);
    g.moveTo(10, -5); g.quadraticCurveTo(12, -3.5, 13.5, -2); g.stroke(); g.globalAlpha = 1;
    g.restore();
    inkLine(g, p, iw(1.3));
    g.fillStyle = P.aD; g.beginPath(); g.ellipse(0, -8.6, 3.2, 1.4, 0, 0, TAU); g.fill();
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-5, -3); g.quadraticCurveTo(0, -1, 5, -3); g.stroke(); }
  }
  function E_dart(g, P) {
    if (!P.hostile) streak(g, -24, -9, 1.6, '#E0FFD8', 0.3);
    form(g, (q) => pR(q, -9.5, -0.7, 14, 1.4, 0.7), P.b, P.bD, P.bL, iw(0.9), 0.6, 0.3);
    form(g, (q) => pP(q, [-8.5, -0.6, -12.6, -3.6, -6.4, -0.6]), P.c, P.cD, P.cL, iw(0.8), 0.9, 0.4);
    form(g, (q) => pP(q, [-8.5, 0.6, -12.6, 3.6, -6.4, 0.6]), P.c, P.cD, P.cL, iw(0.8), 0.9, 0.4);
    form(g, (q) => pP(q, [10.5, 0, 3.2, -3, 4.8, 0, 3.2, 3]), P.a, P.aD, P.aL, iw(0.9), 1.4, 0.5);
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-8, 0); g.lineTo(4, 0); g.stroke(); }
    else { g.fillStyle = P.aL; g.beginPath(); g.arc(5.8, 2.8, 0.9, 0, TAU); g.fill(); }
  }
  function E_vial(g, P) {
    const body = (q) => {
      q.moveTo(-1.9, -3.2); q.lineTo(-1.9, -1.2); q.bezierCurveTo(-6.8, 0, -6.8, 8.6, 0, 8.7);
      q.bezierCurveTo(6.8, 8.6, 6.8, 0, 1.9, -1.2); q.lineTo(1.9, -3.2); q.closePath();
    };
    form(g, body, P.a, P.aD, null, 0, 3, 0);
    g.save(); g.beginPath(); body(g); g.clip();
    g.fillStyle = P.aL; g.globalAlpha = P.hostile ? 0.9 : 0.85;
    g.beginPath(); g.ellipse(0, 1.3, 5.2, 1.1, 0, 0, TAU); g.fill();
    g.beginPath(); g.arc(2.2, 5.2, 0.9, 0, TAU); g.arc(-1.4, 6.4, 0.6, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.restore();
    g.strokeStyle = WHITE; g.globalAlpha = 0.85; g.lineWidth = 1; g.beginPath(); g.arc(0, 4.2, 3.4, PI * 1.05, PI * 1.45); g.stroke(); g.globalAlpha = 1;
    inkLine(g, body, iw(1.1));
    form(g, (q) => pR(q, -2.4, -6.4, 4.8, 3.6, 1), P.b, P.bD, P.bL, iw(0.9), 1, 0.5);
  }
  function E_arrow(g, P, len) {
    len = len || 30; const h = len / 2;
    if (!P.hostile) streak(g, -h - 16, -h + 3, 2.2, WHITE, 0.32);
    form(g, (q) => pR(q, -h + 1, -0.8, len - 7, 1.6, 0.8), P.b, P.bD, P.bL, iw(0.9), 0.6, 0.3);
    form(g, (q) => { q.moveTo(-h + 6.5, -0.7); q.quadraticCurveTo(-h + 2, -4.6, -h - 1.6, -4.2); q.lineTo(-h + 1.2, -0.7); q.closePath(); }, P.c, P.cD, P.cL, iw(0.8), 1, 0.4);
    form(g, (q) => { q.moveTo(-h + 6.5, 0.7); q.quadraticCurveTo(-h + 2, 4.6, -h - 1.6, 4.2); q.lineTo(-h + 1.2, 0.7); q.closePath(); }, P.c, P.cD, P.cL, iw(0.8), 1, 0.4);
    form(g, (q) => { q.moveTo(h, 0); q.lineTo(h - 7.2, -3.2); q.quadraticCurveTo(h - 5.4, 0, h - 7.2, 3.2); q.closePath(); }, P.a, P.aD, P.aL, iw(0.9), 1.6, 0.6);
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-h + 3, 0); g.lineTo(h - 6, 0); g.stroke(); }
  }
  function E_tusk(g, P) {
    if (!P.hostile) streak(g, -46, -24, 3, WHITE, 0.32);
    form(g, (q) => pR(q, -27, -1.3, 36, 2.6, 1.3), P.b, P.bD, P.bL, iw(1.1), 1.1, 0.6);
    form(g, (q) => { q.moveTo(7, -2.3); q.bezierCurveTo(14, -3.3, 22, -5.6, 28.5, -10.6); q.bezierCurveTo(25.5, -3.2, 18, 2, 7, 2.5); q.closePath(); }, P.a, P.aD, P.aL, iw(1.2), 2.6, 0.9);
    g.strokeStyle = P.c; g.lineWidth = 1.3;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(3.6 + i * 1.7, -2.5); g.lineTo(4.4 + i * 1.7, 2.5); g.stroke(); }
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-24, 0); g.lineTo(2, 0); g.moveTo(10, -0.6); g.quadraticCurveTo(19, -3, 25, -7.5); g.stroke(); }
  }
  function applePath(q) {
    q.moveTo(0, -6.4); q.bezierCurveTo(4, -9.8, 10.4, -6, 9.4, 1); q.bezierCurveTo(8.8, 7.4, 4, 10.2, 0, 8.8);
    q.bezierCurveTo(-4, 10.2, -8.8, 7.4, -9.4, 1); q.bezierCurveTo(-10.4, -6, -4, -9.8, 0, -6.4); q.closePath();
  }
  function E_apple(g, P) {
    form(g, applePath, P.a, P.aD, P.aL, iw(1.3), 5, 1.4);
    if (P.hostile) {
      g.fillStyle = P.aD;
      g.beginPath(); pE(g, 3.6, 3.4, 2.6, 2, 0.4); pE(g, -3.4, 5.4, 1.6, 1.2, 0); pE(g, 5.6, -2.6, 1.2, 1, 0); g.fill();
      g.fillStyle = inkCol; g.beginPath(); g.arc(-5.4, 1.6, 1.3, 0, TAU); g.fill();
      g.strokeStyle = WHITE; g.lineWidth = 0.6; g.beginPath(); g.arc(-5.4, 1.6, 1.7, PI, PI * 1.7); g.stroke();
    }
    g.strokeStyle = inkCol; g.lineWidth = iw(2.4); g.beginPath(); g.moveTo(0, -6); g.quadraticCurveTo(0.5, -9, 1.6, -10.6); g.stroke();
    g.strokeStyle = P.hostile ? P.bD : '#6B4A2B'; g.lineWidth = 1.2; g.stroke();
    form(g, (q) => { q.moveTo(1.4, -9.6); q.quadraticCurveTo(5, -13, 8.8, -10.4); q.quadraticCurveTo(5, -8, 1.4, -9.6); q.closePath(); }, P.hostile ? P.cD : P.c, P.cD, P.cL, iw(0.9), 1.2, 0.5);
    g.fillStyle = WHITE; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(-4.4, -3, 1.6, 2.7, 0.5, 0, TAU); g.fill(); g.globalAlpha = 1;
  }
  function E_reticle(g, P) {
    ringS(g, 0, 0, 11, 2.2, P.a);
    g.strokeStyle = P.aL; g.lineWidth = 0.8; g.beginPath(); g.arc(0, 0, 11, PI * 1.05, PI * 1.5); g.stroke();
    ringS(g, 0, 0, 4.6, 1.2, P.b);
    for (let k = 0; k < 4; k++) {
      const a = k * PI / 2, c = Math.cos(a), s = Math.sin(a);
      g.beginPath(); g.moveTo(c * 7, s * 7); g.lineTo(c * 15, s * 15);
      g.strokeStyle = inkCol; g.lineWidth = iw(3.6); g.stroke();
      g.strokeStyle = P.b; g.lineWidth = 1.7; g.stroke();
      form(g, (q) => pP(q, [c * 16.6, s * 16.6, c * 15 - s * 1.6, s * 15 + c * 1.6, c * 13.4, s * 13.4, c * 15 + s * 1.6, s * 15 - c * 1.6]), P.b, P.bD, P.bL, iw(0.8), 0.8, 0.4);
    }
  }
  function E_tooth(g, P) {
    const p = (q) => { q.moveTo(-3.4, -6); q.quadraticCurveTo(0, -7.8, 3.4, -6); q.lineTo(2.8, -1); q.quadraticCurveTo(2.4, 3.6, 0.3, 7.4); q.quadraticCurveTo(-1.8, 2.6, -2.9, -1); q.closePath(); };
    form(g, p, P.a, P.aD, P.aL, 0, 2.4, 0.8);
    g.save(); g.beginPath(); p(g); g.clip(); g.fillStyle = P.b; g.fillRect(-4, -8, 8, 3.6); g.restore();
    inkLine(g, p, iw(1.1));
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.8; g.beginPath(); g.moveTo(0.2, -3); g.quadraticCurveTo(0.6, 1.5, 0.3, 4.5); g.stroke(); }
  }
  function E_orb(g, P, f) {
    f = f || 0;
    if (!ICON) {
      const gr = g.createLinearGradient(-22, 0, -2, 0);
      gr.addColorStop(0, rgba(P.a, 0)); gr.addColorStop(1, rgba(P.a, 0.75));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-2, -5.4); g.quadraticCurveTo(-12, -3, -22, 0); g.quadraticCurveTo(-12, 3, -2, 5.4); g.closePath(); g.fill();
    }
    form(g, (q) => pC(q, 0, 0, 6.4), P.a, P.aD, P.aL, iw(1.1), 3, 1.1);
    g.strokeStyle = P.aL; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, 4.2, f * 2.1, f * 2.1 + 2.3); g.stroke();
    g.fillStyle = P.core; g.beginPath(); g.arc(-0.9, -0.9, 2.5, 0, TAU); g.fill();
    g.fillStyle = P.hostile ? TEAL : P.aL;
    for (let k = 0; k < 3; k++) { const a = f * 0.9 + k * 2.1; g.beginPath(); pStar(g, Math.cos(a) * 9.4, Math.sin(a) * 9.4, 2.2, 0.5, 0); g.fill(); }
  }
  function E_cauldron(g, P) {
    limb(g, [-5, 6, -6.4, 9.6], 1.4, P.aD, null); limb(g, [5, 6, 6.4, 9.6], 1.4, P.aD, null);
    g.lineWidth = iw(3.4); g.strokeStyle = inkCol;
    g.beginPath(); g.arc(-9.2, -0.6, 2.2, PI * 0.5, PI * 1.5); g.stroke(); g.beginPath(); g.arc(9.2, -0.6, 2.2, -PI * 0.5, PI * 0.5); g.stroke();
    g.lineWidth = 1.4; g.strokeStyle = P.a;
    g.beginPath(); g.arc(-9.2, -0.6, 2.2, PI * 0.5, PI * 1.5); g.stroke(); g.beginPath(); g.arc(9.2, -0.6, 2.2, -PI * 0.5, PI * 0.5); g.stroke();
    form(g, (q) => { q.moveTo(-8.6, -2); q.quadraticCurveTo(-9.2, 8, 0, 8.5); q.quadraticCurveTo(9.2, 8, 8.6, -2); q.closePath(); }, P.a, P.aD, P.aL, iw(1.3), 3.6, 1.1);
    form(g, (q) => pE(q, 0, -2, 9.2, 2.5, 0), P.aL, P.a, WHITE, iw(1.1), 0.8, 0.4);
    form(g, (q) => pE(q, 0, -2, 7.2, 1.6, 0), P.b, P.bD, P.bL, 0, 0.8, 0);
    const bub = [-2.2, -4.6, 1.7, 2.6, -5.8, 1.2, 0.5, -8, 0.85];
    for (let i = 0; i < bub.length; i += 3) form(g, (q) => pC(q, bub[i], bub[i + 1], bub[i + 2]), P.bL, P.b, WHITE, iw(0.7), bub[i + 2] * 0.5, 0.3);
  }
  function E_tuft(g, P) {
    const b = [[-4.8, 1.6, 3.6], [4.8, 1.6, 3.6], [-2.6, -3.2, 3.5], [2.7, -3.3, 3.5], [0, 0.6, 4.7]];
    for (let i = 0; i < b.length; i++) {
      const x = b[i][0], y = b[i][1], r = b[i][2];
      form(g, (q) => pC(q, x, y, r), P.a, P.aD, P.aL, iw(1), r * 0.62, 0.7);
      g.strokeStyle = P.aD; g.lineWidth = 0.7; g.beginPath(); g.arc(x + 0.4, y + 0.3, r * 0.45, PI * 0.2, PI * 1.4); g.stroke();
    }
  }
  function E_wandbolt(g, P, f) {
    f = f || 0;
    if (!ICON) {
      const gr = g.createLinearGradient(-26, 0, -2, 0);
      gr.addColorStop(0, rgba(P.a, 0)); gr.addColorStop(1, rgba(P.a, 0.8));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-2, -3.6); g.quadraticCurveTo(-14, -1.5 + f, -26, 0); g.quadraticCurveTo(-14, 1.5 + f, -2, 3.6); g.closePath(); g.fill();
      g.fillStyle = P.b;
      for (let k = 0; k < 3; k++) { g.beginPath(); pStar(g, -8 - k * 5.5, ((k + f) % 2 ? 2.4 : -2.4), 2.1 - k * 0.4, 0.5, 0); g.fill(); }
    }
    g.beginPath(); pStar(g, 0, 0, 8.4, 2.4, 0); g.fillStyle = P.a; g.fill(); g.lineWidth = iw(1.1); g.strokeStyle = inkCol; g.stroke();
    g.beginPath(); pStar(g, 0, 0, 5, 1.5, 0); g.fillStyle = P.core; g.fill();
    if (!P.hostile) { g.fillStyle = P.b; g.beginPath(); pStar(g, 3.6, -3.6, 2, 0.5, 0.4); g.fill(); }
  }
  function E_goblet(g, P) {
    if (!ICON) { g.fillStyle = P.b; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(-11 - k * 3.6, -3 + k * 1.6, 1.3 - k * 0.25, 0, TAU); g.fill(); } }
    g.lineWidth = iw(3.2); g.strokeStyle = inkCol;
    g.beginPath(); g.arc(-9.6, -1.4, 2, PI * 0.6, PI * 1.6); g.stroke(); g.beginPath(); g.arc(9.6, -1.4, 2, -PI * 0.6, PI * 0.4); g.stroke();
    g.lineWidth = 1.3; g.strokeStyle = P.a;
    g.beginPath(); g.arc(-9.6, -1.4, 2, PI * 0.6, PI * 1.6); g.stroke(); g.beginPath(); g.arc(9.6, -1.4, 2, -PI * 0.6, PI * 0.4); g.stroke();
    form(g, (q) => pR(q, -1.1, 2.5, 2.2, 5, 0.6), P.a, P.aD, P.aL, iw(0.9), 0.8, 0.4);
    form(g, (q) => pE(q, 0, 7.8, 4.4, 1.4, 0), P.a, P.aD, P.aL, iw(0.9), 0.8, 0.4);
    form(g, (q) => { q.moveTo(-9.2, -3); q.quadraticCurveTo(-7, 3.8, 0, 4); q.quadraticCurveTo(7, 3.8, 9.2, -3); q.closePath(); }, P.a, P.aD, P.aL, iw(1.2), 2.6, 1);
    form(g, (q) => pE(q, 0, -3, 8.6, 1.8, 0), P.b, P.bD, P.bL, iw(0.9), 0.7, 0.5);
  }
  function E_woven(g, P) {
    const p = (q) => pR(q, -12, -8, 24, 16, 2.5);
    form(g, p, P.a, P.aD, P.aL, 0, 3, 1);
    g.save(); g.beginPath(); p(g); g.clip();
    g.strokeStyle = P.b; g.lineWidth = 1.1;
    g.beginPath(); for (let x = -10.5; x < 12; x += 3) { g.moveTo(x, -8); g.lineTo(x, 8); } g.stroke();
    g.strokeStyle = P.bL; g.lineWidth = 1.3;
    for (let y = -6.5, r = 0; y < 8; y += 3, r++) {
      g.beginPath();
      for (let x = -12 + (r % 2) * 3; x < 12; x += 6) { g.moveTo(x, y); g.lineTo(x + 3, y); }
      g.stroke();
    }
    g.restore();
    inkLine(g, p, iw(1.2));
    g.strokeStyle = P.b; g.lineWidth = 1;
    g.beginPath(); for (let y = -6; y <= 6; y += 3) { g.moveTo(-12, y); g.lineTo(-14.6, y + 0.8); g.moveTo(12, y); g.lineTo(14.6, y + 0.8); } g.stroke();
  }
  function E_flower(g, P) {
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 - PI / 2 + PI / 5;
      form(g, (q) => pE(q, Math.cos(a) * 3.6, Math.sin(a) * 3.6, 1.4, 0.9, a), P.c, P.cD, P.cL, iw(0.6), 0.5, 0);
    }
    for (let k = 0; k < 5; k++) {
      const a = k * TAU / 5 - PI / 2;
      form(g, (q) => pE(q, Math.cos(a) * 2.7, Math.sin(a) * 2.7, 2.6, 1.6, a), P.a, P.aD, P.aL, iw(0.8), 1.1, 0.5);
    }
    form(g, (q) => pC(q, 0, 0, 1.7), P.b, P.bD, P.bL, iw(0.6), 0.7, 0.4);
  }
  function E_labrys(g, P) {
    form(g, (q) => pR(q, -1.2, -15, 2.4, 30, 1.2), P.b, P.bD, P.bL, iw(1), 1, 0.5);
    const blade = (s) => (q) => {
      q.moveTo(s * 1.4, -10.6); q.quadraticCurveTo(s * 7, -12, s * 12.6, -16.6);
      q.quadraticCurveTo(s * 9.4, -7.2, s * 12.6, 2.2); q.quadraticCurveTo(s * 7, -1.6, s * 1.4, -3.2); q.closePath();
    };
    form(g, blade(1), P.a, P.aD, P.aL, iw(1.2), 3.6, 1);
    form(g, blade(-1), P.a, P.aD, P.aL, iw(1.2), 3.6, 1);
    g.strokeStyle = P.hostile ? WHITE : P.c; g.lineWidth = 1.1;
    for (let s = -1; s <= 1; s += 2) { g.beginPath(); g.moveTo(s * 12, -15.4); g.quadraticCurveTo(s * 9.1, -7.2, s * 12, 1); g.stroke(); }
    form(g, (q) => pR(q, -2.2, -11.6, 4.4, 9, 1.2), P.aD, P.aD, P.a, iw(1), 0, 0.8);
    form(g, (q) => pC(q, 0, 15.4, 1.9), P.a, P.aD, P.aL, iw(0.8), 0.8, 0.4);
  }
  function peltaPath(q) { q.moveTo(9.384, -7.479); q.arc(0, 0, 12, -0.673, 3.815, false); q.arc(0, -6, 9.5, 3.298, -0.155, true); q.closePath(); }
  function E_pelta(g, P) {
    form(g, peltaPath, P.a, P.aD, P.aL, 0, 4, 1.3);
    g.strokeStyle = P.b; g.lineWidth = 1.7; g.beginPath(); g.arc(0, 0, 10.8, -0.5, 3.64); g.stroke();
    g.strokeStyle = P.bL; g.lineWidth = 0.6; g.beginPath(); g.arc(0, 0, 10.8, 2.0, 3.4); g.stroke();
    inkLine(g, peltaPath, iw(1.4));
    form(g, (q) => pC(q, 0, 4.4, 1.9), P.b, P.bD, P.bL, iw(0.7), 0.8, 0.4);
    if (P.hostile) { g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, 7.2, 0.3, PI - 0.3); g.stroke(); }
  }

  // quadruped (spectral horse with rider, spectral bull), facing right, ground at y = 0
  function E_quad(g, P, f, bull, rider) {
    const ph = ((f || 0) / 4) * TAU;
    const by = bull ? -24 : -27;
    const legTop = by + (bull ? 6 : 5);
    const th = bull ? 9.5 : 10.5, sh = bull ? 10 : 11.5, lw = bull ? 4.4 : 3.4;
    const hipX = bull ? -15 : -13, shX = 12;
    const leg = (x, phase, far) => {
      const s = Math.sin(ph + phase), c = Math.cos(ph + phase);
      const a1 = s * 0.62;
      const kx = x + Math.sin(a1) * th, ky = legTop + Math.cos(a1) * th;
      const bend = (x > 0 ? -1 : 1) * (0.2 + 0.6 * Math.max(0, c));
      const a2 = a1 + bend;
      const fx = kx + Math.sin(a2) * sh, fy = ky + Math.cos(a2) * sh;
      limb(g, [x, legTop, kx, ky, fx, fy], lw, far ? P.aD : P.a, far ? null : P.aL);
      g.fillStyle = inkCol; g.beginPath(); pE(g, fx + 0.6, fy, lw * 0.62, lw * 0.5, 0); g.fill();
    };
    leg(hipX + 3, PI + 0.7, true); leg(shX + 3, 0.7, true);
    // tail
    const tw = Math.sin(ph) * 2.5;
    if (bull) {
      limbQ(g, -21, by - 4, -27, by + 2 + tw, -26, by + 10 + tw, 1.4, P.aD, null);
      form(g, (q) => pE(q, -26, by + 11 + tw, 2, 2.8, 0.2), P.bD, P.bD, P.b, iw(0.9), 0, 0.6);
    } else {
      form(g, (q) => { q.moveTo(-16, by - 4); q.quadraticCurveTo(-26, by - 6 + tw, -31, by + 4 + tw); q.quadraticCurveTo(-25, by + 2 + tw * 0.5, -16, by + 1); q.closePath(); }, P.b, P.bD, P.bL, iw(1.1), 1.5, 0.6);
    }
    // body
    if (bull) {
      form(g, (q) => {
        q.moveTo(-22, by - 2); q.bezierCurveTo(-22, by - 12, -7, by - 11, 1, by - 12.5);
        q.bezierCurveTo(7, by - 20, 16, by - 18, 18.5, by - 8); q.lineTo(20, by + 3);
        q.bezierCurveTo(14, by + 10.5, -14, by + 10.5, -21, by + 6); q.closePath();
      }, P.a, P.aD, P.aL, iw(1.4), 6, 1.3);
      // head lowered for the charge, horns forward
      form(g, (q) => { q.moveTo(16, by - 9); q.quadraticCurveTo(25, by - 12, 30, by - 4); q.lineTo(32, by + 5); q.quadraticCurveTo(28, by + 9, 24, by + 6); q.quadraticCurveTo(18, by + 4, 16, by + 1); q.closePath(); }, P.a, P.aD, P.aL, iw(1.3), 3, 1);
      limbQ(g, 23, by - 8, 30, by - 15, 37, by - 13, 2.2, P.c, P.cL);
      limbQ(g, 21, by - 9, 25, by - 17, 31, by - 19, 1.8, P.cD, null);
      g.fillStyle = inkCol; g.beginPath(); g.arc(25.5, by - 4.5, 1.2, 0, TAU); g.fill();
      g.fillStyle = P.aD; g.beginPath(); pE(g, 31, by + 5, 1.6, 1.1, 0); g.fill();
    } else {
      form(g, (q) => pE(q, 0, by, 18, 8.8, 0), P.a, P.aD, P.aL, iw(1.4), 5, 1.3);
      const neck = (q) => {
        q.moveTo(7, by - 5); q.quadraticCurveTo(13, by - 16, 20, by - 19.5); q.quadraticCurveTo(24.5, by - 21.5, 31.5, by - 14);
        q.quadraticCurveTo(33.4, by - 11, 30, by - 9.6); q.quadraticCurveTo(25, by - 10.4, 21.5, by - 11.5);
        q.quadraticCurveTo(18, by - 4, 16, by + 3); q.closePath();
      };
      form(g, neck, P.a, P.aD, P.aL, iw(1.3), 3.5, 1.1);
      form(g, (q) => pP(q, [20.2, by - 19, 21.4, by - 24.6, 23.6, by - 19.8]), P.a, P.aD, P.aL, iw(0.9), 0.8, 0.4);
      g.strokeStyle = P.b; g.lineWidth = 2.2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(19.5, by - 19); g.quadraticCurveTo(12, by - 18 + tw * 0.4, 6, by - 9); g.stroke();
      g.strokeStyle = P.bL; g.lineWidth = 0.8; g.stroke();
      g.fillStyle = inkCol; g.beginPath(); g.arc(25.4, by - 16.6, 1.1, 0, TAU); g.fill();
    }
    leg(hipX, PI, false); leg(shX, 0, false);
    if (rider) {
      // a spectral Amazon: crested helmet, spear couched forward
      limb(g, [1, by - 7, 6, by + 1], 2.6, P.aD, null);
      g.strokeStyle = P.b; g.lineWidth = 2.2;
      form(g, (q) => { q.moveTo(-3, by - 7); q.lineTo(3.6, by - 7); q.lineTo(4.6, by - 19.5); q.lineTo(-2.8, by - 20.5); q.closePath(); }, P.a, P.aD, P.aL, iw(1.2), 2.5, 0.9);
      form(g, (q) => { q.moveTo(-2.6, by - 19); q.quadraticCurveTo(-10, by - 16 + tw, -14, by - 9 + tw); q.quadraticCurveTo(-8, by - 12, -2.8, by - 13); q.closePath(); }, P.b, P.bD, P.bL, iw(1), 1.2, 0.5);
      form(g, (q) => pC(q, 1.4, by - 24.5, 3.5), P.a, P.aD, P.aL, iw(1.1), 1.4, 0.6);
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(-3, by - 27); g.quadraticCurveTo(0, by - 33.5, 6.4, by - 28.5);
      g.strokeStyle = inkCol; g.lineWidth = iw(4.6); g.stroke(); g.strokeStyle = P.c; g.lineWidth = 2.6; g.stroke();
      g.beginPath(); g.moveTo(-8, by - 15); g.lineTo(30, by - 8.5); g.strokeStyle = inkCol; g.lineWidth = iw(3); g.stroke();
      g.strokeStyle = P.bL; g.lineWidth = 1.1; g.stroke();
      form(g, (q) => pP(q, [34.5, by - 7.7, 29, by - 10.5, 29.6, by - 6.6]), P.c, P.cD, P.cL, iw(0.8), 0.8, 0.3);
      limb(g, [2.4, by - 17, 9, by - 12.5], 2, P.a, null);
    }
  }
  function noteParts(g, P) {
    form(g, (q) => pE(q, -2.6, 4, 3.5, 2.5, -0.35), P.a, P.aD, P.aL, iw(1.1), 1.8, 0.7);
    form(g, (q) => pR(q, 0.1, -8.6, 1.6, 12.6, 0.6), P.a, P.aD, P.aL, iw(1), 0.6, 0.4);
    form(g, (q) => { q.moveTo(1.6, -8.6); q.bezierCurveTo(6, -6.8, 6.6, -2.6, 4.2, 0.6); q.quadraticCurveTo(4.8, -3.4, 1.6, -4.8); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 1, 0.4);
    if (P.hostile) { g.fillStyle = WHITE; g.beginPath(); pE(g, -3.2, 3.4, 1.4, 0.9, -0.35); g.fill(); }
  }
  function E_note(g, P) { noteParts(g, P); }
  function E_star(g, P) {
    form(g, (q) => pStar(q, 0, 0, 7, 2.1, 0), P.a, P.aD, P.aL, iw(1), 1.8, 0.8);
    g.fillStyle = P.core; g.beginPath(); pStar(g, 0, 0, 3.4, 1, 0); g.fill();
  }
  function E_wisp(g, P, f) {
    const sw = f ? 1.8 : -1.8;
    const tail = (q) => {
      q.moveTo(5.6, 0); q.bezierCurveTo(5.6, -5.4, -0.5, -6.8, -3.6, -3.5);
      q.quadraticCurveTo(-8, -1.2 + sw * 0.4, -15.5, sw); q.quadraticCurveTo(-8, 2.4 + sw * 0.4, -3.6, 3.7);
      q.bezierCurveTo(-0.5, 6.8, 5.6, 5.4, 5.6, 0); q.closePath();
    };
    form(g, tail, P.a, P.aD, P.aL, iw(1.1), 3, 1);
    if (P.trail) { streak(g, -15, -2, 3.2, P.trail, 0.9); streak(g, -10, -2, 1.3, '#FFF3B0', 0.9); }
    g.fillStyle = P.core; g.beginPath(); pE(g, 1, -0.4, 2.8, 2.3, 0); g.fill();
    if (P.zig) { g.strokeStyle = '#FFFFFF'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-3, -1); g.lineTo(-6, 1); g.lineTo(-8, -1); g.lineTo(-11, 1); g.stroke(); }
    if (P.hostile) {
      g.strokeStyle = inkCol; g.lineWidth = 0.9; g.beginPath(); g.moveTo(1.2, -2.8); g.lineTo(3.4, -2); g.moveTo(1.2, 1.4); g.lineTo(3.4, 0.8); g.stroke();
      g.fillStyle = inkCol; g.beginPath(); g.arc(2.6, -1.4, 0.8, 0, TAU); g.arc(2.6, 1.9, 0.8, 0, TAU); g.fill();
    } else {
      g.fillStyle = inkCol; g.beginPath(); g.arc(2.6, -1.6, 0.75, 0, TAU); g.arc(2.6, 1.4, 0.75, 0, TAU); g.fill();
    }
  }
  function E_moth(g, P, f) {
    const up = f === 1;
    for (let s = -1; s <= 1; s += 2) {
      form(g, (q) => { q.moveTo(-1, s * 0.6); q.quadraticCurveTo(-7.4, s * (up ? 7 : 6.2), -4.8, s * (up ? 9.8 : 7.8)); q.quadraticCurveTo(-1, s * (up ? 7.4 : 6.2), 1, s * 1); q.closePath(); }, P.aD, P.aD, P.a, iw(0.9), 0, 0.7);
      form(g, (q) => { q.moveTo(1.4, s * 0.8); q.quadraticCurveTo(1.4, s * (up ? 11.2 : 8.8), -5.4, s * (up ? 11.6 : 9.2)); q.quadraticCurveTo(-2.6, s * (up ? 5 : 4.4), -1.2, s * 0.8); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 1.6, 0.6);
      if (P.rim) {
        // the player's woes: a gold leading edge on each forewing
        g.strokeStyle = P.rim; g.lineWidth = 1.1;
        g.beginPath(); g.moveTo(1.2, s * 1.6); g.quadraticCurveTo(1.4, s * (up ? 11 : 8.6), -5.2, s * (up ? 11.4 : 9)); g.stroke();
      }
      g.fillStyle = P.b; g.beginPath(); g.arc(-1.4, s * (up ? 6.6 : 5.4), 1.3, 0, TAU); g.fill();
      g.fillStyle = P.core; g.beginPath(); g.arc(-1.6, s * (up ? 6.3 : 5.1), 0.45, 0, TAU); g.fill();
    }
    form(g, (q) => pE(q, -0.4, 0, 4.6, 1.8, 0), P.aD, P.aD, P.a, iw(0.9), 0, 0.6);
    if (P.rim) { g.fillStyle = P.b; g.beginPath(); pE(g, -0.2, 0, 3, 1.05, 0); g.fill(); g.fillStyle = P.core; g.beginPath(); pE(g, 0.4, -0.2, 1.4, 0.5, 0); g.fill(); }
    form(g, (q) => pC(q, 4.4, 0, 1.6), P.aD, P.aD, P.a, iw(0.8), 0, 0.4);
    g.strokeStyle = inkCol; g.lineWidth = 0.7; g.beginPath(); g.moveTo(5.4, -0.8); g.quadraticCurveTo(7.6, -2.2, 8.6, -3.6); g.moveTo(5.4, 0.8); g.quadraticCurveTo(7.6, 2.2, 8.6, 3.6); g.stroke();
    g.fillStyle = P.hostile ? WHITE : P.bL; g.beginPath(); g.arc(5, -0.6, 0.5, 0, TAU); g.arc(5, 0.6, 0.5, 0, TAU); g.fill();
  }
  function E_gift(g, P) {
    form(g, (q) => pR(q, -7.5, -3, 15, 10.5, 1), P.a, P.aD, P.aL, iw(1.1), 3, 0.9);
    form(g, (q) => pR(q, -1.5, -3, 3, 10.5, 0), P.b, P.bD, P.bL, iw(0.7), 1, 0.4);
    form(g, (q) => pR(q, -8.6, -6.6, 17.2, 4, 1), P.a, P.aD, P.aL, iw(1.1), 1.6, 0.8);
    form(g, (q) => pR(q, -1.5, -6.6, 3, 4, 0), P.b, P.bD, P.bL, iw(0.7), 0.8, 0.4);
    form(g, (q) => pE(q, -3.6, -8.6, 3.2, 1.9, -0.5), P.b, P.bD, P.bL, iw(0.9), 1.2, 0.5);
    form(g, (q) => pE(q, 3.6, -8.6, 3.2, 1.9, 0.5), P.b, P.bD, P.bL, iw(0.9), 1.2, 0.5);
    form(g, (q) => pC(q, 0, -8, 1.5), P.bL, P.b, WHITE, iw(0.8), 0.6, 0.3);
    g.fillStyle = P.c; g.beginPath(); pStar(g, 6, 3, 1.6, 0.4, 0); pStar(g, -5, 2, 1.2, 0.3, 0); g.fill();
  }
  function E_hope(g, P, f) {
    g.fillStyle = P.aL; g.globalAlpha = 0.9;
    for (let k = 0; k < 8; k++) {
      const a = k * TAU / 8 + (f ? PI / 8 : 0), r1 = 7.2, r2 = (k % 2 ? 11.5 : 14.5);
      g.beginPath(); g.moveTo(Math.cos(a - 0.16) * r1, Math.sin(a - 0.16) * r1); g.lineTo(Math.cos(a) * r2, Math.sin(a) * r2); g.lineTo(Math.cos(a + 0.16) * r1, Math.sin(a + 0.16) * r1); g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    form(g, (q) => pC(q, 0, 0, 7.4), P.a, P.aD, P.aL, iw(1.1), 2.6, 1.2);
    g.fillStyle = WHITE; g.beginPath(); g.arc(-1, -1, 3.6, 0, TAU); g.fill();
  }
  function E_lyre(g, P) {
    form(g, (q) => { q.moveTo(-6.4, 5.4); q.lineTo(6.4, 5.4); q.quadraticCurveTo(6.6, 10.6, 0, 11); q.quadraticCurveTo(-6.6, 10.6, -6.4, 5.4); q.closePath(); }, P.b, P.bD, P.bL, iw(1.2), 2.4, 0.8);
    g.strokeStyle = P.c; g.lineWidth = 0.6;
    g.beginPath(); for (let k = -2; k <= 2; k++) { g.moveTo(k * 1.8, -8); g.lineTo(k * 1.8, 6.4); } g.stroke();
    limbQ(g, -5, 6, -10.6, 0, -8.4, -10.4, 2.8, P.a, P.aL);
    limbQ(g, 5, 6, 10.6, 0, 8.4, -10.4, 2.8, P.a, P.aL);
    limb(g, [-9.6, -8, 9.6, -8], 1.8, P.aD, P.aL);
    form(g, (q) => pC(q, -8.6, -11, 1.8), P.a, P.aD, P.aL, iw(0.8), 0.8, 0.4);
    form(g, (q) => pC(q, 8.6, -11, 1.8), P.a, P.aD, P.aL, iw(0.8), 0.8, 0.4);
  }
  function E_ball(g, P) {
    if (!ICON) { g.strokeStyle = P.a; g.lineWidth = 1.2; g.beginPath(); g.moveTo(6, 5); g.bezierCurveTo(10, 9, 13, 4, 17, 8); g.stroke(); }
    form(g, (q) => pC(q, 0, 0, 8), P.a, P.aD, P.aL, iw(1.3), 3, 1.1);
    g.save(); g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.clip();
    g.strokeStyle = P.aD; g.lineWidth = 0.8; g.globalAlpha = 0.8;
    g.beginPath();
    for (let k = 0; k < 5; k++) { const a = k * 0.7 - 0.6; g.moveTo(Math.cos(a) * 9, Math.sin(a) * 9); g.quadraticCurveTo(0, 0, Math.cos(a + 2.4) * 9, Math.sin(a + 2.4) * 9); }
    g.stroke();
    g.strokeStyle = P.b; g.lineWidth = 0.6; g.globalAlpha = 0.7; g.beginPath(); g.arc(-1, -1, 5.2, PI * 1.05, PI * 1.6); g.stroke();
    g.restore(); g.globalAlpha = 1;
    if (ICON) { g.strokeStyle = inkCol; g.lineWidth = iw(3); g.beginPath(); g.moveTo(5.6, 5.6); g.bezierCurveTo(9, 9, 11, 6, 13, 9.6); g.stroke(); g.strokeStyle = P.a; g.lineWidth = 1.4; g.stroke(); }
  }
  function E_vine(g, P, f) {
    const s = (f === 1) ? -1 : 1;
    limbQ(g, 0, 0, -4 * s, -10, -1.4 * s, -21, 1.8, P.c, P.cL);
    limbQ(g, 0.6, -2, 6 * s, -8, 5 * s, -15, 1.4, P.c, null);
    g.strokeStyle = P.c; g.lineWidth = 0.8;
    g.beginPath(); g.arc(-4 * s, -17, 2, 0, PI * 1.5); g.stroke();
    const leaf = (x, y, sc, rot) => form(g, (q) => {
      const c = Math.cos(rot), sn = Math.sin(rot);
      const T = (px, py) => [x + (px * c - py * sn) * sc, y + (px * sn + py * c) * sc];
      let a = T(0, 1.6); q.moveTo(a[0], a[1]);
      let b = T(-4.6, -1), d = T(-3, -6.2), e = T(0, -3.6); q.bezierCurveTo(b[0], b[1], d[0], d[1], e[0], e[1]);
      b = T(3, -6.2); d = T(4.6, -1); e = T(0, 1.6); q.bezierCurveTo(b[0], b[1], d[0], d[1], e[0], e[1]); q.closePath();
    }, P.a, P.aD, P.aL, iw(0.9), 1.4 * sc, 0.5);
    leaf(-5 * s, -9, 1.1, -0.8 * s); leaf(6 * s, -12, 0.9, 0.7 * s); leaf(-1.5 * s, -22, 1, 0.1);
    const gr = [[3.2, -16.4], [5.4, -16.6], [4.3, -14.4], [2.2, -14.2], [6.4, -14.2], [3.3, -12.2]];
    for (let i = 0; i < gr.length; i++) form(g, (q) => pC(q, gr[i][0] * s, gr[i][1], 1.5), P.b, P.bD, P.bL, iw(0.7), 0.9, 0.4);
  }
  function E_echo(g, P, f) {
    const sway = f ? 1.6 : -1.6;
    const body = (q) => {
      q.moveTo(0, -15.5); q.bezierCurveTo(5.4, -15.5, 6.6, -10, 5.4, -6.4); q.quadraticCurveTo(6.4, 0, 3.2 + sway, 6);
      q.quadraticCurveTo(1.6 + sway, 3.6, 0 + sway * 0.6, 7.4); q.quadraticCurveTo(-1.6, 3.4, -3.6 + sway * 0.4, 5.6);
      q.quadraticCurveTo(-6.4, 0, -5.4, -6.4); q.bezierCurveTo(-6.6, -10, -5.4, -15.5, 0, -15.5); q.closePath();
    };
    form(g, body, P.a, P.aD, P.aL, iw(1.1), 3.4, 1.1);
    g.fillStyle = inkCol; g.beginPath(); pE(g, 1, -8.2, 1.3, 1.9, 0); g.fill();
    g.strokeStyle = inkCol; g.lineWidth = 0.8;
    g.beginPath(); g.arc(-1.8, -11, 1.1, PI * 1.1, PI * 1.9); g.moveTo(4.4, -11); g.arc(3.3, -11, 1.1, PI * 1.1, PI * 1.9); g.stroke();
    limbQ(g, 4.6, -5, 8, -5.5, 9, -9 - (f ? 1 : 0), 1.2, P.a, null);
    g.save(); g.translate(10.8, -12.6 - (f ? 1 : 0)); g.scale(0.5, 0.5); noteParts(g, PL.note); g.restore();
  }
  function E_snakeHead(g, P) {
    form(g, (q) => { q.moveTo(7.4, 0); q.bezierCurveTo(6.4, -4.6, -1, -5.4, -4, -3.3); q.lineTo(-4, 3.3); q.bezierCurveTo(-1, 5.4, 6.4, 4.6, 7.4, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), 2.6, 0.9);
    for (let k = 0; k < 3; k++) form(g, (q) => pP(q, [-2 + k * 2.4, -3.8, -0.8 + k * 2.4, -6.6 - (k === 1 ? 1 : 0), 0.4 + k * 2.4, -3.8]), P.c, P.cD, P.cL, iw(0.6), 0.5, 0.2);
    g.fillStyle = inkCol; g.beginPath(); g.arc(2.6, -1.8, 1.15, 0, TAU); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(2.3, -2.1, 0.4, 0, TAU); g.fill();
    g.strokeStyle = P.c; g.lineWidth = 0.7; g.beginPath(); g.moveTo(7.2, 0.4); g.lineTo(10, 0.6); g.lineTo(11.2, -0.4); g.moveTo(10, 0.6); g.lineTo(11.2, 1.6); g.stroke();
  }
  function E_segment(g, P) {
    form(g, (q) => pC(q, 0, 0, 3.8), P.a, P.aD, P.aL, iw(1), 1.8, 0.8);
    g.strokeStyle = P.aD; g.lineWidth = 0.6; g.beginPath(); g.arc(-0.6, 0, 2.4, -1.1, 1.1); g.stroke();
  }
  function E_pig(g, P, f) {
    const st = f ? 1.4 : -1.4;
    limb(g, [-5, -4, -5 - st, 0], 2, P.aD, null); limb(g, [5, -4, 5 + st, 0], 2, P.aD, null);
    g.strokeStyle = inkCol; g.lineWidth = iw(2.6); g.beginPath(); g.moveTo(-9, -9); g.bezierCurveTo(-12.5, -10, -12, -13.6, -10.2, -12.6); g.stroke();
    g.strokeStyle = P.aD; g.lineWidth = 1; g.stroke();
    form(g, (q) => pE(q, 0, -8, 9.4, 6, 0), P.a, P.aD, P.aL, iw(1.3), 3.4, 1.1);
    limb(g, [-3, -4, -3 + st, 0], 2.1, P.a, null); limb(g, [6.5, -4, 6.5 - st, 0], 2.1, P.a, null);
    form(g, (q) => pC(q, 8.2, -10.4, 4.6), P.a, P.aD, P.aL, iw(1.2), 2, 0.8);
    form(g, (q) => pP(q, [5.4, -13.4, 6.4, -18, 9, -14.4]), P.b, P.bD, P.bL, iw(0.9), 0.8, 0.3);
    form(g, (q) => pE(q, 12.6, -9.8, 2.1, 2.5, 0), P.b, P.bD, P.bL, iw(1), 0.8, 0.4);
    g.fillStyle = P.bD; g.beginPath(); g.arc(12.6, -10.6, 0.5, 0, TAU); g.arc(12.6, -9, 0.5, 0, TAU); g.fill();
    g.fillStyle = inkCol; g.beginPath(); g.arc(9.4, -12.4, 0.85, 0, TAU); g.fill();
  }
  function boulderPath(q) {
    const r = [20.6, 22, 20.2, 21.6, 19.8, 21.8, 20.4, 22.2, 19.6, 21.2];
    const n = r.length;
    for (let k = 0; k <= n; k++) {
      const a = (k % n) * TAU / n, rr = r[k % n];
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      if (k === 0) q.moveTo(x, y);
      else { const am = (k - 0.5) * TAU / n, rm = (r[k % n] + r[(k - 1) % n]) * 0.53; q.quadraticCurveTo(Math.cos(am) * rm, Math.sin(am) * rm, x, y); }
    }
    q.closePath();
  }
  function E_boulder(g, P) {
    g.beginPath(); boulderPath(g); g.fillStyle = P.a; g.fill();
    g.strokeStyle = P.aD; g.lineWidth = 1.3;
    g.beginPath(); g.moveTo(-8, -12); g.lineTo(-2, -4); g.lineTo(-6, 3); g.moveTo(-2, -4); g.lineTo(7, -6); g.moveTo(5, 6); g.lineTo(11, 10); g.lineTo(9, 15); g.moveTo(-12, 9); g.lineTo(-6, 12); g.stroke();
    g.fillStyle = P.aD; g.beginPath(); pE(g, 9, -9, 3, 2, 0.4); pE(g, -12, -2, 2.2, 1.6, 0); pE(g, 1, 12, 2.6, 1.8, 0); g.fill();
    if (P.hostile) { // hot white core showing through the cracks, so the thrown rock reads as an enemy shot
      g.strokeStyle = P.core || WHITE; g.lineWidth = 0.7;
      g.beginPath(); g.moveTo(-7.4, -11); g.lineTo(-2, -4); g.lineTo(-5.6, 2.4); g.moveTo(-1.4, -4.2); g.lineTo(6.4, -5.8); g.moveTo(5.6, 6.6); g.lineTo(10.4, 10.2); g.stroke();
      g.fillStyle = P.core || WHITE; g.beginPath(); pC(g, -2, -4, 1.6); g.fill();
    }
    g.strokeStyle = WHITE; g.lineWidth = 1; g.globalAlpha = 0.9; g.beginPath(); g.moveTo(-14, -6); g.quadraticCurveTo(-10, -14, -2, -16); g.stroke(); g.globalAlpha = 1;
    inkLine(g, boulderPath, iw(1.6));
  }
  function E_ballShade(g, r) {
    g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
    g.beginPath(); pC(g, 0, 0, r); g.save(); g.translate(-LX * r * 0.55, -LY * r * 0.55); pC(g, 0, 0, r); g.restore();
    g.fillStyle = 'rgba(40,0,20,0.35)'; g.fill('evenodd');
    g.beginPath(); pC(g, 0, 0, r); g.save(); g.translate(LX * r * 0.16, LY * r * 0.16); pC(g, 0, 0, r); g.restore();
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.fill('evenodd');
    g.restore();
  }
  function E_feather(g, P) {
    const v = (q) => { q.moveTo(9, 0); q.quadraticCurveTo(3, -4.6, -6.2, -2.4); q.lineTo(-6.2, 2.4); q.quadraticCurveTo(3, 4.6, 9, 0); q.closePath(); };
    form(g, v, P.a, P.aD, P.aL, iw(1), 2, 0.7);
    g.strokeStyle = P.aD; g.lineWidth = 0.6; g.beginPath();
    for (let x = -4; x < 6; x += 2.4) { g.moveTo(x, -0.2); g.lineTo(x - 1.6, -2.8); g.moveTo(x, 0.2); g.lineTo(x - 1.6, 2.8); }
    g.stroke();
    g.strokeStyle = P.core; g.lineWidth = 1; g.beginPath(); g.moveTo(-10, 0); g.lineTo(8, 0); g.stroke();
  }
  function E_glob(g, P) {
    form(g, (q) => { q.moveTo(7.4, 0); q.bezierCurveTo(7.4, -5.6, 0, -6.4, -3, -3.6); q.quadraticCurveTo(-7, -1.4, -12, 0); q.quadraticCurveTo(-7, 1.4, -3, 3.6); q.bezierCurveTo(0, 6.4, 7.4, 5.6, 7.4, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), 3, 1);
    g.fillStyle = P.core; g.beginPath(); pE(g, 2.4, -0.8, 2.8, 2.1, 0); g.fill();
    g.fillStyle = P.a; g.beginPath(); g.arc(-4, 5.6, 1.3, 0, TAU); g.arc(-8.6, 3.6, 0.9, 0, TAU); g.fill();
  }

  // the friendly Sown Warrior / bronze Colchian hoplite, facing right, ground at y = 0
  function E_warrior(g, P, f, mode, army) {
    const ph = ((f || 0) / 4) * TAU;
    const hipY = army ? -15.5 : -14;
    const s = mode === 0 ? Math.sin(ph) : 0.12;
    const leg = (x, sw, far) => {
      const kx = x + sw * 4.6, ky = hipY + 7;
      const fx = x + sw * 6.2 - (Math.abs(sw) < 0.3 && mode === 0 ? 1.6 : 0), fy = 0;
      limb(g, [x, hipY, kx, ky], 3, far ? P.aD : P.a, null);
      limb(g, [kx, ky, fx, fy - 1], 2.8, far ? P.bD : P.b, far ? null : P.bL);
      g.fillStyle = inkCol; g.beginPath(); pE(g, fx + 1, -0.8, 2.2, 1.2, 0); g.fill();
    };
    leg(-1.2, -s, true);
    // spear (behind the body)
    const strike = mode === 1, thr = mode === 2;
    let sx0, sy0, sx1, sy1;
    if (strike) { sx0 = -4; sy0 = -24; sx1 = 26; sy1 = -21; }
    else if (thr) { sx0 = -12; sy0 = -30; sx1 = 14; sy1 = -36; }
    else { sx0 = -9; sy0 = -33; sx1 = 15; sy1 = -22; }
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(sx0, sy0); g.lineTo(sx1, sy1); g.strokeStyle = inkCol; g.lineWidth = iw(3); g.stroke();
    g.strokeStyle = '#8A5A2E'; g.lineWidth = 1.1; g.stroke();
    const sa = Math.atan2(sy1 - sy0, sx1 - sx0);
    g.save(); g.translate(sx1, sy1); g.rotate(sa);
    form(g, (q) => { q.moveTo(-1, 0); q.quadraticCurveTo(2.2, -2.4, 5.6, 0); q.quadraticCurveTo(2.2, 2.4, -1, 0); q.closePath(); }, P.c, P.cD, P.cL, iw(0.8), 1, 0.4);
    g.restore();
    // torso (cuirass) with skirt
    for (let k = 0; k < 4; k++) form(g, (q) => pR(q, -4.6 + k * 2.3, hipY - 1, 2.2, 4.4, 0.8), P.a, P.aD, P.aL, iw(0.7), 0.8, 0.3);
    const torso = (q) => { q.moveTo(-5.2, hipY - 13); q.lineTo(5.2, hipY - 13); q.quadraticCurveTo(6.6, hipY - 6.5, 4.8, hipY - 0.5); q.lineTo(-4.8, hipY - 0.5); q.quadraticCurveTo(-6.6, hipY - 6.5, -5.2, hipY - 13); q.closePath(); };
    form(g, torso, P.b, P.bD, P.bL, iw(1.2), 3, 1);
    g.strokeStyle = P.c; g.lineWidth = 0.8; g.beginPath(); g.moveTo(-4.6, hipY - 1.2); g.lineTo(4.6, hipY - 1.2); g.stroke();
    g.strokeStyle = P.bD; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-2.4, hipY - 10); g.quadraticCurveTo(0, hipY - 8, 2.6, hipY - 10); g.stroke();
    leg(1.8, s, false);
    // spear arm
    const hx = strike ? 4 : (thr ? -6 : -2), hy = strike ? -23.5 : (thr ? -31 : -28.5);
    limb(g, [2.6, hipY - 11, hx, hy], 2.3, P.a, P.aL);
    // head and helmet
    const hy0 = hipY - 18;
    form(g, (q) => pC(q, 1.2, hy0, 4.4), P.a, P.aD, P.aL, iw(1.1), 1.8, 0.7);
    const helm = (q) => { q.moveTo(-3.8, hy0 + 2.4); q.quadraticCurveTo(-4.6, hy0 - 5.4, 1.4, hy0 - 5.6); q.quadraticCurveTo(6.6, hy0 - 5.2, 6, hy0 + 0.6); q.lineTo(5.4, hy0 + 3.6); q.lineTo(3.2, hy0 + 3.2); q.lineTo(3.2, hy0 + 0.4); q.lineTo(-0.6, hy0 + 0.4); q.lineTo(-1.2, hy0 + 3.4); q.closePath(); };
    form(g, helm, army ? P.b : P.c, army ? P.bD : P.cD, army ? P.bL : P.cL, iw(1.1), 2, 0.8);
    g.fillStyle = '#FFB347'; g.beginPath(); pE(g, 3.6, hy0 - 1, 1.3, 0.7, 0); g.fill();
    g.fillStyle = '#FFE6B0'; g.beginPath(); g.arc(3.9, hy0 - 1.1, 0.35, 0, TAU); g.fill();
    if (army) {
      form(g, (q) => { q.moveTo(-3.6, hy0 - 4.2); q.quadraticCurveTo(-1, hy0 - 12, 5.2, hy0 - 7.6); q.quadraticCurveTo(1.6, hy0 - 6.8, -3.6, hy0 - 4.2); q.closePath(); }, '#C8102E', '#7A0A1C', '#F05A6A', iw(1), 1.5, 0.6);
    } else {
      form(g, (q) => { q.moveTo(-1.6, hy0 - 5.2); q.quadraticCurveTo(0.6, hy0 - 8.6, 3.6, hy0 - 5.4); q.closePath(); }, P.b, P.bD, P.bL, iw(0.8), 0.8, 0.4);
    }
    // round shield on the near arm
    const shx = strike ? 7 : 5.4, shy = hipY - 7.5;
    form(g, (q) => pC(q, shx, shy, army ? 7.6 : 7), army ? P.b : P.b, army ? P.bD : P.bD, army ? P.bL : P.bL, iw(1.2), 2.6, 0.9);
    g.strokeStyle = P.c; g.lineWidth = 1.2; g.beginPath(); g.arc(shx, shy, army ? 6.2 : 5.6, 0, TAU); g.stroke();
    if (army) { form(g, (q) => pC(q, shx, shy, 2), P.c, P.cD, P.cL, iw(0.7), 0.8, 0.4); }
    else { g.save(); g.translate(shx, shy); g.scale(0.45, 0.45); E_tooth(g, PL.tooth); g.restore(); }
  }

  // RESTYLE §2.2: the sown warrior / Colchian hoplite seen from the front or the back (third-person camera).
  // Ground at y = 0; frames 0..3 run (march), 4 strike. Big eyes on the front view (§2.1).
  function E_warriorFB(g, P, f, back, army) {
    const strike = f === 4, ph = (f & 3) / 4 * TAU, bob = strike ? 0 : Math.abs(Math.sin(ph)) * 1.2;
    const hipY = (army ? -16 : -15) - bob;
    // legs: alternate lift
    const lift0 = strike ? 0 : Math.max(0, Math.sin(ph)) * 3, lift1 = strike ? 0 : Math.max(0, -Math.sin(ph)) * 3;
    limb(g, [-2.6, hipY, -3, -1 - lift0], 3.2, P.a, null);
    limb(g, [2.6, hipY, 3, -1 - lift1], 3.2, P.a, null);
    g.fillStyle = inkCol; g.beginPath(); pE(g, -3, -0.8 - lift0, 2.4, 1.3, 0); pE(g, 3, -0.8 - lift1, 2.4, 1.3, 0); g.fill();
    const hy0 = hipY - 18;
    // spear (right hand from the viewer's side when front, left when back)
    const sx = back ? -8.5 : 8.5;
    const spear = () => {
      const top = strike ? hy0 - 4 : hy0 - 14, bot = strike ? hipY + 2 : -2;
      g.lineCap = 'round'; g.beginPath(); g.moveTo(sx, bot); g.lineTo(sx, top); g.strokeStyle = inkCol; g.lineWidth = iw(3.2); g.stroke();
      g.strokeStyle = '#8A5A2E'; g.lineWidth = 1.3; g.stroke();
      form(g, (q) => { q.moveTo(sx, top - 6); q.quadraticCurveTo(sx + 2.6, top - 1.6, sx, top + 1); q.quadraticCurveTo(sx - 2.6, top - 1.6, sx, top - 6); q.closePath(); }, P.c, P.cD, P.cL, iw(0.9), 1, 0.4);
    };
    if (back) spear();
    // skirt and cuirass
    for (let k = 0; k < 4; k++) form(g, (q) => pR(q, -5 + k * 2.5, hipY - 1, 2.4, 4.6, 0.8), P.a, P.aD, P.aL, iw(0.7), 0.8, 0.3);
    const torso = (q) => { q.moveTo(-6, hipY - 13); q.lineTo(6, hipY - 13); q.quadraticCurveTo(7, hipY - 6.5, 5.2, hipY - 0.5); q.lineTo(-5.2, hipY - 0.5); q.quadraticCurveTo(-7, hipY - 6.5, -6, hipY - 13); q.closePath(); };
    form(g, torso, P.b, P.bD, P.bL, iw(1.3), 3, 1);
    g.strokeStyle = P.c; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-5, hipY - 1.4); g.lineTo(5, hipY - 1.4); g.stroke();
    if (!back) { g.strokeStyle = P.bD; g.lineWidth = 0.7; g.beginPath(); g.moveTo(-3, hipY - 10); g.quadraticCurveTo(0, hipY - 7.6, 3, hipY - 10); g.moveTo(0, hipY - 7); g.lineTo(0, hipY - 2.6); g.stroke(); }
    // spear arm
    limb(g, [back ? -5.4 : 5.4, hipY - 11, sx, strike ? hy0 + 2 : hipY - 6], 2.4, P.a, P.aL);
    // head
    form(g, (q) => pC(q, 0, hy0, 5.6), P.a, P.aD, P.aL, iw(1.2), 2, 0.8);
    const hc = army ? P.b : P.c, hcD = army ? P.bD : P.cD, hcL = army ? P.bL : P.cL;
    if (back) {
      form(g, (q) => { q.moveTo(-5.8, hy0 + 2.6); q.quadraticCurveTo(-6.4, hy0 - 6.6, 0, hy0 - 6.8); q.quadraticCurveTo(6.4, hy0 - 6.6, 5.8, hy0 + 2.6); q.quadraticCurveTo(0, hy0 + 4.2, -5.8, hy0 + 2.6); q.closePath(); }, hc, hcD, hcL, iw(1.2), 2.4, 0.8);
    } else {
      // helmet with a T opening; big cartoon eyes inside
      form(g, (q) => { q.moveTo(-5.8, hy0 + 3.4); q.quadraticCurveTo(-6.6, hy0 - 6.8, 0, hy0 - 6.9); q.quadraticCurveTo(6.6, hy0 - 6.8, 5.8, hy0 + 3.4); q.lineTo(3.4, hy0 + 3.6); q.lineTo(3, hy0 - 0.6); q.lineTo(-3, hy0 - 0.6); q.lineTo(-3.4, hy0 + 3.6); q.closePath(); }, hc, hcD, hcL, iw(1.2), 2.4, 0.8);
      g.fillStyle = WHITE; g.beginPath(); pE(g, -1.6, hy0 + 0.6, 1.4, 1.6, 0); pE(g, 1.6, hy0 + 0.6, 1.4, 1.6, 0); g.fill();
      g.fillStyle = inkCol; g.beginPath(); g.arc(-1.4, hy0 + 0.9, 0.75, 0, TAU); g.arc(1.4, hy0 + 0.9, 0.75, 0, TAU); g.fill();
    }
    // crest
    if (army) form(g, (q) => { q.moveTo(-1.6, hy0 - 6); q.quadraticCurveTo(0, hy0 - 15, 1.6, hy0 - 6); q.closePath(); }, '#C8102E', '#7A0A1C', '#F05A6A', iw(1), 1.2, 0.5);
    else form(g, (q) => { q.moveTo(-1.2, hy0 - 6.2); q.quadraticCurveTo(0, hy0 - 10.5, 1.2, hy0 - 6.2); q.closePath(); }, P.b, P.bD, P.bL, iw(0.9), 0.8, 0.4);
    // round shield: on the near arm in front view, slung on the back in back view
    if (back) {
      form(g, (q) => pC(q, 1.2, hipY - 7, army ? 7.4 : 6.8), P.b, P.bD, P.bL, iw(1.3), 2.6, 0.9);
      g.strokeStyle = P.c; g.lineWidth = 1.2; g.beginPath(); g.arc(1.2, hipY - 7, army ? 6 : 5.4, 0, TAU); g.stroke();
    } else {
      const shx = -6, shy = hipY - 7;
      form(g, (q) => pC(q, shx, shy, army ? 7.6 : 7), P.b, P.bD, P.bL, iw(1.3), 2.6, 0.9);
      g.strokeStyle = P.c; g.lineWidth = 1.2; g.beginPath(); g.arc(shx, shy, army ? 6.2 : 5.6, 0, TAU); g.stroke();
      if (army) form(g, (q) => pC(q, shx, shy, 2), P.c, P.cD, P.cL, iw(0.7), 0.8, 0.4);
      else { g.save(); g.translate(shx, shy); g.scale(0.45, 0.45); E_tooth(g, PL.tooth); g.restore(); }
      spear();
    }
  }
  // Circe's pig, front (face, snout, ears) or back (rump, curly tail). Ground at y = 0, 2 trot frames.
  function E_pigFB(g, P, f, back) {
    const st = f ? 1.2 : -1.2;
    limb(g, [-4.6, -4, -4.6, -0.6 + (f ? -1 : 0)], 2.4, P.aD, null); limb(g, [4.6, -4, 4.6, -0.6 + (f ? 0 : -1)], 2.4, P.aD, null);
    form(g, (q) => pE(q, 0, -9, 8.6, 7.4, 0), P.a, P.aD, P.aL, iw(1.3), 3.2, 1.1);
    if (back) {
      g.strokeStyle = inkCol; g.lineWidth = iw(2.4); g.beginPath(); g.moveTo(0, -11); g.bezierCurveTo(3.4, -13.6, 4.4, -9.4, 1.8, -9.6); g.bezierCurveTo(0, -9.8, 0.6, -12.4, 2.6, -12.6); g.stroke();
      g.strokeStyle = P.aD; g.lineWidth = 1; g.stroke();
      form(g, (q) => { q.moveTo(-6.6, -15); q.lineTo(-4.2, -19.6); q.lineTo(-2.6, -15.6); q.closePath(); q.moveTo(6.6, -15); q.lineTo(4.2, -19.6); q.lineTo(2.6, -15.6); q.closePath(); }, P.b, P.bD, P.bL, iw(0.9), 0.8, 0.3);
      return;
    }
    form(g, (q) => { q.moveTo(-7.2, -13.6); q.lineTo(-5.2, -19.4); q.lineTo(-2.6, -15); q.closePath(); q.moveTo(7.2, -13.6); q.lineTo(5.2, -19.4); q.lineTo(2.6, -15); q.closePath(); }, P.b, P.bD, P.bL, iw(0.9), 0.8, 0.3);
    form(g, (q) => pE(q, 0, -7, 3.6, 2.7, 0), P.b, P.bD, P.bL, iw(1), 0.8, 0.4);
    g.fillStyle = P.bD; g.beginPath(); pE(g, -1.2, -7, 0.6, 0.9, 0); pE(g, 1.2, -7, 0.6, 0.9, 0); g.fill();
    g.fillStyle = WHITE; g.beginPath(); pE(g, -3, -12, 1.5, 1.7, 0); pE(g, 3, -12, 1.5, 1.7, 0); g.fill();
    g.fillStyle = inkCol; g.beginPath(); g.arc(-2.8, -11.7, 0.8, 0, TAU); g.arc(2.8, -11.7, 0.8, 0, TAU); g.fill();
    void st;
  }

  function E_horn(g, P) {
    // the war cry: a bronze salpinx with sound rings
    g.strokeStyle = P.b; g.lineWidth = 1.6; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) { g.globalAlpha = 1 - k * 0.25; g.beginPath(); g.arc(9, -2, 4 + k * 3.4, -0.8, 0.8); g.stroke(); }
    g.globalAlpha = 1;
    limb(g, [-13, 3.2, 4, -1.4], 2, P.a, P.aL);
    form(g, (q) => { q.moveTo(3, -2.6); q.quadraticCurveTo(7, -4, 9.6, -8); q.lineTo(10.6, 5); q.quadraticCurveTo(7, 1.4, 3, 0.4); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), 2, 0.7);
    form(g, (q) => pE(q, -13.6, 3.4, 1.6, 2.2, 0.2), P.aD, P.aD, P.a, iw(0.8), 0, 0.5);
  }
  function E_lament(g, P) {
    g.save(); g.translate(-2, 0); noteParts(g, P); g.restore();
    form(g, (q) => { q.moveTo(7, 0); q.quadraticCurveTo(9.6, 4.4, 7, 6.6); q.quadraticCurveTo(4.4, 4.4, 7, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(0.9), 1, 0.5);
  }
  function E_pyre(g, P, f) {
    g.strokeStyle = inkCol; g.lineWidth = iw(4.6); g.beginPath(); g.ellipse(0, 3, 12, 4.4, 0, 0, TAU); g.stroke();
    g.strokeStyle = '#FF7A1A'; g.lineWidth = 2.8; g.stroke();
    const pts = [[-11, 3, 0.7], [-6, 6.6, 0.9], [0, 7.4, 1], [6, 6.6, 0.9], [11, 3, 0.7], [-6, -0.6, 0.6], [6, -0.6, 0.6], [0, -1.4, 0.55]];
    for (let i = pts.length - 1; i >= 0; i--) { g.save(); g.translate(pts[i][0], pts[i][1]); g.scale(pts[i][2], pts[i][2]); E_flame(g, PF.fire, (i + (f || 0)) % 3); g.restore(); }
  }

  // ---------------------------------------------------------------- sprite cache
  const SDEF = Object.create(null);
  const SPR = Object.create(null);
  const NO = {};
  function def(name, w, h, ax, ay, frames, fn, P, o) { SDEF[name] = { w: w, h: h, ax: ax, ay: ay, frames: frames || 1, fn: fn, pal: P, o: o || NO }; }
  // Sprites are cached per pixel-scale bucket (§14.7): RES px per world unit, set from the context's
  // transform at each public draw call, so a blit is close to 1:1 and needs no resampling.
  // RESTYLE §2.1: the third-person camera draws near things at up to ~8 device px per world unit, so the
  // buckets run past 3 in half-octave steps (at most ~19% upscale, which keeps the thick outlines crisp).
  const RES_B = [1, 1.5, 2, 2.5, 3, 4, 5.5, 8];
  const NB = RES_B.length;
  let RES = OS, RESI = RES_B.indexOf(OS) >= 0 ? RES_B.indexOf(OS) : 2;
  const resUsed = new Array(NB).fill(0);
  function bucketOf(sc) {
    for (let i = 0; i < NB; i++) if (RES_B[i] * 1.19 >= sc) return i;
    return NB - 1;
  }
  let resCtx = null, resSc = -1, purgeT = 0;
  function setRes(ctx, px) {
    // PLAYTEST3 C4.2: the scale is read on every call (the old 4 ms shortcut gave a near thing the size of a far one)
    // (px: core's own s.px, the same number without asking the canvas)
    let sc = 1;
    if (px > 0) sc = px;
    else if (ctx && typeof ctx.getTransform === 'function') {
      try { const m = ctx.getTransform(); sc = Math.sqrt(m.a * m.a + m.b * m.b) || 1; } catch (e) { sc = 1; }
    }
    if (ctx === resCtx && Math.abs(sc - resSc) < 0.02 * sc) return;
    const now = perfNow();
    resUsed[RESI] = now;   // the size being left was in use until now
    resCtx = ctx; resSc = sc;
    RESI = sc <= 3 ? clamp(Math.round(clamp(Math.ceil(sc * 2 - 0.2) / 2, 1, 3) * 2 - 2), 0, 4) : bucketOf(sc);
    RES = RES_B[RESI];
    resUsed[RESI] = now;
    if (now - purgeT > 1000) {
      // free buckets nobody has drawn with for 5 s (a resize or a one-off preview)
      purgeT = now;
      for (let i = 0; i < NB; i++) {
        if (i === RESI || resUsed[i] === 0 || now - resUsed[i] < 5000) continue;
        resUsed[i] = 0;
        for (const k in SPR) { const e = SPR[k]; if (e && e[i]) { dropRot(e[i]); e[i] = null; } }
      }
    }
  }
  function build(name, hostile, frame) {
    const d = SDEF[name];
    const os = RES;
    const c = mk(d.w * os, d.h * os);
    const s = { c: c, w: d.w, h: d.h, ax: d.ax, ay: d.ay, r24: undefined, r48: undefined };
    if (!c) return s;
    s.w = c.width / os; s.h = c.height / os;
    const g = c.getContext('2d');
    g.scale(os, os); g.translate(d.ax, d.ay); g.lineJoin = 'round'; g.lineCap = 'round';
    const P = hostile ? (d.o.hpal || HOST) : d.pal;
    const keepInk = inkCol, keepMul = inkMul;
    if (P && P.ink) inkCol = P.ink;
    inkMul = Math.max(inkMul, SPRITE_INK);
    try {
      const hr = d.o.hr || Math.max(d.w, d.h) * 0.4;
      if (hostile && !d.o.noHalo) halo(g, d.o.hx || 0, d.o.hy || 0, hr, d.o.hry || hr, (P && P.glow) || MAG, 0.6);
      else if (!hostile && d.o.halo) halo(g, d.o.hx || 0, d.o.hy || 0, hr, d.o.hry || hr, d.o.halo, d.o.ha || 0.5);
      d.fn(g, P, frame);
    } catch (e) { warnOnce('sprite ' + name, e); }
    inkCol = keepInk; inkMul = keepMul;
    return s;
  }
  function spr(name, hostile, frame) {
    let e = SPR[name];
    if (e === undefined) { if (!SDEF[name]) return null; e = SPR[name] = new Array(NB).fill(null); }
    let b = e[RESI];
    if (b === null) b = e[RESI] = [[], []];
    const arr = b[hostile ? 1 : 0];
    let s = arr[frame];
    if (s === undefined) s = arr[frame] = build(name, hostile, frame);
    // DUEL §4.4: inside drawProjectile with a relic (s.variant), friendly sprites take the relic's tint
    if (TINT !== null && !hostile && s && s.c) return tintOf(s, TINT.main, TINT.key);
    return s;
  }
  let TINT = null;
  function frameOf(name, T, fps, salt) {
    const d = SDEF[name];
    if (!d || d.frames < 2) return 0;
    return (Math.floor(Math.abs(T * fps + salt)) % d.frames);
  }
  // pre-rotated copies, built lazily per angle bucket (48 for steady headings, 24 for spinning things),
  // so a rotated sprite is an axis-aligned blit; capped by a pixel budget, past which we rotate live
  let rotPx = 0;
  const ROT_MAX = 5e6, ROT_MAX_PHONE = 2.5e6;
  // phones (a coarse pointer or a page under 600 px wide) get the smaller budget: iOS caps total canvas memory
  // (half that again on a 1x phone, whose copies are a quarter the size)
  const PHONE = { v: false, t: -1e9, lo: false };
  function rotMax() {
    const tn = perfNow();
    if (tn - PHONE.t > 1000) {
      PHONE.t = tn;
      try {
        PHONE.v = HAS_DOM && ((window.innerWidth > 0 && window.innerWidth < 600) ||
          !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches));
        PHONE.lo = HAS_DOM && (+window.devicePixelRatio || 1) < 1.5;
      } catch (e) { PHONE.v = false; }
    }
    return PHONE.v ? ROT_MAX_PHONE * (PHONE.lo ? 0.5 : 1) : ROT_MAX;
  }
  // drops a bucket's rotated copies; release = also free their canvases now (only outside a draw call)
  function dropRot(b, release) {
    for (let h = 0; h < 2; h++) {
      const arr = b[h];
      for (let i = 0; i < arr.length; i++) {
        const s = arr[i]; if (!s) continue;
        const L = [s];
        if (s.tints) for (const k in s.tints) if (s.tints[k] && s.tints[k] !== s) L.push(s.tints[k]);
        for (const t of L) {
          for (const R of [t.r24, t.r48]) if (R) for (let j = 0; j < R.length; j++) if (R[j] && R[j].c) {
            rotPx -= R[j].c.width * R[j].c.height;
            if (release) { R[j].c.width = 0; R[j].c.height = 0; }
          }
          t.r24 = undefined; t.r48 = undefined;
        }
      }
    }
    if (rotPx < 0) rotPx = 0;
  }
  function rotOf(sp, a, n) {
    let b = Math.round(a * n / TAU) % n;
    if (b < 0) b += n;
    if (b === 0) return sp;
    let R = n === 24 ? sp.r24 : sp.r48;
    if (R === undefined) { R = new Array(n); if (n === 24) sp.r24 = R; else sp.r48 = R; }
    let r = R[b];
    if (r !== undefined) return r;
    if (rotPx > rotMax() || !sp.c) return null;
    const an = b * TAU / n, c = Math.cos(an), s = Math.sin(an);
    const x0 = -sp.ax, x1 = sp.w - sp.ax, y0 = -sp.ay, y1 = sp.h - sp.ay;
    const px0 = x0 * c - y0 * s, px1 = x1 * c - y0 * s, px2 = x0 * c - y1 * s, px3 = x1 * c - y1 * s;
    const py0 = x0 * s + y0 * c, py1 = x1 * s + y0 * c, py2 = x0 * s + y1 * c, py3 = x1 * s + y1 * c;
    const minx = Math.min(px0, px1, px2, px3), maxx = Math.max(px0, px1, px2, px3);
    const miny = Math.min(py0, py1, py2, py3), maxy = Math.max(py0, py1, py2, py3);
    const os = sp.c.width / sp.w;
    const cw = Math.ceil((maxx - minx) * os) + 2, ch = Math.ceil((maxy - miny) * os) + 2;
    const cv = mk(cw, ch);
    if (!cv) return null;
    const g = cv.getContext('2d');
    g.translate(1 - minx * os, 1 - miny * os); g.rotate(an);
    g.drawImage(sp.c, -sp.ax * os, -sp.ay * os, sp.c.width, sp.c.height);
    r = { c: cv, w: cw / os, h: ch / os, ax: (1 - minx * os) / os, ay: (1 - miny * os) / os };
    rotPx += cw * ch;
    R[b] = r;
    return r;
  }
  // draw a sprite centred on its anchor, scaled by k (no rotation)
  // At scale 1 the top-left corner is snapped to the bucket's pixel grid: with an integer camera offset the
  // blit is then an exact 1:1 copy, which skips resampling (about 2x cheaper on a software canvas).
  function blit(ctx, s, x, y, k) {
    if (!s || !s.c) return;
    if (k === 1) { const R = RES; ctx.drawImage(s.c, Math.round((x - s.ax) * R) / R, Math.round((y - s.ay) * R) / R, s.w, s.h); }
    else ctx.drawImage(s.c, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k);
  }
  // rotated blit through the angle-bucket cache
  function blitA(ctx, s, x, y, a, k, n) {
    if (!s || !s.c) return;
    const r = rotOf(s, a, n || 48);
    if (r) { blit(ctx, r, x, y, k); return; }
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); if (k !== 1) ctx.scale(k, k);
    ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); ctx.restore();
  }
  function blitR(ctx, s, x, y, a, kx, ky) {
    if (!s || !s.c) return;
    if (kx === ky && kx > 0) { if (a) blitA(ctx, s, x, y, a, kx, 48); else blit(ctx, s, x, y, kx); return; }
    ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a); if (kx !== 1 || ky !== 1) ctx.scale(kx, ky);
    ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); ctx.restore();
  }

  // round soft sprites, unit radius, drawn at scale r: glows (for 'lighter'), blobs, shaded puffs
  const GLOW = new Map(), BLOB = new Map(), PUFF = new Map();
  function softSprite(col, kind, big) {
    const size = big || (kind === 2 ? 48 : 64);
    const c = mk(size, size);
    const s = { c: c, w: 2, h: 2, ax: 1, ay: 1 };
    if (!c) return s;
    const g = c.getContext('2d'), h = size / 2;
    if (kind === 2) {
      // shaded puff: lit from the upper left, darker lower right, soft edge
      const rgb = hexRgb(col);
      const L = 'rgba(' + Math.min(255, rgb[0] + 60) + ',' + Math.min(255, rgb[1] + 60) + ',' + Math.min(255, rgb[2] + 60) + ',';
      const B = 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',';
      const D = 'rgba(' + (rgb[0] * 0.62 | 0) + ',' + (rgb[1] * 0.62 | 0) + ',' + (rgb[2] * 0.62 | 0) + ',';
      const gr = g.createRadialGradient(h * 0.7, h * 0.66, 0, h, h, h);
      gr.addColorStop(0, L + '0.95)'); gr.addColorStop(0.45, B + '0.9)'); gr.addColorStop(0.78, D + '0.7)'); gr.addColorStop(1, D + '0)');
      g.fillStyle = gr; g.fillRect(0, 0, size, size);
      return s;
    }
    const gr = g.createRadialGradient(h, h, 0, h, h, h);
    if (kind === 0) { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, size, size);
    if (kind === 0) {
      g.globalCompositeOperation = 'source-over';
      const g2 = g.createRadialGradient(h, h, 0, h, h, h * 0.35);
      g2.addColorStop(0, 'rgba(255,255,255,0.85)'); g2.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = g2; g.fillRect(0, 0, size, size);
    }
    return s;
  }
  function glowS(col) { let s = GLOW.get(col); if (!s) { if (GLOW.size > 40) GLOW.clear(); s = softSprite(col, 0); GLOW.set(col, s); } return s; }
  function blobS(col) { let s = BLOB.get(col); if (!s) { if (BLOB.size > 40) BLOB.clear(); s = softSprite(col, 1); BLOB.set(col, s); } return s; }
  function puffS(col) { let s = PUFF.get(col); if (!s) { if (PUFF.size > 40) PUFF.clear(); s = softSprite(col, 2); PUFF.set(col, s); } return s; }
  /** SPEED: a glow (kind 0) or a blob (1) of radius r. A large one comes from a picture four times as fine and is not smoothed: its steps are under one shade, and it takes a third of the time. */
  const BIGS = new Map();
  function softAt(ctx, col, kind, x, y, r) {
    const m = r > 8 && ctx.getTransform ? ctx.getTransform() : null;
    if (!m || !(r * Math.hypot(m.a, m.b) >= 60)) { blit(ctx, kind ? blobS(col) : glowS(col), x, y, r); return; }
    const key = kind + col; let s = BIGS.get(key); if (!s) { if (BIGS.size > 11) BIGS.clear(); s = softSprite(col, kind, 256); BIGS.set(key, s); }
    const q = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = false; blit(ctx, s, x, y, r); ctx.imageSmoothingEnabled = q;
  }
  // additive glow, budgeted (DESIGN §14.7: at most 40 per frame)
  let glowFrame = -1, glowCount = 0;
  function addGlow(ctx, col, x, y, r, a) {
    const f = Math.floor(perfNow() / 12);
    if (f !== glowFrame) { glowFrame = f; glowCount = 0; }
    if (glowCount >= 40 || a <= 0.01 || r <= 0) return;
    glowCount++;
    const op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * a;
    softAt(ctx, col, 0, x, y, r);
    ctx.globalCompositeOperation = op; ctx.globalAlpha = ga;
  }

  // ---------------------------------------------------------------- sprite definitions
  function defineSprites() {
    def('club', 48, 24, 24, 12, 1, E_club, PL.club, { fit: 44, halo: '#FFF3D0', ha: 0.34, hr: 22, hry: 11 });
    def('labours', 56, 34, 26, 17, 3, E_labours, PL.labours, { halo: '#FFD54A', hr: 26, hry: 15, ha: 0.55, fit: 50 });
    def('javelin', 80, 12, 48, 6, 1, (g, P) => E_spear(g, P, 52, 14, 3.4), PL.spear, { fit: 56, hry: 6, halo: '#FFF3D0', ha: 0.3, hr: 34 });
    def('lance', 66, 12, 38, 6, 1, (g, P) => E_spear(g, P, 40, 11, 3), PL.spear, { hry: 6 });
    def('wspear', 40, 10, 22, 5, 1, (g, P) => E_spear(g, P, 24, 8, 2.4), PL.spear, { hry: 5, halo: '#FFF3D0', ha: 0.3, hr: 17 });
    def('discus', 32, 30, 16, 15, 3, E_discus, PL.discus, { fit: 28 });
    def('hoplon', 34, 34, 17, 17, 1, E_hoplon, PL.hoplon, { fit: 30 });
    def('robe', 38, 32, 19, 15, 3, E_robe, PL.robe, { halo: '#7CFF6B', hr: 18, ha: 0.42, fit: 32 });
    def('robe_fire', 38, 38, 19, 21, 3, E_robe, PL.shirt, { halo: '#FF9A3A', hr: 19, ha: 0.5, fit: 34 });
    def('dart', 40, 12, 27, 6, 1, E_dart, PL.dart, { halo: '#7CFF6B', hx: 4, hr: 14, ha: 0.42, fit: 24, hry: 6 });
    def('vial', 18, 20, 9, 9, 1, E_vial, PL.vial, { fit: 18 });
    def('arrow', 54, 12, 33, 6, 1, (g, P) => E_arrow(g, P, 30), PL.arrow, { fit: 32, hry: 5, halo: '#FFF3D0', ha: 0.3, hr: 22 });
    def('arrow_moon', 54, 16, 33, 8, 1, (g, P) => E_arrow(g, P, 30), PL.moon, { halo: '#CFE0FF', hr: 18, hry: 6, ha: 0.55, fit: 32 });
    def('tusk', 82, 20, 50, 13, 1, E_tusk, PL.tusk, { fit: 58, hy: -2, hry: 8, halo: '#FFF3D0', ha: 0.3, hr: 34 });
    def('apple', 26, 28, 13, 15, 1, E_apple, PL.apple, { fit: 22 });
    def('reticle', 40, 40, 20, 20, 1, E_reticle, PL.reticle, { fit: 36, noHalo: true });
    def('tooth', 16, 22, 8, 11, 1, E_tooth, PL.tooth, { fit: 16, halo: '#FFF3D0', ha: 0.4, hr: 8, hry: 10 });
    def('orb', 46, 26, 28, 13, 3, E_orb, PL.orb, { halo: '#9B6BFF', hr: 12, ha: 0.6, fit: 20 });
    def('cauldron', 28, 26, 14, 12, 1, E_cauldron, PL.cauldron, { fit: 24 });
    def('tuft', 22, 20, 11, 10, 1, E_tuft, PL.tuft, { halo: '#FFE08A', hr: 11, ha: 0.35, fit: 18 });
    def('wandbolt', 48, 22, 33, 11, 2, E_wandbolt, PL.wand, { halo: '#7FE8D0', hr: 11, ha: 0.55, fit: 20 });
    def('sorcery', 48, 22, 33, 11, 2, E_wandbolt, PL.sorcery, { halo: '#FFC0D8', hr: 12, ha: 0.6, fit: 20 });
    def('goblet', 42, 24, 25, 12, 1, E_goblet, PL.goblet, { fit: 24 });
    def('woven', 32, 20, 16, 10, 1, E_woven, PL.woven, { fit: 30 });
    def('flower', 14, 14, 7, 7, 1, E_flower, PL.flower, { fit: 12 });
    def('labrys', 32, 40, 16, 20, 1, E_labrys, PL.labrys, { fit: 34 });
    def('cyclone', 32, 40, 16, 20, 1, E_labrys, PL.cyclone, { halo: '#9CD4FF', hr: 18, ha: 0.45, fit: 34 });
    def('pelta', 30, 28, 15, 14, 1, (g, P) => { g.translate(0, -2); E_pelta(g, P); }, PL.pelta, { fit: 26 });
    def('rider', 80, 68, 36, 62, 4, (g, P, f) => E_quad(g, P, f, false, true), PL.spiritP, { hpal: PL.rider, noHalo: true, fit: 64 });
    def('bull', 84, 56, 38, 52, 4, (g, P, f) => E_quad(g, P, f, true, false), PL.spiritP, { hpal: PL.rider, noHalo: true, fit: 70 });
    def('note', 18, 22, 9, 11, 1, E_note, PL.note, { fit: 18 });
    def('star', 20, 20, 10, 10, 1, E_star, PL.star, { halo: '#FFE08A', hr: 9, ha: 0.5, fit: 15 });
    def('wisp_ill', 32, 20, 20, 10, 2, E_wisp, WISP.ill, { halo: WISP.ill.glow, hr: 10, ha: 0.5, fit: 24 });
    def('wisp_burn', 32, 20, 20, 10, 2, E_wisp, WISP.burn, { halo: WISP.burn.glow, hr: 10, ha: 0.5 });
    def('wisp_frost', 32, 20, 20, 10, 2, E_wisp, WISP.frost, { halo: WISP.frost.glow, hr: 10, ha: 0.5 });
    def('wisp_shock', 32, 20, 20, 10, 2, E_wisp, WISP.shock, { halo: WISP.shock.glow, hr: 10, ha: 0.55 });
    def('wisp_gold', 32, 20, 20, 10, 2, E_wisp, WISP.gold, { halo: WISP.gold.glow, hr: 10, ha: 0.55 });
    def('wisp_woe', 32, 20, 20, 10, 2, E_wisp, WISP.woe, { halo: WISP.woe.glow, hr: 10, ha: 0.5 });
    def('chaos', 32, 20, 20, 10, 2, E_wisp, PL.chaosF, { halo: '#C8A0FF', hr: 11, ha: 0.55 });
    def('moth', 24, 28, 12, 14, 2, E_moth, WOE, { hpal: pal(['#3A2E44', '#1E1626', '#6A5A78'], K.hostile, null, { hostile: true, glow: MAG, core: WHITE }), fit: 22, hr: 10, halo: '#FFD54A', ha: 0.42 });
    def('woe_trail', 24, 8, 20, 4, 1, (g) => { streak(g, -19, -1, 4.6, '#FFC83A', 0.8); streak(g, -13, -1, 1.8, '#FFF3B0', 0.95); }, WOE, { noHalo: true });
    def('gift', 22, 26, 11, 14, 1, E_gift, PL.gift, { fit: 20 });
    def('hope', 36, 36, 18, 18, 2, E_hope, PL.hope, { halo: '#FFE9A0', hr: 17, ha: 0.6, fit: 28 });
    def('lyre', 28, 30, 14, 15, 1, E_lyre, PL.lyre, { fit: 26 });
    def('lyre_gods', 28, 30, 14, 15, 1, E_lyre, PL.lyreGods, { halo: '#FFF3C0', hr: 15, ha: 0.45, fit: 26 });
    def('ball', 26, 24, 12, 12, 1, E_ball, PL.ball, { fit: 20 });
    def('vine', 24, 30, 12, 27, 2, E_vine, PL.vine, { fit: 26 });
    def('echo', 32, 30, 12, 18, 2, E_echo, PL.echo, { fit: 26 });
    def('snakehead', 26, 18, 9, 9, 1, E_snakeHead, PL.serpent);
    def('segment', 10, 10, 5, 5, 1, E_segment, PL.serpent);
    def('pig', 32, 24, 14, 21, 2, E_pig, PL.pig, { fit: 28 });
    def('gpig', 32, 24, 14, 21, 2, E_pig, PL.gpig, { halo: '#FFE08A', hy: -9, hr: 14, ha: 0.5 });
    def('boulder', 50, 50, 25, 25, 1, E_boulder, HOST, { noHalo: true });
    def('ballshade', 44, 44, 22, 22, 1, (g) => E_ballShade(g, 20), HOST, { noHalo: true });
    def('feather', 26, 14, 13, 7, 1, E_feather, HOST, { hr: 12, hry: 6 });
    def('glob', 26, 18, 15, 9, 1, E_glob, HOST, { hr: 11, hry: 8 });
    def('warrior', 46, 48, 17, 44, 6, (g, P, f) => E_warrior(g, P, f, f < 4 ? 0 : (f === 4 ? 1 : 2), false), PL.sown, { fit: 44 });
    def('army', 46, 52, 17, 48, 6, (g, P, f) => E_warrior(g, P, f, f < 4 ? 0 : (f === 4 ? 1 : 2), true), PL.army, { fit: 46 });
    // RESTYLE: third-person views of the allies
    def('warrior_f', 40, 56, 20, 52, 5, (g, P, f) => E_warriorFB(g, P, f, false, false), PL.sown);
    def('warrior_b', 40, 56, 20, 52, 5, (g, P, f) => E_warriorFB(g, P, f, true, false), PL.sown);
    def('army_f', 40, 60, 20, 56, 5, (g, P, f) => E_warriorFB(g, P, f, false, true), PL.army);
    def('army_b', 40, 60, 20, 56, 5, (g, P, f) => E_warriorFB(g, P, f, true, true), PL.army);
    def('pig_f', 26, 26, 13, 23, 2, (g, P, f) => E_pigFB(g, P, f, false), PL.pig);
    def('pig_b', 26, 26, 13, 23, 2, (g, P, f) => E_pigFB(g, P, f, true), PL.pig);
    def('gpig_f', 26, 26, 13, 23, 2, (g, P, f) => E_pigFB(g, P, f, false), PL.gpig, { halo: '#FFE08A', hy: -9, hr: 13, ha: 0.5 });
    def('gpig_b', 26, 26, 13, 23, 2, (g, P, f) => E_pigFB(g, P, f, true), PL.gpig, { halo: '#FFE08A', hy: -9, hr: 13, ha: 0.5 });
    def('horn', 34, 22, 15, 11, 1, E_horn, PL.horn, { fit: 30 });
    def('lament', 22, 22, 10, 11, 1, E_lament, PL.lament, { fit: 20 });
    def('pyre', 32, 26, 16, 14, 3, E_pyre, PL.club, { fit: 30 });
    def('eshot', 30, 18, 19, 9, 1, (g, P) => {
      streak(g, -18, -3, 6, MAG, 0.55);
      form(g, (q) => pC(q, 0, 0, 6), P.a, P.aD, P.aL, iw(1.2), 2.4, 1);
      g.fillStyle = WHITE; g.beginPath(); g.arc(-0.4, -0.4, 2.8, 0, TAU); g.fill();
    }, HOST, { hr: 10 });
    def('fshot', 28, 16, 18, 8, 1, (g, P) => {
      streak(g, -16, -3, 5, '#FFD66B', 0.45);
      form(g, (q) => pC(q, 0, 0, 5), '#FFD66B', '#B8901E', '#FFF6C0', iw(1.1), 2, 0.8);
      g.fillStyle = WHITE; g.beginPath(); g.arc(-0.4, -0.4, 2, 0, TAU); g.fill();
    }, PL.note, { halo: '#FFE08A', hr: 9, ha: 0.45 });
    // flames for fire rings, embers and burning ground
    def('flame_fire', 14, 20, 7, 14, 3, (g, P, f) => E_flame(g, PF.fire, f), PL.club, { noHalo: true });
    def('flame_gold', 14, 20, 7, 14, 3, (g, P, f) => E_flame(g, PF.gold, f), PL.club, { noHalo: true });
    def('flame_mag', 14, 20, 7, 14, 3, (g, P, f) => E_flame(g, PF.mag, f), PL.club, { noHalo: true });
    def('flame_teal', 14, 20, 7, 14, 3, (g, P, f) => E_flame(g, PF.teal, f), PL.club, { noHalo: true });
    def('flame_green', 14, 20, 7, 14, 3, (g, P, f) => E_flame(g, PF.green, f), PL.club, { noHalo: true });
    defineParticleSprites();
    definePickupSprites();
  }

  // ---------------------------------------------------------------- state helpers
  function lifeInfo(s) {
    // returns progress 0..1 (or -1 when unknown) and writes alpha into LI.a
    const life = s.life, max = num(s.maxLife, num(s.life0, num(s.lifeMax, num(s.totalLife, num(s.duration, num(s.dur, -1))))));
    LI.a = 1; LI.p = -1;
    if (typeof s.fade === 'number') LI.a = clamp01(s.fade);
    if (typeof life === 'number' && max > 0) {
      LI.p = clamp01(1 - life / max);
      LI.a *= clamp01(Math.min((max - life) / 0.06, life / 0.3));
    } else if (typeof s.age === 'number' && max > 0) {
      LI.p = clamp01(s.age / max);
      LI.a *= clamp01(Math.min(s.age / 0.06, (max - s.age) / 0.3));
    }
    return LI;
  }
  const LI = { a: 1, p: -1 };
  function areaR(s, d) { return num(s.r, num(s.radius, d * num(s.scale, 1))); }
  function isStill(s) { return s.vx === 0 && s.vy === 0 && !s.ay && s.flying !== true; }   // ANIM P2, S1: a boss's lob flies although its vx, vy are 0
  function allyLike(s) { return s.hp != null && s.damage == null || typeof s.draw === 'string' || s.ally === true || s.isAlly === true || s.summon === true; }
  function zoneSub(sub) { return sub === 'cloud' || sub === 'zone' || sub === 'pool' || sub === 'puddle' || sub === 'field' || sub === 'area' || sub === 'mist' || sub === 'aura' || sub === 'land' || sub === 'landed'; }
  function burstSub(sub) { return sub === 'burst' || sub === 'splash' || sub === 'blast' || sub === 'explosion' || sub === 'explode' || sub === 'boom' || sub === 'pop' || sub === 'shock' || sub === 'shockwave' || sub === 'wave' || sub === 'impact' || sub === 'confetti' || sub === 'bounce' || sub === 'ring'; }
  function spawnGlowOf(s) {
    // homing boss volleys are harmless under a 0.6 s red spawn glow (§7.1)
    if (s.inert === true || s.harmless === true || s.armed === false) return 1;
    const v = num(s.spawnGlow, num(s.spawn, num(s.spawnT, num(s.armT, num(s.armIn, num(s.arm, 0))))));
    return v > 0 ? clamp01(v / 0.6 + 0.2) : 0;
  }
  function drawSpawnGlow(ctx, x, y, g01, T) {
    if (g01 <= 0) return;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.45 * g01; blit(ctx, blobS(TELE), x, y, 15);
    ctx.globalAlpha = ga * (0.6 + 0.4 * Math.sin(T * 18)) * g01;
    ctx.strokeStyle = TELE; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, 11 + 3 * Math.sin(T * 9), 0, TAU); ctx.stroke();
    ctx.globalAlpha = ga;
  }

  // ---------------------------------------------------------------- live area drawings
  // the player's band sprite: clear centre, colour gathering toward the edge (unit radius, like blobS)
  const BAND = new Map();
  function bandS(col) {
    let s = BAND.get(col);
    if (s) return s;
    const size = 128, c = mk(size, size);
    s = { c: c, w: 2, h: 2, ax: 1, ay: 1 };
    if (c) {
      const g = c.getContext('2d'), h = size / 2;
      const gr = g.createRadialGradient(h, h, 0, h, h, h);
      gr.addColorStop(0, 'rgba(255,255,255,0.10)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.18)');
      gr.addColorStop(0.84, 'rgba(255,255,255,0.7)'); gr.addColorStop(0.95, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, size, size);
      g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, size, size);
    }
    BAND.set(col, s);
    return s;
  }
  // The player's venom (look 0) and fire (look 1) clouds: a clear rim and a light, mostly see-through inside,
  // so bodies, red telegraphs and damage numbers read through 3+ stacked clouds. The inside is drawn with
  // 'screen' (overlaps only lighten, never pile into a dark blob) and its fill alpha stays at or under 0.32.
  /* BOSSES2 PB, rule 10: inside a drawing that lies on the road (core's groundCall sets s.ground and s.flat) a sprite would lie on its
   * side; stand() puts it upright on the road at the local point x, y, lift px above it. Anywhere else it is a plain blit. */
  let FLAT = 0, WARP = null;
  const WPT = [0, 0, 1];
  /** Where the road point x, y of a flat drawing really lies (core's groundWarp); the same point anywhere else. */
  function onRoad(x, y) { if (WARP) return WARP(x, y, WPT); WPT[0] = x; WPT[1] = y; WPT[2] = 1; return WPT; }
  /** A circle's arc as a path (no moveTo of its own when joined): in a flat drawing it follows the road's perspective. */
  function arcP(ctx, x, y, R, a0, a1, joined) {
    if (!WARP) { if (!joined) ctx.moveTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R); ctx.arc(x, y, R, a0, a1, a1 < a0); return; }
    const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.15));
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, q = WARP(x + Math.cos(a) * R, y + Math.sin(a) * R, WPT); if (!i && !joined) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); }
  }
  function stand(ctx, sp, x, y, k, rot, lift) {
    if (!sp || !sp.c || !(k > 0)) return;
    if (!(FLAT > 0)) { blitR(ctx, sp, x, y - (lift || 0), rot || 0, k, k); return; }
    const q = onRoad(x, y); k *= q[2];
    if (rot) { const r = rotOf(sp, rot, 48); if (r) { sp = r; rot = 0; } }
    ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(PI / 2); ctx.scale(k, k / FLAT); ctx.translate(0, -(lift || 0) * q[2] / k); if (rot) ctx.rotate(rot);
    // two quarter turns leave a skew of 1e-17, and any skew at all takes the slow way of drawing a picture (over twice the time)
    if (!rot && ctx.getTransform) { const m = ctx.getTransform(); if (m && (m.b !== 0 || m.c !== 0) && Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6) ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f); }
    ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore();
  }
  const flatOf = (s) => (s && s.ground === true && s.flat > 0 ? clamp(s.flat, 0.06, 1) : 0);
  function A_cloudP(ctx, x, y, R, al, T, look) {
    const ga = ctx.globalAlpha, op = ctx.globalCompositeOperation;
    const col = look === 1 ? '#FF9A3A' : '#7CFF6B';
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = ga * al * 0.32; blit(ctx, bandS(col), x, y, R);
    const b = blobS(col);
    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3 + T * 0.35;
      const rr = R * (0.5 + 0.08 * Math.sin(T * 1.7 + i * 2.1));
      ctx.globalAlpha = ga * al * 0.1;
      blit(ctx, b, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92, R * 0.42);
    }
    ctx.globalCompositeOperation = op;
    // rim: a deep under-stroke so it reads on pale ground, then the bright dashed friendly edge
    const rr = Math.max(1, R * 0.96);
    ctx.globalAlpha = ga * al * 0.55; ctx.lineWidth = 3.6; ctx.strokeStyle = look === 1 ? '#B8481A' : '#2F7A2A';
    ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ga * al * 0.9; ctx.lineWidth = 2; ctx.strokeStyle = look === 1 ? '#FFC870' : '#9CFF8E';
    ctx.setLineDash(DASH_RING); ctx.lineDashOffset = -T * 14;
    ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
    ctx.setLineDash(NOD);
    // rising bubbles, or flames for the Shirt of Fire, kept small and sparse
    const bub = spr('bub_green', false, 0);
    for (let i = 0; i < 6; i++) {
      const ph = (T * 0.7 + i * 0.37) % 1;
      const a = i * 2.39 + 0.7, d = R * (0.2 + 0.55 * rnd(7, i));
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8, up = ph * R * 0.3;
      ctx.globalAlpha = ga * al * 0.8 * (1 - ph) * (ph < 0.15 ? ph / 0.15 : 1);
      if (look === 1) stand(ctx, spr('flame_fire', false, (i + (T * 9 | 0)) % 3), px, py, 0.5 + 0.2 * rnd(3, i), 0, up);
      else stand(ctx, bub, px, py, 0.7 + 0.5 * rnd(5, i), 0, up);
    }
    ctx.globalAlpha = ga;
  }
  function A_cloud(ctx, x, y, R, al, T, look) {
    if (R <= 0 || al <= 0) return;
    if (look !== 2) { A_cloudP(ctx, x, y, R, al, T, look); return; }
    const ga = ctx.globalAlpha;
    const col = look === 2 ? '#A0306A' : (look === 1 ? '#FF9A3A' : '#7CFF6B');
    const deep = look === 2 ? HAZ : (look === 1 ? '#D8541E' : '#2F9A2A');
    const b = blobS(col), bd = blobS(deep);
    ctx.globalAlpha = ga * al * (look === 2 ? 0.55 : 0.2); blit(ctx, bd, x, y, R * 1.02);
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + T * 0.35 + (i & 1) * 0.3;
      const rr = R * (0.5 + 0.08 * Math.sin(T * 1.7 + i * 2.1));
      ctx.globalAlpha = ga * al * (look === 2 ? 0.35 : 0.17);
      blit(ctx, b, x + Math.cos(a) * rr, y + Math.sin(a) * rr * 0.92, R * 0.56);
    }
    ctx.globalAlpha = ga * al * (look === 2 ? 0.3 : 0.18); blit(ctx, b, x, y, R * 0.6);
    // rim marks the area: dashed and friendly, or a solid magenta hazard edge
    ctx.globalAlpha = ga * al * (look === 2 ? 0.95 : 0.7);
    ctx.lineWidth = look === 2 ? 2.4 : 2;
    ctx.strokeStyle = look === 2 ? MAG : (look === 1 ? '#FFC870' : '#9CFF8E');
    if (look !== 2) { ctx.setLineDash(DASH_RING); ctx.lineDashOffset = -T * 14; }
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, R * 0.96), 0, TAU); ctx.stroke();
    ctx.setLineDash(NOD);
    // rising bubbles, or flames for the Shirt of Fire
    const bub = look === 2 ? spr('bub_mag', false, 0) : spr('bub_green', false, 0);
    for (let i = 0; i < 6; i++) {
      const ph = (T * 0.7 + i * 0.37) % 1;
      const a = i * 2.39 + 0.7, d = R * (0.2 + 0.55 * rnd(7, i));
      const px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8 - ph * R * 0.3;
      ctx.globalAlpha = ga * al * (1 - ph) * (ph < 0.15 ? ph / 0.15 : 1);
      if (look === 1) blit(ctx, spr('flame_fire', false, (i + (T * 9 | 0)) % 3), px, py, 0.55 + 0.25 * rnd(3, i));
      else blit(ctx, bub, px, py, 0.7 + 0.5 * rnd(5, i));
    }
    ctx.globalAlpha = ga;
  }
  function A_puddle(ctx, x, y, R, al, T, hostile, seed) {
    if (R <= 0 || al <= 0) return;
    const ga = ctx.globalAlpha;
    const n = 14;
    ctx.beginPath();
    for (let k = 0; k <= n; k++) {
      const a = (k % n) * TAU / n;
      const rr = R * (0.9 + 0.07 * Math.sin(a * 3 + seed) + 0.025 * Math.sin(T * 2.2 + k));
      const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (k === 0) ctx.moveTo(px, py);
      else {
        const am = a - PI / n, rm = R * (0.93 + 0.06 * Math.sin(am * 3 + seed));
        ctx.quadraticCurveTo(x + Math.cos(am) * rm * 1.02, y + Math.sin(am) * rm * 1.02, px, py);
      }
    }
    ctx.closePath();
    if (hostile) {
      ctx.globalAlpha = ga * al * 0.5; ctx.fillStyle = HAZ; ctx.fill();
    } else {
      // the player's puddle: a light venom film ('screen', so stacked puddles only lighten; fill alpha <= 0.3)
      // with a clear rim, so bodies, telegraphs and numbers read through it
      const op = ctx.globalCompositeOperation;
      ctx.globalCompositeOperation = 'screen';
      ctx.globalAlpha = ga * al * 0.24; ctx.fillStyle = '#7CFF6B'; ctx.fill();
      ctx.globalCompositeOperation = op;
      ctx.globalAlpha = ga * al * 0.6; ctx.lineWidth = 4; ctx.strokeStyle = '#2F7A2A'; ctx.stroke();
    }
    ctx.globalAlpha = ga * al * 0.95; ctx.lineWidth = 2.2; ctx.strokeStyle = hostile ? MAG : '#7CFF6B'; ctx.stroke();
    // wet gloss toward the light
    ctx.globalAlpha = ga * al * 0.55; ctx.strokeStyle = hostile ? MAG_L : '#C8FFB8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x - R * 0.1, y - R * 0.08, Math.max(1, R * 0.62), PI * 1.08, PI * 1.42); ctx.stroke();
    const bub = hostile ? spr('bub_mag', false, 0) : spr('bub_green', false, 0);
    for (let i = 0; i < 4; i++) {
      const ph = (T * 0.9 + i * 0.29) % 1;
      const a = i * 1.9 + seed, d = R * 0.55 * rnd(seed | 0, i);
      ctx.globalAlpha = ga * al * (ph < 0.8 ? 1 : (1 - ph) * 5);
      blit(ctx, bub, x + Math.cos(a) * d, y + Math.sin(a) * d, 0.4 + ph * 0.8);
    }
    ctx.globalAlpha = ga;
  }
  /** Pyre of Oeta: flames run round him on a bed of coals; no ring is drawn, the row of flames is the edge (ANIM P2, F3, L1). */
  function A_pyre(ctx, x, y, R, al, T, on) {
    const ga = ctx.globalAlpha; if (R <= 0) return;
    if (on) { ctx.globalAlpha = ga * al * 0.2; ctx.beginPath(); arcP(ctx, x, y, R * 0.97, 0, TAU); ctx.fillStyle = '#FF8A2A'; ctx.fill(); ctx.globalAlpha = ga; }
    else ringWedges(ctx, x, y, R * 1.02, 1.6, '#8A4A2A', al * 0.5, T * 0.12);
    const nl = on ? 14 : 6, nt = on ? 6 : 0, L = [];
    for (let i = 0; i < nl; i++) L.push([(i + 0.35 * rnd(3, i)) * TAU / nl + T * 0.12, i, 0]);   // the low wall
    for (let i = 0; i < nt; i++) L.push([(i + 0.3 * rnd(7, i)) * TAU / nt + T * 1.15 + 0.35 * Math.sin(T * 1.7 + i * 2), i + 20, 1]);   // and the tall ones that run round on it
    L.sort((a, b) => Math.cos(b[0]) - Math.cos(a[0]));
    for (const q of L) {
      const X = x + Math.cos(q[0]) * R, Y = y + Math.sin(q[0]) * R, nf = nearAt(X, Y); if (nf <= 0.05 || !inRoad(Y)) continue;
      const h = (on ? (q[2] ? 23 : 12) : 6) * (0.85 + 0.3 * rnd(5, q[1])) * (0.3 + 0.7 * nf);
      ctx.globalAlpha = ga * al * Math.min(1, nf * 3); flameAt(ctx, X, Y + (FLAT > 0 ? 0 : 3), h, rnd(9, q[1]), T, 'fire', q[2] ? 1 + (q[1] & 1) : 0, q[1] & 1 ? 1 : -1);
    }
    ctx.globalAlpha = ga;
  }
  // rings: 0 bronze shield ring, 1 flowers, 2 notes, 3 notes of the gods, 4 lion's roar, 5 gold shock
  function A_ring(ctx, x, y, R, al, T, look) {
    if (R <= 0.5 || al <= 0) return;
    if (LENS.k > 0 && R * LENS.k > (FLAT > 0 ? 32 : 40)) { bigRing(ctx, x, y, R, al, T, look); return; }   // ANIM P2, L1: too large for a closed line
    const ga = ctx.globalAlpha;
    if (look === 4 || look === 5) {
      // a mane-edged golden shockwave
      const n = 40, jag = look === 4 ? 9 : 6;
      ctx.beginPath();
      for (let k = 0; k <= n; k++) {
        const a = k * TAU / n, rr = R + (k & 1 ? jag : 0);
        const q = onRoad(x + Math.cos(a) * rr, y + Math.sin(a) * rr); if (k === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
      }
      ctx.closePath();
      ctx.globalAlpha = ga * al * 0.18; ctx.fillStyle = '#FFD54A'; ctx.fill();
      ctx.globalAlpha = ga * al * 0.9; ctx.lineWidth = 3; ctx.strokeStyle = '#E0A040'; ctx.stroke();
      ctx.globalAlpha = ga * al; ctx.lineWidth = 1.4; ctx.strokeStyle = '#FFF3C0';
      ctx.beginPath(); arcP(ctx, x, y, Math.max(1, R - 3), 0, TAU); ctx.stroke();
      ctx.globalAlpha = ga; return;
    }
    if (look === 0) {
      ctx.globalAlpha = ga * al * 0.35; ctx.strokeStyle = INK; ctx.lineWidth = 9;
      ctx.beginPath(); arcP(ctx, x, y, R, 0, TAU); ctx.stroke();
      ctx.globalAlpha = ga * al * 0.6; ctx.strokeStyle = '#E0A040'; ctx.lineWidth = 7; ctx.stroke();
      ctx.globalAlpha = ga * al * 0.95; ctx.strokeStyle = '#FFF0C0'; ctx.lineWidth = 2;
      ctx.beginPath(); arcP(ctx, x, y, Math.max(1, R - 1.5), PI * 0.95, PI * 1.7); ctx.stroke();
      ctx.strokeStyle = '#8A5A1E'; ctx.lineWidth = 1.5; ctx.beginPath(); arcP(ctx, x, y, R + 2.4, PI * -0.1, PI * 0.7); ctx.stroke();
      ctx.fillStyle = '#FFE6A0';
      for (let k = 0; k < 12; k++) { const a = k * TAU / 12 + T * 0.6; const q = onRoad(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.beginPath(); ctx.arc(q[0], q[1], 1.6, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = ga; return;
    }
    const gods = look === 3;
    ctx.globalAlpha = ga * al * 0.4; ctx.strokeStyle = look === 1 ? '#E8F5E0' : (gods ? '#FFF6D0' : '#FFD66B'); ctx.lineWidth = gods ? 5 : 3.5;
    ctx.beginPath(); arcP(ctx, x, y, R, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ga * al * 0.85; ctx.lineWidth = 1.2; ctx.strokeStyle = WHITE;
    ctx.beginPath(); arcP(ctx, x, y, Math.max(1, R - 1), PI * 1.0, PI * 1.6); ctx.stroke();
    const n = clamp(Math.round(R / (look === 1 ? 16 : 22)), 6, 18);
    const sp = look === 1 ? spr('flower', false, 0) : spr('note', false, 0);
    const k = look === 1 ? 1.15 : 0.85;
    ctx.globalAlpha = ga * al;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + T * (look === 1 ? 0.5 : 0.8);
      const bob = look === 1 ? 0 : Math.sin(T * 6 + i) * 2;
      stand(ctx, sp, x + Math.cos(a) * R, y + Math.sin(a) * R, k, 0, FLAT ? 6 - bob : -bob);
      if (gods && (i & 1)) blitR(ctx, spr('leafp', false, 0), x + Math.cos(a + PI / n) * R, y + Math.sin(a + PI / n) * R, a + PI / 2, 1, 1);
    }
    ctx.globalAlpha = ga;
  }
  // strips: 0 loom weave, 1 hostile loom snare, 2 vine, 3 burning lane (hostile)
  function A_strip(ctx, x, y, w, h, al, T, look, grow) {
    if (w <= 1 || h <= 1 || al <= 0) return;
    const ga = ctx.globalAlpha;
    const x0 = x - w / 2, y0 = y - h / 2;
    if (look === 2) {
      ctx.globalAlpha = ga * al * 0.34; ctx.fillStyle = '#2E5A1E';   // ANIM P2, L1: a ragged bed of leaves with its true size, no dashed line round it
      const m = clamp(Math.round(w / 16), 6, 26), e = [-1, 1]; ctx.beginPath(); for (const v of e) for (let i = 0; i <= m; i++) { const j = v < 0 ? i : m - i, q = onRoad(x0 + w * j / m, y + v * h / 2 * (j === 0 || j === m ? 0.45 : 0.86 + 0.14 * rnd(41 + v, j))); if (i || v > 0) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.fill();
      const n = Math.max(3, Math.round(w / 26));
      const g01 = grow < 0 ? 1 : clamp01(grow * 4);
      ctx.globalAlpha = ga * al;
      for (let i = 0; i < n; i++) {
        const px = x0 + (i + 0.5) * w / n, py = y0 + h * (0.35 + 0.45 * rnd(11, i));
        const sc = (0.75 + 0.35 * rnd(13, i)) * g01 * (1 + 0.04 * Math.sin(T * 3 + i));
        if (sc > 0.05) stand(ctx, spr('vine', false, i & 1), px, py + (FLAT ? 0 : 8), sc);
      }
      ctx.globalAlpha = ga; return;
    }
    if (look === 3) {
      ctx.globalAlpha = ga * al * (0.42 + 0.1 * Math.sin(T * 13)); ctx.fillStyle = HAZ; ctx.fillRect(x0, y0, w, h);
      ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = MAG; ctx.lineWidth = 2; ctx.strokeRect(x0, y0, w, h);
      const n = Math.max(2, Math.round(w / 34));
      for (let i = 0; i < n; i++) {
        const px = x0 + (i + 0.5) * w / n + Math.sin(T * 3 + i) * 4, py = y0 + h * (0.3 + 0.5 * rnd(17, i));
        ctx.globalAlpha = ga * al * (0.7 + 0.3 * Math.sin(T * 9 + i * 2));
        flameAt(ctx, px, py + 6, 15 + 6 * rnd(19, i), rnd(21, i), T, 'drakon', i % 3, i & 1 ? 1 : -1);   // ANIM P2, F3
      }
      ctx.globalAlpha = ga; return;
    }
    const hostile = look === 1;
    const tile = spr(hostile ? 'weave_h' : 'weave', false, 0);
    ctx.save();
    ctx.beginPath(); pR(ctx, x0, y0, w, h, 5); ctx.clip();
    ctx.globalAlpha = ga * al * (hostile ? 0.5 : 0.35); ctx.fillStyle = hostile ? HAZ : '#1F7A74'; ctx.fillRect(x0, y0, w, h);
    ctx.globalAlpha = ga * al * 0.9;
    if (tile && tile.c) for (let tx = x0; tx < x0 + w; tx += 20) for (let ty = y0; ty < y0 + h; ty += 20) ctx.drawImage(tile.c, tx, ty, 20, 20);
    ctx.restore();
    ctx.globalAlpha = ga * al; ctx.lineWidth = 2.2; ctx.strokeStyle = hostile ? MAG : '#1F7A74';
    ctx.beginPath(); if (LENS.k > 0 && w * LENS.k > 96) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + w, y0); ctx.moveTo(x0, y0 + h); ctx.lineTo(x0 + w, y0 + h); ctx.lineWidth = Math.min(2.2, 4 / LENS.k); } else pR(ctx, x0, y0, w, h, 5); ctx.stroke();   // ANIM P2, L1: its two selvedges, not a closed frame
    ctx.globalAlpha = ga * al * 0.8; ctx.lineWidth = 1; ctx.strokeStyle = hostile ? MAG_L : '#D8E4E8';
    ctx.beginPath();
    for (let ty = y0 + 4; ty < y0 + h - 2; ty += 6) { ctx.moveTo(x0, ty); ctx.lineTo(x0 - 4, ty + 2); ctx.moveTo(x0 + w, ty); ctx.lineTo(x0 + w + 4, ty + 2); }
    ctx.stroke();
    // a glint running along the weave
    const gx = x0 + ((T * 90) % (w + 40)) - 20;
    ctx.globalAlpha = ga * al * 0.35; ctx.fillStyle = WHITE; ctx.fillRect(Math.max(x0, gx), y0 + 2, Math.min(6, x0 + w - Math.max(x0, gx)), h - 4);
    ctx.globalAlpha = ga;
  }
  // cones: 0 lament (sky-blue song), 1 war cry, 2 dirge (hostile zone), 3 queen's cry (hostile), 4 frost breath (hostile)
  function A_cone(ctx, x, y, ang, spread, len, al, T, look, prog) {
    if (len <= 1 || al <= 0) return;
    const ga = ctx.globalAlpha, h = spread / 2;
    const hostile = look >= 2;
    const fill = look === 0 ? '#9CC8F0' : (look === 1 ? SPIRIT : (look === 4 ? '#E8C8FF' : HAZ));
    const edge = look === 0 ? '#E0F0FF' : (look === 1 ? '#FFF6D8' : MAG);
    ctx.beginPath(); ctx.moveTo(x, y); if (WARP) for (let i = 1; i < 9; i++) { const q = onRoad(x + Math.cos(ang - h) * len * i / 9, y + Math.sin(ang - h) * len * i / 9); ctx.lineTo(q[0], q[1]); } arcP(ctx, x, y, len, ang - h, ang + h, true); if (WARP) for (let i = 8; i > 0; i--) { const q = onRoad(x + Math.cos(ang + h) * len * i / 9, y + Math.sin(ang + h) * len * i / 9); ctx.lineTo(q[0], q[1]); } ctx.closePath();   // its borders run on past the camera
    ctx.globalAlpha = ga * al * (look === 2 ? 0.5 : (look === 4 ? 0.3 : (hostile ? 0.25 : 0.18))); ctx.fillStyle = fill; ctx.fill();
    ctx.globalAlpha = ga * al * (hostile ? 0.95 : 0.55); if (LENS.k > 0 && len * LENS.k > 96) coneEdge(ctx, x, y, len, ang, h, edge, hostile ? 2.4 : 1.8); else { ctx.strokeStyle = edge; ctx.lineWidth = hostile ? 2.2 : 1.6; ctx.stroke(); }   // ANIM P2, L1
    // travelling sound waves
    const waves = look === 1 || look === 3 ? 4 : 3;
    for (let i = 0; i < waves; i++) {
      const ph = prog >= 0 && (look === 1 || look === 3) ? clamp01(prog * 1.4 - i * 0.12) : ((T * 0.9 + i / waves) % 1);
      const rr = len * ph;
      if (rr < 4) continue;
      ctx.globalAlpha = ga * al * (1 - ph) * 0.9;
      ctx.strokeStyle = hostile ? (look === 4 ? WHITE : MAG) : (look === 1 ? '#FFE9A8' : '#E0F0FF');
      ctx.lineWidth = look === 1 || look === 3 ? 4 - i * 0.6 : 2;
      ctx.beginPath(); arcP(ctx, x, y, rr, ang - h * 0.92, ang + h * 0.92); ctx.stroke();
    }
    if (look === 0 || look === 2) {
      const sp = spr('note', look === 2, 0);
      for (let i = 0; i < 5; i++) {
        const ph = (T * 0.45 + i * 0.2) % 1;
        const a = ang + h * 0.7 * Math.sin(i * 2.3 + T * 1.3);
        ctx.globalAlpha = ga * al * Math.sin(ph * PI) * 0.95;
        stand(ctx, sp, x + Math.cos(a) * len * ph, y + Math.sin(a) * len * ph, FLAT ? 1.1 : 0.7, 0, (FLAT ? 14 : 0) - Math.sin(T * 5 + i) * 3);
      }
    } else if (look === 4) {
      const sp = spr('shard_ice', false, 0);
      for (let i = 0; i < 7; i++) {
        const ph = (T * 1.6 + i / 7) % 1;
        const a = ang + h * 0.8 * (rnd(23, i) * 2 - 1);
        ctx.globalAlpha = ga * al * (1 - ph);
        blitR(ctx, sp, x + Math.cos(a) * len * ph, y + Math.sin(a) * len * ph, a, 1, 1);
      }
    }
    ctx.globalAlpha = ga;
  }
  function threadSeg(ctx, x0, y0, x1, y1, T, hostile, i, al) {
    const ga = ctx.globalAlpha;
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + 5 + Math.sin(T * 3 + i * 1.7) * 3;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1);
    ctx.globalAlpha = ga * al * 0.55; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.globalAlpha = ga * al; ctx.strokeStyle = hostile ? MAG : '#D3242E'; ctx.lineWidth = 2.3; ctx.stroke();
    ctx.strokeStyle = hostile ? WHITE : '#FFD66B'; ctx.lineWidth = 0.9; ctx.setLineDash(DASH_SHORT); ctx.lineDashOffset = -T * 30; ctx.stroke(); ctx.setLineDash(NOD);
    ctx.globalAlpha = ga;
    return my;
  }
  function knotAt(ctx, x, y, r, hostile) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = hostile ? MAG : '#D3242E'; ctx.fill();
    ctx.lineWidth = 1.2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = hostile ? WHITE : '#FFD66B';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.4, 0, TAU); ctx.fill();
  }
  function ptX(p) { return Array.isArray(p) ? p[0] : (p ? p.x : 0); }
  function ptY(p) { return Array.isArray(p) ? p[1] : (p ? p.y : 0); }
  function A_thread(ctx, x, y, s, T, hostile, al) {
    const list = Array.isArray(s.points) ? s.points : (Array.isArray(s.targets) ? s.targets : (Array.isArray(s.links) ? s.links : null));
    if (list && list.length) {
      let px = x, py = y;
      const first = list[0];
      const startAtFirst = list.length > 1 && (s.x == null || (Math.abs(ptX(first) - x) < 0.5 && Math.abs(ptY(first) - y) < 0.5));
      let i0 = 0;
      if (startAtFirst) { px = ptX(first); py = ptY(first); i0 = 1; }
      for (let i = i0; i < list.length; i++) {
        const p = list[i]; if (!p || p.dead) continue;
        const nx = ptX(p), ny = ptY(p);
        threadSeg(ctx, px, py, nx, ny, T, hostile, i, al);
        knotAt(ctx, nx, ny, 2.6, hostile);
        px = nx; py = ny;
      }
      return;
    }
    if (typeof s.x2 === 'number' && typeof s.y2 === 'number') {
      const my = threadSeg(ctx, x, y, s.x2, s.y2, T, hostile, 0, al);
      if (hostile) {
        // Thread Snare: the shootable knot (r 10) at the thread's midpoint (§7.8)
        const kx = (x + s.x2) / 2, ky = (y + s.y2) / 2 + (my - (y + s.y2) / 2) * 0.5;
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * 0.5; blit(ctx, blobS(MAG), kx, ky, 16); ctx.globalAlpha = ga;
        knotAt(ctx, kx, ky, 8, true);
        ctx.strokeStyle = WHITE; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(kx - 4.5, ky - 1); ctx.quadraticCurveTo(kx, ky + 3, kx + 4.5, ky - 1); ctx.stroke();
      } else knotAt(ctx, s.x2, s.y2, 2.6, false);
      return;
    }
    // no target yet: the ball of thread itself
    blitR(ctx, spr('ball', hostile, 0), x, y, T * 6, 1, 1);
  }
  function A_square(ctx, x, y, S, al, T) {
    const h = S / 2, ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al * 0.14; ctx.fillStyle = '#D3242E'; ctx.fillRect(x - h, y - h, S, S);
    ctx.globalAlpha = ga * al * 0.5; ctx.strokeStyle = '#D9A441'; ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let k = 1; k < 4; k++) { const d = h * k / 4; ctx.moveTo(x - h + d, y - h + d); ctx.lineTo(x + h - d, y - h + d); ctx.lineTo(x + h - d, y + h - d * 0.6); }
    ctx.stroke();
    const sway = Math.sin(T * 4) * 2;
    threadSeg(ctx, x - h, y - h, x + h, y - h + sway, T, false, 0, al);
    threadSeg(ctx, x + h, y - h + sway, x + h, y + h, T, false, 1, al);
    threadSeg(ctx, x + h, y + h, x - h, y + h - sway, T, false, 2, al);
    threadSeg(ctx, x - h, y + h - sway, x - h, y - h, T, false, 3, al);
    knotAt(ctx, x - h, y - h, 3.4, false); knotAt(ctx, x + h, y - h + sway, 3.4, false);
    knotAt(ctx, x + h, y + h, 3.4, false); knotAt(ctx, x - h, y + h - sway, 3.4, false);
    ctx.globalAlpha = ga;
  }
  function A_swarm(ctx, x, y, R, n, al, T, hostile) {
    const ga = ctx.globalAlpha;
    if (hostile) {
      ctx.globalAlpha = ga * al * 0.45; ctx.fillStyle = HAZ; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      if (LENS.k > 0 && R * LENS.k > (FLAT > 0 ? 32 : 40)) ringWedges(ctx, x, y, R, 4 / LENS.k, MAG, al * 0.9, T * 0.4); else { ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = MAG; ctx.lineWidth = 2; ctx.stroke(); }   // ANIM P2, L1
    } else {
      ctx.globalAlpha = ga * al * 0.18; blit(ctx, blobS('#B06BFF'), x, y, R);
      ctx.globalAlpha = ga * al * 0.45; ctx.strokeStyle = '#D8C0FF'; ctx.lineWidth = 1.2; ctx.setLineDash(DASH_SHORT);
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.setLineDash(NOD);
    }
    ctx.globalAlpha = ga * al;
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + T * 2.4 * (i & 1 ? 1 : 0.85);
      const rr = R * (0.72 + 0.16 * Math.sin(T * 3 + i * 1.3));
      if (!hostile) blitR(ctx, spr('woe_trail', false, 0), x + Math.cos(a) * rr, y + Math.sin(a) * rr, a + PI / 2, 0.9, 0.9);
      blitR(ctx, spr('moth', hostile, ((T * 18 + i) | 0) & 3), x + Math.cos(a) * rr, y + Math.sin(a) * rr, a + PI / 2, 0.9, 0.9);
    }
    ctx.globalAlpha = ga;
  }
  function A_flamejet(ctx, x, y, ang, len, spread, T, al) {
    const ga = ctx.globalAlpha;
    const c = Math.cos(ang), s = Math.sin(ang), wMax = Math.tan(spread / 2) * len;
    const n = 12;
    const bMag = blobS(MAG), bW = blobS('#FFE0EE');
    for (let i = n - 1; i >= 0; i--) {
      const f = (i + 0.5) / n, fl = Math.sin(T * 23 + i * 1.9);
      const d = len * f, r = Math.max(5, wMax * f * 1.15) * (0.9 + 0.12 * fl);
      const off = fl * r * 0.18;
      const px = x + c * d - s * off, py = y + s * d + c * off;
      ctx.globalAlpha = ga * al * (0.75 - f * 0.25); blit(ctx, bMag, px, py, r);
      if (f < 0.75) { ctx.globalAlpha = ga * al * 0.8 * (1 - f); blit(ctx, bW, px, py, r * 0.45); }
    }
    ctx.globalAlpha = ga * al;
    for (let i = 0; i < 5; i++) {
      const f = ((T * 2.2 + i * 0.21) % 1);
      flameAt(ctx, x + c * len * f, y + s * len * f + Math.sin(T * 17 + i) * wMax * f * 0.5, 14 + 6 * f, i * 0.37, T, 'mag', i % 3, i & 1 ? 1 : -1, ang + PI / 2);   // ANIM P2, F3
    }
    const sp = spr('spk_teal', false, 0);
    for (let i = 0; i < 6; i++) {
      const f = ((T * 1.3 + i * 0.17) % 1);
      ctx.globalAlpha = ga * al * (1 - f);
      blit(ctx, sp, x + c * len * f - s * wMax * f * (rnd(29, i) - 0.5) * 2, y + s * len * f + c * wMax * f * (rnd(31, i) - 0.5) * 2 - f * 14, 0.8);
    }
    ctx.globalAlpha = ga;
  }
  function A_wall(ctx, x, y, w, h, hp, T) {
    // a Labyrinth Walls stone segment: magenta-seamed danger, cracks as it breaks
    const x0 = x - w / 2, y0 = y - h / 2, top = Math.min(14, w * 0.4);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.3; ctx.fillStyle = '#000'; ctx.fillRect(x0 + 3, y0 + 4, w, h);
    ctx.globalAlpha = ga;
    ctx.fillStyle = '#6A645C'; ctx.fillRect(x0, y0, w, h);
    ctx.fillStyle = '#8E877C'; ctx.fillRect(x0, y0 - top, w, top);
    ctx.fillStyle = '#4A453F'; ctx.fillRect(x0 + w * 0.72, y0, w * 0.28, h);
    ctx.strokeStyle = MAG; ctx.lineWidth = 1.6; ctx.globalAlpha = ga * (0.75 + 0.25 * Math.sin(T * 8));
    ctx.beginPath();
    for (let yy = y0 + 18, r = 0; yy < y0 + h; yy += 18, r++) { ctx.moveTo(x0, yy); ctx.lineTo(x0 + w, yy); const bx = x0 + w * (r & 1 ? 0.35 : 0.65); ctx.moveTo(bx, yy - 18); ctx.lineTo(bx, yy); }
    ctx.stroke();
    ctx.globalAlpha = ga;
    if (hp < 0.99) {
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.beginPath();
      const n = Math.ceil((1 - hp) * 5);
      for (let i = 0; i < n; i++) { const cx = x0 + w * (0.2 + 0.6 * rnd(41, i)), cy = y0 + h * (0.1 + 0.8 * rnd(43, i)); ctx.moveTo(cx, cy); ctx.lineTo(cx + 6, cy + 9); ctx.lineTo(cx + 2, cy + 16); }
      ctx.stroke();
    }
    ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.strokeRect(x0, y0 - top, w, h + top);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + w, y0); ctx.stroke();
    ctx.strokeStyle = MAG; ctx.lineWidth = 1.4; ctx.strokeRect(x0 - 1.5, y0 - top - 1.5, w + 3, h + top + 3);
  }
  const GAPS = new Float64Array(16);
  function A_noteRing(ctx, x, y, R, gaps, al, T) {
    if (R <= 1) return;
    const ga = ctx.globalAlpha;
    let n = 0, deg = false;
    if (Array.isArray(gaps)) {
      for (let i = 0; i < gaps.length && n < 8; i++) {
        const g0 = gaps[i]; if (!g0) continue;
        const a0 = num(g0[0], 0), a1 = num(g0[1], 0);
        if (Math.abs(a0) > TAU + 0.01 || Math.abs(a1) > TAU + 0.01) deg = true;
        GAPS[n * 2] = a0; GAPS[n * 2 + 1] = a1; n++;
      }
    }
    for (let i = 0; i < n * 2; i++) { let a = deg ? GAPS[i] * PI / 180 : GAPS[i]; a %= TAU; if (a < 0) a += TAU; GAPS[i] = a; }
    for (let i = 1; i < n; i++) {
      const a0 = GAPS[i * 2], a1 = GAPS[i * 2 + 1]; let j = i - 1;
      while (j >= 0 && GAPS[j * 2] > a0) { GAPS[(j + 1) * 2] = GAPS[j * 2]; GAPS[(j + 1) * 2 + 1] = GAPS[j * 2 + 1]; j--; }
      GAPS[(j + 1) * 2] = a0; GAPS[(j + 1) * 2 + 1] = a1;
    }
    const inGap = (a) => {
      a %= TAU; if (a < 0) a += TAU;
      for (let i = 0; i < n; i++) { const g0 = GAPS[i * 2], g1 = GAPS[i * 2 + 1]; if (g0 <= g1 ? (a >= g0 && a <= g1) : (a >= g0 || a <= g1)) return true; }
      return false;
    };
    if (FLAT > 0) {   // ANIM P2, L1: the ring's own band with its gaps, as a row of standing crests in true perspective
      const L = []; if (!n) L.push([0, TAU]); else for (let i = 0; i < n; i++) { const s0 = GAPS[i * 2 + 1], e0 = GAPS[((i + 1) % n) * 2]; L.push([s0, e0 <= s0 ? e0 + TAU : e0]); }
      crestRow(ctx, x, y, R, L, 15, T, [HAZ, MAG, '#FFD0E4'], al);
      const nt = clamp(Math.round(R / 9), 8, 26), u = 34 / LENS.k / 14; for (let i = 0; i < nt; i++) { const a = i * TAU / nt + T * 0.3, X = x + Math.cos(a) * R, Y = y + Math.sin(a) * R; if (inGap(a) || !inRoad(Y)) continue; const nf = nearAt(X, Y); if (nf < 0.1) continue; ctx.globalAlpha = ga * al * nf; standAt(ctx, 'note', i & 1, X, Y, Math.min(1.1, u), 0.2 * Math.sin(T * 7 + i), 15 + 4 * Math.sin(T * 8 + i * 1.9)); }
      ctx.globalAlpha = ga * al; ctx.strokeStyle = WHITE; ctx.lineWidth = Math.min(2.6, 3.4 / LENS.k); ctx.lineCap = 'round'; ctx.beginPath();   // the edges of a gap in white, so that it reads
      for (let i = 0; i < n * 2; i++) { const c = Math.cos(GAPS[i]), s = Math.sin(GAPS[i]); if (!inRoad(y + s * R) || nearAt(x + c * R, y + s * R) < 0.2) continue; let q = onRoad(x + c * (R - 9), y + s * (R - 9)); ctx.moveTo(q[0], q[1]); q = onRoad(x + c * (R + 9), y + s * (R + 9)); ctx.lineTo(q[0], q[1]); }
      ctx.stroke(); ctx.globalAlpha = ga; return;
    }
    ctx.globalAlpha = ga * al * 0.35; ctx.strokeStyle = HAZ; ctx.lineWidth = 12;
    const arcs = (w, col, a) => {
      ctx.globalAlpha = ga * al * a; ctx.strokeStyle = col; ctx.lineWidth = w;
      if (n === 0) { ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); return; }
      for (let i = 0; i < n; i++) {
        const s0 = GAPS[i * 2 + 1], e0 = GAPS[((i + 1) % n) * 2];
        ctx.beginPath(); ctx.arc(x, y, R, s0, e0 <= s0 ? e0 + TAU : e0); ctx.stroke();
      }
    };
    arcs(12, HAZ, 0.35); arcs(5, INK, 0.5); arcs(3, MAG, 1);
    const cnt = clamp(Math.round(TAU * R / 34), 8, 80);
    const sp = spr('note', true, 0);
    ctx.globalAlpha = ga * al;
    for (let i = 0; i < cnt; i++) {
      const a = i * TAU / cnt + T * 0.3;
      if (inGap(a)) continue;
      blit(ctx, sp, x + Math.cos(a) * R, y + Math.sin(a) * R + Math.sin(T * 8 + i) * 1.5, 0.75);
    }
    // gap edges in white so they read
    ctx.strokeStyle = WHITE; ctx.lineWidth = 2.6; ctx.fillStyle = WHITE;
    for (let i = 0; i < n; i++) {
      for (let e = 0; e < 2; e++) {
        const a = GAPS[i * 2 + e], c = Math.cos(a), s = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(x + c * (R - 9), y + s * (R - 9)); ctx.lineTo(x + c * (R + 9), y + s * (R + 9)); ctx.stroke();
      }
    }
    ctx.globalAlpha = ga;
  }

  // ---------------------------------------------------------------- projectile handlers
  // handler(ctx, x, y, angle, s, sub, H): H = hostile recolour (boss kits use the weapon shapes in enemy colours)
  const PJ = Object.create(null);
  function tOf(s) { return num(s.t, clock()); }
  function salt(s) { return num(s.uid, num(s.id, 0)) * 0.37; }
  // a sprite missile
  function missile(name, o) {
    o = o || NO;
    return function (ctx, x, y, ang, s, sub, H) {
      const T = tOf(s);
      const sp = spr(name, !!(H || o.host), frameOf(name, T, o.fps || 10, salt(s)));
      if (!sp || !sp.c) return;
      let k = num(s.scale, 1) * (o.k || 1);
      if (o.rk) { const r = num(s.r, num(s.radius, 0)); if (r > 0) k *= clamp(r / o.rk, 0.75, 1.6); }
      let rot = o.noRot ? 0 : ang;
      if (o.spin) rot += T * o.spin * (Math.cos(ang) < 0 ? -1 : 1);
      if (o.wobble) rot += Math.sin(T * o.wobble + salt(s)) * 0.3;
      const yy = o.bob ? y - Math.abs(Math.sin(T * o.bob + salt(s))) * 2 : y;
      if (rot) blitA(ctx, sp, x, yy, rot, k, o.spin ? 24 : 48); else blit(ctx, sp, x, yy, k);
    };
  }
  function homingHostile(name, o) {
    const m = missile(name, o);
    return function (ctx, x, y, ang, s, sub, H) {
      const g01 = spawnGlowOf(s), T = tOf(s);
      if (g01 > 0) { drawSpawnGlow(ctx, x, y, g01, T); ctx.globalAlpha *= 0.55; }
      m(ctx, x, y, ang, s, sub, true);
    };
  }
  function withSubs(main, map) {
    return function (ctx, x, y, ang, s, sub, H) {
      if (sub) { const h = map[sub] || (zoneSub(sub) ? map.zone : null) || (burstSub(sub) ? map.burst : null); if (h) { h(ctx, x, y, ang, s, sub, H); return; } }
      main(ctx, x, y, ang, s, sub, H);
    };
  }
  function burstH(look, rDef) {
    return function (ctx, x, y, ang, s, sub, H) {
      const li = lifeInfo(s);
      const p = li.p >= 0 ? li.p : num(s.prog, 0.35);
      FX_BURST(ctx, x, y, areaR(s, rDef), p, H ? (look === 'skip' ? 'skipH' : 'hostile') : look, seedOf(s, x, y, 7));
    };
  }

  const CLUB = missile('club', { spin: 15, rk: 22 }), VENOM_POP = burstH('venom', 40);
  const LABRYS = missile('labrys', { spin: 14, rk: 17 }), CYCLONE = missile('cyclone', { spin: 16, rk: 17 }), HOPE = missile('hope', { noRot: true, fps: 4, rk: 15 });
  const GOBLET_H = missile('goblet', { host: true, spin: 6 }), FSHOT = missile('fshot');
  // Alkaios
  PJ.nemean_club = withSubs(function (ctx, x, y, ang, s, sub, H) {
    if (s.evolved) { PJ.twelve_labours(ctx, x, y, ang, s, '', H); return; }
    CLUB(ctx, x, y, ang, s, sub, H);
  }, { burst: burstH('labours', 120) });
  PJ.twelve_labours = withSubs(missile('labours', { spin: 13, fps: 12, rk: 22 }), { burst: burstH('labours', 120) });
  PJ.hoplite_javelin = missile('javelin');
  PJ.olympic_discus = missile('discus', { noRot: true, fps: 22, rk: 14 });
  PJ.hoplon_bash = function (ctx, x, y, ang, s) {
    const li = lifeInfo(s), maxR = num(s.maxR, num(s.rMax, 0));
    const R = areaR(s, 95);
    A_ring(ctx, x, y, R, li.a * (maxR > 0 ? 1 - 0.7 * clamp01(R / maxR) : 1), tOf(s), 0);
  };
  // Deianira
  function robeH(fire) {
    const BURST = burstH(fire ? 'shirt' : 'venom', fire ? 120 : 60);
    return function (ctx, x, y, ang, s, sub, H) {
      const T = tOf(s);
      if (zoneSub(sub) || (sub === '' && isStill(s))) {
        const li = lifeInfo(s);
        void li; A_puffCloud(ctx, s, x, y, areaR(s, H ? 60 : 100), 1, animT(s) + salt(s), H ? 2 : (fire ? 1 : 0));   // ANIM P2, V3
        return;
      }
      if (burstSub(sub)) { BURST(ctx, x, y, ang, s, sub, H); return; }
      const sp = spr(fire ? 'robe_fire' : 'robe', H, frameOf('robe', T, 9, salt(s)));
      blitR(ctx, sp, x, y, Math.sin(T * 5 + salt(s)) * 0.3 + (Math.cos(ang) < 0 ? -0.15 : 0.15), num(s.scale, 1), num(s.scale, 1));
    };
  }
  PJ.robe_of_nessus = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? PJ.shirt_of_fire : ROBE)(ctx, x, y, ang, s, sub, H); };
  const ROBE = robeH(false);
  PJ.shirt_of_fire = robeH(true);
  PJ.hydra_darts = missile('dart', { k: 1.25 });
  PJ.centaur_blood = function (ctx, x, y, ang, s, sub, H) {
    if (zoneSub(sub) || (sub === '' && !H && isStill(s))) { A_pool(ctx, s, x, y, areaR(s, H ? 40 : 68), 1, animT(s) + salt(s), H, salt(s) * 3 + 1); return; }   // ANIM P2, V3 (a hostile flask in the air is never a puddle)
    if (burstSub(sub)) { shatterH(ctx, x, y, s, clamp01(num(s.t, 0.3)), seedOf(s, x, y, 7), H); return; }   // V2
    FLASK(ctx, x, y, ang, s, sub, H);   // V1
  };
  PJ.pyre_of_oeta = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s);
    const on = !(s.off === true || s.active === false || s.lit === false || s.on === false);
    if (H) { A_puffCloud(ctx, s, x, y, areaR(s, 75), 1, animT(s) + salt(s), 2); return; }   // ANIM P2, V3
    A_pyre(ctx, x, y, areaR(s, 75), li.a, tOf(s), on);
  };
  // Atalanta
  PJ.calydonian_bow = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? PJ.bow_of_the_moon : ARROW)(ctx, x, y, ang, s, sub, H); };
  const ARROW = missile('arrow');
  const MOON = missile('arrow_moon'), MOON_BIG = missile('arrow_moon', { k: 1.35 });
  PJ.bow_of_the_moon = function (ctx, x, y, ang, s, sub, H) {
    const big = sub === 'silver' || sub === 'fan' || sub === 'moon' || sub === 'big' || s.silver === true;
    if (big && !H) addGlow(ctx, '#CFE0FF', x, y, 16, 0.6);
    (big ? MOON_BIG : MOON)(ctx, x, y, ang, s, sub, H);
  };
  PJ.boar_tusk_spear = missile('tusk');
  PJ.golden_apples = withSubs(missile('apple', { noRot: true, bob: 14, rk: 11 }), { burst: burstH('apple', 55) });
  PJ.hunters_mark = function (ctx, x, y, ang, s, sub, H) {
    const T = tOf(s), k = num(s.r, 0) > 0 ? s.r / 15 : num(s.scale, 1);
    const pulse = 1 + 0.08 * Math.sin(T * 6);
    blitR(ctx, spr('reticle', H, 0), x, y, T * 1.4, k * pulse, k * pulse);
  };
  // Medea
  const WSPEAR = missile('wspear'), TOOTH = missile('tooth', { spin: 10, k: 1.35 }), ARMY_POP = burstH('army', 95);
  function teethH(army) {
    return function (ctx, x, y, ang, s, sub, H) {
      if (!H && (sub === 'warrior' || sub === 'summon' || sub === 'ally' || sub === 'soldier' || (sub === '' && allyLike(s)))) { drawAllyImpl(ctx, army ? 'army_of_colchis' : 'sown_warrior', x, y, s); return; }
      if (sub === 'spear' || sub === 'javelin' || sub === 'throw') { WSPEAR(ctx, x, y, ang, s, sub, H); return; }
      if (burstSub(sub)) { ARMY_POP(ctx, x, y, ang, s, sub, H); return; }
      if (sub === 'sprout') { FX.sprout(ctx, x, y, s, lifeInfo(s).p < 0 ? 0.5 : LI.p, 1); return; }
      TOOTH(ctx, x, y, ang, s, sub, H);
    };
  }
  PJ.dragon_teeth = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? PJ.army_of_colchis : TEETH)(ctx, x, y, ang, s, sub, H); };
  const TEETH = teethH(false);
  PJ.army_of_colchis = teethH(true);
  PJ.hecates_bolt = missile('orb', { fps: 12 });
  PJ.cauldron_splash = withSubs(missile('cauldron', { spin: 7 }), { burst: burstH('cauldron', 80) });
  PJ.fleece_ward = function (ctx, x, y, ang, s, sub, H) {
    const T = tOf(s);
    const down = s.ready === false || s.charging === true || num(s.recharge, 0) > 0 || num(s.cooldown, 0) > 0 && s.ready !== true;
    const bob = Math.sin(T * 5 + salt(s)) * 1.5;
    if (down) {
      ctx.globalAlpha *= 0.4;
      ctx.strokeStyle = '#FFD66B'; ctx.lineWidth = 1.2; ctx.setLineDash(DASH_SHORT);
      ctx.beginPath(); ctx.arc(x, y + bob, 9, 0, TAU); ctx.stroke(); ctx.setLineDash(NOD);
    }
    const kr = num(s.r, 0) > 0 ? clamp(s.r / 10, 0.75, 1.6) : 1;
    put(ctx, 's_tuft', H, cyc(T, 6, 4, salt(s) * 5), x, y + bob, 0, num(s.scale, 1) * kr);
  };
  // Circe
  PJ.swine_wand = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? PJ.aeaean_sorcery : WAND)(ctx, x, y, ang, s, sub, H); };
  const WAND = missile('wandbolt', { fps: 14 });
  PJ.aeaean_sorcery = withSubs(missile('sorcery', { fps: 14 }), { burst: burstH('confetti', 80) });
  PJ.kykeon_goblet = withSubs(missile('goblet', { spin: 6 }), { burst: burstH('kykeon', 75) });
  PJ.loom_threads = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s);
    A_strip(ctx, x, y, num(s.w, num(s.width, 190)), num(s.h, num(s.height, 40)), li.a, tOf(s), H ? 1 : 0, -1);
  };
  PJ.moly_bloom = function (ctx, x, y, ang, s) {
    const li = lifeInfo(s), maxR = num(s.maxR, num(s.rMax, 0)), R = areaR(s, 120);
    A_ring(ctx, x, y, R, li.a * (maxR > 0 ? 1 - 0.6 * clamp01(R / maxR) : 1), tOf(s), 1);
  };
  // Penthesilea
  PJ.labrys_whirl = function (ctx, x, y, ang, s, sub, H) {
    if (s.evolved && !H) { PJ.queens_cyclone(ctx, x, y, ang, s, sub, H); return; }
    LABRYS(ctx, x, y, ang, s, sub, H);
  };
  PJ.queens_cyclone = function (ctx, x, y, ang, s, sub, H) {
    const T = tOf(s);
    ctx.strokeStyle = '#BFE4FF'; ctx.lineWidth = 1.6; ctx.globalAlpha *= 0.7;
    ctx.beginPath(); ctx.arc(x, y, 17, T * 9, T * 9 + 1.8); ctx.moveTo(x + Math.cos(T * 9 + PI) * 13, y + Math.sin(T * 9 + PI) * 13); ctx.arc(x, y, 13, T * 9 + PI, T * 9 + PI + 1.5); ctx.stroke();
    ctx.globalAlpha /= 0.7;
    CYCLONE(ctx, x, y, ang, s, sub, H);
  };
  PJ.pelta_rush = missile('pelta', { spin: 15, rk: 15 });
  function spiritRunner(name) {
    return function (ctx, x, y, ang, s, sub, H) {
      const T = tOf(s);
      if (!H && CUR_VIEW === 'back') { spiritBack(ctx, name, x, y, s, T); return; }   // BOSSES2 PB, rule 12; ANIM P2, S5
      const left = Math.cos(ang) < -0.01 || s.dir === -1 || num(s.vx, 0) < 0;
      const k = num(s.scale, 1) * (num(s.width, 0) > 0 ? clamp(s.width / 50, 0.7, 1.6) : 1);
      const sp = spr(name, H, frameOf(name, T, 12, salt(s)));
      if (!sp || !sp.c) return;
      ctx.globalAlpha *= H ? 0.82 : 0.62;
      ctx.translate(x, y); ctx.scale(left ? -k : k, k);
      ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
      // speed trail
      ctx.globalAlpha *= 0.5;
      ctx.strokeStyle = H ? MAG : SPIRIT; ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) { const yy = -10 - i * 12; ctx.moveTo(-sp.ax + 6, yy); ctx.lineTo(-sp.ax - 14 - i * 6, yy); }
      ctx.stroke();
    };
  }
  PJ.amazon_riders = spiritRunner('rider');
  PJ.war_cry = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s);
    A_cone(ctx, x, y, num(s.angle, ang), sprU(s.spread, PI * 2 / 3), num(s.len, num(s.range, num(s.r, 240))), li.a, tOf(s), H ? 3 : 1, li.p);
  };
  // Ariadne
  PJ.red_thread = function (ctx, x, y, ang, s, sub, H) {
    if (sub === 'square' || sub === 'box' || sub === 'cage' || sub === 'maze') { PJ.labyrinth_unwound(ctx, x, y, ang, s, 'square', H); return; }
    A_thread(ctx, x, y, s, tOf(s), H, lifeInfo(s).a);
  };
  PJ.labyrinth_unwound = function (ctx, x, y, ang, s, sub, H) {
    if (sub === 'square' || sub === 'box' || sub === 'cage' || sub === 'maze' || (sub === '' && (s.square === true || (isStill(s) && s.x2 == null && !s.points && !s.targets)))) {
      const li = lifeInfo(s);
      A_square(ctx, x, y, num(s.size, num(s.w, num(s.r, 0) > 0 ? s.r * 2 : 160)), li.a, tOf(s));
      return;
    }
    A_thread(ctx, x, y, s, tOf(s), H, lifeInfo(s).a);
  };
  PJ.corona_burst = missile('star', { spin: 8, rk: 7 });
  PJ.ghost_bull = spiritRunner('bull');
  PJ.dionysus_vine = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s);
    A_strip(ctx, x, y, num(s.w, num(s.width, 270)), num(s.h, num(s.height, 40)), li.a, tOf(s), H ? 1 : 2, li.p >= 0 ? li.p * num(s.maxLife, num(s.life0, 1)) : -1);
  };
  // Pandora
  function wispName(sub, s) {
    const v = sub || s.variant || s.element || s.wisp || s.kind2 || s.type || s.sub || '';
    if (v === 'burn' || v === 'fire') return 'wisp_burn';
    if (v === 'frost' || v === 'ice' || v === 'cold') return 'wisp_frost';
    if (v === 'shock' || v === 'lightning' || v === 'spark') return 'wisp_shock';
    if (v === 'gold' || v === 'golden') return 'wisp_gold';
    if (v === 'woe') return 'wisp_woe';
    return 'wisp_ill';
  }
  const WISP_M = {};
  const WISP_H = homingHostile('wisp_ill', { fps: 10 });
  function wispH(ctx, x, y, ang, s, sub, H) {
    if (H) { WISP_H(ctx, x, y, ang, s, sub, true); return; }
    const name = wispName(sub, s);
    let m = WISP_M[name];
    if (!m) m = WISP_M[name] = missile(name, { fps: 10 });
    m(ctx, x, y, ang, s, sub, false);
  }
  PJ.jar_of_ills = function (ctx, x, y, ang, s, sub, H) { wispH(ctx, x, y, ang, s, sub, H); };
  PJ.all_the_gifts = PJ.jar_of_ills;
  PJ.swarm_of_woes = function (ctx, x, y, ang, s, sub, H) {
    const T = tOf(s);
    const R = num(s.r, num(s.radius, 0));
    if (sub === 'woe' || sub === 'moth' || (sub === '' && R > 0 && R < 30)) {
      if (!H) blitR(ctx, spr('woe_trail', false, 0), x, y, ang, 1, 1);
      blitR(ctx, spr('moth', H, ((T * 18 + salt(s)) | 0) & 3), x, y, ang + PI / 2 * 0, 1, 1);
      return;
    }
    const li = lifeInfo(s);
    A_swarm(ctx, x, y, R > 0 ? R : 68, clamp(num(s.count, num(s.woes, 6)) | 0, 1, 16), li.a, T, H);
  };
  PJ.borrowed_gift = withSubs(missile('gift', { noRot: true, wobble: 6, bob: 8 }), { burst: burstH('gift', 50) });
  PJ.hopes_light = function (ctx, x, y, ang, s, sub, H) {
    const T = tOf(s);
    if (!H) addGlow(ctx, '#FFE9A0', x, y, 26 + 3 * Math.sin(T * 4), 0.55);
    HOPE(ctx, x, y, ang, s, sub, H);
  };
  // Orpheus
  PJ.lyre_pulse = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s), maxR = num(s.maxR, num(s.rMax, 0)), R = areaR(s, 200);
    const fade = li.a * (maxR > 0 ? 1 - 0.6 * clamp01(R / maxR) : 1);
    if (H) { A_noteRing(ctx, x, y, R, s.gaps, fade, tOf(s)); return; }
    A_ring(ctx, x, y, R, fade, tOf(s), s.evolved ? 3 : 2);
  };
  PJ.lyre_of_the_gods = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s), maxR = num(s.maxR, num(s.rMax, 0)), R = areaR(s, 240);
    A_ring(ctx, x, y, R, li.a * (maxR > 0 ? 1 - 0.6 * clamp01(R / maxR) : 1), tOf(s), 3);
  };
  PJ.skipping_song = withSubs(function (ctx, x, y, ang, s, sub, H) {
    const T = tOf(s);
    blitR(ctx, spr('note', H, 0), x, y, Math.sin(T * 10 + salt(s)) * 0.35, num(s.scale, 1), num(s.scale, 1));
  }, { burst: burstH('skip', 54) });
  PJ.lament = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s);
    A_cone(ctx, x, y, num(s.angle, ang), sprU(s.spread, 26 * PI / 180), num(s.len, num(s.range, num(s.r, 300))), li.a, tOf(s), H ? 2 : 0, li.p);
  };
  PJ.echo_choir = function (ctx, x, y, ang, s, sub, H) {
    if (!H && (sub === 'spirit' || sub === 'echo' || sub === 'ally' || (sub === '' && allyLike(s)))) { drawAllyImpl(ctx, 'echo_spirit', x, y, s); return; }
    const T = tOf(s);
    blitR(ctx, spr('note', H, 0), x, y, Math.sin(T * 9 + salt(s)) * 0.3, 0.85 * num(s.scale, 1), 0.85 * num(s.scale, 1));
  };
  // abilities that leave projectiles or bodies
  PJ.nemean_roar = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_ring(ctx, x, y, areaR(s, 350), li.a * (li.p >= 0 ? 1 - li.p * 0.6 : 1), tOf(s), 4); };
  PJ.helios_serpents = function (ctx, x, y, ang, s) { drawAllyImpl(ctx, 'helios_serpent', x, y, s); };
  PJ.helios_serpent = PJ.helios_serpents;
  PJ.labyrinth_gate = function (ctx, x, y, ang, s) { drawAllyImpl(ctx, 'labyrinth_gate', x, y, s); };
  const CHAOS = missile('chaos', { fps: 10 });
  PJ.open_the_lid = function (ctx, x, y, ang, s, sub) { CHAOS(ctx, x, y, ang, s, sub, false); };
  PJ.chaos = PJ.open_the_lid;
  PJ.chaos_spirit = PJ.open_the_lid;
  PJ.poisoned_gift = function (ctx, x, y, ang, s) { FX.nessus_mark(ctx, x, y, s, 0.5, 1); };
  PJ.song_of_stillness = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_ring(ctx, x, y, areaR(s, 330), li.a, tOf(s), 2); };

  // enemy shots (§6): magenta with a white core
  const ESHOT = missile('eshot', { host: true, rk: 6 });
  PJ.enemy_shot = ESHOT;
  PJ.enemy = ESHOT;
  PJ.shot = ESHOT;
  PJ.centaur = missile('arrow', { host: true, k: 0.9 });
  PJ.pegasos = missile('lance', { host: true });
  PJ.stymphalian = missile('feather', { host: true });
  PJ.cyclops = function (ctx, x, y, ang, s) {
    const T = tOf(s), k = num(s.r, num(s.radius, 0)) > 0 ? num(s.r, s.radius) / 21 : num(s.scale, 1);
    const dir = Math.cos(ang) < 0 ? -1 : 1;
    blitR(ctx, spr('boulder', true, 0), x, y, T * 9 * dir, k, k);
    blit(ctx, spr('ballshade', true, 0), x, y, k);
  };
  PJ.bone_chariot = missile('lance', { host: true, k: 0.85 });
  PJ.hydra_spawn = missile('glob', { host: true });
  PJ.siren = ESHOT;
  // boss attacks (§7): the rider's own weapon shapes in enemy colours
  PJ.dart_fan = missile('dart', { host: true });
  PJ.robe_toss = function (ctx, x, y, ang, s, sub) { ROBE(ctx, x, y, ang, s, sub, true); };
  PJ.black_blood = function (ctx, x, y, ang, s, sub) { PJ.centaur_blood(ctx, x, y, ang, s, sub, true); };
  PJ.arrow_stream = missile('arrow', { host: true });
  PJ.rotten_apples = function (ctx, x, y, ang, s) {
    const T = tOf(s), k = num(s.r, num(s.radius, 0)) > 0 ? num(s.r, s.radius) / 9.6 : 1.45;
    blitR(ctx, spr('apple', true, 0), x, y - Math.abs(Math.sin(T * 16)) * 1.5, Math.sin(T * 16) * 0.18, k, k);
  };
  PJ.tusk_spear = missile('tusk', { host: true });
  function sweepH(ctx, x, y, ang, s, sub) {
    if (sub && (sub === 'lane' || sub === 'burn' || sub === 'burning' || sub === 'zone' || sub === 'strip' || sub === 'fire')) {
      const li = lifeInfo(s);
      A_burnLane(ctx, s, x, y, num(s.w, num(s.width, 300)), num(s.h, num(s.height, 70)), li.a, animT(s), 0);   // ANIM P2, F2
      return;
    }
    const li = lifeInfo(s);
    A_flamejet(ctx, x, y, num(s.angle, ang), num(s.len, num(s.range, num(s.r, 260))), sprU(s.spread, 16 * PI / 180), tOf(s), li.a);
  }
  PJ.fire_sweep = sweepH;
  PJ.twin_sweep = sweepH;
  PJ.strafing_run = sweepH;
  PJ.dragon_fire = sweepH;
  PJ.burning_lane = function (ctx, x, y, ang, s) { sweepH(ctx, x, y, ang, s, 'lane'); };
  PJ.wing_gust = function (ctx, x, y, ang, s) {
    const T = tOf(s);
    ctx.globalAlpha *= 0.7;
    ctx.strokeStyle = MAG; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(x + 6, y); ctx.lineTo(x + 20, y + Math.sin(T * 20) * 1.5); ctx.stroke();
    ctx.globalAlpha /= 0.7;
    flameAt(ctx, x, y, 11, salt(s), T, 'mag', 1, 1, ang + PI / 2);   // ANIM P2, F3
    blit(ctx, spr('spk_white', false, 0), x, y, 0.6);
  };
  PJ.ember = PJ.wing_gust;
  PJ.sown_teeth = missile('tooth', { host: true, spin: 10 });
  PJ.hecate_orbs = homingHostile('orb', { fps: 12 });
  PJ.wand_bolts = missile('wandbolt', { host: true, fps: 14 });
  PJ.kykeon_spill = function (ctx, x, y, ang, s, sub) {
    if (zoneSub(sub) || (sub === '' && isStill(s))) { A_pool(ctx, s, x, y, areaR(s, 75), 1, animT(s) + salt(s), true, salt(s) * 3 + 2); return; }   // ANIM P2, V3
    GOBLET_H(ctx, x, y, ang, s, sub, true);
  };
  PJ.loom_snare = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_strip(ctx, x, y, num(s.w, num(s.width, 190)), num(s.h, num(s.height, 40)), li.a, tOf(s), 1, -1); };
  PJ.whirling_labrys = missile('labrys', { host: true, spin: 12 });
  PJ.pelta_throw = missile('pelta', { host: true, spin: 15, rk: 15 });
  PJ.spectral_riders = function (ctx, x, y, ang, s, sub) { PJ.amazon_riders(ctx, x, y, ang, s, sub, true); };
  // ANIM REPAIR (effects): a cry that hurts lies on the road over the warned ground (it stood upright beside her): each place of the road is projected on its own, in the units of the item
  const RDP = { bx: 0, by: 0, k: 1, lift: 0, x: 0, y: 0, q: {}, n: 0 };
  function roadFrom(s) { const C = G.CAM; if (!C || !C.project || !C.frame || !(s.k > 0 || s.cssK > 0)) return false; const f = C.frame(), b = C.project(+s.x, +s.y, 0, RDP.q); RDP.k = Math.max(1e-4, b.k); RDP.bx = b.sx; RDP.by = b.sy; RDP.x = +s.x; RDP.y = +s.y; RDP.lift = s.view && s.ground !== true ? 22 : 0; RDP.n = num(f.anchorX, 288) - (num(f.back, 260) - 128) / num(G.DATA && G.DATA.CAM && G.DATA.CAM.rearCompress, 0.55); return true; }
  function roadAt(a, r, out) {   // a: the angle in the world, r: how far; it stops at the edge of the road and before the camera
    let X = RDP.x + Math.cos(a) * r, Y = RDP.y + Math.sin(a) * r; if (X < RDP.n && X < RDP.x) { const q = (RDP.x - RDP.n) / (RDP.x - X); X = RDP.n; Y = RDP.y + (Y - RDP.y) * q; }
    const p = G.CAM.project(X, clamp(Y, 296, 514), 0, RDP.q); out[0] = (p.sx - RDP.bx) / RDP.k; out[1] = (p.sy - RDP.by) / RDP.k + RDP.lift; out[2] = p.k / RDP.k; return out;
  }
  function roadCry(ctx, s, p, half, len, ang, cols, sd, set) {
    if (!roadFrom(s)) return; const A = [0, 0, 1], ga = ctx.globalAlpha, op = eOut(clamp01(p / 0.14)), tear = clamp01((p - 0.35) / 0.65), N = 9, u1 = 1 / (LENS.k > 0 ? LENS.k : 1.2), P = (a, r, mv) => { roadAt(a, r, A); if (mv) ctx.moveTo(A[0], A[1]); else ctx.lineTo(A[0], A[1]); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < N; i++) { const g = tear * tear * 0.45, a = ang - half + 2 * half * (i + g * (0.7 + 0.6 * rnd(sd, i))) / N, b = ang - half + 2 * half * (i + 1 - g * (0.7 + 0.6 * rnd(sd + 1, i))) / N, st = clamp01(tear * 1.25 - 0.3 * rnd(sd + 2, i)); if (b <= a || st >= op) continue; P(a, st * len, 1); for (let j = 1; j <= 4; j++) P(a, lerp(st, op, j / 4) * len); for (let j = 4; j >= 0; j--) P(b, lerp(st, op, j / 4) * len); ctx.closePath(); }
    ctx.globalAlpha = ga * (0.42 - 0.16 * tear); ctx.fillStyle = '#E0286E'; ctx.fill(); ctx.globalAlpha = ga;
    // four fronts of the cry run out over the road: a crescent that is thickest in its middle, and the dust it drives before it
    for (let i = 3; i >= 0; i--) {
      const v = clamp01(p * 1.7 - i * 0.2); if (v <= 0 || v >= 1) continue; const r = 26 + (len - 26) * (1 - (1 - v) * (1 - v)), w = (13 + 0.05 * r) * (1 - v), h = half * (0.96 - 0.1 * (i & 1)); if (RDP.x - r < RDP.n) continue;   // it has gone under the camera
      ctx.beginPath(); for (let j = 0; j <= 10; j++) P(ang - h + 2 * h * j / 10, r, !j); for (let j = 10; j >= 0; j--) P(ang - h + 2 * h * j / 10, r - w * Math.sin(j / 10 * PI)); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2 * u1; ctx.stroke(); ctx.fillStyle = cols[i & 1]; ctx.fill();
      for (let j = 0; j < 5; j++) { const b = ang + h * (-0.8 + 0.4 * j) + (rnd(sd + i, j) - 0.5) * 0.14; roadAt(b, r + 5, A); puffLive(ctx, A[0], A[1] - 4 * A[2], (7 + 5 * rnd(sd + i + 3, j)) * Math.min(1.7, A[2]), j + i * 2, Math.min(0.98, 0.12 + v * 0.86), set || 'dust', pxNow()); }
    }
  }
  PJ.queens_cry = function (ctx, x, y, ang, s) {
    const li = lifeInfo(s), p = li.p >= 0 ? li.p : 0.3; ctx.save(); ctx.translate(x, y); roadCry(ctx, s, p, sprU(s.spread, PI * 2 / 3) / 2, num(s.len, num(s.r, 260)), num(s.angle, ang), ['#FFE9D0', '#FF8A8A'], 11);
    for (let i = 0; i < 3; i++) { const v = clamp01(p * 2.4 - i * 0.28); if (v <= 0 || v >= 1) continue; const r = 14 + 62 * eOut(v), w = 7 * (1 - v) + 1; ctx.beginPath(); for (let e = 0; e < 2; e++) for (let j = 0; j <= 7; j++) { const f = e ? 1 - j / 7 : j / 7, b = 1.57 + (f * 2 - 1) * 0.75, q = r + (e ? -w : w) * 0.5 * Math.sin(f * PI); if (e || j) ctx.lineTo(Math.cos(b) * q, -172 + Math.sin(b) * q); else ctx.moveTo(Math.cos(b) * q, -172 + Math.sin(b) * q); } ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = i & 1 ? '#FF8A8A' : '#FFE9D0'; ctx.fill(); }   // out of her mouth, down to the road
    ctx.restore();
  };
  PJ.thread_snare = function (ctx, x, y, ang, s) { A_thread(ctx, x, y, s, tOf(s), true, lifeInfo(s).a); };
  PJ.star_shards = missile('star', { host: true, spin: 8, rk: 7 });
  PJ.labyrinth_walls = function (ctx, x, y, ang, s) {
    const hp = num(s.hp, -1), mh = num(s.maxHp, -1);
    A_wall(ctx, x, y, num(s.w, num(s.width, 36)), num(s.h, num(s.height, 140)), hp >= 0 && mh > 0 ? clamp01(hp / mh) : 1, tOf(s));
  };
  PJ.labyrinth_wall = PJ.labyrinth_walls;
  PJ.jar_wisps = function (ctx, x, y, ang, s, sub) { wispH(ctx, x, y, ang, s, sub, true); };
  PJ.chaos_spirits = homingHostile('wisp_ill', { fps: 10 });
  PJ.woe_swarm = function (ctx, x, y, ang, s, sub) { PJ.swarm_of_woes(ctx, x, y, ang, s, sub, true); };
  PJ.plague_rain = missile('glob', { host: true, k: 1.2 });
  PJ.frost_breath = function (ctx, x, y, ang, s) { const li = lifeInfo(s); ctx.save(); ctx.translate(x, y); roadCry(ctx, s, li.p >= 0 ? li.p : 0.3, sprU(s.spread, 50 * PI / 180) / 2, num(s.len, num(s.r, 260)), num(s.angle, ang), ['#F2FBFF', '#A9DDF6'], 5, 'ice'); ctx.restore(); };   // ANIM REPAIR: on the road, as the cry
  PJ.lift_the_lid = function (ctx, x, y, ang, s, sub) {
    if (sub === 'frost' || sub === 'frost_breath') { PJ.frost_breath(ctx, x, y, ang, s); return; }
    if (sub === 'chaos' || sub === 'chaos_spirits' || sub === 'spirit') { PJ.chaos_spirits(ctx, x, y, ang, s, sub, true); return; }
    PJ.plague_rain(ctx, x, y, ang, s, sub, true);
  };
  PJ.note_ring = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_noteRing(ctx, x, y, areaR(s, 60), s.gaps, li.a, tOf(s)); };
  const SKIPB = burstH('skipH', 50);
  /** ANIM REPAIR (effects): where the note lands the road rings: the whole patch that hurts lights up and dies down, two waves tremble out to its edge, small notes hop out of it. */
  function skipBurst(ctx, x, y, ang, s, sub, H) {
    if (!(FLAT > 0 && H)) { SKIPB(ctx, x, y, ang, s, sub, H); return; }
    const li = lifeInfo(s), p = li.p >= 0 ? li.p : 0.3, R = areaR(s, 50), ga = ctx.globalAlpha, sd = seedOf(s, x, y, 7), n = 26; if (p >= 1) return; warpOn(s);
    ctx.beginPath(); for (let i = 0; i < n; i++) { const a = i * TAU / n, r = R * (0.95 + 0.05 * Math.sin(a * 6 + p * 20)), Y = y + Math.sin(a) * r, q = onRoad(x + Math.cos(a) * r, LENS.y1 > LENS.y0 ? clamp(Y, LENS.y0, LENS.y1) : Y); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.globalAlpha = ga * 0.62 * (1 - p * p); ctx.fillStyle = MAG; ctx.fill(); ctx.globalAlpha = ga;
    soundArcs(ctx, x, y, R, Math.min(0.99, 0.12 + p * 0.75), ['#FFE1EE', '#FF8FBE'], 4);
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + sd, r = R * (0.3 + 0.55 * eOut(p)), Y = y + Math.sin(a) * r; if (inRoad(Y) && nearAt(x + Math.cos(a) * r, Y) > 0.25) standAt(ctx, 'note', 0, x + Math.cos(a) * r, Y, 0.9 * (1 - 0.6 * p), 0.4 * Math.sin(p * 9 + i), 8 + 26 * Math.sin(clamp01(p * 1.1) * PI)); }
  }
  PJ.skipping_note = withSubs(missile('note', { host: true, noRot: true, wobble: 10 }), { burst: skipBurst });
  PJ.dirge_cone = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_cone(ctx, x, y, num(s.angle, ang), sprU(s.spread, 26 * PI / 180), num(s.len, num(s.r, 420)), li.a, tOf(s), 2, li.p); };
  PJ.dirge = PJ.dirge_cone;

  // ---------------------------------------------------------------- kind resolution
  const ALLY_KINDS = new Set(['sown_warrior', 'sown_warriors', 'warrior', 'sown', 'colchis_warrior', 'bronze_warrior', 'army_warrior', 'echo_spirit', 'echo', 'echo_spirits', 'helios_serpent', 'serpent', 'golden_serpent', 'labyrinth_gate', 'labyrinth', 'hopes_light_orb', 'hope_orb', 'tuft', 'fleece', 'pig', 'golden_pig', 'turret', 'summon', 'ally', 'axe', 'borrowed_axe']);
  const PJR = new Map();
  function friendlyDefault(ctx, x, y, ang, s) {
    if (s.hostile === true) { ESHOT(ctx, x, y, ang, s, '', true); return; }
    FSHOT(ctx, x, y, ang, s, '', false);
  }
  function hostileDefault(ctx, x, y, ang, s) {
    if (s.hostile === false) { FSHOT(ctx, x, y, ang, s, '', false); return; }
    ESHOT(ctx, x, y, ang, s, '', true);
  }
  function resolve(kind) {
    let r = PJR.get(kind);
    if (r !== undefined) return r;
    let h = PJ[kind], sub = '';
    if (!h) {
      let base = kind;
      if (base.indexOf('enemy_') === 0 && base.length > 6) base = base.slice(6);
      h = PJ[base];
      if (!h) {
        let i = base.lastIndexOf('_');
        while (i > 0) {
          const b = base.slice(0, i);
          if (PJ[b]) { h = PJ[b]; sub = base.slice(i + 1); break; }
          i = base.lastIndexOf('_', i - 1);
        }
      }
      if (!h && ALLY_KINDS.has(kind)) { const k2 = kind; h = function (ctx, x, y, ang, s) { drawAllyImpl(ctx, k2, x, y, s); }; }
      if (!h) h = PJ.plain_shot || hostileDefault;
    }
    r = [h, sub];
    if (PJR.size < 2000) PJR.set(kind, r);
    return r;
  }
  // RESTYLE §2.2: a cartoon speed smear behind a flying shot (third-person path only, s.view set). Flat fills,
  // no gradient: a tapered colour wedge, a white core and two ink speed lines, in the shot's local units.
  function speedSmear(ctx, x, y, s, H, kind) { ribbon(ctx, x, y, s, H, ribOf(kind), kind); }   // ANIM P2, S6: a ribbon through the places it really was, not a wedge
  function drawProjectile(ctx, kind, x, y, angle, s) {
    if (!ctx) return;
    if (!inited) initFx();
    setRes(ctx, s && s.view ? +s.px : 0);
    s = s || EMPTY; lensSet(s, ctx);   // ANIM P2, L1
    const r = resolve(typeof kind === 'string' ? kind : String(kind));
    ctx.save();
    CUR_VIEW = typeof s.view === 'string' ? s.view : null;
    FLAT = flatOf(s); WARP = FLAT > 0 && s.hostile !== true && typeof s.warp === 'function' ? s.warp : null;
    try {
      const H = s.hostile === true;
      if (CUR_VIEW && num(s.alpha, 1) < 1 && s.alpha >= 0) ctx.globalAlpha *= s.alpha;
      if (CUR_VIEW && s.smear !== false && !zoneSub(r[1]) && !burstSub(r[1]) && !isStill(s) && !ALLY_KINDS.has(kind) && !LIVE_SHOT.test(kind)) speedSmear(ctx, +x || 0, +y || 0, s, H, kind);
      // DUEL §4.4: a relic's shots: a glow in its glow colour behind, its tint on the sprites, its decal on top
      const V = !H && s.variant ? variantDef(s.variant) : null;
      if (V) {
        const k = num(s.scale, 1), ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * 0.4; blit(ctx, blobS(V.tint.glow || V.tint.main), +x || 0, +y || 0, 14 * k); ctx.globalAlpha = ga;
        TINT = { main: V.tint.main, key: variantKey(V) };
      }
      try { r[0](ctx, +x || 0, +y || 0, num(angle, 0), s, r[1], H); } finally { TINT = null; }
      if (V && V.decal && s.decal !== false) blit(ctx, decalSprite(V), +x || 0, +y || 0, 0.9 * num(s.scale, 1));
    } catch (e) { warnOnce('projectile ' + kind, e); }
    TINT = null; FLAT = 0; WARP = null; LENS.k = 0;
    CUR_VIEW = null;
    ctx.restore();
  }

  // ---------------------------------------------------------------- particle sprites
  function sparkle(col, core) {
    return function (g) {
      g.fillStyle = col; g.beginPath(); pStar(g, 0, 0, 5.2, 1.3, -PI / 2); g.fill();
      g.fillStyle = core; g.beginPath(); pStar(g, 0, 0, 2.6, 0.8, -PI / 4 - PI / 2); g.fill();
      g.beginPath(); g.arc(0, 0, 1.1, 0, TAU); g.fill();
    };
  }
  function bubble(col, hi) {
    return function (g) {
      g.fillStyle = rgba(col, 0.35); g.beginPath(); g.arc(0, 0, 2.6, 0, TAU); g.fill();
      g.strokeStyle = col; g.lineWidth = 0.9; g.stroke();
      g.fillStyle = hi; g.beginPath(); g.arc(-0.9, -0.9, 0.8, 0, TAU); g.fill();
    };
  }
  function tuftFn(a, d, l) {
    return function (g) {
      form(g, (q) => { q.moveTo(-4.4, 1.6); q.quadraticCurveTo(-3, -3.4, 0.4, -3.2); q.quadraticCurveTo(1.4, -1.4, 4.6, -2.6); q.quadraticCurveTo(3.6, 1.2, 1, 2.6); q.quadraticCurveTo(-1.6, 3.2, -4.4, 1.6); q.closePath(); }, a, d, l, 0.9, 1, 0.5);
    };
  }
  function featherFn(a, d, l) {
    return function (g) {
      form(g, (q) => { q.moveTo(-5.6, 0); q.quadraticCurveTo(-1, -3.2, 5.6, -0.4); q.quadraticCurveTo(0, 2.6, -5.6, 0); q.closePath(); }, a, d, l, 0.9, 1, 0.5);
      g.strokeStyle = d; g.lineWidth = 0.5; g.beginPath(); g.moveTo(-6.4, 0.3); g.lineTo(4.6, -0.4); g.stroke();
    };
  }
  function weaveTile(hostile) {
    return function (g) {
      // a 20 x 20 tile of over-under threads, drawn from the top-left corner
      g.translate(-10, -10);
      const warp = hostile ? MAG : '#D8E4E8', weft = hostile ? MAG_L : '#7FD8C8', dk = hostile ? '#5A0F2A' : '#0E4A46';
      for (let i = 0; i < 4; i++) {
        const y = 2.5 + i * 5;
        g.fillStyle = dk; g.fillRect(0, y - 1.6, 20, 3.2);
        g.fillStyle = weft; g.fillRect(0, y - 1.1, 20, 2.2);
      }
      for (let j = 0; j < 4; j++) {
        const x = 2.5 + j * 5;
        for (let i = 0; i < 4; i++) {
          if ((i + j) & 1) continue;
          const y = 2.5 + i * 5;
          g.fillStyle = dk; g.fillRect(x - 1.6, y - 2.6, 3.2, 5.2);
          g.fillStyle = warp; g.fillRect(x - 1.1, y - 2.6, 2.2, 5.2);
          g.fillStyle = WHITE; g.globalAlpha = 0.6; g.fillRect(x - 1.1, y - 2.4, 0.7, 4.4); g.globalAlpha = 1;
        }
      }
    };
  }
  function defineParticleSprites() {
    const P0 = { noHalo: true };
    def('spk_white', 12, 12, 6, 6, 1, sparkle('#FFF6D8', WHITE), HOST, P0);
    def('spk_gold', 12, 12, 6, 6, 1, sparkle('#FFC83A', '#FFF8D0'), HOST, P0);
    def('spk_teal', 12, 12, 6, 6, 1, sparkle(TEAL, '#EFFFFB'), HOST, P0);
    def('spk_mag', 12, 12, 6, 6, 1, sparkle(MAG, WHITE), HOST, P0);
    def('spk_green', 12, 12, 6, 6, 1, sparkle('#7CFF6B', '#F0FFE8'), HOST, P0);
    def('spk_blue', 12, 12, 6, 6, 1, sparkle('#4DA3FF', '#E0F0FF'), HOST, P0);
    def('spk_purple', 12, 12, 6, 6, 1, sparkle('#B06BFF', '#F0E4FF'), HOST, P0);
    def('spk_pink', 12, 12, 6, 6, 1, sparkle('#FF9AC8', WHITE), HOST, P0);
    def('ember', 8, 8, 4, 4, 1, (g) => { halo(g, 0, 0, 4, 4, '#FF8A2A', 0.8); g.fillStyle = '#FFE0A0'; g.beginPath(); g.arc(0, 0, 1.3, 0, TAU); g.fill(); }, HOST, P0);
    def('ember_mag', 8, 8, 4, 4, 1, (g) => { halo(g, 0, 0, 4, 4, MAG, 0.85); g.fillStyle = WHITE; g.beginPath(); g.arc(0, 0, 1.3, 0, TAU); g.fill(); }, HOST, P0);
    def('bub_green', 8, 8, 4, 4, 1, bubble('#9CFF8E', '#F0FFE8'), HOST, P0);
    def('bub_mag', 8, 8, 4, 4, 1, bubble(MAG_L, WHITE), HOST, P0);
    def('bub_purple', 8, 8, 4, 4, 1, bubble('#C8A0FF', WHITE), HOST, P0);
    def('leafp', 12, 8, 6, 4, 1, (g) => form(g, (q) => { q.moveTo(-4.6, 0); q.quadraticCurveTo(0, -3.2, 4.6, 0); q.quadraticCurveTo(0, 3.2, -4.6, 0); q.closePath(); }, '#6FAE3E', '#3A6A1E', '#A8DC78', 0.8, 0.8, 0.4), HOST, P0);
    def('weave', 20, 20, 10, 10, 1, weaveTile(false), HOST, P0);
    def('weave_h', 20, 20, 10, 10, 1, weaveTile(true), HOST, P0);
    def('shard_ice', 14, 8, 7, 4, 1, (g) => form(g, (q) => { q.moveTo(6, 0); q.lineTo(-2, -2.6); q.lineTo(-6, 0); q.lineTo(-2, 2.6); q.closePath(); }, '#BFEFFF', '#5A9AD0', WHITE, 0.9, 1, 0.5), HOST, P0);
    def('p_bone', 16, 8, 8, 4, 1, (g) => {
      const bone = (q) => { q.moveTo(-4.6, -1); q.lineTo(4.6, -1); q.arc(5.4, -1.2, 1.3, PI, PI * 2.6); q.arc(5.4, 1.2, 1.3, PI * 1.4, PI * 3); q.lineTo(-4.6, 1); q.arc(-5.4, 1.2, 1.3, 0, PI * 1.6); q.arc(-5.4, -1.2, 1.3, PI * 0.4, PI * 2); q.closePath(); };
      form(g, bone, '#E2DCC6', '#9A927A', WHITE, 1, 1, 0.5);
    }, HOST, P0);
    def('p_furB', 12, 10, 6, 5, 1, tuftFn('#8A5A3A', '#4E3018', '#C08A60'), HOST, P0);
    def('p_furD', 12, 10, 6, 5, 1, tuftFn('#3A3036', '#1A1418', '#6A5A62'), HOST, P0);
    def('p_furW', 12, 10, 6, 5, 1, tuftFn('#E8E4F0', '#9A96AA', WHITE), HOST, P0);
    def('p_featherD', 16, 9, 8, 4.5, 1, featherFn('#4A3A52', '#22182A', '#7A6A86'), HOST, P0);
    def('p_featherB', 16, 9, 8, 4.5, 1, featherFn('#C9862B', '#7A4E1A', '#F2C46D'), HOST, P0);
    def('p_featherW', 16, 9, 8, 4.5, 1, featherFn('#F2F0F8', '#A8A6BA', WHITE), HOST, P0);
    def('p_plate', 12, 10, 6, 5, 1, (g) => form(g, (q) => { q.moveTo(-4, -3); q.lineTo(4, -2.4); q.lineTo(3, 3); q.lineTo(-3.6, 2.4); q.closePath(); }, '#C9862B', '#7A4E1A', '#F2C46D', 0.9, 1, 0.6), HOST, P0);
    def('p_cloth', 12, 10, 6, 5, 1, (g) => form(g, (q) => { q.moveTo(-4.4, -3); q.lineTo(4.2, -2.6); q.lineTo(2.6, 0); q.lineTo(4, 3); q.lineTo(-1, 1.6); q.lineTo(-4, 3.2); q.closePath(); }, '#3A3440', '#1A161E', '#6A6070', 0.9, 1, 0.5), HOST, P0);
    def('p_grave', 12, 10, 6, 5, 1, (g) => form(g, (q) => { q.moveTo(-4.4, -3); q.lineTo(4.2, -2.6); q.lineTo(2.6, 0); q.lineTo(4, 3); q.lineTo(-1, 1.6); q.lineTo(-4, 3.2); q.closePath(); }, '#B9B29A', '#7A7460', '#E0DAC4', 0.9, 1, 0.5), HOST, P0);
    def('p_scale', 10, 10, 5, 5, 1, (g) => form(g, (q) => { q.moveTo(0, -3.6); q.quadraticCurveTo(3.6, -1, 0, 3.6); q.quadraticCurveTo(-3.6, -1, 0, -3.6); q.closePath(); }, '#3E6A3A', '#1E3A1C', '#7FD8A0', 0.9, 1, 0.5), HOST, P0);
    def('p_stone', 10, 10, 5, 5, 1, (g) => form(g, (q) => { q.moveTo(-3.6, -1.6); q.lineTo(-0.6, -3.6); q.lineTo(3.6, -1.4); q.lineTo(2.8, 2.8); q.lineTo(-2.6, 3); q.closePath(); }, '#8E877C', '#4A453F', '#C8C0B4', 0.9, 1, 0.6), HOST, P0);
    def('p_clod', 10, 10, 5, 5, 1, (g) => form(g, (q) => { q.moveTo(-3.4, -0.6); q.quadraticCurveTo(-2, -3.6, 1.4, -3); q.quadraticCurveTo(3.8, -1.2, 3, 1.8); q.quadraticCurveTo(0, 3.6, -3.4, -0.6); q.closePath(); }, '#7A5A3A', '#4A3220', '#A88060', 0.9, 1, 0.5), HOST, P0);
    def('p_chain', 12, 8, 6, 4, 1, (g) => { g.lineWidth = 2.6; g.strokeStyle = '#0B3B35'; g.beginPath(); pE(g, 0, 0, 4, 2.2, 0); g.stroke(); g.lineWidth = 1.4; g.strokeStyle = TEAL; g.stroke(); }, HOST, P0);
    def('heart', 12, 12, 6, 6, 1, (g) => form(g, (q) => { q.moveTo(0, 4); q.bezierCurveTo(-6.4, -0.6, -2.6, -5.6, 0, -2.2); q.bezierCurveTo(2.6, -5.6, 6.4, -0.6, 0, 4); q.closePath(); }, '#FF7AB0', '#C83A78', '#FFD0E4', 1, 1.2, 0.6), HOST, P0);
    def('plus', 12, 12, 6, 6, 1, (g) => form(g, (q) => { q.moveTo(-1.6, -4.4); q.lineTo(1.6, -4.4); q.lineTo(1.6, -1.6); q.lineTo(4.4, -1.6); q.lineTo(4.4, 1.6); q.lineTo(1.6, 1.6); q.lineTo(1.6, 4.4); q.lineTo(-1.6, 4.4); q.lineTo(-1.6, 1.6); q.lineTo(-4.4, 1.6); q.lineTo(-4.4, -1.6); q.lineTo(-1.6, -1.6); q.closePath(); }, '#6BE36B', '#2E9A3A', '#D8FFD0', 1, 1, 0.6), HOST, P0);
    def('wisp_teal', 32, 20, 20, 10, 2, E_wisp, pal(['#5CF2D6', '#1E9A88', '#EFFFFB'], null, null, { glow: TEAL }), { halo: TEAL, hr: 10, ha: 0.55 });
    def('wisp_grey', 32, 20, 20, 10, 2, E_wisp, pal(['#B8B4C0', '#6A6676', '#F0EEF4'], null, null, { glow: '#C8C4D0' }), { halo: '#C8C4D0', hr: 10, ha: 0.4 });
    def('stunstar', 12, 12, 6, 6, 1, (g) => form(g, (q) => pStar(q, 0, 0, 5, 2.2, -PI / 2), '#FFE26A', '#C9962B', '#FFFBE0', 0.9, 1, 0.5), HOST, P0);
    def('mark_hand', 22, 24, 11, 12, 1, (g) => {
      // the Nessus Mark: a dripping violet handprint
      const hand = (q) => {
        q.moveTo(-5, 7); q.quadraticCurveTo(-7, 1, -6.4, -2); q.lineTo(-7.6, -7); q.quadraticCurveTo(-6.6, -8.6, -5.4, -7.2); q.lineTo(-3.8, -3);
        q.lineTo(-3.6, -9.6); q.quadraticCurveTo(-2.4, -11, -1.4, -9.6); q.lineTo(-1, -3.4); q.lineTo(0.2, -10.2); q.quadraticCurveTo(1.4, -11.4, 2.4, -10); q.lineTo(1.8, -3.2);
        q.lineTo(3.8, -8.6); q.quadraticCurveTo(5, -9.4, 5.6, -8); q.lineTo(4.4, -1.4); q.lineTo(7, -3.6); q.quadraticCurveTo(8.4, -3.4, 7.8, -2); q.quadraticCurveTo(5.4, 2.4, 4.4, 7); q.closePath();
      };
      form(g, hand, '#7A3AB0', '#3A1460', '#B07AE0', 1.1, 1.4, 0.7);
      g.fillStyle = '#7CFF6B'; g.beginPath(); pE(g, -4.2, 9.4, 0.9, 1.5, 0); pE(g, 2.6, 10.4, 0.8, 1.3, 0); g.fill();
    }, HOST, P0);
    def('shield_ic', 16, 16, 8, 8, 1, (g) => {
      form(g, (q) => { q.moveTo(0, -6.4); q.lineTo(5.6, -4.4); q.quadraticCurveTo(5.4, 2.6, 0, 6.6); q.quadraticCurveTo(-5.4, 2.6, -5.6, -4.4); q.closePath(); }, '#9CCBFF', '#4A7AB0', WHITE, 1, 1.2, 0.6);
      g.strokeStyle = '#E04040'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-1, -5.4); g.lineTo(1.2, -1); g.lineTo(-0.8, 1.6); g.lineTo(1, 5.4); g.stroke();
    }, HOST, P0);
    def('snail', 14, 12, 7, 7, 1, (g) => {
      form(g, (q) => { q.moveTo(-6, 3.4); q.lineTo(5.6, 3.4); q.quadraticCurveTo(6.4, 0.4, 4.6, 0.6); q.lineTo(3, 2); q.closePath(); }, '#9CC8F0', '#4A7AB0', '#E0F0FF', 0.8, 0.6, 0.3);
      form(g, (q) => pC(q, -0.6, -0.4, 3.6), '#6A9AD0', '#3A5A90', '#C0E0FF', 0.9, 1, 0.5);
      g.strokeStyle = '#E0F0FF'; g.lineWidth = 0.8; g.beginPath(); g.arc(-0.6, -0.4, 1.6, 0, PI * 1.6); g.stroke();
    }, HOST, P0);
  }

  // ---------------------------------------------------------------- pickup sprites
  function coinFace(g, f, big) {
    const R = big ? 8 : 6.2;
    const kx = f === 0 ? 1 : (f === 2 ? 0.24 : 0.68);
    const rimC = big ? ['#D8D8E0', '#8A8A98', '#FFFFFF'] : ['#E0A93A', GOLD_RIM, '#FFE89A'];
    // coin edge (thickness) shows when it turns
    if (kx < 1) { g.fillStyle = big ? '#8A8A98' : '#9A6E10'; g.beginPath(); pE(g, 0.9 * (1 - kx) + 0.4, 0, R * kx + 0.2, R, 0); g.fill(); }
    form(g, (q) => pE(q, 0, 0, R * kx, R, 0), rimC[0], rimC[1], rimC[2], 1.1, 1.4, 0.8);
    form(g, (q) => pE(q, 0, 0, (R - 1.8) * kx, R - 1.8, 0), GOLD, '#C9962B', '#FFF6C0', 0, 1.1, 0.7);
    if (f !== 2) {
      // Athena's owl in relief: two big eyes and a beak
      g.fillStyle = '#B8860B';
      g.beginPath(); pE(g, -1.5 * kx, -0.8, 1.2 * kx, 1.2, 0); pE(g, 1.5 * kx, -0.8, 1.2 * kx, 1.2, 0); g.fill();
      g.fillStyle = '#FFF3B0'; g.beginPath(); pE(g, -1.8 * kx, -1.2, 0.45 * kx, 0.45, 0); pE(g, 1.2 * kx, -1.2, 0.45 * kx, 0.45, 0); g.fill();
      g.fillStyle = '#9A6E10'; g.beginPath(); g.moveTo(-0.5 * kx, 0.5); g.lineTo(0.5 * kx, 0.5); g.lineTo(0, 1.8); g.closePath(); g.fill();
      g.strokeStyle = '#C9962B'; g.lineWidth = 0.6; g.beginPath(); g.arc(0, 1.6, 2.6, 0.3, PI - 0.3); g.stroke();
    }
  }
  function xpShard(g, h, col, dk, lt, rim) {
    const w = h * 0.55;
    const pth = (q) => { q.moveTo(0, -h / 2); q.lineTo(w / 2, -h * 0.08); q.lineTo(w * 0.3, h / 2); q.lineTo(-w * 0.3, h / 2); q.lineTo(-w / 2, -h * 0.08); q.closePath(); };
    g.beginPath(); pth(g); g.fillStyle = col; g.fill();
    // facets: the left face catches the light
    g.fillStyle = lt; g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(-w / 2, -h * 0.08); g.lineTo(-w * 0.3, h / 2); g.lineTo(-w * 0.04, h * 0.1); g.closePath(); g.fill();
    g.fillStyle = dk; g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(w / 2, -h * 0.08); g.lineTo(w * 0.3, h / 2); g.lineTo(w * 0.04, h * 0.1); g.closePath(); g.fill();
    g.beginPath(); pth(g); g.lineWidth = rim ? 1.6 : 1; g.strokeStyle = rim || INK; g.stroke();
    if (rim) { g.lineWidth = 0.7; g.strokeStyle = INK; g.beginPath(); pth(g); g.stroke(); }
    g.fillStyle = WHITE; g.beginPath(); pE(g, -w * 0.18, -h * 0.18, w * 0.07, h * 0.12, 0.3); g.fill();
  }
  function definePickupSprites() {
    const P0 = { noHalo: true };
    def('coin', 18, 18, 9, 9, 4, (g, P, f) => coinFace(g, f, false), HOST, P0);
    def('coin_big', 22, 22, 11, 11, 4, (g, P, f) => coinFace(g, f, true), HOST, P0);
    def('xp_s', 12, 14, 6, 7, 1, (g) => xpShard(g, 8.5, '#4DA3FF', '#1E5AB0', '#A8D4FF', null), HOST, { halo: '#4DA3FF', hr: 7, ha: 0.35 });
    def('xp_m', 14, 18, 7, 9, 1, (g) => xpShard(g, 11.5, '#9CCBFF', '#4A7AB0', '#E0F0FF', null), HOST, { halo: '#9CCBFF', hr: 9, ha: 0.4 });
    def('xp_l', 18, 22, 9, 11, 1, (g) => xpShard(g, 14.5, '#FFFFFF', '#B8D4F0', '#FFFFFF', '#4DA3FF'), HOST, { halo: '#9CCBFF', hr: 11, ha: 0.5 });
    def('heal', 26, 22, 13, 13, 1, (g) => {
      // a round honey cake on a fig leaf
      form(g, (q) => { q.moveTo(-11, 4); q.quadraticCurveTo(-4, -2, 10.6, 3); q.quadraticCurveTo(2, 9, -11, 4); q.closePath(); }, '#5E9A3A', '#2E5A1E', '#9CD46A', 1, 1, 0.5);
      form(g, (q) => { q.moveTo(-7.6, 1); q.lineTo(-7.6, -2.6); q.quadraticCurveTo(0, -6.8, 7.6, -2.6); q.lineTo(7.6, 1); q.quadraticCurveTo(0, 5, -7.6, 1); q.closePath(); }, '#D9944A', '#9A5A22', '#F2C07A', 1.2, 1.6, 0.7);
      form(g, (q) => pE(q, 0, -2.6, 7.6, 3.2, 0), '#F2B84A', '#C9862B', '#FFE6A0', 1, 1, 0.8);
      g.fillStyle = '#E09A1A'; g.beginPath(); pE(g, -0.6, -2.8, 4.6, 1.7, 0); g.fill();
      g.beginPath(); g.moveTo(3, -2); g.quadraticCurveTo(4.6, 0.6, 3.8, 2.6); g.quadraticCurveTo(3, 0.6, 2, -1.6); g.closePath(); g.fill();
      g.fillStyle = '#FFF3C0'; g.beginPath(); pE(g, -2.4, -3.4, 1.6, 0.6, 0); g.fill();
      g.fillStyle = '#FFF8E0'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-4.8 + i * 2.4, -1.4 + (i & 1) * 1.6, 0.4, 0, TAU); g.fill(); }
    }, HOST, { halo: '#7CFF6B', hr: 12, ha: 0.25 });
    def('chest', 30, 34, 15, 31, 1, (g) => {
      // the burial urn: a black-figure amphora with a gold-banded lid
      const body = (q) => { q.moveTo(-4, -22); q.lineTo(4, -22); q.quadraticCurveTo(4, -18.6, 7, -17); q.bezierCurveTo(12.4, -14, 12, -4, 5.6, -1.6); q.lineTo(5, 0); q.lineTo(-5, 0); q.lineTo(-5.6, -1.6); q.bezierCurveTo(-12, -4, -12.4, -14, -7, -17); q.quadraticCurveTo(-4, -18.6, -4, -22); q.closePath(); };
      form(g, (q) => { q.moveTo(-7, -18); q.bezierCurveTo(-13, -19, -12.6, -12, -9.6, -10); q.lineTo(-9, -11.6); q.bezierCurveTo(-11, -13, -11, -17, -7, -16.4); q.closePath(); q.moveTo(7, -18); q.bezierCurveTo(13, -19, 12.6, -12, 9.6, -10); q.lineTo(9, -11.6); q.bezierCurveTo(11, -13, 11, -17, 7, -16.4); q.closePath(); }, '#C2622D', '#7A3A18', '#E0905A', 0.9, 0.8, 0.4);
      form(g, body, '#C2622D', '#7A3A18', '#E8A070', 1.4, 3, 1.1);
      g.fillStyle = '#1A1418'; g.beginPath(); g.moveTo(-10.6, -12); g.quadraticCurveTo(0, -9.6, 10.6, -12); g.lineTo(10.2, -6.4); g.quadraticCurveTo(0, -4.4, -10.2, -6.4); g.closePath(); g.fill();
      // a black-figure runner on a chariot
      g.fillStyle = '#C2622D';
      g.beginPath(); g.arc(-1, -8.4, 1.6, 0, TAU); g.arc(3.4, -7, 1.2, 0, TAU); g.fill();
      g.fillRect(-4.6, -10.2, 2.4, 1); g.fillRect(-2, -9.6, 4.4, 0.8);
      g.strokeStyle = GOLD; g.lineWidth = 1.1;
      g.beginPath(); g.moveTo(-9.4, -14.6); g.quadraticCurveTo(0, -12.6, 9.4, -14.6); g.moveTo(-8.6, -3.6); g.quadraticCurveTo(0, -1.6, 8.6, -3.6); g.stroke();
      g.fillStyle = GOLD; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(-7.5 + i * 3, -16 + Math.abs(i - 2.5) * 0.25, 0.7, 0, TAU); g.fill(); }
      form(g, (q) => { q.moveTo(-5.4, -22); q.quadraticCurveTo(0, -26.6, 5.4, -22); q.closePath(); }, '#FFD54A', '#B8860B', '#FFF3B0', 1.1, 1, 0.5);
      form(g, (q) => pC(q, 0, -25.4, 1.6), '#FFD54A', '#B8860B', '#FFF3B0', 0.9, 0.6, 0.3);
    }, HOST, { halo: '#FFD54A', hy: -12, hr: 16, hry: 18, ha: 0.35 });
    defineFateSprites(P0);
  }

  // ---------------------------------------------------------------- ECONOMY §1.2: Fate Thread pickups
  // The thread: an upright spindle 16 x 22 u standing over its ground point, gold wound body, brown end caps and a loose
  // pale tail curling out of the top (FATE_TAIL_F baked frames of its 2 Hz wave). The skein: a wound gold ball 30 x 30 u
  // with three loops and two loose ends. Flat fills and ink; the halos are the shared pre-baked soft sprites.
  const FATE = { cap: '#8B5A2B', capD: '#5E3A18', capL: '#B88350', gold: '#FFC83D', goldD: '#D99A1E', goldL: '#FFF0B0', wind: '#B4620A', tail: '#FFE9A8', ink: INK };
  const FATE_TAIL_F = 6;
  function fateTail(g, x0, y0, sway, len, w) {
    // a loose thread: up from (x0, y0), curling over to the right, its end swaying by `sway`
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(x0, y0);
    g.bezierCurveTo(x0 - 1 + sway * 0.3, y0 - len * 0.45, x0 + 5 + sway * 0.7, y0 - len * 0.95, x0 + 7 + sway, y0 - len * 0.62);
    g.strokeStyle = FATE.ink; g.lineWidth = w + 2; g.stroke();
    g.strokeStyle = FATE.tail; g.lineWidth = w; g.stroke();
  }
  function defineFateSprites(P0) {
    def('fate_spindle', 26, 44, 11, 40, FATE_TAIL_F, (g, P, f) => {
      const sway = Math.sin((f / FATE_TAIL_F) * TAU) * 4;
      // the tail first: it leaves the shaft's tip and curls over to the right
      fateTail(g, 0.6, -28.5, sway, 10, 2);
      // the shaft: a pointed tip above the top whorl, a short foot below the bottom one
      const shaft = (q) => { q.moveTo(-1.5, -24); q.lineTo(-0.5, -30); q.lineTo(0.5, -30); q.lineTo(1.5, -24); q.closePath(); q.moveTo(-1.5, -6); q.lineTo(1.5, -6); q.lineTo(0.4, -1); q.lineTo(-0.4, -1); q.closePath(); };
      form(g, shaft, FATE.cap, FATE.capD, FATE.capL, 1.8, 0.5, 0.3);
      // the wound body: a barrel 16 u wide between the whorls
      const body = (q) => { q.moveTo(-4.6, -22); q.bezierCurveTo(-8.6, -19, -8.6, -10.5, -4.6, -7.4); q.lineTo(4.6, -7.4); q.bezierCurveTo(8.6, -10.5, 8.6, -19, 4.6, -22); q.closePath(); };
      form(g, body, FATE.gold, FATE.goldD, FATE.goldL, 2, 1.6, 0.9);
      g.save(); g.beginPath(); body(g); g.clip();
      g.strokeStyle = FATE.wind; g.lineWidth = 1.3; g.beginPath();
      for (let i = 0; i < 4; i++) { const yy = -18.8 + i * 3.4; g.moveTo(-8, yy + 1.8); g.quadraticCurveTo(0, yy + 0.6, 8, yy - 1.8); }
      g.stroke(); g.restore();
      g.beginPath(); body(g); g.lineWidth = 2; g.strokeStyle = FATE.ink; g.stroke();
      // brown whorls (end caps) seen at a slight angle
      form(g, (q) => pE(q, 0, -22.6, 5.6, 2.2, 0), FATE.cap, FATE.capD, FATE.capL, 2, 0.8, 0.5);
      form(g, (q) => pE(q, 0, -6.6, 6.2, 2.4, 0), FATE.cap, FATE.capD, FATE.capL, 2, 0.8, 0.5);
      // a light glint on the wound thread
      g.fillStyle = '#FFFBE6'; g.beginPath(); pE(g, -3.4, -16.4, 1.1, 2.8, 0.25); g.fill();
    }, HOST, P0);
    def('fate_skein', 44, 44, 22, 40, 1, (g) => {
      const cy = -18, R = 14.5;
      // the two loose ends: one out of the lower left, one curling off the top right
      g.lineCap = 'round';
      const end = (x0, y0, c1x, c1y, c2x, c2y, x1, y1) => {
        g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(c1x, c1y, c2x, c2y, x1, y1);
        g.strokeStyle = FATE.ink; g.lineWidth = 4.2; g.stroke(); g.strokeStyle = FATE.tail; g.lineWidth = 2.2; g.stroke();
      };
      end(-9, cy + 10, -14, cy + 16, -19, cy + 12, -19.5, cy + 17);
      end(9, cy - 11, 13, cy - 18, 19, cy - 16, 17, cy - 21);
      form(g, (q) => pC(q, 0, cy, R), FATE.gold, FATE.goldD, FATE.goldL, 2.2, 2.4, 1.2);
      // three visible loops of wound thread
      g.save(); g.beginPath(); pC(g, 0, cy, R - 0.6); g.clip();
      g.strokeStyle = FATE.wind; g.lineWidth = 1.5;
      g.beginPath(); pE(g, 0, cy, R * 0.95, R * 0.42, 0.55); g.stroke();
      g.beginPath(); pE(g, 0, cy, R * 0.95, R * 0.38, -0.75); g.stroke();
      g.beginPath(); pE(g, 0, cy, R * 0.42, R * 0.98, 0.15); g.stroke();
      g.strokeStyle = FATE.goldL; g.lineWidth = 0.9;
      g.beginPath(); pE(g, -1, cy - 1, R * 0.8, R * 0.3, 0.55); g.stroke();
      g.restore();
      g.beginPath(); pC(g, 0, cy, R); g.lineWidth = 2.2; g.strokeStyle = FATE.ink; g.stroke();
      g.fillStyle = '#FFFBE6'; g.beginPath(); pE(g, -5.4, cy - 6, 2.6, 1.6, -0.6); g.fill();
    }, HOST, P0);
    def('fate_rays', 56, 56, 28, 28, 1, (g) => {
      // six soft rays, drawn rotated live (never rebuilt)
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        g.fillStyle = i & 1 ? 'rgba(255,233,168,0.42)' : 'rgba(255,214,110,0.55)';
        g.beginPath();
        g.moveTo(Math.cos(a - 0.2) * 8, Math.sin(a - 0.2) * 8);
        g.lineTo(Math.cos(a - 0.09) * 27, Math.sin(a - 0.09) * 27);
        g.lineTo(Math.cos(a + 0.09) * 27, Math.sin(a + 0.09) * 27);
        g.lineTo(Math.cos(a + 0.2) * 8, Math.sin(a + 0.2) * 8);
        g.closePath(); g.fill();
      }
    }, HOST, P0);
  }

  // ---------------------------------------------------------------- effect helpers
  let NOW = 0;
  function seedOf(s, x, y, k) {
    let v = s.seed; if (typeof v === 'number') return (v | 0) + k;
    v = s.uid; if (typeof v === 'number') return (v | 0) + k;
    v = s.id; if (typeof v === 'number') return (v | 0) + k;
    if (s.__sd === undefined && s !== EMPTY && Object.isExtensible(s)) { try { Object.defineProperty(s, '__sd', { value: (Math.random() * 1e6) | 0, enumerable: false, writable: true }); } catch (e) { /* frozen */ } }
    if (typeof s.__sd === 'number') return s.__sd + k;
    return ((x * 7.13 + y * 3.71) | 0) + k;
  }
  // a ballistic burst: Q = {n, spr, host, v0, v1, ang, spread, grav, dur, k0, k1, spin, fadeAt, floor}
  function parts(ctx, x, y, p, seed, Q, k) {
    const D = Q.dur, tt = p * D, ga = ctx.globalAlpha;
    const al = p < Q.fadeAt ? 1 : clamp01((1 - p) / (1 - Q.fadeAt));
    if (al <= 0) return;
    k = k || 1;
    const sp = spr(Q.spr, !!Q.host, 0);
    if (!sp || !sp.c) return;
    ctx.globalAlpha = ga * al;
    const n = Q.n;
    for (let i = 0; i < n; i++) {
      const a = Q.ang + (rnd(seed, i) - 0.5) * Q.spread;
      const v = (Q.v0 + rnd(seed, i + 31) * Q.v1) * k;
      let px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + 0.5 * Q.grav * tt * tt;
      if (Q.floor !== undefined) { const fl = y + Q.floor * k + rnd(seed, i + 91) * 6; if (py > fl) py = fl; }
      let sc = (Q.k0 + rnd(seed, i + 57) * Q.k1) * (k > 1 ? Math.sqrt(k) : k);
      if (sc > 0.87 && sc < 1.15) sc = 1; // near-unit sizes snap to 1 for the cheap unscaled blit
      const rot = Q.spin ? (rnd(seed, i + 77) - 0.5) * Q.spin * tt + a : 0;
      if (rot) blitR(ctx, sp, px, py, rot, sc, sc); else blit(ctx, sp, px, py, sc);
    }
    ctx.globalAlpha = ga;
  }
  function puffs(ctx, x, y, p, seed, n, col, R, rise, a0) {
    const ga = ctx.globalAlpha, nm = puffSet(col); R = lens(R);   // ANIM P2, L1, A6: inked puffs that roll and are torn small, instead of one soft spot of 48 pixels blown up
    for (let i = 0; i < n; i++) {
      const q = clamp01(p * 1.15 - rnd(seed, i + 5) * 0.15);
      if (q <= 0 || q >= 1) continue;
      const a = rnd(seed, i) * TAU, d = R * (0.25 + 0.6 * rnd(seed, i + 13)) * eOut(q), r = R * 0.8 * (0.35 + 0.3 * rnd(seed, i + 17)) * (0.4 + 0.8 * eOut(Math.min(1, q * 1.5))) * (q < 0.5 ? 1 : 1 - 0.75 * (q - 0.5) / 0.5);
      if (r < 0.7) continue;
      ctx.globalAlpha = ga * Math.min(1, (a0 || 0.85) + 0.2) * (LENS.k > 0 ? LENS.near : 1) * (q > 0.85 ? (1 - q) / 0.15 : 1);
      puffAt(ctx, nm, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, r, Math.floor(q * 9) + i * 3, rise * q);
    }
    ctx.globalAlpha = ga;
  }
  function ringStroke(ctx, x, y, r, w, col, a) {
    if (r <= 0.3 || a <= 0) return;
    const ga = ctx.globalAlpha;
    if (LENS.k > 0 && r * LENS.k > (FLAT > 0 ? 32 : 40)) { ringWedges(ctx, x, y, r, w, col, a * LENS.near); return; }   // ANIM P2, L1: no closed outline larger than 48 css px; 40 leaves room for the camera's zoom on a blow
    ctx.globalAlpha = ga * a; ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ga;
  }
  function flashDisc(ctx, x, y, r, a, col) {
    r = lens(r); if (LENS.k > 0) a *= LENS.near;   // ANIM P2, L1
    if (a <= 0 || r <= 0) return;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a; softAt(ctx, col || WHITE, 1, x, y, r);
    ctx.globalAlpha = ga;
  }
  function spikes(ctx, x, y, n, r0, r1, a0, seed, col, w, a) {
    if (LENS.k > 0 && r1 > lens(r1)) { r0 *= lens(r1) / r1; r1 = lens(r1); }   // ANIM P2, L1
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const an = a0 + i * TAU / n + (rnd(seed, i) - 0.5) * 0.7;
      const c = Math.cos(an), s = Math.sin(an), l = 0.7 + 0.5 * rnd(seed, i + 3);
      ctx.moveTo(x + c * r0, y + s * r0); ctx.lineTo(x + c * (r0 + (r1 - r0) * l), y + s * (r0 + (r1 - r0) * l));
    }
    ctx.stroke();
    ctx.globalAlpha = ga;
  }
  // soul wisp: a teal stroked circle growing 0 -> 32 u over the first 0.2 s, rising and fading (§14.6)
  function soul(ctx, x, y, p, k) {
    const q = clamp01(p / 0.33);
    ringStroke(ctx, x, y - p * 16 * k, 32 * k * eOut(q), 2.2 * (1 - p) + 0.6, TEAL, (1 - p) * 0.95);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * clamp01((1 - p) * 1.6) * Math.min(1, p * 5);
    blitR(ctx, spr('wisp_teal', false, ((NOW * 8) | 0) & 1), x + Math.sin(p * 9) * 4, y - 8 - p * 46 * k, -PI / 2, 0.8 * k, 0.8 * k);
    ctx.globalAlpha = ga;
  }

  const Q_BONE = { n: 6, spr: 'p_bone', v0: 90, v1: 130, ang: -PI / 2, spread: PI * 1.3, grav: 620, dur: 0.6, k0: 0.8, k1: 0.4, spin: 18, fadeAt: 0.7, floor: 10 };
  const Q_FUR = { n: 7, spr: 'p_furB', v0: 50, v1: 90, ang: -PI / 2, spread: TAU, grav: 90, dur: 0.6, k0: 0.7, k1: 0.5, spin: 6, fadeAt: 0.5 };
  const Q_FEATH = { n: 6, spr: 'p_featherD', v0: 40, v1: 80, ang: -PI / 2, spread: TAU, grav: 40, dur: 0.7, k0: 0.8, k1: 0.4, spin: 5, fadeAt: 0.5 };
  const Q_PLATE = { n: 7, spr: 'p_plate', v0: 90, v1: 120, ang: -PI / 2, spread: PI * 1.4, grav: 600, dur: 0.6, k0: 0.8, k1: 0.5, spin: 16, fadeAt: 0.7, floor: 10 };
  const Q_CLOTH = { n: 5, spr: 'p_cloth', v0: 40, v1: 70, ang: -PI / 2, spread: PI * 1.6, grav: 60, dur: 0.6, k0: 0.8, k1: 0.5, spin: 6, fadeAt: 0.5 };
  const Q_SCALE = { n: 7, spr: 'p_scale', v0: 70, v1: 100, ang: -PI / 2, spread: PI * 1.6, grav: 400, dur: 0.6, k0: 0.7, k1: 0.5, spin: 14, fadeAt: 0.6, floor: 10 };
  const Q_STONE = { n: 7, spr: 'p_stone', v0: 80, v1: 110, ang: -PI / 2, spread: PI * 1.2, grav: 650, dur: 0.6, k0: 0.7, k1: 0.6, spin: 12, fadeAt: 0.7, floor: 8 };
  const Q_CLOD = { n: 6, spr: 'p_clod', v0: 70, v1: 90, ang: -PI / 2, spread: PI * 0.9, grav: 600, dur: 0.6, k0: 0.6, k1: 0.6, spin: 10, fadeAt: 0.7, floor: 6 };
  const Q_SPARK = { n: 8, spr: 'spk_white', v0: 60, v1: 90, ang: 0, spread: TAU, grav: 0, dur: 0.4, k0: 0.6, k1: 0.5, spin: 0, fadeAt: 0.4 };
  const Q_CHAIN = { n: 8, spr: 'p_chain', v0: 110, v1: 140, ang: -PI / 2, spread: PI * 1.5, grav: 380, dur: 0.8, k0: 0.9, k1: 0.5, spin: 14, fadeAt: 0.55 };
  const DEATH_MAT = {
    spartos: 0, bone_chariot: 0, skeleton: 0,
    vrykolakas: 1, restless_dead: 1,
    ker_reaper: 2,
    harpy: 3, stymphalian: 4, pegasos: 5,
    hellhound: 6, centaur: 7, cyclops: 7, monokeros: 8,
    khalkeos: 9,
    gorgon: 10, hydra_spawn: 10, hydra: 10,
    pig: 11, golden_pig: 12,
  };
  const MAT_Q = [
    [Q_BONE, 'p_bone'], [null, 'p_grave'], [Q_CLOTH, 'p_cloth'], [Q_FEATH, 'p_featherD'], [Q_FEATH, 'p_featherB'], [Q_FEATH, 'p_featherW'],
    [Q_FUR, 'p_furD'], [Q_FUR, 'p_furB'], [Q_FUR, 'p_furW'], [Q_PLATE, 'p_plate'], [Q_SCALE, 'p_scale'],
  ];
  const QX = { n: 0, spr: '', host: false, v0: 0, v1: 0, ang: 0, spread: 0, grav: 0, dur: 0, k0: 0, k1: 0, spin: 0, fadeAt: 0, floor: undefined };
  function withSpr(Q, name) { for (const k in Q) QX[k] = Q[k]; if (Q.floor === undefined) QX.floor = undefined; QX.spr = name; return QX; }

  function deathFx(ctx, x, y, s, p, sd) {
    const id = typeof s.id === 'string' ? s.id : (typeof s.enemy === 'string' ? s.enemy : (typeof s.kind === 'string' ? s.kind : (typeof s.type === 'string' ? s.type : '')));
    let m = DEATH_MAT[id];
    if (m === undefined) m = s.material !== undefined ? num(DEATH_MAT[s.material], 1) : 1;
    const k = (s.elite ? 1.4 : 1) * num(s.scale, 1) * (num(s.r, 0) > 0 ? clamp(s.r / 16, 0.7, 2.2) : 1);
    const cy = y - 14 * k;
    flashDisc(ctx, x, cy, 18 * k * (0.6 + p), (1 - p / 0.25), WHITE);
    if (m === 11 || m === 12) {
      // a pig pops into a pink puff and confetti
      puffs(ctx, x, cy, p, sd, 4, m === 12 ? '#FFD54A' : '#F4A6B8', 22 * k, 16, 0.8);
      FX_CONFETTI(ctx, x, cy, p, sd, 10, 70 * k);
      if (m === 12) parts(ctx, x, cy, p, sd + 3, withSpr(Q_SPARK, 'spk_gold'), k);
      return;
    }
    if (m === 1) {
      // the restless dead crumble into grey dust, a few grave-cloth scraps
      puffs(ctx, x, y - 10 * k, p, sd, 5, '#8A8478', 20 * k, 18, 0.9);
      parts(ctx, x, cy, p, sd + 1, withSpr(Q_CLOTH, 'p_grave'), k * 0.8);
    } else {
      const mq = MAT_Q[m] || MAT_Q[1];
      if (mq[0]) parts(ctx, x, cy, p, sd, withSpr(mq[0], mq[1]), k);
      if (m === 2 || m === 9 || m === 0) puffs(ctx, x, y - 6, p, sd + 7, 2, m === 9 ? '#6A5A4A' : '#8A8478', 14 * k, 10, 0.6);
      if (m === 6) puffs(ctx, x, cy, p, sd + 9, 2, '#5A2A2A', 14 * k, 14, 0.5);
    }
    soul(ctx, x, cy, p, k);
  }

  // burst looks for explosions and splashes
  function BL(fl, ring, fill, part, host, smoke, grav) { return { fl: fl, ring: ring, fill: fill, part: part, host: !!host, smoke: smoke || '', grav: grav || 0 }; }
  const BLOOK = {
    def: BL('#FFF6D8', '#FFD66B', '#FFB347', 'spk_gold'),
    labours: BL('#FFF6D8', '#FFD54A', '#E0A040', 'spk_gold', false, '#C9A070'),
    venom: BL('#E0FFD8', '#7CFF6B', '#2F9A2A', 'bub_green', false, '', -60),
    shirt: BL('#FFF4C8', '#FFB347', '#FF7A1A', 'ember', false, '#5A4A40', -80),
    fire: BL('#FFF4C8', '#FFB347', '#FF7A1A', 'ember', false, '#5A4A40', -80),
    apple: BL('#FFF6D0', '#FFD54A', '#FFC83A', 'spk_gold', false, '#C9A070'),
    army: BL('#FFF6D8', '#F2C46D', '#C9862B', 'p_plate', false, '#7A6A5A', 420),
    cauldron: BL('#E8FFD8', '#6BCB3A', '#2E7A1E', 'bub_green', false, '', -60),
    confetti: BL('#FFFFFF', '#FFC0D8', '#F4A6B8', 'spk_pink'),
    kykeon: BL('#FFF0FA', '#E8B0FF', '#B06BFF', 'heart', false, '', -40),
    gift: BL('#FFFFFF', '#FF9AC8', '#E05A9B', 'spk_gold'),
    skip: BL('#FFF6C0', '#FFD66B', '#FFD66B', 'note'),
    frost: BL('#FFFFFF', '#BFEFFF', '#6AB0E0', 'shard_ice'),
    shock: BL('#FFFFFF', '#FFF27A', '#FFE040', 'spk_white'),
    purple: BL('#F0E4FF', '#C8A0FF', '#7A4AC8', 'spk_purple'),
    hostile: BL('#FFFFFF', MAG, HAZ, 'spk_mag', true, '#5A2A40'),
    skipH: BL('#FFFFFF', MAG, HAZ, 'note', true),
    teal: BL('#EFFFFB', TEAL, '#1E9A88', 'spk_teal'),
  };
  const QB = { n: 9, spr: '', host: false, v0: 0, v1: 0, ang: 0, spread: TAU, grav: 0, dur: 0.5, k0: 0.7, k1: 0.6, spin: 10, fadeAt: 0.45, floor: undefined };
  const CONF = ['#FFD54A', '#F4A6B8', '#7FD8C8', '#FFFFFF', '#E05A9B', '#9CCBFF'];
  function FX_CONFETTI(ctx, x, y, p, sd, n, R) {
    const ga = ctx.globalAlpha, tt = p * 0.8;
    ctx.globalAlpha = ga * (p < 0.6 ? 1 : (1 - p) / 0.4);
    for (let i = 0; i < n; i++) {
      const a = -PI / 2 + (rnd(sd, i) - 0.5) * PI * 1.7, v = R * (1.2 + rnd(sd, i + 9) * 1.2);
      const px = x + Math.cos(a) * v * tt + Math.sin(tt * 9 + i) * 3, py = y + Math.sin(a) * v * tt + 160 * tt * tt;
      const w = 1.2 + 2.6 * Math.abs(Math.sin(tt * 14 + i * 1.7));
      ctx.fillStyle = CONF[i % 6];
      ctx.fillRect(px - w / 2, py - 1.6, w, 3.2);
    }
    ctx.globalAlpha = ga;
  }
  function FX_BURST(ctx, x, y, R, p, look, sd, col, set) {   // ANIM P2, S4: a burst of what it is made of (burstSet), no ring that grows
    if (R <= 0) return;
    burstSet(ctx, x, y, R, p, look, sd, col, set);
    if (look === 'confetti') FX_CONFETTI(ctx, x, y, p, sd, 16, lens(R));
  }

  // ---------------------------------------------------------------- effects
  // FX[kind](ctx, x, y, s, p, seed): p = progress 0..1
  const FX = Object.create(null);
  FX.hit = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 12), col = s.color || '#FFF3C0';
    if (s.sky) {
      // a hit on a flying enemy reads as an air burst: a sky-blue star inside an opening white-and-blue ring, with a few
      // loose feathers drifting down (a ground hit is the yellow star and short spikes below)
      flashDisc(ctx, x, y, R * (0.8 + 0.8 * p), (1 - p) * 0.9, '#E6FAFF');
      ringStroke(ctx, x, y, R * (0.7 + 1.5 * eOut(p)), 3.2 * (1 - p) + 0.8, WHITE, 1 - p);
      ringStroke(ctx, x, y, R * (0.5 + 1.2 * eOut(p)), 2.2 * (1 - p) + 0.6, '#39C6FF', 1 - p);
      if (p < 0.5) {
        const q = p / 0.5, ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * (1 - q * q);
        burstStar(ctx, x, y, 4, R * 0.3, R * (0.9 + 0.4 * eOut(q)), Math.PI / 4 + sd * 0.07, sd);
        ctx.fillStyle = '#7FE3FF'; ctx.fill();
        ctx.lineJoin = 'round'; ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
        ctx.globalAlpha = ga;
      }
      const ga2 = ctx.globalAlpha;
      ctx.globalAlpha = ga2 * (1 - p);
      ctx.fillStyle = WHITE; ctx.strokeStyle = INK; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const a0 = (sd % 7) + i * 1.7, fx = x + Math.cos(a0) * R * (0.5 + 1.1 * p), fy = y + Math.sin(a0) * R * 0.5 + p * p * R * 2.2;
        ctx.beginPath(); ctx.ellipse(fx, fy, Math.max(1.5, R * 0.22), Math.max(0.8, R * 0.09), a0 + p * 3, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.globalAlpha = ga2;
      return;
    }
    flashDisc(ctx, x, y, R * (0.7 + 0.6 * p), (1 - p) * 0.9, WHITE);
    if (p < 0.4) {
      // RESTYLE §2.1: a cartoon hit star with an ink outline, popping then gone
      const q = p / 0.4, ga = ctx.globalAlpha;
      ctx.globalAlpha = ga * (1 - q * q);
      burstStar(ctx, x, y, 5, R * 0.32, R * (0.75 + 0.35 * eOut(q)), num(s.angle, 0) + sd * 0.07, sd);
      ctx.fillStyle = s.hostile ? '#FF9FC2' : '#FFE45E'; ctx.fill();
      ctx.lineJoin = 'round'; ctx.lineWidth = 1.8; ctx.strokeStyle = INK; ctx.stroke();
      ctx.globalAlpha = ga;
    }
    spikes(ctx, x, y, 6, R * (0.25 + 0.9 * eOut(p)), R * (0.9 + 0.9 * eOut(p)), num(s.angle, 0), sd, col, 2.2 * (1 - p) + 0.6, 1 - p);
    if (s.hostile) spikes(ctx, x, y, 4, R * 0.2, R * 0.8 * (1 + p), 0.4, sd + 1, MAG, 1.4, 1 - p);
  };
  FX.crit = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 16);
    flashDisc(ctx, x, y, R * (1 + p), 1 - p, '#FFF6C0');
    spikes(ctx, x, y, 8, R * 0.3 * (1 + p), R * (1.3 + 0.8 * eOut(p)), num(s.angle, 0), sd, s.color || '#FFD54A', 3 * (1 - p) + 0.8, 1 - p);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p);
    blitR(ctx, spr('star', false, 0), x, y - p * 10, p * 3, 1.2 * (1 + p * 0.5), 1.2 * (1 + p * 0.5));
    ctx.globalAlpha = ga;
  };
  FX.hurt = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 26);
    flashDisc(ctx, x, y, R * (0.8 + 0.5 * p), (1 - p) * 0.7, '#FF6A6A');
    ringStroke(ctx, x, y, R * (0.6 + 0.6 * eOut(p)), 3 * (1 - p) + 0.6, WHITE, 1 - p);
    spikes(ctx, x, y, 7, R * 0.5, R * (0.9 + 0.6 * p), num(s.angle, 0), sd, '#FF3B3B', 2.4 * (1 - p) + 0.5, 1 - p);
  };
  FX.block = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 22), a = num(s.angle, PI);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p); ctx.lineCap = 'round';
    ctx.strokeStyle = '#E0F0FF'; ctx.lineWidth = 4 * (1 - p) + 1;
    ctx.beginPath(); ctx.arc(x, y, R * (1 + 0.3 * p), a - 0.9, a + 0.9); ctx.stroke();
    ctx.strokeStyle = '#4A7AB0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, R * (1 + 0.3 * p) + 3, a - 0.7, a + 0.7); ctx.stroke();
    ctx.globalAlpha = ga;
    spikes(ctx, x + Math.cos(a) * R, y + Math.sin(a) * R, 4, 2, 12 * (1 + p), a, sd, WHITE, 1.4, 1 - p);
  };
  FX.explosion = function (ctx, x, y, s, p, sd) {
    let look = typeof s.look === 'string' ? s.look : (typeof s.style === 'string' ? s.style : '');
    if (!look) look = s.hostile ? 'hostile' : 'def';
    FX_BURST(ctx, x, y, num(s.r, 60), p, look, sd, look === 'def' ? s.color : null, s.mat);
  };
  FX.fire = function (ctx, x, y, s, p, sd) {   // ANIM P2, F3: the real flames, never larger than twice their size; they spring up, burn and sink, the tip torn off
    const k = Math.min(2, num(s.r, 14) / 14), ga = ctx.globalAlpha, L = num(s.life, 0.4), g = Math.min(1, 0.35 + p * L / 0.08), e = clamp01((1 - p) * L / Math.min(0.18, L * 0.4));
    for (let i = 0; i < 3; i++) { const j = [0, 2, 1][i], q = clamp01(e * 1.5 - 0.25 * i); flameAt(ctx, x + (j - 1) * 8 * k, y + (j === 1 ? 2 : 0), [15, 24, 13][j] * k * (0.25 + 0.75 * q) * g * (1 + 0.12 * Math.sin(NOW * 6 + j * 2)), rnd(sd, j), NOW, s.hostile ? 'drakon' : 'fire', q < 0.6 ? 0 : [0, 1, 2][j], (j === 2 ? -1 : 1) * (q < 0.6 ? 0.7 : 1)); }
    for (let i = 0; i < 3; i++) {
      const ph = (NOW * 0.9 + i / 3 + rnd(sd, i + 5)) % 1;
      ctx.globalAlpha = ga * e * (1 - ph);
      standAt(ctx, s.hostile ? 'ember_mag' : 'ember', 0, x + (rnd(sd, i + 9) - 0.5) * 20 * k + Math.sin(NOW * 3 + i) * 3, y, 1, 0, 10 * k + ph * 26 * k);
    }
    ctx.globalAlpha = ga;
  };
  FX.poison = function (ctx, x, y, s, p, sd) {
    const k = Math.min(2, num(s.r, 14) / 14), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    const bub = spr(s.hostile ? 'bub_mag' : 'bub_green', false, 0);
    for (let i = 0; i < 5; i++) {
      const ph = (NOW * 0.8 + i / 5 + rnd(sd, i)) % 1;
      ctx.globalAlpha = ga * fade * Math.sin(ph * PI);
      blit(ctx, bub, x + (rnd(sd, i + 3) - 0.5) * 22 * k + Math.sin(NOW * 4 + i) * 2, y - 2 * k - ph * 24 * k, (0.8 + ph * 0.7) * k);
    }
    // a drip
    const ph = (NOW * 1.3 + rnd(sd, 9)) % 1;
    ctx.globalAlpha = ga * fade * (1 - ph);
    ctx.fillStyle = s.hostile ? MAG : '#7CFF6B'; ctx.beginPath(); pE(ctx, x + 5 * k, y + 2 + ph * 10, 1.4, 2 + ph, 0); ctx.fill();
    ctx.globalAlpha = ga;
  };
  FX.lightning = function (ctx, x, y, s, p, sd) {
    const x2 = num(s.x2, x + 60), y2 = num(s.y2, y);
    const dx = x2 - x, dy = y2 - y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const n = clamp(Math.round(L / 14), 3, 14);
    const flick = (Math.floor(NOW * 30) + sd) & 3;
    const col = s.color || (s.hostile ? MAG : '#FFF27A');
    const ga = ctx.globalAlpha;
    const al = 1 - p * p * p, br = eIn2(clamp01((p - 0.4) / 0.6));   /* ANIM REPAIR (effects): it does not only fade: it leaves the hand first, then breaks into pieces that shrink towards where it struck */
    const th = clamp(num(s.thick, 1), 0.5, 3);   // FIX round: Chain Lightning passes thick 1.8 so the hops read on a phone
    const at = (i) => { const f = i / n, off = i > 0 && i < n ? (rnd(sd + flick, i) - 0.5) * Math.min(26 * th, L * 0.3) : 0; return [x + dx * f + nx * off, y + dy * f + ny * off]; };
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath();
      if (!(br > 0)) { ctx.moveTo(x, y); for (let i = 1; i <= n; i++) { const q = at(i); ctx.lineTo(q[0], q[1]); } }
      else for (let i = 0; i < n; i++) { const g = clamp01(br * 1.7 - 0.7 * (i + 0.6 * rnd(sd + 3, i)) / n); if (g >= 0.98) continue; const a = at(i), b = at(i + 1), v = g * 0.95; ctx.moveTo(lerp(a[0], b[0], v), lerp(a[1], b[1], v)); ctx.lineTo(b[0], b[1]); }
      ctx.globalAlpha = ga * al * (pass === 0 ? 0.35 : 1);
      ctx.strokeStyle = pass === 0 ? INK : (pass === 1 ? col : WHITE);
      ctx.lineWidth = (pass === 0 ? 6 : (pass === 1 ? 3.4 : 1.2)) * th * (1 - 0.35 * br);
      ctx.lineJoin = 'round'; ctx.stroke();
    }
    ctx.globalAlpha = ga;
    addGlow(ctx, col, x2, y2, 16 * th, 0.6 * al);
    spikes(ctx, x2, y2, 5, 3, 12, 0, sd + flick, WHITE, 1.4, al);
  };
  FX.shock = FX.lightning; FX.chain = FX.lightning; FX.zap = FX.lightning;
  FX.smoke = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, num(s.n, 4), s.color || '#5E5452', num(s.r, 18), 22, 0.8); };
  FX.dust = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, num(s.n, 4), s.color || '#E0B47E', num(s.r, 15), 10, 0.95); };
  FX.steam = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, 4, s.color || '#F6F4FC', num(s.r, 15), 26, 0.95); };
  FX.frost_puff = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, 3, '#CFEFFF', num(s.r, 12), 14, 0.8); parts(ctx, x, y, p, sd, withSpr(Q_SPARK, 'spk_white'), 0.6); };
  FX.venom_puff = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, 3, '#7CFF6B', num(s.r, 14), 12, 0.6); };
  FX.petrify = function (ctx, x, y, s, p, sd) {
    // stone creeping up: a grey crust ring, cracks and falling chips
    const R = num(s.r, 18), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    const h = R * 1.6 * Math.min(1, p * 4);
    ctx.globalAlpha = ga * 0.55 * fade; ctx.fillStyle = '#8E877C';
    ctx.beginPath(); ctx.moveTo(x - R, y); ctx.quadraticCurveTo(x - R * 1.1, y - h * 0.6, x - R * 0.6, y - h); ctx.lineTo(x + R * 0.6, y - h * 0.9); ctx.quadraticCurveTo(x + R * 1.1, y - h * 0.5, x + R, y); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = ga * fade; ctx.strokeStyle = '#4A453F'; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i < 4; i++) { const cx = x + (rnd(sd, i) - 0.5) * R * 1.4, cy = y - rnd(sd, i + 4) * h; ctx.moveTo(cx, cy); ctx.lineTo(cx + 4, cy + 5); ctx.lineTo(cx + 1, cy + 9); }
    ctx.strokeStyle = '#2A2622'; ctx.lineWidth = 1; ctx.stroke();
    ctx.globalAlpha = ga * fade;
    const st = spr('p_stone', false, 0);
    for (let i = 0; i < 3; i++) { const ph = (NOW * 0.9 + i / 3 + rnd(sd, i)) % 1; ctx.globalAlpha = ga * fade * (1 - ph); blit(ctx, st, x + (rnd(sd, i + 7) - 0.5) * R * 1.6, y - h * 0.6 + ph * h * 0.7, 0.6); }
    ctx.globalAlpha = ga;
  };
  FX.stone_feet = function (ctx, x, y, s, p, sd) {
    // the gorgon's gaze: the runner's feet turn to stone (blocks around the wheels / feet)
    const R = num(s.r, 22), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : Math.min(1, p * 6);
    ctx.globalAlpha = ga * fade;
    for (let i = 0; i < 5; i++) {
      const bx = x + (i - 2) * R * 0.42, bh = R * (0.35 + 0.25 * rnd(sd, i));
      form(ctx, (q) => { q.moveTo(bx - R * 0.24, y + 2); q.lineTo(bx - R * 0.2, y - bh); q.lineTo(bx + R * 0.18, y - bh - 2); q.lineTo(bx + R * 0.24, y + 2); q.closePath(); }, '#8E877C', '#4A453F', '#C8C0B4', 1.3, 1.6, 0.8);
    }
    ctx.globalAlpha = ga;
  };
  FX.shield = function (ctx, x, y, s, p, sd) {
    // a protective bubble (Aegis, Fleece Ward, Bronze Plating)
    const R = num(s.r, 30) * (p > 0.7 ? 1 - 0.45 * eOut((p - 0.7) / 0.3) : 1), col = s.color || '#FFD66B', ga = ctx.globalAlpha;   // ANIM P2, A4: at its end the bubble draws together
    const pul = 1 + 0.03 * Math.sin(NOW * 6), fade = p > 0.8 ? (1 - p) / 0.2 : Math.min(1, p * 8);
    ctx.globalAlpha = ga * 0.16 * fade; blit(ctx, blobS(col), x, y, R * pul);
    ringStroke(ctx, x, y, R * pul, 2.4, col, 0.85 * fade);
    ctx.globalAlpha = ga * fade * 0.9; ctx.strokeStyle = WHITE; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(x, y, R * pul - 3, PI * 1.05, PI * 1.45); ctx.stroke();
    // hex facets catch the light as they rotate
    ctx.globalAlpha = ga * fade * 0.4; ctx.strokeStyle = col; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + NOW * 0.5; ctx.moveTo(x + Math.cos(a) * R * 0.55, y + Math.sin(a) * R * 0.55); ctx.lineTo(x + Math.cos(a) * R * pul, y + Math.sin(a) * R * pul); }
    ctx.stroke();
    ctx.globalAlpha = ga;
  };
  FX.charm = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 14), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    const hs = spr('heart', false, 0);
    for (let i = 0; i < 3; i++) {
      const a = NOW * 3 + i * TAU / 3;
      ctx.globalAlpha = ga * fade * (0.75 + 0.25 * Math.sin(a));
      blit(ctx, hs, x + Math.cos(a) * R, y - R * 1.4 + Math.sin(a) * R * 0.35, 0.8 + 0.15 * Math.sin(a));
    }
    ctx.globalAlpha = ga;
  };
  FX.stun = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 12), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    const st = spr('stunstar', false, 0);
    for (let i = 0; i < 3; i++) {
      const a = NOW * 5 + i * TAU / 3;
      ctx.globalAlpha = ga * fade * (0.7 + 0.3 * Math.sin(a));
      blitR(ctx, st, x + Math.cos(a) * R, y - R * 1.2 + Math.sin(a) * R * 0.35, NOW * 4, 0.8, 0.8);
    }
    ctx.globalAlpha = ga;
  };
  FX.slow = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 14), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    ctx.globalAlpha = ga * fade * 0.8; ctx.strokeStyle = s.color || '#9CC8F0'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 2; i++) { const a = NOW * 2 + i * PI; ctx.moveTo(x + Math.cos(a) * R, y + 2 + Math.sin(a) * R * 0.3); ctx.ellipse(x, y + 2, R, R * 0.3, 0, a, a + 2.2); }
    ctx.stroke();
    ctx.globalAlpha = ga * fade; blit(ctx, spr('snail', false, 0), x + R * 0.9, y - R * 1.6 + Math.sin(NOW * 3) * 1.5, 0.9);
    ctx.globalAlpha = ga;
  };
  FX.frost = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 14), ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    const sh = spr('shard_ice', false, 0);
    for (let i = 0; i < 4; i++) {
      const a = -PI / 2 + (i - 1.5) * 0.6;
      ctx.globalAlpha = ga * fade;
      blitR(ctx, sh, x + Math.cos(a) * R * 0.8, y - 6 + Math.sin(a) * R * 0.5, a, 0.8, 0.8);
    }
    const ph = (NOW * 1.2 + rnd(sd, 1)) % 1;
    ctx.globalAlpha = ga * fade * (1 - ph); blit(ctx, spr('spk_white', false, 0), x + (rnd(sd, 2) - 0.5) * R, y - R - ph * 10, 0.7);
    ctx.globalAlpha = ga;
  };
  FX.mark = function (ctx, x, y, s, p, sd) {
    const k = num(s.r, 15) / 15, pul = 1 + 0.08 * Math.sin(NOW * 6), fade = p > 0.85 ? (1 - p) / 0.15 : Math.min(1, p * 8 + 0.2);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * fade;
    blitR(ctx, spr('reticle', false, 0), x, y, NOW * 1.4, k * pul, k * pul);
    ctx.globalAlpha = ga;
  };
  FX.nessus_mark = function (ctx, x, y, s, p, sd) {
    const fade = p > 0.85 ? (1 - p) / 0.15 : Math.min(1, p * 8 + 0.2), ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * fade * 0.4; blit(ctx, blobS('#7A3AB0'), x, y, 18);
    ctx.globalAlpha = ga * fade; blit(ctx, spr('mark_hand', false, 0), x, y + Math.sin(NOW * 3) * 1.2, 0.9);
    const ph = (NOW * 1.1 + rnd(sd, 0)) % 1;
    ctx.globalAlpha = ga * fade * (1 - ph); ctx.fillStyle = '#7CFF6B'; ctx.beginPath(); pE(ctx, x - 3, y + 10 + ph * 12, 1.2, 1.8, 0); ctx.fill();
    ctx.globalAlpha = ga;
  };
  FX.vulnerable = function (ctx, x, y, s, p, sd) {
    const fade = p > 0.85 ? (1 - p) / 0.15 : 1, ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * fade; blit(ctx, spr('shield_ic', false, 0), x, y - num(s.r, 14) * 1.5 + Math.sin(NOW * 4) * 1.5, 0.9);
    ctx.globalAlpha = ga;
  };
  FX.root = function (ctx, x, y, s, p, sd) {
    // snared: thread loops around the feet
    const R = num(s.r, 14), fade = p > 0.85 ? (1 - p) / 0.15 : 1, ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * fade; ctx.lineWidth = 1.8; ctx.strokeStyle = s.hostile ? MAG : '#D3242E';
    ctx.beginPath();
    for (let i = 0; i < 3; i++) { const yy = y - i * 3; ctx.moveTo(x + R, yy); ctx.ellipse(x, yy, R, R * 0.3, 0, 0, TAU); }
    ctx.stroke(); ctx.globalAlpha = ga;
  };
  // RESTYLE D4: whole-screen washes. In the third-person path (s.view set) core has translated and scaled the
  // context to the effect's ground point, so the canvas rect is found through the inverse transform instead of
  // VIEW; the road band becomes the lower part of the screen. Old path: the 960 x 540 world view.
  const SF = { x0: 0, y0: 0, W: 960, H: 540, rt: 300, rb: 510, sc: 1 };
  function scrFrame(ctx, s) {
    SF.x0 = 0; SF.y0 = 0; SF.W = viewW(); SF.H = viewH(); SF.rt = roadTop(); SF.rb = roadBottom(); SF.sc = 1;
    if (typeof s.view !== 'string' || !ctx || typeof ctx.getTransform !== 'function' || !ctx.canvas) return SF;
    try {
      const m = ctx.getTransform(), det = m.a * m.d - m.b * m.c;
      if (!det) return SF;
      const cw = ctx.canvas.width, ch = ctx.canvas.height;
      const ix = (X, Y) => ((X - m.e) * m.d - (Y - m.f) * m.c) / det, iy = (X, Y) => ((Y - m.f) * m.a - (X - m.e) * m.b) / det;
      const x0 = Math.min(ix(0, 0), ix(cw, ch)), x1 = Math.max(ix(0, 0), ix(cw, ch));
      const y0 = Math.min(iy(0, 0), iy(cw, ch)), y1 = Math.max(iy(0, 0), iy(cw, ch));
      SF.x0 = x0 - 20; SF.y0 = y0 - 20; SF.W = x1 - x0 + 40; SF.H = y1 - y0 + 40;
      SF.rt = SF.y0 + SF.H * 0.42; SF.rb = SF.y0 + SF.H; SF.sc = SF.W / 960;
    } catch (e) { /* keep the world view */ }
    return SF;
  }
  FX.betray_flash = function (ctx, x, y, s, p, sd) {
    // the betrayal: a hard white-gold flash with a dagger-glint streak
    const full = s.full === true || s.screen === true;
    const ga = ctx.globalAlpha;
    const a = p < 0.12 ? p / 0.12 : clamp01((1 - p) / 0.88);
    if (full && !s.reduced) {
      const F = scrFrame(ctx, s);
      ctx.globalAlpha = ga * a * 0.85; ctx.fillStyle = '#FFF6E0'; ctx.fillRect(F.x0 - 20, F.y0 - 20, F.W + 40, F.H + 40);
    }
    const R = num(s.r, 160);
    ctx.globalAlpha = ga * a; blit(ctx, blobS('#FFF0C0'), x, y, R * (0.5 + 0.5 * eOut(p)));
    // rays
    ctx.globalAlpha = ga * a * 0.8; ctx.fillStyle = WHITE;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const an = i * TAU / 10 + p * 0.6 + rnd(sd, i) * 0.2, w = 0.05 + 0.04 * rnd(sd, i + 3), L = R * (1.2 + 0.8 * rnd(sd, i + 7)) * (0.4 + 0.6 * eOut(p));
      ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an - w) * L, y + Math.sin(an - w) * L); ctx.lineTo(x + Math.cos(an + w) * L, y + Math.sin(an + w) * L); ctx.closePath();
    }
    ctx.fill();
    // the glint across the blade
    const gl = clamp01(p / 0.35);
    if (gl < 1) {
      const ang = num(s.angle, -0.5), L = R * 1.6;
      const cx = x + Math.cos(ang) * L * (gl - 0.5), cy = y + Math.sin(ang) * L * (gl - 0.5);
      ctx.globalAlpha = ga * (1 - gl); ctx.strokeStyle = WHITE; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - Math.cos(ang) * 26, cy - Math.sin(ang) * 26); ctx.lineTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26); ctx.stroke();
      blit(ctx, spr('spk_white', false, 0), cx, cy, 2.4);
    }
    ctx.globalAlpha = ga;
  };
  FX.thrall_break = function (ctx, x, y, s, p, sd) {
    // the teal thread snaps: links fly, a teal shock ring, a white flash
    const R = num(s.r, 70);
    flashDisc(ctx, x, y, R * 0.8 * (0.6 + p), 1 - p / 0.3, WHITE);
    ringStroke(ctx, x, y, R * eOut3(p), 5 * (1 - p) + 1, TEAL, 1 - p);
    ringStroke(ctx, x, y, R * 0.7 * eOut3(p), 2, WHITE, (1 - p) * 0.7);
    // the cut thread whips upward
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p); ctx.strokeStyle = TEAL; ctx.lineWidth = 2.4;
    const top = num(s.y2, y - 220);
    ctx.beginPath(); ctx.moveTo(x, y - 10 - p * 60);
    ctx.bezierCurveTo(x + 30 * Math.sin(p * 12), lerp(y, top, 0.3), x - 30 * Math.sin(p * 9), lerp(y, top, 0.6), x, top - p * 40);
    ctx.stroke(); ctx.globalAlpha = ga;
    parts(ctx, x, y - 10, p, sd, Q_CHAIN, R / 70);
    parts(ctx, x, y - 10, p, sd + 5, withSpr(Q_SPARK, 'spk_teal'), R / 50);
  };
  FX.thrall_reclaim = function (ctx, x, y, s, p, sd) {
    // a teal thread from the sky hooks the target (the Kindly Ones' reclaim, a thrall's link)
    const top = num(s.y2, -10), tx = num(s.x2, x), ga = ctx.globalAlpha;
    const reach = eOut(Math.min(1, p * 2.2));
    const ey = lerp(top, y, reach), ex = lerp(tx, x, reach);
    ctx.globalAlpha = ga * (p > 0.8 ? (1 - p) / 0.2 : 1);
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath(); ctx.moveTo(tx, top);
      const sw = Math.sin(NOW * 5) * 10;
      ctx.bezierCurveTo(tx + sw, lerp(top, ey, 0.33), ex - sw, lerp(top, ey, 0.66), ex, ey);
      ctx.strokeStyle = pass ? '#EFFFFB' : TEAL; ctx.lineWidth = pass ? 0.9 : 3; ctx.stroke();
    }
    blit(ctx, spr('spk_teal', false, 0), ex, ey, 1.4);
    ctx.globalAlpha = ga;
  };
  FX.teal_thread = FX.thrall_reclaim;
  FX.shade_rise = function (ctx, x, y, s, p, sd) {
    const ga = ctx.globalAlpha;
    puffs(ctx, x, y, p, sd, 3, '#4A4656', num(s.r, 18), 12, 0.6);
    ctx.globalAlpha = ga * Math.sin(p * PI);
    blitR(ctx, spr('wisp_grey', false, ((NOW * 7) | 0) & 1), x + Math.sin(p * 7) * 5, y - 10 - p * 60, -PI / 2, 1.2, 1.2);
    ctx.globalAlpha = ga;
  };
  FX.death = deathFx;
  FX.coin_burst = function (ctx, x, y, s, p, sd) {
    // a decorative spray of drachmae with one bounce (the real coins are pickups)
    const n = clamp(num(s.n, num(s.count, 6)) | 0, 1, 14), ga = ctx.globalAlpha, tt = p * 0.9;
    flashDisc(ctx, x, y, 16, (1 - p / 0.3) * 0.7, '#FFF3B0');
    ctx.globalAlpha = ga * (p < 0.75 ? 1 : (1 - p) / 0.25);
    for (let i = 0; i < n; i++) {
      const a = -PI / 6 - rnd(sd, i) * PI * 2 / 3, v = 120 + rnd(sd, i + 4) * 100;
      let px = x + Math.cos(a) * v * tt, py = y + Math.sin(a) * v * tt + 300 * tt * tt;
      const fl = y + 6 + rnd(sd, i + 8) * 10;
      if (py > fl) { const over = py - fl; py = fl - over * 0.4; px += 0; }
      blit(ctx, spr('coin', false, ((NOW * 12 + i) | 0) & 3), px, py, 1);
    }
    ctx.globalAlpha = ga;
    parts(ctx, x, y, p, sd + 2, withSpr(Q_SPARK, 'spk_gold'), 0.8);
  };
  FX.coin_fountain = FX.coin_burst;
  FX.collect = function (ctx, x, y, s, p, sd) {
    const col = s.color || '#FFD54A';
    ringStroke(ctx, x, y, 6 + 12 * eOut(p), 2 * (1 - p) + 0.5, col, 1 - p);
    spikes(ctx, x, y, 4, 3 + 6 * p, 8 + 10 * p, PI / 4, sd, WHITE, 1.4, 1 - p);
  };
  FX.collect_coin = function (ctx, x, y, s, p, sd) { FX.collect(ctx, x, y, s.color ? s : COL_GOLD, p, sd); };
  FX.collect_xp = function (ctx, x, y, s, p, sd) { FX.collect(ctx, x, y, s.color ? s : COL_BLUE, p, sd); };
  FX.collect_heal = function (ctx, x, y, s, p, sd) { FX.heal(ctx, x, y, s, p, sd); };
  FX.heal = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 18), ga = ctx.globalAlpha, pl = spr('plus', false, 0);
    ringStroke(ctx, x, y, R * eOut(p), 2, '#6BE36B', (1 - p) * 0.8);
    for (let i = 0; i < 4; i++) {
      const q = clamp01(p * 1.3 - i * 0.1);
      ctx.globalAlpha = ga * Math.sin(q * PI);
      blit(ctx, pl, x + (rnd(sd, i) - 0.5) * R * 1.6, y - q * 30, 0.8 + 0.3 * rnd(sd, i + 2));
    }
    ctx.globalAlpha = ga;
  };
  FX.chest_open = function (ctx, x, y, s, p, sd) {
    // the urn's lid pops: a gold light pillar and sparkles
    const ga = ctx.globalAlpha, a = p < 0.15 ? p / 0.15 : (1 - p) / 0.85;
    ctx.globalAlpha = ga * a * 0.5; ctx.fillStyle = '#FFE9A0';
    ctx.beginPath(); ctx.moveTo(x - 6, y - 24); ctx.lineTo(x + 6, y - 24); ctx.lineTo(x + 26, y - 150); ctx.lineTo(x - 26, y - 150); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = ga;
    flashDisc(ctx, x, y - 24, 30, a, '#FFF3C0');
    // the lid
    const tt = p * 0.8, lx = x + 40 * tt, ly = y - 26 - 160 * tt + 380 * tt * tt;
    ctx.globalAlpha = ga * (1 - p);
    ctx.save(); ctx.translate(lx, ly); ctx.rotate(tt * 8);
    form(ctx, (q) => { q.moveTo(-5.4, 0); q.quadraticCurveTo(0, -4.6, 5.4, 0); q.closePath(); }, '#FFD54A', '#B8860B', '#FFF3B0', 1.1, 1, 0.5);
    ctx.restore(); ctx.globalAlpha = ga;
    parts(ctx, x, y - 24, p, sd, withSpr(Q_SPARK, 'spk_gold'), 1.4);
  };
  FX.level_up = function (ctx, x, y, s, p, sd) {
    const ga = ctx.globalAlpha, a = p < 0.1 ? p / 0.1 : (1 - p) / 0.9;
    ctx.globalAlpha = ga * a * 0.45; ctx.fillStyle = '#9CCBFF';
    ctx.fillRect(x - 16, y - 220 * eOut(p), 32, 220 * eOut(p));
    ctx.globalAlpha = ga * a * 0.8; ctx.fillStyle = WHITE; ctx.fillRect(x - 4, y - 220 * eOut(p), 8, 220 * eOut(p));
    ctx.globalAlpha = ga;
    ringStroke(ctx, x, y, 50 * eOut(p), 3 * (1 - p) + 1, '#FFD54A', 1 - p);
    parts(ctx, x, y - 20, p, sd, withSpr(Q_SPARK, 'spk_blue'), 1.4);
  };
  // ECONOMY §1.2: a Fate Thread collected (0.35 s): a gold thread ring tightening 24 -> 6 u, 2 u stroke, 4 sparkle dots
  FX.fate_collect = function (ctx, x, y, s, p, sd) {
    const k = num(s.scale, 1), r = (24 - 18 * eOut(p)) * k, a = 1 - p * p;
    ringStroke(ctx, x, y, r, 4 * k, INK, a * 0.55);
    ringStroke(ctx, x, y, r, 2 * k, '#FFC83D', a);
    flashDisc(ctx, x, y, 10 * k, (1 - p / 0.3) * 0.7, '#FFE9A8');
    const sp = spr('spk_gold', false, 0), ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p);
    for (let i = 0; i < 4; i++) {
      const an = PI / 4 + i * PI / 2 + p * 1.6 + (rnd(sd, i) - 0.5) * 0.3, d = (6 + 18 * eOut(p)) * k;
      blit(ctx, sp, x + Math.cos(an) * d, y + Math.sin(an) * d, 0.8 * k);
    }
    ctx.globalAlpha = ga;
  };
  FX.collect_fate = FX.fate_collect; FX.collect_fate_thread = FX.fate_collect; FX.collect_fate_skein = FX.fate_collect;
  // ECONOMY §1.2: the boss skein appears (0.5 s): a gold ring 0 -> 60 u and 8 sparkle dots flying out
  FX.fate_skein_burst = function (ctx, x, y, s, p, sd) {
    const k = num(s.scale, 1), R = num(s.r, 60) * k;
    flashDisc(ctx, x, y, 26 * k * (0.6 + p), (1 - p / 0.3) * 0.9, '#FFF3C0');
    ringStroke(ctx, x, y, R * eOut3(p), 3.5 * (1 - p) + 1, '#FFC83D', 1 - p);
    ringStroke(ctx, x, y, R * 0.62 * eOut3(p), 1.6, '#FFE9A8', (1 - p) * 0.8);
    QB_FATE.v0 = 90 * k; QB_FATE.v1 = 60 * k;
    parts(ctx, x, y, p, sd, QB_FATE, 1);
  };
  const QB_FATE = { n: 8, spr: 'spk_gold', host: false, v0: 90, v1: 60, ang: 0, spread: TAU, grav: 0, dur: 0.5, k0: 0.8, k1: 0.5, spin: 6, fadeAt: 0.45 };
  // ECONOMY §7.1 (optional, for ui canvases): a training level gained. s.color = the track colour, s.r = size (40)
  FX.train_up = function (ctx, x, y, s, p, sd) {
    const col = typeof s.color === 'string' ? s.color : '#FFC83D', R = num(s.r, 40), ga = ctx.globalAlpha;
    flashDisc(ctx, x, y, R * 0.7 * (0.6 + p), (1 - p / 0.3) * 0.6, col);
    ringStroke(ctx, x, y, R * eOut3(p), 3 * (1 - p) + 1, col, 1 - p);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const q = clamp01(p * 1.5 - i * 0.18);
      if (q <= 0 || q >= 1) continue;
      const cy = y + R * 0.35 - q * R * 1.2, w = R * 0.32;
      ctx.globalAlpha = ga * Math.sin(q * PI);
      ctx.beginPath(); ctx.moveTo(x - w, cy + w * 0.6); ctx.lineTo(x, cy); ctx.lineTo(x + w, cy + w * 0.6);
      ctx.strokeStyle = INK; ctx.lineWidth = R * 0.16; ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = R * 0.09; ctx.stroke();
    }
    ctx.globalAlpha = ga;
    parts(ctx, x, y, p, sd, withSpr(Q_SPARK, 'spk_gold'), R / 40);
  };
  FX.hero_train = FX.train_up; FX.train_level = FX.train_up;
  // a track reaching level 10: gold flash, a double ring and a star popping in
  FX.train_max = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 40), ga = ctx.globalAlpha;
    FX.train_up(ctx, x, y, s.color ? s : COL_GOLD, p, sd);
    ringStroke(ctx, x, y, R * 1.3 * eOut3(p), 2, '#FFE9A8', (1 - p) * 0.9);
    const q = clamp01(p / 0.35), k = (R / 24) * (q < 1 ? eOut3(q) * 1.15 : 1.15 - 0.15 * clamp01((p - 0.35) / 0.3));
    ctx.globalAlpha = ga * (p < 0.7 ? 1 : (1 - p) / 0.3);
    blitR(ctx, spr('star_gold', false, 0), x, y, (1 - q) * 0.8, k, k);
    ctx.globalAlpha = ga;
  };
  FX.hero_max = FX.train_max;
  FX.revive = function (ctx, x, y, s, p, sd) {
    const ga = ctx.globalAlpha, a = p < 0.1 ? p / 0.1 : (1 - p) / 0.9;
    flashDisc(ctx, x, y - 20, 50 * (0.5 + p), a, '#FFF3C0');
    // a ring of laurel leaves closes in
    const lf = spr('leafp', false, 0), R = 60 * (1 - eOut(p) * 0.6);
    ctx.globalAlpha = ga * a;
    for (let i = 0; i < 12; i++) { const an = i * TAU / 12 + p * 2; blitR(ctx, lf, x + Math.cos(an) * R, y - 20 + Math.sin(an) * R * 0.8, an + PI / 2, 1.3, 1.3); }
    ctx.globalAlpha = ga;
    parts(ctx, x, y - 20, p, sd, withSpr(Q_SPARK, 'spk_gold'), 1.6);
  };
  FX.cheat_death = FX.revive;
  FX.phase_change = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 180);
    flashDisc(ctx, x, y, R * 0.6, (1 - p / 0.25) * 0.9, WHITE);
    ringStroke(ctx, x, y, R * eOut3(p), 8 * (1 - p) + 1, MAG, 1 - p);
    ringStroke(ctx, x, y, R * 0.75 * eOut3(p), 3, WHITE, (1 - p) * 0.8);
    parts(ctx, x, y, p, sd, withSpr(Q_SPARK, 'spk_mag'), R / 60);
  };
  FX.enrage = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 60);
    ringStroke(ctx, x, y, R * (0.8 + 0.3 * eOut(p)), 6 * (1 - p) + 1, '#FF3B3B', (1 - p) * 0.8);
    puffs(ctx, x, y - R * 0.6, p, sd, 4, '#B83A3A', R * 0.35, 30, 0.6);
  };
  FX.slam = function (ctx, x, y, s, p, sd) { A_impact(ctx, s, x, y, lens(num(s.r, 60)) * 0.8, p, sd, true); };   // ANIM P2: cracks, dust that rolls out, stones that hop
  FX.stomp = FX.slam; FX.crash_landing = FX.slam; FX.scuttle_stomp = FX.slam;   // (FX.impact and FX.quake are defined further down)
  FX.charge_dust = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, 4, '#C8945A', num(s.r, 20), 8, 0.8); parts(ctx, x, y, p, sd, Q_CLOD, 0.7); };
  FX.slash = function (ctx, x, y, s, p, sd) {
    // a crescent swoosh (sickle sweep, tail swipe, axes); hostile ones are magenta
    const R = num(s.r, 60), a = num(s.angle, 0), sp = sprU(s.spread, 2.2);
    const host = s.hostile !== false && s.friendly !== true;
    const col = s.color || (host ? MAG : '#FFF6D8');
    const a0 = a - sp / 2 + sp * eOut(p) * 0.3, a1 = a - sp / 2 + sp * eOut(Math.min(1, p * 1.8));
    if (a1 <= a0) return;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p);
    ctx.beginPath(); ctx.arc(x, y, R, a0, a1); ctx.arc(x, y, R * 0.72, a1 - 0.08, a0 + 0.1, true); ctx.closePath();
    ctx.fillStyle = host ? HAZ : '#FFE9A8'; ctx.globalAlpha = ga * (1 - p) * 0.55; ctx.fill();
    ctx.globalAlpha = ga * (1 - p); ctx.lineWidth = 3; ctx.strokeStyle = col;
    ctx.beginPath(); ctx.arc(x, y, R, a0, a1); ctx.stroke();
    ctx.lineWidth = 1.2; ctx.strokeStyle = WHITE; ctx.beginPath(); ctx.arc(x, y, R - 3, a0 + (a1 - a0) * 0.3, a1); ctx.stroke();
    ctx.globalAlpha = ga;
  };
  FX.sickle_sweep = FX.slash; FX.tail_swipe = FX.slash; FX.swipe = FX.slash; FX.sweep = FX.slash; FX.cleave = FX.slash;
  FX.bite = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 22), px = pxNow();
    if (R > 30) {   // a boss's: the round place that hurts, the snap in its middle, and the dust of it
      spotFilm(ctx, x, y + 10, s, R, p, sd); biteSnap(ctx, x, y - 16, 25, (sd % 3 - 1) * 0.35, p, sd, '#7CFFE0'); for (let i = 0; i < 5; i++) { const u = clamp01(p * 1.05 - 0.05); if (u > 0 && u < 1) puffLive(ctx, x + (i - 2) * 13 * (0.6 + p), y + 12 - 9 * p + (i === 2 ? 3 : 0), 10.5, i + (sd & 3), u, 'dust', px); } return;
    }
    biteSnap(ctx, x, y, clamp(R, 12, 30), num(s.angle, PI) + PI, p, sd, typeof s.color === 'string' ? s.color : MAG);
    if (p > 0.15) for (let i = 0; i < 2; i++) { const u = clamp01((p - 0.15) / 0.8 - i * 0.1); if (u > 0 && u < 1) puffLive(ctx, x + (i ? 11 : -10) * (0.7 + u), y + 10 - 9 * u, 7, i + sd, u, 'dust', px); }
  };
  FX.triple_bite = function (ctx, x, y, s, p, sd) {   // three heads, one after the other
    const a = num(s.angle, PI), r = clamp(num(s.r, 22), 12, 30);
    for (let i = 0; i < 3; i++) { const q = clamp01(p * 1.5 - i * 0.24), b = a + (i - 1) * 0.6; if (q <= 0 || q >= 1) continue; SCR_FX.r = r * 0.85; SCR_FX.angle = b; SCR_FX.hostile = s.hostile; FX.bite(ctx, x + Math.cos(b) * r * 0.75, y + Math.sin(b) * r * 0.75, SCR_FX, q, sd + i * 7); }
  };
  FX.blink = function (ctx, x, y, s, p, sd) {
    // a teal blur: afterimage streaks from (x2, y2) to (x, y)
    const x0 = num(s.x2, x - 60), y0 = num(s.y2, y), ga = ctx.globalAlpha;
    for (let i = 0; i < 4; i++) {
      const f = i / 4;
      ctx.globalAlpha = ga * (1 - p) * (0.25 + 0.2 * i);
      ctx.strokeStyle = TEAL; ctx.lineWidth = 6 - i;
      ctx.beginPath(); ctx.moveTo(lerp(x0, x, f), lerp(y0, y, f) - 20 + i * 8); ctx.lineTo(x, y - 20 + i * 8); ctx.stroke();
    }
    ctx.globalAlpha = ga;
    puffs(ctx, x0, y0 - 14, p, sd, 3, '#1E9A88', 16, 10, 0.6);
    parts(ctx, x, y - 14, p, sd, withSpr(Q_SPARK, 'spk_teal'), 0.8);
  };
  FX.teal_blur = FX.blink;
  FX.sprout = function (ctx, x, y, s, p, sd) {
    // a Sown Warrior bursts out of the ground: cracked earth, clods and a rising spear tip
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (p < 0.8 ? 1 : (1 - p) / 0.2);
    ctx.fillStyle = '#3A2818'; ctx.beginPath(); pE(ctx, x, y, 16 * Math.min(1, p * 4), 4 * Math.min(1, p * 4), 0); ctx.fill();
    ctx.strokeStyle = '#2A1C10'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const a = PI + i * PI / 4 + rnd(sd, i) * 0.4; ctx.moveTo(x + Math.cos(a) * 12, y + Math.sin(a) * 3); ctx.lineTo(x + Math.cos(a) * 22, y + Math.sin(a) * 6); }
    ctx.stroke();
    ctx.globalAlpha = ga;
    if (p > 0.15) parts(ctx, x, y - 2, (p - 0.15) / 0.85, sd, Q_CLOD, 0.8);
    if (p < 0.6) {
      const h = 30 * eOut(p / 0.6);
      ctx.save(); ctx.beginPath(); ctx.rect(x - 20, y - 60, 40, 60); ctx.clip();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 2, y + 2); ctx.lineTo(x + 2, y - h); ctx.stroke();
      ctx.strokeStyle = '#8A5A2E'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.save(); ctx.translate(x + 2, y - h); ctx.rotate(-PI / 2);
      form(ctx, (q) => { q.moveTo(-1, 0); q.quadraticCurveTo(2.2, -2.6, 6.4, 0); q.quadraticCurveTo(2.2, 2.6, -1, 0); q.closePath(); }, '#FFD54A', '#B8860B', '#FFF3B0', 0.9, 1, 0.4);
      ctx.restore(); ctx.restore();
    }
  };
  FX.confetti = function (ctx, x, y, s, p, sd) { FX_CONFETTI(ctx, x, y, p, sd, num(s.n, 16), num(s.r, 50)); flashDisc(ctx, x, y, 20, 1 - p / 0.3, WHITE); };
  FX.pig_pop = function (ctx, x, y, s, p, sd) {
    flashDisc(ctx, x, y, 24, 1 - p / 0.3, WHITE);
    puffs(ctx, x, y, p, sd, 4, s.golden ? '#FFD54A' : '#F4A6B8', 22, 12, 0.85);
    FX_CONFETTI(ctx, x, y, p, sd, 14, num(s.r, 50));
  };
  FX.pig = FX.pig_pop; FX.swine = FX.pig_pop;
  FX.swinefall = function (ctx, x, y, s, p, sd) {
    // the whole screen: pink poofs drift over the road
    const F = scrFrame(ctx, s), W = F.W, k = F.sc, ga = ctx.globalAlpha;
    const a = p < 0.15 ? p / 0.15 : (1 - p) / 0.85;
    ctx.globalAlpha = ga * a * 0.18; ctx.fillStyle = '#F4A6B8'; ctx.fillRect(F.x0, F.rt - 30 * k, W, F.rb - F.rt + 40 * k);
    ctx.globalAlpha = ga;
    for (let i = 0; i < 10; i++) {
      const px = F.x0 + (i + 0.5) * W / 10 + (rnd(sd, i) - 0.5) * 50 * k, py = lerp(F.rt, F.rb, rnd(sd, i + 3));
      puffs(ctx, px, py, clamp01(p * 1.6 - rnd(sd, i + 5) * 0.5), sd + i, 2, '#F4A6B8', 22 * k, 14 * k, 0.8);
    }
    FX_CONFETTI(ctx, num(x, W / 2), num(y, 300), p, sd, 18, 120);
  };
  FX.golden_rain = function (ctx, x, y, s, p, sd) {
    // drachmae glint down from the sky across the screen
    const F = scrFrame(ctx, s), W = F.W, k = F.sc, ga = ctx.globalAlpha, a = p < 0.1 ? p / 0.1 : (p > 0.85 ? (1 - p) / 0.15 : 1);
    ctx.globalAlpha = ga * a * 0.85;
    for (let i = 0; i < 14; i++) {
      const ph = (NOW * (0.5 + rnd(sd, i) * 0.3) + rnd(sd, i + 1)) % 1;
      blit(ctx, spr('coin', false, ((NOW * 10 + i) | 0) & 3), F.x0 + (i + 0.5) * W / 14 + Math.sin(NOW + i) * 10 * k, F.y0 - 10 * k + ph * (F.rb - F.y0 + 20 * k), 0.8 * k);
    }
    for (let i = 0; i < 10; i++) {
      const ph = (NOW * 0.9 + rnd(sd, i + 40)) % 1;
      ctx.globalAlpha = ga * a * Math.sin(ph * PI);
      blit(ctx, spr('spk_gold', false, 0), F.x0 + rnd(sd, i + 60) * W, F.y0 + ph * (F.rb - F.y0), 0.9 * k);
    }
    ctx.globalAlpha = ga;
  };
  FX.plague_storm = function (ctx, x, y, s, p, sd) {
    // purple-green rain and murk over the road (friendly: it harms the horde)
    const F = scrFrame(ctx, s), W = F.W, k = F.sc, ga = ctx.globalAlpha, a = p < 0.1 ? p / 0.1 : (p > 0.85 ? (1 - p) / 0.15 : 1);
    ctx.globalAlpha = ga * a * 0.16; ctx.fillStyle = '#5A3A78'; ctx.fillRect(F.x0, F.y0, W, F.H);
    ctx.globalAlpha = ga * a * 0.7; ctx.strokeStyle = '#9CFF8E'; ctx.lineWidth = 1.3 * k;
    ctx.beginPath();
    for (let i = 0; i < 36; i++) {
      const ph = (NOW * 1.8 + rnd(sd, i)) % 1, px = F.x0 + rnd(sd, i + 9) * W, py = F.y0 + ph * (F.rb - F.y0 + 30 * k) - 20 * k;
      ctx.moveTo(px, py); ctx.lineTo(px - 4 * k, py + 12 * k);
    }
    ctx.stroke(); ctx.globalAlpha = ga;
  };
  FX.hope = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 120), a = p < 0.2 ? p / 0.2 : (1 - p) / 0.8;
    addGlow(ctx, '#FFE9A0', x, y, R * (0.6 + 0.4 * eOut(p)), a * 0.7);
    ringStroke(ctx, x, y, R * eOut(p), 2.4, '#FFE9A0', a);
    parts(ctx, x, y, p, sd, withSpr(Q_SPARK, 'spk_gold'), R / 70);
  };
  FX.chaos = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 90), ga = ctx.globalAlpha, a = 1 - p;
    for (let i = 0; i < 6; i++) {
      const an = i * TAU / 6 + p * 5, d = R * eOut(p);
      ctx.globalAlpha = ga * a;
      blitR(ctx, spr('chaos', false, ((NOW * 10 + i) | 0) & 1), x + Math.cos(an) * d, y + Math.sin(an) * d, an + PI / 2, 1, 1);
    }
    ctx.globalAlpha = ga;
    ringStroke(ctx, x, y, R * eOut(p), 2, '#C8A0FF', a * 0.7);
  };
  FX.song_of_stillness = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 330);
    A_ring(ctx, x, y, R * eOut3(p), 1 - p, NOW, 2);
    const F = scrFrame(ctx, s), ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (p < 0.2 ? p / 0.2 : (1 - p) / 0.8) * 0.12; ctx.fillStyle = '#9CC8F0'; ctx.fillRect(F.x0, F.y0, F.W, F.H);
    ctx.globalAlpha = ga;
  };
  FX.poisoned_gift = FX.nessus_mark;
  FX.nemean_roar = function (ctx, x, y, s, p, sd) { A_ring(ctx, x, y, num(s.r, 350) * eOut3(p), 1 - p, NOW, 4); flashDisc(ctx, x, y, 60, (1 - p / 0.3) * 0.6, '#FFF3C0'); };
  FX.dash = function (ctx, x, y, s, p, sd) {
    // speed lines and a golden-green afterimage trail
    const a = num(s.angle, PI), L = num(s.r, 90), ga = ctx.globalAlpha;
    const c = Math.cos(a), sn = Math.sin(a);
    ctx.globalAlpha = ga * (1 - p); ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const off = (i - 2) * 9, l = L * (0.5 + 0.5 * rnd(sd, i)) * (1 - p * 0.5);
      const sx = x - sn * off, sy = y + c * off - 10;
      ctx.strokeStyle = i & 1 ? '#C8F59A' : '#FFE9A8'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(sx + c * 10, sy + sn * 10); ctx.lineTo(sx + c * (10 + l), sy + sn * (10 + l)); ctx.stroke();
    }
    ctx.globalAlpha = ga;
    puffs(ctx, x + c * 16, y, p, sd, 3, '#C8945A', 14, 6, 0.7);
  };
  FX.swift_foot = FX.dash;
  FX.amazon_charge = function (ctx, x, y, s, p, sd) {
    // spectral riders thunder across behind the chariot
    const ga = ctx.globalAlpha;
    for (let i = 0; i < 3; i++) {
      const px = x - 160 + p * 420 + i * 40, py = y - 40 + i * 40;
      ctx.globalAlpha = ga * Math.sin(p * PI) * 0.65;
      blit(ctx, spr('rider', false, ((NOW * 12 + i) | 0) & 3), px, py, 1);
    }
    ctx.globalAlpha = ga;
    puffs(ctx, x - 160 + p * 420, y + 40, p, sd, 4, '#C8945A', 22, 8, 0.6);
  };
  FX.wing_gust = function (ctx, x, y, s, p, sd) {
    const a = num(s.angle, PI), R = num(s.r, 120), ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p); ctx.strokeStyle = MAG; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const d = R * eOut(clamp01(p * 1.3 - i * 0.08)), off = (i - 1.5) * 16;
      const cx = x + Math.cos(a) * d - Math.sin(a) * off, cy = y + Math.sin(a) * d + Math.cos(a) * off;
      ctx.beginPath(); ctx.arc(cx, cy, 10, a - 1.2, a + 1.2); ctx.stroke();
    }
    ctx.globalAlpha = ga;
  };
  FX.erase = function (ctx, x, y, s, p, sd) {
    // an enemy shot turns into a glint (shots cleared by a phase change or a gold wisp)
    flashDisc(ctx, x, y, 10 * (1 + p), (1 - p) * 0.8, s.gold ? '#FFF3B0' : '#FFC0D8');
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p);
    blitR(ctx, spr(s.gold ? 'spk_gold' : 'spk_mag', false, 0), x, y, p * 3, 1 - p * 0.5, 1 - p * 0.5);
    ctx.globalAlpha = ga;
  };
  FX.shot_to_coin = function (ctx, x, y, s, p, sd) { SCR_FX.gold = true; FX.erase(ctx, x, y, SCR_FX, p, sd); SCR_FX.gold = false; };
  FX.mount_crumble = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 90);
    puffs(ctx, x, y - R * 0.4, p, sd, 8, '#8A8478', R * 0.7, R * 0.2, 0.85);
    parts(ctx, x, y - R * 0.5, p, sd + 2, Q_STONE, R / 50);
    puffs(ctx, x, y, p, sd + 5, 4, '#B89060', R * 0.5, 6, 0.7);
  };
  FX.flee = function (ctx, x, y, s, p, sd) { puffs(ctx, x, y, p, sd, 3, '#C8945A', num(s.r, 20), 6, 0.7); };
  FX.grave = function (ctx, x, y, s, p, sd) {
    // the dead claw up: a teal glow in a crack, clods flying
    const ga = ctx.globalAlpha, a = p < 0.2 ? p / 0.2 : (1 - p) / 0.8;
    ctx.globalAlpha = ga * a * 0.6; blit(ctx, blobS(TEAL), x, y, 18);
    ctx.globalAlpha = ga * a; ctx.fillStyle = '#1A1410'; ctx.beginPath(); pE(ctx, x, y, 14, 3.4, 0); ctx.fill();
    ctx.globalAlpha = ga;
    parts(ctx, x, y, p, sd, Q_CLOD, 0.8);
  };
  FX.spawn = FX.grave; FX.rise = FX.grave;
  FX.spawn_glow = function (ctx, x, y, s, p) { drawSpawnGlow(ctx, x, y, 1 - p * 0.5, NOW); };
  FX.warn = FX.spawn_glow;
  FX.reel = function (ctx, x, y, s, p, sd) {
    // Clew: red threads reel loot toward the runner
    SCR_FX.x2 = num(s.x2, x - 80); SCR_FX.y2 = num(s.y2, y);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p);
    threadSeg(ctx, x, y, SCR_FX.x2, SCR_FX.y2, NOW, false, sd & 7, 1);
    ctx.globalAlpha = ga;
  };
  FX.clew = FX.reel; FX.thread = FX.reel; FX.tether = FX.reel;
  FX.miss = function (ctx, x, y, s, p, sd) {
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p);
    ctx.strokeStyle = '#D8D4E0'; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 10, y - 4 - p * 10); ctx.lineTo(x + 10, y - 8 - p * 10); ctx.moveTo(x - 8, y + 2 - p * 10); ctx.lineTo(x + 12, y - 1 - p * 10); ctx.stroke();
    ctx.globalAlpha = ga;
  };
  FX.whiff = FX.miss;
  // hostile zones and rings drawn as effects (core may draw them here instead of as projectiles)
  FX.zone = function (ctx, x, y, s, p, sd) {
    const look = typeof s.look === 'string' ? s.look : (typeof s.style === 'string' ? s.style : 'cloud');
    const a = p < 0.08 ? p / 0.08 : (p > 0.85 ? (1 - p) / 0.15 : 1);
    const host = s.hostile !== false;
    if (look === 'puddle' || look === 'pool') { fxAge(s, p); A_pool(ctx, s, x, y, num(s.r, 60), 1, NOW + (sd % 13), host, (sd % 97) * 0.1); return; }   // ANIM P2, V3
    if (look === 'strip' || look === 'lane' || look === 'burning' || look === 'fire') { if (host) A_burnLane(ctx, s, x, y, num(s.w, num(s.width, 300)), num(s.h, num(s.height, 70)), 1, NOW, 0); else A_strip(ctx, x, y, num(s.w, num(s.width, 300)), num(s.h, num(s.height, 70)), a, NOW, 2, -1); return; }   // ANIM P2, F2
    if (look === 'loom' || look === 'snare') { A_strip(ctx, x, y, num(s.w, num(s.width, 190)), num(s.h, num(s.height, 40)), a, NOW, host ? 1 : 0, -1); return; }
    if (look === 'woe' || look === 'swarm') { A_swarm(ctx, x, y, num(s.r, 68), 6, a, NOW, host); return; }
    if (look === 'dirge' || look === 'cone') { warpOn(s); A_cone(ctx, x, y, num(s.angle, PI), sprU(s.spread, 0.45), num(s.len, num(s.r, 420)), a, NOW, host ? 2 : 0, -1); return; }
    if (look === 'fire_ring' || look === 'pyre') { A_pyre(ctx, x, y, num(s.r, 75), a, NOW, true); return; }
    fxAge(s, p); A_puffCloud(ctx, s, x, y, num(s.r, 80), 1, NOW + (sd % 13), host ? 2 : (look === 'burn' ? 1 : 0));   // ANIM P2, V3
  };
  FX.enemy_zone = FX.zone; FX.hazard = FX.zone; FX.hostile_zone = FX.zone; FX.venom_cloud = function (ctx, x, y, s, p, sd) { fxAge(s, p); A_puffCloud(ctx, s, x, y, num(s.r, 100), 1, NOW + (sd % 13), s.hostile ? 2 : 0); };   // ANIM P2, V3
  FX.note_ring = function (ctx, x, y, s, p, sd) { warpOn(s); A_noteRing(ctx, x, y, num(s.r, 60), s.gaps, p > 0.85 ? (1 - p) / 0.15 : 1, NOW); };
  FX.enemy_ring = FX.note_ring;
  FX.fire_jet = function (ctx, x, y, s, p, sd) { A_flamejet(ctx, x, y, num(s.angle, PI), num(s.len, num(s.r, 260)), sprU(s.spread, 0.28), NOW, p < 0.1 ? p / 0.1 : (p > 0.85 ? (1 - p) / 0.15 : 1)); };
  FX.dragon_fire = FX.fire_jet; FX.flame_jet = FX.fire_jet;
  FX.burn = FX.fire; FX.burning = FX.fire; FX.poisoned = FX.poison; FX.venom = FX.poison; FX.charmed = FX.charm;
  FX.stunned = FX.stun; FX.slowed = FX.slow; FX.freeze = FX.frost; FX.frozen = FX.frost; FX.chill = FX.frost;
  FX.marked = FX.mark; FX.hunters_mark = FX.mark; FX.stuck = FX.root; FX.snared = FX.root; FX.snare = FX.root; FX.rooted = FX.root;
  FX.stone = FX.petrify; FX.petrified = FX.petrify; FX.gaze = FX.stone_feet;
  FX.kill = deathFx; FX.enemy_death = deathFx; FX.pop = deathFx; FX.die = deathFx;
  FX.burst = FX.explosion; FX.blast = FX.explosion; FX.boom = FX.explosion; FX.splash = FX.explosion;
  // boss attacks with no projectile (mount-moving charges, summons, the hex): optional flourishes by attack id
  FX.gate_howl = function (ctx, x, y, s, p, sd) {
    // three howls: magenta sound rings rolling out from the heads, one after another
    const R = num(s.r, 90);
    for (let i = 0; i < 3; i++) { const q = clamp01(p * 1.6 - i * 0.3); if (q > 0 && q < 1) ringStroke(ctx, x, y, R * (0.2 + 0.8 * eOut(q)), 3.2 * (1 - q) + 0.6, MAG, 1 - q); }
  };
  FX.nessus_trample = FX.charge_dust; FX.boar_rush = FX.charge_dust; FX.thrall_dash = FX.charge_dust; FX.lion_pounce = FX.charge_dust;
  FX.warhorse_charge = FX.charge_dust; FX.horn_charge = FX.charge_dust; FX.double_charge = FX.charge_dust;
  FX.take_off = FX.wing_gust; FX.dead_pack = FX.grave; FX.swine_hex = FX.pig_pop;
  FX.damage = FX.hurt; FX.player_hit = FX.hurt; FX.runner_hit = FX.hurt; FX.hit_player = FX.hurt;
  FX.spark = FX.hit; FX.sparks = FX.hit; FX.parry = FX.block; FX.deflect = FX.block; FX.shield_hit = FX.block;
  FX.aegis = FX.shield; FX.barrier = FX.shield; FX.ward = FX.shield;
  FX.pickup = FX.collect; FX.coin = FX.collect_coin; FX.xp = FX.collect_xp;
  FX.levelup = FX.level_up; FX.level = FX.level_up;
  FX.flash = function (ctx, x, y, s, p) { flashDisc(ctx, x, y, num(s.r, 40), 1 - p, s.color || WHITE); };
  FX.ring = function (ctx, x, y, s, p) { ringStroke(ctx, x, y, num(s.r, 60) * eOut3(p), 3 * (1 - p) + 1, s.color || '#FFD66B', 1 - p); };
  FX.shockwave = function (ctx, x, y, s, p, sd) { if (s.tag && FLAT > 0 && ultGround(ctx, x, y, s, p, sd)) return; FX_BURST(ctx, x, y, num(s.r, 120), p, s.hostile ? 'hostile' : 'labours', sd, null); };
  FX.soul = function (ctx, x, y, s, p) { soul(ctx, x, y, p, 1); };
  const COL_GOLD = { color: '#FFD54A' }, COL_BLUE = { color: '#4DA3FF' };
  const SCR_FX = { r: 0, angle: 0, x2: 0, y2: 0, gold: false, hostile: false, look: '' };

  // weapon and ability ids drawn as effects: their area visual at progress p
  const SCR = { t: 0, r: 0, radius: 0, maxR: 0, life: 1, maxLife: 1, angle: 0, spread: undefined, len: undefined, range: undefined, w: undefined, h: undefined, width: undefined, height: undefined, x2: undefined, y2: undefined, points: undefined, targets: undefined, gaps: undefined, evolved: false, hostile: false, scale: 1, vx: 0, vy: 0, uid: 0, size: undefined, square: false, count: undefined,
    now: undefined, camZ: undefined, cssK: undefined, warp: undefined, roadX: undefined, wx: undefined, ry0: undefined, ry1: undefined, tilt: undefined, kind: undefined, fxAge: undefined, fxLeft: undefined };   // ANIM P2
  const GROW = new Set(['hoplon_bash', 'moly_bloom', 'lyre_pulse', 'lyre_of_the_gods', 'nemean_roar', 'song_of_stillness']);
  function pjAsEffect(h, sub, grow, id, ctx, x, y, s, p) {
    for (const k in SCR) if (k !== 't' && k !== 'life' && k !== 'maxLife' && k !== 'vx' && k !== 'vy' && k !== 'maxR') SCR[k] = s[k] !== undefined ? s[k] : (k === 'scale' ? 1 : (k === 'r' || k === 'radius' || k === 'angle' || k === 'uid' ? 0 : (k === 'evolved' || k === 'hostile' || k === 'square' ? false : undefined)));
    SCR.t = burstSub(sub) ? p : NOW; SCR.life = 1 - p; SCR.maxLife = 1; SCR.fxAge = p * num(s.life, 0.6); SCR.fxLeft = (1 - p) * num(s.life, 0.6);   // ANIM P2
    if (grow) {
      const R = num(s.r, num(s.radius, 0));
      if (R > 0) { SCR.r = R * eOut3(p); SCR.radius = SCR.r; SCR.maxR = R; }
      else { SCR.r = 0; SCR.radius = 0; SCR.maxR = 0; }
    } else { SCR.maxR = 0; if (!SCR.r) { SCR.r = 0; SCR.radius = 0; } }
    if (grow && !(SCR.r > 0)) {
      // no radius given: use the design radius
      const d = DEF_R[id] || 120;
      SCR.r = d * eOut3(p); SCR.radius = SCR.r; SCR.maxR = d;
    }
    h(ctx, x, y, SCR.angle, SCR, sub, SCR.hostile === true);
  }
  const DEF_R = { hoplon_bash: 95, moly_bloom: 120, lyre_pulse: 200, lyre_of_the_gods: 240, nemean_roar: 350, song_of_stillness: 330 };

  const FXR = new Map();
  function resolveFx(kind) {
    let r = FXR.get(kind);
    if (r !== undefined) return r;
    let f = FX[kind] || null, sub = '', pj = null, grow = false, pid = '';
    let base = kind;
    if (!f && base.indexOf('enemy_') === 0 && FX[base.slice(6)]) f = FX[base.slice(6)];
    if (!f && (base.indexOf('death_') === 0 || base.indexOf('die_') === 0 || base.indexOf('pop_') === 0)) { f = deathFx; sub = base.slice(base.indexOf('_') + 1); }
    if (!f && base.indexOf('hit_') === 0) { f = FX.hit; sub = base.slice(4); }
    if (!f && base.indexOf('collect_') === 0) { f = FX.collect; sub = base.slice(8); }
    if (!f) {
      // a weapon, ability or boss attack id (with or without a sub-kind)
      if (PJ[base]) { pj = PJ[base]; grow = GROW.has(base); pid = base; }
      else {
        let i = base.lastIndexOf('_');
        while (i > 0 && !f && !pj) {
          const b = base.slice(0, i), rest = base.slice(i + 1);
          if (FX[b]) { f = FX[b]; sub = rest; }
          else if (PJ[b]) { pj = PJ[b]; sub = rest; grow = GROW.has(b); pid = b; }
          i = base.lastIndexOf('_', i - 1);
        }
        if (!f && !pj) {
          const tail = base.slice(base.lastIndexOf('_') + 1);
          if (FX[tail]) f = FX[tail];
        }
      }
    }
    r = [f, sub, pj, grow, pid];
    if (FXR.size < 2000) FXR.set(kind, r);
    return r;
  }
  const SUBFX = { id: '' };
  function drawEffect(ctx, kind, x, y, s) {
    if (!ctx) return;
    if (!inited) initFx();
    setRes(ctx, s && s.view ? +s.px : 0);
    s = s || EMPTY; lensSet(s, ctx);   // ANIM P2, L1
    NOW = num(s.now, clock());   // ANIM P2: the game's own clock, so that a held picture stands still
    kind = typeof kind === 'string' ? kind : String(kind);
    const r = resolveFx(kind);
    let p;
    if (typeof s.t === 'number' && s.t === s.t) p = clamp01(s.t);
    else { const li = lifeInfo(s); p = li.p >= 0 ? li.p : 0.3; }
    x = +x || 0; y = +y || 0;
    ctx.save();
    if (typeof s.view === 'string' && num(s.alpha, 1) < 1 && s.alpha >= 0) ctx.globalAlpha *= s.alpha;
    FLAT = flatOf(s); WARP = FLAT > 0 && s.hostile !== true && typeof s.warp === 'function' ? s.warp : null;
    try {
      const sd = seedOf(s, x, y, strHash(kind) & 1023);
      if (r[0]) {
        if (r[0] === deathFx && r[1] && typeof s.id !== 'string' && typeof s.enemy !== 'string') {
          // death_<enemyId>: carry the id in a scratch state
          for (const k in SUBFX) if (k !== 'id') delete SUBFX[k];
          SUBFX.id = r[1]; SUBFX.elite = s.elite; SUBFX.scale = s.scale; SUBFX.r = s.r; SUBFX.material = s.material;
          deathFx(ctx, x, y, SUBFX, p, sd);
        } else r[0](ctx, x, y, s, p, sd);
      } else if (r[2]) pjAsEffect(r[2], r[1], r[3], r[4], ctx, x, y, s, p);
      else {
        // unknown: a small burst in the given colour
        FX_BURST(ctx, x, y, num(s.r, 24), p, s.hostile ? 'hostile' : 'def', sd, s.color || null);
      }
    } catch (e) { warnOnce('effect ' + kind, e); }
    FLAT = 0; WARP = null; LENS.k = 0;
    ctx.restore();
  }

  /* ANIM P2: ==== BEGIN ==== the lens rule, flames, the dragon's breath, the burning road, the flask and its shatter, clouds and pools, one mark per kind of blow,
   * the venom wave (ANIMATION.md L1, F1 to F3, V1 to V3, H1, H2). Drawing only: nothing here is read by the rules, no game random number is used. */
  PF.drakon = { a: '#FF2E88', b: '#FF8A2A', core: '#FFE0A0', ol: '#5A0F2A', glow: '#FF8A2A' };
  /* ---- L1: the lens rule. Set at the start of every drawProjectile / drawEffect from what core passes (s.z depth, s.cssK css px a unit) ---- */
  const LENS = { k: 0, z: 0, y0: 0, y1: 0, near: 1, L: 121, low: false, seen: -1e9 }, NEWS = { t: -1, n: 0 };
  function lensSet(s, ctx) {
    LENS.k = num(s.cssK, 0); LENS.z = num(s.camZ, 0); LENS.y0 = num(s.ry0, 0); LENS.y1 = num(s.ry1, 0);
    LENS.near = LENS.k > 0 && typeof s.camZ === 'number' ? clamp01((s.camZ - 120) / 50) : 1;
    if (typeof s.now === 'number' && s.now !== NEWS.t) { NEWS.t = s.now; NEWS.n = 0; }   // a new picture of the game
    const tn = perfNow(); if (tn - LENS.seen < 1000) return; LENS.seen = tn;
    const W = HAS_DOM && window.innerWidth > 0 ? window.innerWidth : 390, H = HAS_DOM && window.innerHeight > 0 ? window.innerHeight : 844;
    LENS.L = 0.31 * Math.min(W, 0.6 * H);
    if (ctx && ctx.canvas && HAS_DOM) LENS.low = +window.devicePixelRatio >= 1.5 && ctx.canvas.width < W * 1.2;   // a slow phone draws fewer pixels: half the flames, puffs and embers, never fewer drawings of one
  }
  /** How much of a thing at a place of the drawing is left near the camera: 1 far away, 0 from z 125 on. inRoad: is that place on the road? */
  function nearAt(x, y) { return LENS.k > 0 && LENS.z > 0 ? clamp01((LENS.z / (FLAT > 0 ? onRoad(x, y)[2] : 1) - 125) / 45) : LENS.near; }
  const inRoad = (y) => !(FLAT > 0 && LENS.y1 > LENS.y0) || (y >= LENS.y0 - 4 && y <= LENS.y1 + 4);
  /** The largest radius a decorative effect may have here, in the units of the drawing. */
  function lens(R) { return LENS.k > 0 ? Math.min(R, LENS.L / LENS.k) : R; }
  const animT = (s) => num(s.now, NOW || clock());
  const LIVE_SHOT = /^(centaur_blood|black_blood)/;   // shots with their own trail: no wedge behind them
  /** True road perspective for a mark that hurts the runner (drawProjectile and drawEffect leave it off for the older hostile drawings). */
  function warpOn(s) { if (FLAT > 0 && typeof s.warp === 'function') WARP = s.warp; }
  const roadLat = (s, y) => (s.ry1 > s.ry0 ? clamp(y, s.ry0, s.ry1) : y);   // a flat drawing never leaves the road
  // a ring too large to be a closed line: five uneven crescents, thick in the middle and thin at both ends, with an ink edge
  const WEDGE = [[0.05, 1.12], [1.34, 1.98], [2.2, 3.5], [3.72, 4.5], [4.74, 6.02]];
  function ringWedges(ctx, x, y, r, w, col, a, turn) {
    const ga = ctx.globalAlpha, u = 1 / (LENS.k > 0 ? LENS.k : 1.6), th0 = clamp(w * 1.7, 3 * u, 9 * u), rot = turn != null ? turn : r * LENS.k * 0.006, yl = FLAT > 0 && LENS.y1 > LENS.y0;
    if (!(FLAT > 0)) {   // in the air: seven small puffs that roll outwards and are gone when the ring would be
      const nm = puffSet(col), z = clamp(w * LENS.k * 0.9 + 3, 3.5, 11) * u; r = Math.min(r, LENS.L * u);
      for (let i = 0; i < 7; i++) { const b = i * TAU / 7 + rot * 0.6 + (rnd(17, i) - 0.5) * 0.5, d = r * (0.9 + 0.12 * rnd(19, i)); ctx.globalAlpha = ga * Math.min(1, a * 1.8); puffAt(ctx, nm, x + Math.cos(b) * d, y + Math.sin(b) * d, z * (0.7 + 0.5 * rnd(23, i)) * Math.min(1, 0.3 + a), Math.floor(NOW * 11) + i * 3); }
      ctx.globalAlpha = ga; return;
    }
    ctx.beginPath();
    for (const q of WEDGE) {
      const a0 = q[0] + rot, a1 = q[1] + rot, n = Math.max(4, Math.ceil((a1 - a0) / 0.16)), am = (a0 + a1) / 2, nf = FLAT > 0 ? nearAt(x + Math.cos(am) * r, y + Math.sin(am) * r) : 1, th = th0 * nf; if (nf < 0.2) continue;
      for (let i = 0; i <= n * 2; i++) { const j = i <= n ? i : n * 2 - i, a = lerp(a0, a1, j / n), rr = i <= n ? r : r - th * (1 + 1.7 * Math.abs(Math.cos(a))) * Math.sin(j / n * PI), X = x + Math.cos(a) * rr, Y0 = y + Math.sin(a) * rr, Y = yl ? clamp(Y0, LENS.y0, LENS.y1) : Y0, m = WARP ? onRoad(X, Y) : null; if (i) ctx.lineTo(m ? m[0] : X, m ? m[1] : Y); else ctx.moveTo(m ? m[0] : X, m ? m[1] : Y); }
      ctx.closePath();
    }
    ctx.globalAlpha = ga * a; ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 2.2 * u; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = ga;
  }
  // the player's large rings (A_ring's looks: 0 bronze shield, 1 flowers, 2 notes, 3 notes of the gods, 4 the lion's roar, 5 gold): a thin film, broken wedges, and what rides on them
  const BIGR = [['#E0A040', '#FFF0C0'], ['#6FD04A', '#EFFFE0'], ['#FFC83D', '#FFFFFF'], ['#FFF0A8', '#FFFFFF'], ['#F0B040', '#FFF3C0'], ['#F0B040', '#FFF3C0']];
  /** ANIM P2, L1: a shield struck on the road: what runs outwards is the dust it throws up, a row of rolling puffs behind a bright torn front; at its end the puffs shrink, they do not fade. */
  function shieldShock(ctx, x, y, R, al, T, front) {
    const ga = ctx.globalAlpha, u = 1 / LENS.k, n = clamp(Math.round(R * TAU / (26 * u)), 8, 14), live = Math.min(1, 0.35 + al), L = [];
    ringWedges(ctx, x, y, R * 1.03, 6 * u, front, Math.min(1, al * 1.8), T * 0.3);
    for (let i = 0; i < n; i++) L.push([(i + 0.5 * rnd(29, i)) * TAU / n, i]); L.sort((a, b) => Math.cos(b[0]) - Math.cos(a[0]));
    for (const q of L) {
      const i = q[1], d = R * (0.86 + 0.1 * rnd(31, i)), X = x + Math.cos(q[0]) * d, Y = y + Math.sin(q[0]) * d, nf = nearAt(X, Y); if (nf < 0.1 || !inRoad(Y)) continue;
      const r = (8 + 7 * rnd(37, i)) * u * live * (0.35 + 0.65 * nf); ctx.globalAlpha = ga * Math.min(1, al * 3); puffAt(ctx, i % 4 === 1 ? 'earth' : 'dust', X, Y, r, T * 12 + i * 3, r * 0.7);
    }
    ctx.globalAlpha = ga;
  }
  /** ANIM REPAIR (effects): the shield of Athena strikes the road. Rays of light and a wall of dust run out from her; at the edge of the blow (tl 0..1, the last 0.3 s) the rays are drawn after the
   * front, the front breaks, the dust climbs and thins out and the stones it has thrown come down. */
  function aegisWave(ctx, x, y, R, tl, sd) {
    const ga = ctx.globalAlpha, u = 1 / LENS.k, n = 11, P = (r, a) => { const X = x + Math.cos(a) * r, Y0 = y + Math.sin(a) * r, Y = LENS.y1 > LENS.y0 ? clamp(Y0, LENS.y0, LENS.y1) : Y0, q = onRoad(X, Y); return [q[0], q[1]]; }, e = eOut(tl);
    if (tl < 0.55) {
      const r1 = R * 0.93, r0 = r1 * lerp(0.3, 1, clamp01(tl / 0.5)); ctx.beginPath();
      for (let i = 0; i < n; i++) { const a = (i + 0.3 * rnd(41 + sd, i)) * TAU / n, w = 0.075 * (i & 1 ? 0.6 : 1), q = [P(r0 * (i & 1 ? 1.25 : 1), a), P(r1, a - w), P(r1 * 0.93, a), P(r1, a + w)]; if (r0 * 1.25 > r1) continue; ctx.moveTo(q[0][0], q[0][1]); for (let j = 1; j < 4; j++) ctx.lineTo(q[j][0], q[j][1]); ctx.closePath(); }
      ctx.lineJoin = 'round'; ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 1.8 * u; ctx.stroke(); ctx.fillStyle = '#FFE9A8'; ctx.fill();
    }
    if (tl < 0.6) ringWedges(ctx, x, y, R * (1 + 0.05 * e), 7 * u * (1 - tl / 0.6), '#FFC93D', 1, 0.6 + R * 0.002);
    const m = clamp(Math.round(R * TAU * LENS.k / 34), 7, 13), L = AEGL; L.length = 0; for (let i = 0; i < m; i++) L.push([(i + 0.5 * rnd(29 + sd, i)) * TAU / m, i]); L.sort((a, b) => Math.cos(b[0]) - Math.cos(a[0]));
    for (const q of L) {
      const i = q[1], d = R * (0.93 + 0.08 * rnd(31, i)) + 10 * e, X = x + Math.cos(q[0]) * d, Y = y + Math.sin(q[0]) * d, nf = nearAt(X, Y); if (nf < 0.1 || !inRoad(Y)) continue;
      const z = (8 + 7 * rnd(37, i)) * u * (0.35 + 0.65 * nf) * (1 + 0.35 * e), v = clamp01(0.12 + tl * (0.8 + 0.3 * rnd(43, i))), w = onRoad(X, Y); if (v < 1) blowPuff(ctx, w[0], w[1], w[2], i % 4 === 1 ? 'earth' : 'dust', z * (v < 0.4 ? 1 : 1 - 0.85 * (v - 0.4) / 0.6), i * 3 + (NOW * 12 | 0), z * 0.6 + 20 * e * (0.6 + 0.5 * rnd(47, i)));
    }
    const t = R / 600 + tl * 0.3; for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4 + rnd(51 + sd, i) * 0.6, tt = t - 0.03 * i, h = 175 * tt * (0.8 + 0.4 * rnd(53, i)) - 620 * tt * tt, d = Math.min(R * 0.9, 340 * tt * (0.6 + 0.6 * rnd(57, i))), Y = y + Math.sin(a) * d; if (tt <= 0 || h < 0 || !inRoad(Y)) continue; standAt(ctx, 'p_stone', 0, x + Math.cos(a) * d, Y, 0.75 + 0.4 * rnd(59, i), tt * (i & 1 ? 11 : -11), h); }
    ctx.globalAlpha = ga;
  }
  const AEGL = [];
  function bigRing(ctx, x, y, R, al, T, look) {
    if (look === 0 && FLAT > 0) { shieldShock(ctx, x, y, R, al, T, '#FFE9B0'); return; }
    const ga = ctx.globalAlpha, C = BIGR[look] || BIGR[0], u = 1 / LENS.k, n = clamp(Math.round(R / 17), 7, 14), rot = T * (look === 1 ? 0.5 : 0.8);
    if (FLAT > 0) { ctx.globalAlpha = ga * al * 0.12; ctx.beginPath(); const m = 30; for (let i = 0; i < m; i++) { const a = i * TAU / m, Y = y + Math.sin(a) * R * 0.98, q = onRoad(x + Math.cos(a) * R * 0.98, LENS.y1 > LENS.y0 ? clamp(Y, LENS.y0, LENS.y1) : Y); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.fillStyle = C[0]; ctx.fill(); ctx.globalAlpha = ga; }
    ringWedges(ctx, x, y, R, 5 * u, C[0], al, rot * 0.3); if (FLAT > 0) ringWedges(ctx, x, y, R * 0.9, 2 * u, C[1], al * 0.9, 1.9 + rot * 0.3);
    const L = []; for (let i = 0; i < n; i++) L.push([i * TAU / n + rot, i]); L.sort((a, b) => Math.cos(b[0]) - Math.cos(a[0]));
    for (const q of L) {
      const i = q[1], X = x + Math.cos(q[0]) * R, Y = y + Math.sin(q[0]) * R, nf = nearAt(X, Y); if (nf <= 0.05 || !inRoad(Y)) continue; ctx.globalAlpha = ga * al * nf;
      if (look >= 4) flameAt(ctx, X, Y, (look === 4 ? 24 : 15) * (0.8 + 0.4 * rnd(3, i)) * (0.35 + 0.65 * Math.min(1, al * 1.6)) * (0.4 + 0.6 * nf), rnd(5, i), T, 'gold', look === 4 ? 1 + (i & 1) : 0, i & 1 ? 1 : -1);   // the tufts of a mane
      else if (look === 0) { const b = Math.sin(T * 9 + i * 1.7); standAt(ctx, 'spk_gold', 0, X, Y, 1.1 + 0.35 * b, 0, 7 + 3 * b); }
      else { const b = Math.sin(T * 6 + i) * 2; standAt(ctx, look === 1 ? 'flower' : 'note', 0, X, Y, Math.min(look === 1 ? 1.5 : 1.25, 34 * u / 12), look === 1 ? 0 : 0.12 * b, 8 + b); }
    }
    ctx.globalAlpha = ga;
  }
  /* A wave that runs out over the road and hurts where it stands: a row of standing crests over exactly the ring's own arcs, each rising, leaning and falling out of step. Not one
   * closed line; but the crests overlap at their feet, so nothing looks like a gap that is none. C: dark, body, light. arcs: [[from, to], ...] */
  const FULLT = [[0, TAU]];
  function crestRow(ctx, x, y, R, arcs, H, T, C, al) {
    const ga = ctx.globalAlpha, u = 1 / LENS.k, L = [], hb = Math.min(H, 58 / LENS.k), bw = Math.min(9, R * 0.3);
    for (const q of arcs) { const n = Math.max(2, Math.round((q[1] - q[0]) * R / 25)), d = (q[1] - q[0]) / n; for (let i = 0; i < n; i++) { const m = q[0] + (i + 0.5) * d, X = x + Math.cos(m) * R, Y = y + Math.sin(m) * R; if (!inRoad(Y)) continue; const nf = nearAt(X, Y); if (nf < 0.12) continue; L.push([m, d, nf, i + 1, i === 0 && q[1] - q[0] < 6, i === n - 1 && q[1] - q[0] < 6]); } }
    if (!L.length) return;
    const pt = (r, a) => { const Y = y + Math.sin(a) * r, q = onRoad(x + Math.cos(a) * r, LENS.y1 > LENS.y0 ? clamp(Y, LENS.y0, LENS.y1) : Y); return [q[0], q[1], q[2]]; }, up = (q, h) => [q[0] + h * q[2] / FLAT, q[1]];
    // its wet, burning foot on the road
    ctx.beginPath(); for (const q of L) { const e = 0.52, a = pt(R + bw * 0.5, q[0] - q[1] * e), b = pt(R + bw * 0.5, q[0] + q[1] * e), c = pt(R - bw * 1.6, q[0] + q[1] * e), d = pt(R - bw * (1.6 + 0.8 * Math.sin(T * 7 + q[3] * 2)), q[0]), f = pt(R - bw * 1.6, q[0] - q[1] * e); ctx.moveTo(a[0], a[1]); for (const z of [b, c, d, f]) ctx.lineTo(z[0], z[1]); ctx.closePath(); }
    ctx.globalAlpha = ga * al * 0.42; ctx.fillStyle = C[1]; ctx.fill();
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // each crest is a small breaker: a long back, a tip that curls over and falls, foam on its lip. They roll outwards from where the blow fell.
    const G4 = L.map((q) => {
      const v = T * 6.5 + q[3] * 2.3, w = 0.5 + 0.5 * Math.sin(v), c = 0.5 + 0.5 * Math.sin(v - 1.5), sn = Math.sin(q[0]), d = Math.abs(sn) < 0.12 ? (q[3] & 1 ? 1 : -1) : sn > 0 ? 1 : -1, h = hb * (0.5 + 0.5 * w) * (0.35 + 0.65 * q[2]) * (0.85 + 0.3 * rnd(17, q[3]));
      const at = (f, g) => up(pt(R, q[0] + d * q[1] * f), h * g), l0 = (d > 0 ? q[4] : q[5]) ? -0.5 : -0.62, l1 = (d > 0 ? q[5] : q[4]) ? 0.5 : 0.62;
      return { far: Math.cos(q[0]) > 0, a: at(l0, 0), c1: at(-0.3, 0.05), c2: at(-0.2, 0.92), t: at(0.03, 1), o: at(0.24 + 0.1 * c, 1.02 - 0.12 * c), k: at(0.3 + 0.16 * c, 0.72 - 0.3 * c), u: at(0.2, 0.72 - 0.1 * c), n: at(0.1, 0.4), v: at(0.14, 0.08), b: at(l1, 0), f: pt(R - bw * 0.45, q[0]), l: at(-0.16, 0.62), w, c, d1: at(0.5 + 0.14 * c, 0.9 - 0.5 * c), s: q[3] };
    });
    for (const far of [true, false]) {
      const Q = G4.filter((g) => g.far === far); if (!Q.length) continue;
      ctx.beginPath(); for (const g of Q) { ctx.moveTo(g.a[0], g.a[1]); ctx.bezierCurveTo(g.c1[0], g.c1[1], g.c2[0], g.c2[1], g.t[0], g.t[1]); ctx.quadraticCurveTo(g.o[0], g.o[1], g.k[0], g.k[1]); ctx.quadraticCurveTo(g.u[0], g.u[1], g.n[0], g.n[1]); ctx.quadraticCurveTo(g.v[0], g.v[1], g.b[0], g.b[1]); ctx.quadraticCurveTo(g.f[0], g.f[1], g.a[0], g.a[1]); ctx.closePath(); }
      ctx.globalAlpha = ga * al; ctx.strokeStyle = INK; ctx.lineWidth = 3.6 * u; ctx.stroke(); ctx.fillStyle = C[1]; ctx.fill();
      // the shaded hollow under the lip
      ctx.beginPath(); for (const g of Q) { ctx.moveTo(g.k[0], g.k[1]); ctx.quadraticCurveTo(g.u[0], g.u[1], g.n[0], g.n[1]); ctx.quadraticCurveTo(g.v[0], g.v[1], g.b[0], g.b[1]); ctx.quadraticCurveTo((g.n[0] + g.b[0]) / 2, (g.n[1] * 2 + g.a[1]) / 3, g.l[0], g.l[1]); ctx.quadraticCurveTo(g.t[0], g.t[1], g.k[0], g.k[1]); ctx.closePath(); }
      ctx.fillStyle = C[0]; ctx.fill();
      // foam along the lip, and one drop thrown ahead of it
      ctx.beginPath(); for (const g of Q) { ctx.moveTo((g.c2[0] + g.l[0]) / 2, (g.c2[1] + g.l[1]) / 2); ctx.quadraticCurveTo(g.c2[0], g.c2[1], g.t[0], g.t[1]); ctx.quadraticCurveTo(g.o[0], g.o[1], g.k[0], g.k[1]); if (g.w > 0.35) { ctx.moveTo(g.d1[0], g.d1[1]); ctx.lineTo(g.d1[0] + 0.01, g.d1[1]); } }
      ctx.strokeStyle = C[2]; ctx.lineWidth = 3.2 * u; ctx.stroke();
    }
    ctx.globalAlpha = ga;
  }
  /** The edge of a large cone: short strokes along both sides and three at its front, never a closed line. */
  function coneEdge(ctx, x, y, len, ang, h, col, lw) {
    const w = LENS.k > 0 ? clamp(lw * LENS.k, 1.2, 4) / LENS.k : lw; ctx.beginPath();
    for (const e of [-1, 1]) for (let i = 0; i < 5; i++) { const a = ang + e * h, d0 = len * (0.12 + 0.18 * i + (e > 0 ? 0.05 : 0)), d1 = d0 + len * 0.085; if (nearAt(x + Math.cos(a) * d1, y + Math.sin(a) * d1) < 0.2) continue; let q = onRoad(x + Math.cos(a) * d0, y + Math.sin(a) * d0); ctx.moveTo(q[0], q[1]); q = onRoad(x + Math.cos(a) * d1, y + Math.sin(a) * d1); ctx.lineTo(q[0], q[1]); }
    for (let i = 0; i < 3; i++) { const a = ang + (i - 1) * h * 0.66; if (nearAt(x + Math.cos(a) * len, y + Math.sin(a) * len) >= 0.2) arcP(ctx, x, y, len, a - h * 0.15, a + h * 0.15); }
    ctx.lineCap = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
  }
  /* The pictures of this block are kept in sets of 1, 2 and 4 (5.5, 8) device pixels a unit and each is taken from the set that fits the size it is drawn at, not the
   * size of the drawing round it: never blown up by more than a tenth (rule A6). At most two new ones a picture of the game: until then its neighbour stands in. */
  const SETS = [0, 2, 5, 6, 7];
  function sprAt(name, px, frame) {
    let i = 0; const top = name.charCodeAt(0) === 102 ? 2 : 4; while (i < top && RES_B[SETS[i]] * 1.1 < px) i++;   // 'f': flames are never kept larger than 4
    const b = SETS[i], e = SPR[name], L = e && e[b] ? e[b][0] : null;
    if (NEWS.n >= 2 && !(L && L[frame])) {   // a neighbour: the same drawing of another set (so it keeps moving), else another drawing of this one
      if (e) for (let j = SETS.length - 1; j >= 0; j--) { const c = SETS[j], q = e[c] && e[c][0][frame]; if (q && q.c) return q; }
      if (L) for (let j = 1; j < 8; j++) { const q = L[(frame + j) % 8]; if (q && q.c) return q; }
    }
    if (!(L && L[frame])) NEWS.n++;
    const r0 = RES, i0 = RESI; RES = RES_B[b]; RESI = b; resUsed[b] = perfNow();
    const s = spr(name, false, frame); RES = r0; RESI = i0; return s;
  }
  /* Flames and puffs are drawn once and kept. warmFx is called once a picture by core's drawGround and prepares what this fight and these weapons will need, two pictures at a
   * time, so that the first fire does not stand still while its drawings are made; it also keeps them while the fight lasts (sizes nobody draws for 5 s are thrown away). */
  const FLAMES = (p) => FLN[p], WARM = { q: [], boss: null, nw: -1, lo: false, on: false, b: [] };
  const WARM_B = { medea: () => [...FLAMES('drakon'), 'fb_drakon', 'pf_smoke', 'pf_dust'], deianira: () => ['pf_haze', 'pf_dust'] };
  const WARM_W = { robe_of_nessus: () => ['pf_venom'], centaur_blood: () => ['pf_venom'], plague_volley: () => ['pf_venom'], serpent_spit: () => ['pf_venom'], pyre_of_oeta: () => FLAMES('fire') };
  function warmFx(boss, weapons, dpr, now) {
    if (!inited) return;
    const id = boss || '', nw = weapons ? weapons.length : 0, lo = !(dpr >= 1.4);
    if (id !== WARM.boss || nw !== WARM.nw || lo !== WARM.lo) {
      WARM.boss = id; WARM.nw = nw; WARM.lo = lo; WARM.b = lo ? [0, 2] : [2, 5]; WARM.q = [];
      const N = new Set(); if (id) for (const n of (WARM_B[id] || (() => ['pf_dust']))()) N.add(n);
      for (let i = 0; i < nw; i++) { const f = weapons[i] && WARM_W[weapons[i].id]; if (f) for (const n of f()) N.add(n); }
      for (const b of WARM.b) for (const n of N) for (let f = 0; f < 8; f++) WARM.q.push([n, b, f]);
      WARM.on = N.size > 0;
    }
    if (!WARM.on) return;
    const t = perfNow(); for (const b of WARM.b) resUsed[b] = t;
    if (now !== NEWS.t) { NEWS.t = now; NEWS.n = 0; }
    while (WARM.q.length && NEWS.n < 2) { const [n, b, f] = WARM.q.shift(), e = SPR[n]; if (e && e[b] && e[b][0][f]) continue; NEWS.n++; const r0 = RES, i0 = RESI; RES = RES_B[b]; RESI = b; spr(n, false, f); RES = r0; RESI = i0; }
  }
  /** For the tests: the pixels all effect pictures hold now, and how many of them are flames and puffs, by size. */
  function fxStats() {
    const o = { px: 0, flame: 0, puff: 0, n: 0, by: {}, rot: rotPx };
    for (const k in SPR) { const e = SPR[k]; if (e) for (let b = 0; b < NB; b++) if (e[b]) for (const L of e[b]) for (const s of L) if (s && s.c) { const p = s.c.width * s.c.height, c = /^f(l\d|b)_/.test(k) ? 'flame' : /^pf_/.test(k) ? 'puff' : ''; o.px += p; o.n++; if (c) { o[c] += p; const q = k + '@' + RES_B[b]; o.by[q] = (o.by[q] || 0) + 1; } } }
    return o;
  }
  /** The device pixels a unit of the drawing under way has. */
  const pxNow = () => (resSc > 0 ? resSc : RES);
  /** stand() with a picture of the right size. */
  function standAt(ctx, name, frame, x, y, k, rot, lift) { stand(ctx, sprAt(name, pxNow() * k * (FLAT > 0 ? onRoad(x, y)[2] : 1), frame), x, y, k, rot || 0, lift || 0); }

  /* ---- F3: real flames. Three shapes of 8 frames: a low lick, a tall tongue, a double tongue. (0, 0) is the root, up is minus y ---- */
  // tongues: [x, half width, height, phase]
  const FLAME = [
    { w: 24, h: 21, H: 15, T: [[-6, 4.6, 9, 0], [0.4, 5.4, 14, 2.3], [6.4, 4.2, 8, 4.4]] },
    { w: 22, h: 38, H: 28, T: [[-0.6, 7.2, 28, 0], [5.6, 3.4, 10.5, 3.1]] },
    { w: 28, h: 33, H: 23, T: [[-4.8, 5.8, 23, 0], [5.2, 5.2, 16, Math.PI * 0.9]] }
  ];
  function flamePath(q, F, f, k, kh) {
    const ph = f / 8 * TAU, n = F.T.length, xl = F.T[0][0] - F.T[0][1], xr = F.T[n - 1][0] + F.T[n - 1][1];
    q.moveTo(xl * k, -1.5); let px = xl * k, py = -1.5;
    for (let i = 0; i < n; i++) {
      const T = F.T[i], x = T[0] * k, w = T[1] * k, h = T[2] * kh * (1 + 0.2 * Math.sin(ph + T[3])), am = 0.2 * T[2] * k;
      // the wave runs up the flame: the middle leans first, the tip a third of a turn later, and curls over
      const m = am * 0.55 * Math.sin(ph + T[3] - 0.4), t = am * 1.25 * Math.sin(ph + T[3] - 1.9), tx = x + t, ty = -h;
      q.bezierCurveTo(px - w * (i ? 0.1 : 0.42), py - h * 0.26, x - w * 0.62 + m, -h * 0.56, tx, ty);
      const nx = i < n - 1 ? (T[0] + T[1] * 0.75 + F.T[i + 1][0] - F.T[i + 1][1] * 0.75) / 2 * k : xr * k, ny = i < n - 1 ? -Math.min(T[2], F.T[i + 1][2]) * kh * (0.42 + 0.16 * Math.sin(ph + T[3] + 1)) : -1.5;
      q.bezierCurveTo(x + w * 0.18 + m * 1.2, -h * 0.72, x + w * (i < n - 1 ? 0.75 : 1.36), -h * 0.36, nx, ny); px = nx; py = ny;
    }
    q.bezierCurveTo(xr * k * 0.9, 3.4 * k, xl * k * 0.9, 3.4 * k, xl * k, -1.5); q.closePath();
  }
  function E_flame8(shape) {
    const F = FLAME[shape];
    return function (g, P, f) {
      const dr = f >= 5 ? f - 5 : -1, T0f = F.T[F.T.length === 3 ? 1 : 0], ph = f / 8 * TAU;
      g.beginPath(); flamePath(g, F, f, 1, 1);
      if (dr >= 0) { const x = T0f[0] + 0.25 * T0f[2] * Math.sin(ph + T0f[3] - 2.2), y = -T0f[2] * (1.12 + 0.13 * dr), r = 2.3 - 0.5 * dr; g.moveTo(x, y - r * 1.9); g.quadraticCurveTo(x + r * 1.5, y + r, x, y + r); g.quadraticCurveTo(x - r * 1.5, y + r, x, y - r * 1.9); }   // the tip has torn off
      g.lineJoin = 'round'; g.strokeStyle = P.ol || inkCol; g.lineWidth = 3; g.stroke(); g.fillStyle = P.a; g.fill();
      g.beginPath(); flamePath(g, F, (f + 0.4) % 8, 0.76, 0.76); g.fillStyle = P.b; g.fill();
      g.beginPath(); flamePath(g, F, (f + 0.9) % 8, 0.46, 0.46); g.fillStyle = P.core; g.fill();
      // its foot melts into what it burns on: with a round foot and ink under it a flame reads as a drop that hangs in the air
      const q = g.createLinearGradient(0, -3.4, 0, 2.6); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = q; g.fillRect(-20, -3.4, 40, 10); g.globalCompositeOperation = 'source-over';
    };
  }
  /** A bush of fire: four flames of four sizes side by side in one picture (shape 3 of flameAt, the Drakon's fire only), so that a burning field costs a third of the drawings. */
  function E_bush8(g, P, f) { const put = (i, x, k, o) => { g.save(); g.translate(x, 0); g.scale(k, Math.abs(k)); E_flame8(i)(g, P, (f + o) % 8); g.restore(); }; put(0, -17, 0.95, 5); put(2, 17.5, -0.66, 6); put(2, -7.5, 0.84, 3); put(1, 5, 1, 0); }
  const FLN = {}; for (const pal of ['fire', 'drakon', 'gold', 'mag', 'teal', 'green']) FLN[pal] = [0, 1, 2].map((i) => 'fl' + i + '_' + pal);
  /** One flame, h units high, standing at x, y. Inside a drawing that lies on the road it stands up from it. */
  function flameAt(ctx, x, y, h, seed, T, pal, shape, kw, rot, px) {
    const k = h / (shape === 3 ? 28 : FLAME[shape].H); if (!(k > 0.03)) return;
    const w = FLAT > 0 ? onRoad(x, y)[2] : 1, sp = sprAt(shape === 3 ? 'fb_drakon' : (FLN[pal] || FLN.fire)[shape], (px || pxNow()) * k * w * Math.max(1, Math.abs(kw || 1)), Math.floor(Math.abs(T) * 12 + Math.abs(seed) * 8) % 8);
    if (!sp || !sp.c) return;
    ctx.save();
    if (FLAT > 0) { const q = onRoad(x, y), kk = k * q[2]; ctx.translate(q[0], q[1]); ctx.rotate(PI / 2); ctx.scale(kk * (kw || 1), kk / FLAT); if (rot) ctx.rotate(rot); else unskew(ctx); }
    else { ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(k * (kw || 1), k); }
    ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore();
  }
  /** Two quarter turns leave a skew of 1e-17, and any skew at all takes the slow way of drawing a picture (see stand). */
  function unskew(ctx) { if (!ctx.getTransform) return; const m = ctx.getTransform(); if (m && (m.b !== 0 || m.c !== 0) && Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6) ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f); }
  // inked puff of smoke or gas: two shapes of 4 frames; (0, 0) the middle, about 10 units in radius
  const PUFL = [[[-6.6, 2.2, 3.9], [-3.8, -2.4, 4.8], [2.2, -4, 5.3], [6.7, 1.2, 4.3], [0, 2.6, 5]], [[-6.2, 1.8, 4.6], [-1.6, -3.8, 5], [4.4, -2.2, 4.6], [7, 2.8, 3.3], [1, 2.8, 4.8]]];
  function E_puff8(g, P, f) {
    const w = (f & 3) / 4 * TAU, L = PUFL[f >> 2].map((q, i) => [q[0] + 0.5 * Math.cos(w + i * 1.7), q[1] + 0.5 * Math.sin(w + i * 1.7), q[2] * (1 + 0.09 * Math.sin(w + i * 2.3))]);
    const disc = (dx, dy, k, e) => { g.beginPath(); for (const q of L) { g.moveTo(q[0] * k + dx + q[2] * k + e, q[1] * k + dy); g.arc(q[0] * k + dx, q[1] * k + dy, q[2] * k + e, 0, TAU); } };
    disc(0, 0, 1, 1.25); g.fillStyle = P.ink; g.fill(); disc(0, 0, 1, 0); g.fillStyle = P.d; g.fill(); disc(-0.7, -1.3, 0.86, 0); g.fillStyle = P.m; g.fill();
    g.lineCap = 'round'; g.strokeStyle = P.l; g.lineWidth = 1.5; g.beginPath(); for (const i of [1, 2]) { const q = L[i], r = q[2] * 0.62; g.moveTo(q[0] + Math.cos(3.5) * r, q[1] + Math.sin(3.5) * r); g.arc(q[0], q[1], r, 3.5, 4.75); } g.stroke();
    const c = L[4], b = w * 0.5; g.strokeStyle = P.ink; g.lineWidth = 1.05; g.beginPath(); for (let i = 0; i <= 14; i++) { const a = b + i * 0.42, r = 4 - i * 0.24, X = c[0] + 0.6 + Math.cos(a) * r, Y = c[1] - 1.6 + Math.sin(a) * r * 0.9; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke();
  }
  // a wisp of poison gas: a rolling head and a tail that trails off and wags; 4 frames, and 4 mirrored
  function E_gas8(g, P, f) {
    const w = (f & 3) / 4 * TAU, b = (i, k) => k * Math.sin(w + i * 1.9); if (f >> 2) g.scale(-1, 1);
    const shape = (e) => { g.beginPath(); g.moveTo(-10.4 - e, 1.4); g.bezierCurveTo(-12 - e + b(0, 0.6), -4 - e, -7 - e * 0.5, -8 - e + b(1, 0.6), -3.4, -6.4 - e); g.bezierCurveTo(-1.6, -10.4 - e + b(2, 0.5), 5.4 + e * 0.6, -10 - e, 6 + e * 0.8, -4.6 - e * 0.6 + b(3, 0.4));
      g.bezierCurveTo(9 + e, -3.6 - e, 11 + e + b(4, 0.6), -5 - e, 12.4 + e + b(5, 0.5), -7.4 - e + b(4, 1)); g.bezierCurveTo(13.4 + e, 0 + e * 0.5, 9.4 + e * 0.6, 5.6 + e, 3 + b(1, 0.5), 5.8 + e); g.bezierCurveTo(-0.6, 8.2 + e + b(3, 0.4), -9.6 - e, 8.4 + e, -10.4 - e, 1.4); g.closePath(); };
    shape(1.1); g.fillStyle = P.ink; g.fill(); shape(0); g.fillStyle = P.d; g.fill(); g.save(); shape(0); g.clip(); g.translate(-0.8, -2.2); shape(-0.4); g.fillStyle = P.m; g.fill(); g.restore();
    g.lineCap = 'round'; g.strokeStyle = P.l; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-8.4, -1.4); g.quadraticCurveTo(-7.6, -5, -4.4, -5); g.stroke();
    g.strokeStyle = P.d; g.lineWidth = 1.5; g.beginPath(); for (let i = 0; i <= 15; i++) { const a = -w * 0.25 + 0.5 - i * 0.42, r = 4.6 - i * 0.27, X = -1.2 + Math.cos(a) * r * 1.15, Y = 0.4 + Math.sin(a) * r * 0.9; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke();
  }
  // the thirteen puff sets by the colour that stands for each (puffSet looks up the nearest)
  const PUFC13 = { venom: '#7CFF6B', blaze: '#FF9A40', smoke: '#7A6A86', haze: '#C83A80', dust: '#E0C9A0', earth: '#C8945A', ash: '#8A8478', soot: '#5A4A46', pink: '#F4A6B8', gold: '#FFD54A', ice: '#DDF0FF', sea: '#1E9A88', blood: '#A03A3A' };
  function defineAnimSprites() {
    def('w_shade_v', 52, 62, 26, 25, 12, E_shade, { m: '#8A62DC', d: '#5E3DA8', l: '#D8C8FF' }, { noHalo: true }); def('w_shade_t', 52, 62, 26, 25, 12, E_shade, { m: '#6FD6CC', d: '#3A9AA0', l: '#E8FFFA' }, { noHalo: true });
    def('w_boarshield', 48, 48, 24, 24, 1, (g) => { if (G.ART && G.ART.lordShieldAt) G.ART.lordShieldAt(g, 0, 0, 20); }, null, { noHalo: true });   // ANIM REPAIR: one shield of the wall
    for (const pal in FLN) for (let i = 0; i < 3; i++) { const F = FLAME[i]; def(FLN[pal][i], F.w + 4, F.h + 8, F.w / 2 + 2, F.h + 3, 8, E_flame8(i), PF[pal], { noHalo: true }); }
    def('fb_drakon', 56, 44.5, 29, 41, 8, E_bush8, PF.drakon, { noHalo: true });
    const pf = (n, m, d, l, ink) => def('pf_' + n, 28, 26, 14, 13, 8, E_puff8, { m, d, l, ink }, { noHalo: true });
    def('pf_venom', 28, 22, 14, 11, 8, E_gas8, { m: '#C9F77E', d: '#8FD24E', l: '#F6FFDC', ink: '#3F7A34' }, { noHalo: true }); pf('blaze', '#FFA24A', '#D8601E', '#FFE6B0', '#5A1F10'); pf('smoke', '#8A7C92', '#645670', '#C2B6C8', '#2C2034'); pf('haze', '#D8468E', '#8A1F58', '#FFB0D0', '#4A0F2E'); pf('dust', '#E2D2B2', '#B8A27E', '#FBF4E0', '#5E4A34');
    pf('earth', '#D2A06C', '#A0703F', '#F0CFA0', '#4A2C14'); pf('ash', '#A59F92', '#7A7468', '#D6D2C6', '#38332C'); pf('soot', '#6A5C58', '#483C3C', '#9A8A84', '#1E1618'); pf('pink', '#F8B8C8', '#D67E98', '#FFE8EE', '#6A2A40'); pf('gold', '#FFDC68', '#DC9C24', '#FFF6C8', '#6A430A'); pf('ice', '#EAF6FF', '#A8CCE6', '#FFFFFF', '#3A5A7A'); pf('sea', '#4FC2B0', '#1E8A7A', '#C8F8EC', '#0B3B35'); pf('blood', '#C04A48', '#7A2426', '#F0A090', '#30090E');
  }
  /** A colour made darker (k < 1) or lighter. */
  function shadeOf(c, k) { const v = parseInt(c.slice(1), 16), q = [v >> 16, (v >> 8) & 255, v & 255].map((e) => Math.round(k <= 1 ? e * k : e + (255 - e) * Math.min(1, k - 1))); return '#' + ((1 << 24) | (q[0] << 16) | (q[1] << 8) | q[2]).toString(16).slice(1); }
  /** A puff of radius r (units) that stands up; f picks its drawing. */
  function puffAt(ctx, col, x, y, r, f, lift) { standAt(ctx, 'pf_' + col, ((Math.floor(f) % 8) + 8) % 8, x, y, r / 10, 0, lift || 0); }

  /** One puff over its life u: it swells, rolls (the drawing changes with u) and is torn smaller at the end; it never just fades. col: a name of the pf_ set or a colour. */
  const PUFN = { gas: 'venom', fire: 'blaze', mag: 'haze' };
  /** The puff set for a name or a colour: the nearest of the thirteen. */
  function puffSet(col) {
    if (PUFC13[col]) return col;
    let n = PUFN[col]; if (n) return n;
    const v = /^#[0-9a-f]{6}$/i.test(col) ? parseInt(col.slice(1), 16) : 0xC9BFD6; let best = 1e9;
    for (const k in PUFC13) { const w = parseInt(PUFC13[k].slice(1), 16), a = (v >> 16) - (w >> 16), b = ((v >> 8) & 255) - ((w >> 8) & 255), c = (v & 255) - (w & 255), d = a * a + b * b + c * c; if (d < best) { best = d; n = k; } }
    return (PUFN[col] = n);
  }
  function puffLive(ctx, x, y, r, seed, u, col, px) {
    const n = puffSet(col), k = r / 10 * (0.55 + 0.45 * eOut(Math.min(1, u * 3))) * (u < 0.6 ? 1 : 1 - 0.75 * (u - 0.6) / 0.4), f = (Math.floor(u * 9 + Math.abs(seed) * 8)) % 8, sp = sprAt('pf_' + n, px * k, f); if (!sp || !sp.c || k < 0.04) return;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (u > 0.8 ? (1 - u) / 0.2 : 1); ctx.drawImage(sp.c, x - sp.ax * k, y - sp.ay * k, sp.w * k, sp.h * k); ctx.globalAlpha = ga;
  }
  /* ---- F1: the breath: one mouth, one stream. Screen space, css px. o = {mx, my, kM: the mouth and its scale; a, b: [sx, sy, k], the left and right end of the line
   * across which it strikes the road; age (s since it left the mouth), lead (s it needs to get there), cut (s since he shut his jaw, or -1), vx: how fast the foot
   * moves across (css px a second), L, R: [x0, y0, x1, y1, slope on from there] or null: the left and the right border of what hurts, on the road from far to near: no fire leaves it, neither the
   * stream nor a flame at its foot nor the tip of one; loose: the border holds only near the road (a stream across the lane, not along it);
   * wild 0..1: how much it billows and winds; t, reduced, px} ---- */
  const BR = { mx: 0, my: 0, dx: 0, dy: 0, nx: 1, ny: 0, r0: 0, wx: 0, wy: 0, hw: 0, vx: 0, T: 0, L: null, R: null, loose: false, wild: 0, f0: 0, fe: 1 }, BRQ = [0, 0], FF = [0, 0, 0];
  const limX = (L, y) => (y > L[3] ? L[2] + L[4] * (y - L[3]) : L[0] + (L[2] - L[0]) * (y - L[1]) / (L[3] - L[1])), isLim = (L) => !!L && L[3] - L[1] > 1;
  /** A point of the stream: f 0 at the mouth, 1 where it strikes, more = it runs on over the road; v -1 the left edge, 1 the right edge. */
  function brAt(f, v, out) {
    const B = BR, g = Math.pow(clamp01(f), 1.08), q = Math.min(1, f), lag = -B.vx * 0.075 * 4 * q * (1 - q) + (Math.sin(B.T * 8 - q * 5) * 0.05 + Math.sin(B.T * 10.5 - q * 7.5) * 0.12 * B.wild) * B.hw * q * (1 - q) * 4;   // what left the mouth earlier is still on its way to where he looked then
    v *= B.f0 > 0 ? 0.5 + 0.5 * Math.sin(clamp01((f - B.f0) / 0.4) * PI / 2) : f < 0.09 ? 0.6 + 0.4 * Math.sin(f / 0.09 * PI / 2) : 1;   // round at the lips; torn off, it narrows to its tail
    let x = B.mx + B.dx * q + lag + lerp(B.nx * B.r0, B.wx, g) * v, y = B.my + B.dy * q + lerp(B.ny * B.r0, B.wy, g) * v;
    if (f > 1) y += (f - 1) * B.hw * Math.sqrt(Math.max(0.12, 1 - v * v * 0.8));
    // the safe ground stays free: from the air down to the road the stream is led inside the borders
    for (let i = 0; i < 2; i++) {
      const L = i ? B.R : B.L; if (!isLim(L)) continue;
      const u = B.loose ? (q - 0.5) / 0.4 : (y - L[1]) / (L[3] - L[1]) / 0.4, s = 1 - clamp01(u), xl = limX(L, y) - (i ? 1 : -1) * (5 - 70 * s * s);
      if (u > -0.5) x = i ? Math.min(x, xl) : Math.max(x, xl);
    }
    out[0] = x; out[1] = y; return out;
  }
  function closedCurve(ctx, L) {
    const n = L.length; ctx.moveTo((L[0] + L[n - 2]) / 2, (L[1] + L[n - 1]) / 2);
    for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; ctx.quadraticCurveTo(L[i], L[i + 1], (L[i] + L[j]) / 2, (L[i + 1] + L[j + 1]) / 2); }
    ctx.closePath();
  }
  const BRL = [];
  /** The whole stream, k of its width, up to f = fe: lumps run down both sides, and the front ends in m licking lobes, lob long. Once the jaw is shut its tail is torn into three. */
  function brBody(ctx, k, fe, lump, m, lob, ph) {
    const L = BRL, B = BR, n = LENS.low ? 7 : 11, T = B.T; L.length = 0;   // (a slow phone: fewer corners in every outline; each one costs there and its canvas is too coarse to show them)
    const lm = (f, p) => k * (1 + lump * Math.pow(f, 0.6) * (Math.sin(f * 13 - T * 27 + p) + 0.45 * Math.sin(f * 23 - T * 39 + p * 2.1)));
    for (let i = 0; i <= n; i++) { const f = lerp(B.f0, fe, i / n); brAt(f, -Math.min(1.04, lm(f, ph)), BRQ); L.push(BRQ[0], BRQ[1]); }
    for (let j = 1; j < m * 2; j++) { const v = lerp(-k, k, j / (m * 2)), e = (j & 1 ? lob * (0.72 + 0.28 * Math.sin(T * 17 + j * 2.4 + ph)) : lob * 0.16) * (fe < 0.95 ? 1.2 - v * v : 1); brAt(fe + e, v, BRQ); L.push(BRQ[0], BRQ[1]); }
    for (let i = n; i >= 0; i--) { const f = lerp(B.f0, fe, i / n); brAt(f, Math.min(1.04, lm(f, ph + 2.4)), BRQ); L.push(BRQ[0], BRQ[1]); }
    if (B.f0 > 0) for (let j = 1; j < 6; j++) { const e = (fe - B.f0) * (j & 1 ? 0.03 + 0.3 * Math.abs(Math.sin(T * 13 + j * 1.9 + ph)) : -0.34); brAt(Math.max(0, B.f0 - e * (j & 1 ? 0.6 : 1)), lerp(k, -k, j / 6), BRQ); L.push(BRQ[0], BRQ[1]); }
    ctx.beginPath(); closedCurve(ctx, L);
  }
  /** One tongue inside the stream, from fa to fb at v, w wide: it winds and its tip is a point. */
  function brTongue(ctx, v, fa, fb, w, ph) {
    const L = BRL, T = BR.T, n = LENS.low ? 4 : 7, c = (f) => v * (0.35 + 0.65 * Math.min(1, f * 1.6)) + 0.1 * f * Math.sin(f * 9 - T * 15 + ph), h = (u, p) => w * (u < 0.12 ? 0.55 + u * 3.75 : 1) * Math.pow(1 - u, 0.55) * (1 + 0.22 * Math.sin(u * 11 - T * 24 + p)); L.length = 0;
    for (let i = 0; i <= n; i++) { const u = i / n, f = lerp(fa, fb, u); brAt(f, c(f) - h(u, ph), BRQ); L.push(BRQ[0], BRQ[1]); }
    for (let i = n - 1; i >= 0; i--) { const u = i / n, f = lerp(fa, fb, u); brAt(f, c(f) + h(u, ph + 2), BRQ); L.push(BRQ[0], BRQ[1]); }
    closedCurve(ctx, L);
  }
  /** Fits a flame h high at x, y between the borders: root, sides and tip. w: half its width for each unit of height. Writes FF = [x, h, lean]. */
  function fitFlame(x, y, h, w, lean, slack) {
    const B = BR, l = isLim(B.L), r = isLim(B.R), lo = l ? limX(B.L, y) + 3 - slack : -1e9, hi = r ? limX(B.R, y) - 3 + slack : 1e9;
    if (l && r && hi - lo < 2 * w * h) h = Math.max(4, (hi - lo) / (2 * w));
    const e = w * h; x = clamp(x, Math.min(lo + e, (lo + hi) / 2), Math.max(hi - e, (lo + hi) / 2));
    const y1 = y - h; let a = Math.sin(lean);
    if (l) a = Math.max(a, Math.min(0.9, (limX(B.L, y1) + 3 - slack + 0.3 * h - x) / h));
    if (r) a = Math.min(a, Math.max(-0.9, (limX(B.R, y1) - 3 + slack - 0.3 * h - x) / h));
    FF[0] = x; FF[1] = h; FF[2] = Math.asin(clamp(a, -0.95, 0.95));
  }
  const FLW = [0.95, 0.42, 0.68, 0.95];   // half the width of the three flames and of the bush for each unit of height
  function drawBreath(ctx, o) {
    if (!inited) initFx();
    const T = num(o.t, 0), f1 = clamp01(num(o.age, 1) / Math.max(0.02, num(o.lead, 0.12))), f0 = o.cut >= 0 ? clamp01(o.cut / 0.16) : 0, B = BR, A0 = o.a, A1 = o.b;
    if (f0 >= 0.9 || f1 <= 0.02) return;
    const cx = (A0[0] + A1[0]) / 2, cy = (A0[1] + A1[1]) / 2, w0 = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]) / 2 || 1, hw = Math.min(LENS.L * 0.86, w0), kF = (A0[2] + A1[2]) / 2, dpr = num(o.px, 1.5);
    B.mx = o.mx; B.my = o.my; B.dx = cx - o.mx; B.dy = cy - o.my; const len = Math.hypot(B.dx, B.dy) || 1; B.nx = B.dy / len; B.ny = -B.dx / len; if (B.nx < 0) { B.nx = -B.nx; B.ny = -B.ny; }
    const wild = num(o.wild, 0); B.r0 = Math.min((9.6 + 3 * wild) * o.kM, hw * (0.6 - 0.04 * wild)); B.hw = hw; B.wx = (A1[0] - A0[0]) / 2 * hw / w0; B.wy = (A1[1] - A0[1]) / 2 * hw / w0; B.vx = clamp(num(o.vx, 0), -500, 500); B.T = T; B.L = o.L || null; B.R = o.R || null; B.loose = !!o.loose; B.wild = wild; B.f0 = f0; B.fe = f1;
    const land = f1 >= 1, hit = land ? clamp01((num(o.age, 1) - num(o.lead, 0.12)) / 0.07) * (1 - 0.75 * f0) : 0, ink = '#5A0F2A', q = BRQ;
    // flames that stand up along the line where it strikes, leaning away from the middle, never over ground that is safe
    const foot = (n, dy, hk, ph) => {
      if (LENS.low) { n = 2; hk *= 1.08; }
      for (let i = 0; i < n; i++) {
        const v0 = n > 1 ? i / (n - 1) * 2 - 1 : 0, roll = 0.05 * Math.sin(T * 9 + i * 2.3 + ph), v = clamp(v0 * 0.93 + roll, -0.97, 0.97), sh = 3, h = Math.min(58, hw * (0.62 + 0.3 * Math.sin(T * 15 + i * 2.1 + ph)) + 14 * kF) * (1 - 0.22 * v0 * v0) * hk * hit * (1 + 0.3 * wild); if (h < 4) continue;
        brAt(1, v, q); const y = q[1] + dy * hw * Math.sqrt(Math.max(0, 1 - v * v)) + 2; fitFlame(q[0], y, h, FLW[sh] * 1.1, v0 * 0.5, 0);
        flameAt(ctx, FF[0], y, FF[1], i * 0.31 + ph, T, 'drakon', sh, v0 < 0 ? -1.1 : 1.1, FF[2]);
      }
    };
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; setRes(null, dpr); if (typeof o.t === 'number' && o.t !== NEWS.t) { NEWS.t = o.t; NEWS.n = 0; }
    if (hit > 0) { if (!o.reduced) addGlow(ctx, '#FF8A2A', cx, cy, 40 + hw * 0.5, 0.26 * (1 - f0)); foot(3, -0.16, 1.05, 0); }
    // a stream that comes at us from the air drags burning smoke behind it: it billows out of both sides, rises and is left behind
    if (wild > 0.9 && f0 < 0.45 && !o.reduced) for (let i = 0; i < 9; i++) {
      const c = T * 1.7 + i / 9, n = Math.floor(c), u = c - n, f = 0.16 + 0.38 * rnd(n + i * 7, 31), sd1 = (i & 1) ? 1 : -1; if (f > f1 - 0.1 || f < f0) continue;
      brAt(f, sd1 * 0.6, q); const r = Math.min(30, hw * (0.3 + 0.36 * Math.sin(Math.min(1, u * 1.25) * PI))) * (1 - 2 * f0); if (r < 2 || u > 0.94) continue;
      puffAt(ctx, u < 0.62 ? 'blaze' : 'smoke', q[0] + sd1 * hw * (0.25 + 0.55 * u), q[1] - hw * 0.9 * u, r * (1 - 0.35 * u * u), (T * 7 | 0) + i, 0);
    }
    // licks that peel off both sides and run down with it: each swells out of the edge, bends away from the stream and is gone before it lands
    const lw = clamp(2.6 * o.kM, 3, 6), licks = (e1) => {
      ctx.beginPath();
      for (let i = 0; i < (LENS.low ? 7 : 10); i++) {
        const c = T * 2.3 + i / (LENS.low ? 7 : 10), n = Math.floor(c), u = c - n, f = 0.1 + 0.78 * u, s1 = i % 2 ? 1 : -1, df = 0.05 + 0.035 * rnd(n + i, 5), held = isLim(s1 > 0 ? B.R : B.L); if (f < f0 + 0.05 || f + df * 2 > f1) continue;
        const e = Math.sin(u * PI) * (0.3 + 0.34 * rnd(n * 3 + i, 6)) * (held ? 1 - 0.75 * f : 1) * (1 + 0.35 * wild) * e1; if (e < 0.04) continue;
        brAt(f, s1 * 0.8, q); const x0 = q[0], y0 = q[1]; ctx.moveTo(x0, y0);
        brAt(f + df * 0.7, s1 * (1 + e * 0.7), q); const xa = q[0], ya = q[1]; brAt(f + df * 2.3, s1 * (1 + e), q); ctx.quadraticCurveTo(xa, ya, q[0], q[1]);
        brAt(f + df * 1.35, s1 * (0.96 + e * 0.16), q); const xb = q[0], yb = q[1]; brAt(f + df * 1.7, s1 * 0.8, q); ctx.quadraticCurveTo(xb, yb, q[0], q[1]); ctx.closePath();
      }
    };
    licks(1); ctx.strokeStyle = ink; ctx.lineWidth = lw * 1.5; ctx.stroke(); ctx.fillStyle = MAG; ctx.fill(); licks(0.62); ctx.fillStyle = '#FF7A24'; ctx.fill();
    const head = land ? 0.2 : 0.3;
    brBody(ctx, 1, f1, 0.07 + 0.09 * wild, 7, head, 0); ctx.strokeStyle = ink; ctx.lineWidth = lw * 1.6; ctx.stroke(); ctx.fillStyle = MAG; ctx.fill();
    brBody(ctx, 0.86, Math.max(f0, f1 - 0.03), 0.09 + 0.05 * wild, 6, head * 0.8, 1.3); ctx.fillStyle = '#FF7A24'; ctx.fill();
    // the hotter fire inside: tongues that wind down it, gold and then nearly white
    const fw = clamp01(hw / 60), N = hw > 40 ? 5 : 3, ln = Math.max(0, f1 - f0);
    ctx.beginPath(); for (let i = 0; i < N; i++) { const v = N > 1 ? (i / (N - 1) * 2 - 1) * 0.62 : 0; brTongue(ctx, v, f0, f0 + ln * (0.86 + 0.09 * Math.sin(T * 13 + i * 2.6) - 0.1 * Math.abs(v)), (N > 3 ? 0.17 : 0.27), i * 1.7); } ctx.fillStyle = '#FFBE3C'; ctx.fill();
    const M = N > 3 ? 3 : 1; ctx.beginPath(); for (let i = 0; i < M; i++) { const v = M > 1 ? (i - 1) * 0.36 : 0; brTongue(ctx, v, f0, f0 + ln * (0.66 + 0.1 * Math.sin(T * 11 + i * 2.1)), M > 1 ? 0.13 : 0.2, i * 2.3 + 0.6); } ctx.fillStyle = '#FFF2C4'; ctx.fill();
    // gaps of red between them, torn along by the stream
    ctx.beginPath(); for (let i = 0, m = LENS.low ? 4 : 6; i < m; i++) { const c = T * 2.4 + i / m, n = Math.floor(c), f = lerp(0.3, 1.02, c - n), v = (rnd(n * 3 + i, 21) - 0.5) * 1.5; if (f < f0 + 0.05 || f + 0.1 > f1 + 0.06) continue; brTongue(ctx, v, f, f + 0.17, 0.065 * fw + 0.03, i); } ctx.fillStyle = '#F2402E'; ctx.fill();
    if (hit > 0) {
      foot(3, 0.12, 0.72, 1.7);
      ctx.fillStyle = '#FFC04A'; ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.beginPath();
      for (let i = 0; i < 6; i += LENS.low ? 2 : 1) { const u = (T * 1.9 + i / 6) % 1, a = -PI / 2 + (rnd(11 + i, 3) - 0.5) * 1.9, v = 30 + hw * 1.1, r = 3.2 * (1 - u) + 0.6, ex = cx + (rnd(12 + i, 7) - 0.5) * hw * 1.4 + Math.cos(a) * v * u, ey = cy + Math.sin(a) * v * u + v * 0.8 * u * u; if ((isLim(B.L) && ex < limX(B.L, ey) + 5) || (isLim(B.R) && ex > limX(B.R, ey) - 5)) continue; ctx.moveTo(ex + r, ey); ctx.arc(ex, ey, r, 0, TAU); }
      ctx.stroke(); ctx.fill();
    }
    ctx.restore();
  }

  /* ---- F2: the burning road. A lane w long (x, along the road), h across; everything rides towards the camera with the road ---- */
  const vnoise = (v, sd) => { const i = Math.floor(v), f = v - i, u = f * f * (3 - 2 * f); return lerp(rnd(sd, i), rnd(sd, i + 1), u); };
  function laneShape(ctx, w, h, rx, inset, sd, rim) {   // the ragged border, in true perspective; rim -1 or 1: only that side is a border, on the other the next burning lane begins
    const n = LENS.low ? clamp(Math.ceil(w / 48), 7, 14) : clamp(Math.ceil(w / 30), 8, 26), R = [];
    for (let i = 0; i <= n; i++) { const u = i / n, x = -w / 2 + w * u * (0.45 + 0.55 * u), X = (x + rx) / 11, e = i === 0 || i === n ? 5 : 0, a = rim > 0 ? -h / 2 - 0.3 : -h / 2 + inset + 5 * vnoise(X, sd) + e, b = rim < 0 ? h / 2 + 0.3 : h / 2 - inset - 5 * vnoise(X + 40, sd + 1) - e; const q = onRoad(x, a); if (!i) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); R.push(x, b); }
    const end = (e) => { for (let j = 1; j < 6; j++) { const v = e > 0 ? j / 6 : 1 - j / 6, i = e > 0 ? n : 0, a0 = rim > 0 ? -h / 2 : -h / 2 + inset + 5, b0 = rim < 0 ? h / 2 : h / 2 - inset - 5, q = onRoad(R[i * 2] - e * Math.min(w * 0.25, 13) * rnd(sd + (e > 0 ? 50 : 60), j), lerp(a0, b0, v)); ctx.lineTo(q[0], q[1]); } };   // both ends are ragged too
    end(1); for (let i = n; i >= 0; i--) { const q = onRoad(R[i * 2], R[i * 2 + 1]); ctx.lineTo(q[0], q[1]); } end(-1);
    ctx.closePath();
  }
  /** out01: 0 while it burns, 0..1 as it dies (the effect 'burnout'). s.age, s.left: seconds since it was lit, seconds to go; s.lit: speed at which the fire ran down the lane (0 = all at once). */
  function A_burnLane(ctx, s, x, y, w, h, al, T, out01) {
    if (w <= 10 || h <= 1 || al <= 0) return;
    warpOn(s);
    const ga = ctx.globalAlpha, rx = num(s.roadX, 0) + num(s.wx, 0), age = num(s.age, 9), left = num(s.left, 9), hot = left < 0.5 ? 0.6 + 0.4 * left / 0.5 : 1, zc = num(s.camZ, 400), run = num(s.lit, 0), wx = num(s.wx, 0), wy = 300 - num(s.ry0, 0), hot1 = typeof s.hx === 'number';   // wx, wy: the middle of the lane in the world
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = ga * al * (out01 > 0 ? 0.62 * (1 - out01 * out01) : 0.62); ctx.beginPath(); laneShape(ctx, w, h * (1 - 0.6 * out01), rx, 1, 5, out01 > 0 ? 0 : s.rim); ctx.fillStyle = '#2A1410'; ctx.fill();   // it cools from the edges inwards
    if (!(out01 > 0)) {   // the bed glows
      ctx.globalAlpha = ga * al * (0.5 + 0.1 * Math.sin(T * 9)) * hot; ctx.beginPath(); laneShape(ctx, w * 0.985, h, rx + 7, 9, 8, s.rim); ctx.fillStyle = '#A32A14'; ctx.fill();
    }
    // cracks with fire in them
    const c0 = Math.floor((-w / 2 + rx) / 30), c1 = Math.floor((w / 2 + rx) / 30), xf = LENS.low ? 520 - wx : 1e9, xf2 = LENS.low ? 760 - wx : 1e9;   // xf: from there on every second one, from xf2 on none (they are thinner than a pixel of that canvas)
    ctx.beginPath();
    for (let c = c0; c <= c1 && c < c0 + 26; c++) {
      if (LENS.low && c % 3 === 0) continue; if (out01 > 0 && rnd(61, c) < out01 * 1.25) continue;
      const X = c * 30 - rx, side = rnd(23, c) - 0.5; if (X < -w / 2 + 2 || X + 24 > w / 2) continue; if (X > xf && (c & 1)) continue; if (X > xf2) break;
      for (let j = 0; j < 4; j += LENS.low ? 1.5 : 1) { const q = onRoad(X + j * 8, side * h * 0.6 + (rnd(29 + j, c) - 0.5) * h * 0.24); if (!j) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); }
    }
    ctx.globalAlpha = ga * al * (out01 > 0 ? 1 - out01 : 0.9); ctx.strokeStyle = '#E8541A'; ctx.lineWidth = 4.4; ctx.stroke(); ctx.strokeStyle = '#FFC24A'; ctx.lineWidth = 1.5; ctx.stroke();
    // the exact border, in broken magenta dashes: what is inside hurts
    if (!(out01 > 0)) {
      const d0 = Math.floor((-w / 2 + rx) / 44), d1 = Math.floor((Math.min(w / 2, xf2) + rx) / 44); ctx.beginPath();
      for (let c = d0; c <= d1 && c < d0 + 22; c++) for (const e of [-1, 1]) {
        if (s.rim && s.rim !== e) continue;   // two burning lanes side by side are one area: no border between them
        const a = Math.max(-w / 2, c * 44 - rx + (e > 0 ? 20 : 0)), b = Math.min(w / 2, a + 16); if (b - a < 3) continue;
        for (let i = 0; i < 4; i++) { const q = onRoad(i === 1 || i === 2 ? b : a, e * (h / 2 - (i > 1 ? 5 : 0.6))); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath();   // strips that lie inside the edge and get thinner with distance
      }
      ctx.globalAlpha = ga * al; ctx.fillStyle = MAG; ctx.fill(); if (!LENS.low) { ctx.strokeStyle = '#5A0F2A'; ctx.lineWidth = 1; ctx.stroke(); }
    }
    // the flames, far ones first; each belongs to a place on the road and is thinned out with distance
    const cell = 38, f0 = Math.floor((-w / 2 + rx) / cell), f1 = Math.ceil((w / 2 + rx) / cell), EM = []; let drawn = 0;
    for (let c = f1; c >= f0; c--) {
      if (LENS.low && (c & 1)) continue;
      const X = c * cell - rx + (rnd(3, c) - 0.5) * 16; if (X < -w / 2 + 4 || X > w / 2 - 4) continue;
      const near = onRoad(X, 0)[2], z = zc / near, lod = z < 560 ? 1 : z < 1000 ? 2 : 4, m = c & (lod - 1); if (m) { const zz = z < 1000 ? (z - 560) / 50 : (z - 1000) / 80; if ((c & (lod / 2 - 1)) || zz > 1 || lod === 1) continue; }
      const nf = clamp01((z - 125) / 45); if (nf <= 0) continue;
      const lane = (rnd(12, c) < 0.5 ? 1 : -1) * (0.08 + 0.27 * rnd(13, c)) * h, sh = 3, base = Math.min(33 * (0.82 + 0.4 * rnd(17, c)), (h / 2 - 1) / 0.98) * (lod > 1 ? 1.06 : 1);
      const lit = run > 0 ? age - (typeof s.litX === 'number' ? Math.abs(wx + X - s.litX) : w / 2 - X) / run : age - 0.05 * rnd(41, c), grow = lit <= 0 ? 0 : lit < 0.05 ? 0.3 + lit / 0.05 : lit < 0.2 ? 1.3 - 0.3 * (lit - 0.05) / 0.15 : 1;
      let hh = base * grow * hot * (1 + 0.1 * Math.sin(T * 5 + c * 1.9)); if (hot1) { const ex = (wx + X - s.hx) / 60, ey = (wy + lane - s.hy) / Math.max(20, num(s.hw, 40)); hh *= 1 + 0.55 * Math.exp(-ex * ex - ey * ey); }   // where the stream strikes they leap up
      if (out01 > 0) hh *= Math.max(0, 0.6 - out01 / (0.2 + 0.25 * rnd(61, c)));
      if (LENS.k > 0) hh = Math.min(hh, 60 / (LENS.k * near));
      hh *= 0.3 + 0.7 * nf;   // under the lens it sinks into the bed: no large see-through flame
      const inn = Math.max(0, h / 2 - (FLW[sh] + 0.16) * hh), at = s.rim ? (s.rim > 0 ? Math.min(lane, inn) : Math.max(lane, -inn)) : clamp(lane, -inn, inn);   // no flame hangs over the edge of what hurts
      ctx.globalAlpha = ga * al * Math.min(1, nf * 3); if (hh >= 1.5) flameAt(ctx, X, at, hh, rnd(7, c), T, 'drakon', sh, c & 2 ? 1 : -1); drawn++;
      if (z < 700) { const u = (T * 0.8 + rnd(19, c)) % 1; EM.push(X, lane + 8 * Math.sin(T * 3 + c), 14 + 44 * u, 2.1 * (1 - u) * nf); }
      if ((c % (out01 > 0 ? 3 : 4)) === 0 && z < 620) { const u = out01 > 0 ? clamp01(out01 * 1.1 - 0.1 * rnd(43, c)) : (T * 0.55 + rnd(47, c)) % 1; if (u > 0) { ctx.globalAlpha = ga * al * nf * (out01 > 0 ? 0.95 : 0.6) * Math.min(1, u * 5) * (1 - u); puffAt(ctx, 'smoke', X, lane * 0.6, (out01 > 0 ? 6 + 9 * u : 3 + 6 * u), (T * 6 | 0) + c, 22 + 34 * u); } }
    }
    if (EM.length) { ctx.beginPath(); for (let i = 0; i < EM.length; i += 4) sparkOn(ctx, EM[i], EM[i + 1], EM[i + 2], EM[i + 3]); ctx.globalAlpha = ga * al; ctx.fillStyle = '#FFC04A'; ctx.strokeStyle = '#8A1F3A'; ctx.lineWidth = 0.9; if (!LENS.low) ctx.stroke(); ctx.fill(); }   // all sparks in one drawing: they burn down as they rise
    ctx.restore(); ctx.globalAlpha = ga;
  }
  /** Adds a spark of radius r, l above the point (x, y) of the road, to the path. */
  function sparkOn(ctx, x, y, l, r) { if (!(r > 0.2)) return; const q = onRoad(x, y), k = q[2]; if (FLAT > 0) { const X = q[0] + l * k / FLAT, a = r * k / FLAT; ctx.moveTo(X + a, q[1]); ctx.ellipse(X, q[1], a, r * k, 0, 0, TAU); } else { ctx.moveTo(q[0] + r * k, q[1] - l * k); ctx.arc(q[0], q[1] - l * k, r * k, 0, TAU); } }
  FX.burnlane = function (ctx, x, y, s) { A_burnLane(ctx, s, x, y, num(s.w, 200), num(s.h, 60), 1, animT(s), 0); };
  FX.burncone = function (ctx, x, y, s) { warpOn(s); A_burnCone(ctx, s, x, y, num(s.angle, PI), num(s.spread, 0.7), num(s.len, 300), 1, animT(s), num(s.out, 0)); };
  FX.burnout = function (ctx, x, y, s, p) { A_burnLane(ctx, s, x, y, num(s.w, 200), num(s.h, 60), 1, animT(s), Math.max(0.001, p)); };
  /** Scorch: the whole cone stands in flames while it hurts. */
  function A_burnCone(ctx, s, x, y, ang, spread, len, al, T, out01) {
    const ga = ctx.globalAlpha, h = spread / 2, r0 = 30;
    const o1 = 1 - out01; ctx.globalAlpha = ga * al * 0.6 * o1; ctx.beginPath(); { const hb = h * (1 - 0.7 * out01), lb = len * (1 - 0.35 * out01), rb = r0 + (len - r0) * 0.25 * out01; arcP(ctx, x, y, lb, ang - hb, ang + hb); arcP(ctx, x, y, rb, ang + hb, ang - hb, true); } ctx.closePath(); ctx.fillStyle = '#4A1410'; ctx.fill();   // when it goes out the scorched patch draws together
    if (!(out01 > 0)) { ctx.globalAlpha = ga * al; ctx.beginPath(); for (let i = 0; i < 7; i++) for (const e of [-1, 1]) { const a = ang + e * h, d = r0 + (len - r0) * (i + (e > 0 ? 0.4 : 0)) / 7, b = d + (len - r0) / 20; let q = onRoad(x + Math.cos(a) * d, y + Math.sin(a) * d); ctx.moveTo(q[0], q[1]); q = onRoad(x + Math.cos(a) * b, y + Math.sin(a) * b); ctx.lineTo(q[0], q[1]); }
    ctx.lineCap = 'round'; ctx.strokeStyle = '#5A0F2A'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = MAG; ctx.lineWidth = 3; ctx.stroke(); }
    const L = []; for (let i = 0; i < 15; i++) { const d = Math.sqrt(lerp(0.03, 0.96, (i + 0.5) / 15)) * len, a = ang + (((i * 0.618) % 1) - 0.5) * 2 * h * 0.86; L.push([Math.cos(a) * d, Math.sin(a) * d, i]); } L.sort((a, b) => b[0] - a[0]);
    const cz = num(s.camZ, 0);
    for (const q of L) {
      const w = onRoad(x + q[0], y + q[1])[2], nf = cz > 0 ? clamp01((cz / w - 125) / 45) : 1; if (nf <= 0 || (LENS.low && (q[2] & 1))) continue;
      let hh = [27, 35, 31][q[2] % 3] * (0.85 + 0.3 * rnd(3, q[2])) * Math.min(1, 0.45 + num(s.age, 1) / 0.08) * Math.max(0.05, 1 - out01 * 1.6); if (LENS.k > 0) hh = Math.min(hh, 58 / (LENS.k * w));
      hh = Math.min(hh, 5 + 0.95 * Math.hypot(q[0], q[1]) * Math.sin(h * (1 - 0.86 * Math.abs(((q[2] * 0.618) % 1) - 0.5) * 2)));   // small where the cone is narrow and along its borders
      hh *= 0.3 + 0.7 * nf; ctx.globalAlpha = ga * al * Math.min(1, nf * 3); if (hh >= 1.5) flameAt(ctx, x + q[0], y + q[1], hh, rnd(5, q[2]), T, 'drakon', 3, q[2] & 1 ? 1 : -1);
    }
    ctx.globalAlpha = ga;
  }

  /* ---- V1: the flask. Live parts: glass, level liquid, shine, neck and cork; it is seen from changing sides as it tumbles ---- */
  const FLK = { liq: '#7CFF6B', dark: '#2F9A2A', foam: '#D8FFC4', glass: '#B4EFC2', cork: '#8A5A2E' }, FLKH = { liq: '#E0408A', dark: '#7A1F4A', foam: '#FFD0E4', glass: '#F0BFD8', cork: '#5A2A1C' };
  /** th: turn in the picture plane; seed; slosh: tilt of the liquid; crack 0..1. One pass of ink for all its parts, then one fill for each colour. */
  function flaskArt(ctx, th, sideA, slosh, C, crack) {
    const sn = Math.sin(sideA), c = Math.cos(sideA), as = Math.abs(sn), r = 8.8, y0 = -6.6 * c, y1 = -14.2 * c, y2 = -18.6 * c, cs = Math.cos(th), si = Math.sin(th);
    const X = (a, b) => a * cs - b * si, Y = (a, b) => a * si + b * cs, poly = (L) => { for (let i = 0; i < L.length; i += 2) { const a = X(L[i], L[i + 1]), b = Y(L[i], L[i + 1]); if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); } ctx.closePath(); };
    const oval = (b, rx, ry) => { ctx.moveTo(X(rx, b), Y(rx, b)); ctx.ellipse(X(0, b), Y(0, b), rx, ry, th, 0, TAU); }, belly = () => { ctx.moveTo(r, 0); ctx.arc(0, 0, r, 0, TAU); };
    const cork = () => { poly([-2.7, y1, -3.1, y2, 3.1, y2, 2.7, y1]); oval(y2, 3.1, 0.6 + 2.6 * as); }, tube = () => poly([-3.6, y0 + 2, -3, y1, 3, y1, 3.6, y0 + 2]), rim = () => oval(y1, 4.4, 1.5 + 2.6 * as);
    ctx.beginPath(); belly(); tube(); rim(); cork(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    const top = () => { ctx.beginPath(); cork(); ctx.fillStyle = C.cork; ctx.fill(); }, front = sn >= 0;   // the mouth faces us, or the bottom does: what is nearer comes later
    if (!front) top();
    ctx.beginPath(); tube(); belly(); ctx.fillStyle = C.glass; ctx.fill('nonzero');
    // the liquid stays level with the world: a segment of the belly, with its far edge as a pale ellipse
    const ri = r - 1.1, lv = -2.6, a = Math.asin(lv / ri), hw = Math.cos(a) * ri, cl = Math.cos(slosh), sl = Math.sin(slosh);
    ctx.beginPath(); ctx.arc(0, 0, ri, a + slosh, PI - a + slosh); ctx.closePath(); ctx.fillStyle = C.liq; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, ri, 0.28 + slosh, PI * 0.62 + slosh); ctx.quadraticCurveTo(cl - 4.6 * sl, sl + 4.6 * cl, Math.cos(0.28 + slosh) * ri, Math.sin(0.28 + slosh) * ri); ctx.closePath(); ctx.fillStyle = C.dark; ctx.fill();
    ctx.beginPath(); ctx.ellipse(-lv * sl, lv * cl, hw, 2, slosh, 0, TAU); rim(); ctx.fillStyle = C.foam; ctx.fill();
    if (front) top();
    const q = -2.35 + 0.28 * Math.sin(th);   // the light stays where the light is, and slides over the glass
    ctx.beginPath(); ctx.arc(0, 0, r - 2.7, q - 0.5, q + 0.42); ctx.moveTo(Math.cos(q + 0.95) * (r - 2.8), Math.sin(q + 0.95) * (r - 2.8)); ctx.lineTo(Math.cos(q + 1) * (r - 2.8), Math.sin(q + 1) * (r - 2.8));
    if (crack > 0) for (let i = 0; i < 5; i++) { const b = i * 1.26 + 0.4; ctx.moveTo(0, 2); ctx.lineTo(Math.cos(b) * 4, Math.sin(b) * 4 + 1); ctx.lineTo(Math.cos(b + 0.25) * 8.4, Math.sin(b + 0.25) * 8.4); }
    ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
  }
  /** The flask in flight. s.age / s.fl: how far it has flown. */
  function FLASK(ctx, x, y, ang, s, sub, H) {
    const T = num(s.age, tOf(s)), fl = num(s.fl, H ? 0.9 : 0.6), u = H && !(s.fl > 0) ? T / fl : clamp01(T / fl), k = 1.15 * num(s.vk, 1), C = H ? FLKH : FLK, dir = Math.cos(ang) < 0 ? -1 : 1, sd = salt(s);
    // 1.6 turns a flight, slower at the top of the arc
    const turn = (v) => (v + 0.42 / TAU * Math.sin(v * TAU)) * 1.6 * TAU, th = 0.35 + dir * turn(u), slosh = clamp(0.21 * Math.sin((u - 0.2 / fl) * TAU * 1.6) * dir + 0.08 * Math.sin(T * 19), -0.3, 0.3);
    const ga = ctx.globalAlpha, c = Math.cos(ang), sn = Math.sin(ang), v = 150;
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round';
    // drops shaken out of the cork fall away behind it
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const q = ((T * 4 + i / 6) % 1), dt = q * 0.25; if (dt > T) continue; const px = -c * v * dt + Math.sin(i * 2.4 + sd) * 3.4 * (0.4 + q), py = -sn * v * dt + 190 * dt * dt * 2 + Math.cos(i * 1.7) * 2, r = 2.5 * (1 - q * 0.75); ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU); }
    ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = C.liq; ctx.fill();
    const st = T < 0.08 ? 1 + 0.12 * (1 - T / 0.08) : 1; if (st > 1) { ctx.rotate(ang); ctx.scale(st, 1 / st); ctx.rotate(-ang); }
    ctx.scale(k, k); flaskArt(ctx, th, 0.95 * Math.sin(0.7 * th + sd + 0.6), slosh, C, 0);
    ctx.restore(); ctx.globalAlpha = ga;
  }

  /* ---- V2: the shatter, 0.45 s: squash and crack, shards that bounce once, a crown of liquid that falls back and becomes the pool ---- */
  // shards: [direction, speed out, speed up, kind (0 curved, 1 sliver, 2 neck and cork), size, spin]
  const SHARD = [[0.3, 62, 118, 0, 1.15, 9], [2.7, 70, 104, 0, 1, -11], [4.6, 44, 86, 0, 0.9, 8], [1.4, 34, 132, 1, 1, 15], [5.7, 80, 78, 1, 0.9, -14], [3.6, 88, 62, 1, 0.8, 13], [2, 52, 146, 2, 1.1, -7]];
  function shardPath(q, kind) {
    if (kind === 0) { q.moveTo(-6, 2.6); q.quadraticCurveTo(-2, -5.6, 6, -3); q.lineTo(3.4, 0.4); q.lineTo(4.4, 3.6); q.quadraticCurveTo(-1, 0.6, -6, 2.6); }
    else if (kind === 1) { q.moveTo(-1.6, 3.6); q.lineTo(0.4, -5); q.lineTo(2.2, 2.6); }
    else { q.moveTo(-3, -4); q.lineTo(3, -4); q.lineTo(2.6, 3); q.lineTo(0.8, 1.6); q.lineTo(-1, 4); q.lineTo(-2.8, 2); }
    q.closePath();
  }
  function shatterH(ctx, x, y, s, p, sd, H) {
    const t = p * 0.45, C = H ? FLKH : FLK, tilt = num(s.tilt, 0.45), ga = ctx.globalAlpha, R = lens(num(s.r, 40)), kk = LENS.k > 0 ? Math.min(1.35, 62 / (30 * LENS.k)) : 1.15;
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = ga * LENS.near;
    if (t < 0.045) {   // on the road, squashed, cracked, with a small star
      ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + 0.1, r = i & 1 ? 9 : 20; if (i) ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.6); else ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.6); } ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = '#F4FFE8'; ctx.fill();
      ctx.translate(0, -7); ctx.scale(1.38, 0.86); flaskArt(ctx, 0.5, 0.4, 0.2, C, 1); ctx.restore(); ctx.globalAlpha = ga; return;
    }
    const q = clamp01((t - 0.04) / 0.41);
    // the splash runs out over the road
    const sp = eOut(clamp01((t - 0.04) / 0.24)), rs = R * (0.25 + 0.5 * sp) * (1 - 0.75 * eIn2(clamp01((q - 0.45) / 0.45))), n = 18, spl = (k) => { let x0 = 0, y0 = 0; ctx.beginPath(); for (let i = 0; i <= n + 1; i++) { const j = i % n, a = j * TAU / n, w = k * (j % 2 ? 1.02 + 0.3 * rnd(sd, j) : 0.72 + 0.14 * rnd(sd, j)), px = Math.cos(a) * rs * w * 1.15, py = Math.sin(a) * rs * w * tilt; if (i === 1) ctx.moveTo((x0 + px) / 2, (y0 + py) / 2); else if (i) ctx.quadraticCurveTo(x0, y0, (x0 + px) / 2, (y0 + py) / 2); x0 = px; y0 = py; } ctx.closePath(); };
    spl(1); const fd = 1 - clamp01((q - 0.8) / 0.2); ctx.globalAlpha = ga * LENS.near * fd; ctx.strokeStyle = INK; ctx.lineWidth = 3 * (1 - q * 0.6); ctx.stroke(); ctx.fillStyle = C.dark; ctx.fill(); spl(0.8); ctx.fillStyle = C.liq; ctx.globalAlpha *= 0.75; ctx.fill();
    ctx.globalAlpha = ga * LENS.near;
    // the crown: seven tongues that rise to 22 u and drop back
    const cu = clamp01((t - 0.04) / 0.19);
    if (cu < 1) {
      const up = Math.sin(PI * Math.pow(cu, 0.62)), rc = (7 + 17 * cu) * kk, N = 7; ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const a0 = PI + i * PI / N * 1.0, a1 = PI + (i + 1) * PI / N, am = (a0 + a1) / 2, hh = (15 + 12 * rnd(sd + 3, i)) * up * kk, bx0 = Math.cos(a0) * rc, bx1 = Math.cos(a1) * rc, by0 = -Math.sin(a0) * rc * tilt * 0.6, by1 = -Math.sin(a1) * rc * tilt * 0.6, tx = Math.cos(am) * rc * (1.25 + 0.5 * cu), ty = by0 - hh;
        if (!i) ctx.moveTo(bx0, by0); ctx.quadraticCurveTo(lerp(bx0, tx, 0.65), lerp(by0, ty, 0.3), tx, ty); ctx.quadraticCurveTo(lerp(bx1, tx, 0.45), lerp(by1, ty, 0.35), bx1, by1 - (i < N - 1 ? 3 * up * kk : 0));
      }
      ctx.quadraticCurveTo(0, rc * tilt * 1.5, -rc, 0); ctx.closePath();
      for (let i = 0; i < N; i++) { const am = PI + (i + 0.5) * PI / N, e = 4 + 16 * cu, hh = (24 + 14 * rnd(sd + 3, i)) * Math.sin(PI * clamp01(cu * 0.9 + 0.08)) * kk, r = 2.6 * (1 - cu * 0.7) * kk, px = Math.cos(am) * (rc * 1.5 + e), py = -hh; ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU); } ctx.strokeStyle = INK; ctx.lineWidth = 3.2; ctx.stroke(); ctx.fillStyle = C.liq; ctx.fill();
      ctx.beginPath(); ctx.ellipse(0, -2 * kk, rc * 0.62, rc * tilt * 0.5, 0, 0, TAU); ctx.fillStyle = C.foam; ctx.fill();
    }
    // the glass: every piece with its own flight; all of them in one path a colour
    const tt = t - 0.04, fs = 1 - clamp01((t - 0.37) / 0.08), M = [];
    for (let i = 0; i < SHARD.length; i++) {
      const S = SHARD[i], a = S[0] + (rnd(sd + 9, i) - 0.5) * 0.5, T1 = 2 * S[2] / 900, up1 = tt < T1, t2 = tt - T1, v2 = S[2] * 0.36, T2 = 2 * v2 / 900, h = up1 ? S[2] * tt - 450 * tt * tt : t2 < T2 ? v2 * t2 - 450 * t2 * t2 : 0, d = S[1] * Math.min(tt, T1 + T2 + 0.03), rot = a + S[5] * Math.min(tt, T1 + T2), z = S[4] * kk * 1.15 * (0.25 + 0.75 * fs);
      M.push([Math.cos(a) * d * 1.15 * kk, (Math.sin(a) * d * tilt - h) * kk, rot, z, z * (0.55 + 0.45 * Math.abs(Math.cos(rot * 1.3))), S[3]]);
    }
    const all = (f) => { ctx.beginPath(); for (const m of M) { ctx.save(); ctx.translate(m[0], m[1]); ctx.rotate(m[2]); ctx.scale(m[3], m[4]); f(m[5]); ctx.restore(); } };
    all((k) => { shardPath(ctx, k); if (k === 2) ctx.rect(-2.7, -8, 5.4, 4); }); ctx.strokeStyle = INK; ctx.lineWidth = 3.4 * kk; ctx.stroke(); all((k) => shardPath(ctx, k)); ctx.fillStyle = C.glass; ctx.fill();
    all((k) => { if (k === 2) ctx.rect(-2.7, -8, 5.4, 4); }); ctx.fillStyle = C.cork; ctx.fill(); all((k) => { if (!k) { ctx.moveTo(-3.4, 0.4); ctx.quadraticCurveTo(-0.6, -3.4, 3.4, -2); } }); ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6 * kk; ctx.stroke();
    ctx.restore(); ctx.globalAlpha = ga;
  }
  FX.glass = FX.centaur_blood_burst = function (ctx, x, y, s, p, sd) { shatterH(ctx, x, y, s, p, sd, !!s.hostile); };
  FX.black_blood_burst = function (ctx, x, y, s, p, sd) { shatterH(ctx, x, y, s, p, sd, true); };

  /* ---- V3: clouds and pools ---- */
  // how old an area is and how long it still has, in seconds
  const ZA = { age: 9, left: 9 };
  /** The same for an area that is drawn as an effect (p = how far it is through its life). */
  function fxAge(s, p) { if (typeof s.left === 'number' && typeof s.age === 'number') return; const L = num(s.life, 0.6); s.fxAge = p * L; s.fxLeft = (1 - p) * L; }
  function zoneAge(s) { if (typeof s.fxLeft === 'number') { ZA.age = s.fxAge; ZA.left = s.fxLeft; return ZA; } if (typeof s.zLife === 'number' && typeof s.zAge === 'number') { ZA.age = s.zAge; ZA.left = Math.max(0, s.zLife - s.zAge); return ZA; } const mx = num(s.maxLife, num(s.life0, -1)); ZA.left = typeof s.left === 'number' ? s.left : mx > 0 && typeof s.life === 'number' ? s.life : 9; ZA.age = typeof s.zAge === 'number' ? s.zAge : typeof s.age === 'number' ? s.age : mx > 0 ? mx - ZA.left : 9; return ZA; }
  const PUFC = ['venom', 'blaze', 'haze'], BLB = [];
  /** A closed, smooth, uneven outline on the road; rf(angle, i) is its radius there. */
  const q0 = (o) => Math.min(1, 0.4 + o);
  function blobPath(ctx, s, x, y, n, rf) {
    const L = BLB; L.length = 0; ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = i * TAU / n, r = rf(a, i), q = onRoad(x + Math.cos(a) * r, roadLat(s, y + Math.sin(a) * r)); L.push(q[0], q[1]); }
    ctx.moveTo((L[0] + L[n * 2 - 2]) / 2, (L[1] + L[n * 2 - 1]) / 2);
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; ctx.quadraticCurveTo(L[i * 2], L[i * 2 + 1], (L[i * 2] + L[j * 2]) / 2, (L[i * 2 + 1] + L[j * 2 + 1]) / 2); }
    ctx.closePath();
  }
  /** V3: what the cloud or the pool comes from lies on the road under it, for as long as it lasts: 'robe' (the crumpled cloth, soaked), 'flask' (its bottom and neck, broken off, and
   * shards), 'ooze' (what is left of the foe that burst). Drawn upright at its place on the road, at most 60 css px. */
  function remains(ctx, s, x, y, what, C, al, sd) {
    const q = onRoad(x, roadLat(s, y)), w = q[2], cz = num(s.camZ, 0), kk = LENS.k > 0 ? LENS.k : 1.6, nf = cz > 0 ? clamp01((cz / w - 125) / 45) : LENS.near, k = Math.min(1, 56 / (kk * w * 34)); if (nf <= 0.02 || al <= 0.02) return;
    ctx.save(); ctx.translate(q[0], q[1]); if (FLAT > 0) { ctx.rotate(PI / 2); ctx.scale(w * k, w * k / FLAT); } ctx.globalAlpha *= nf * al; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK;
    if (what === 'robe') {
      ctx.beginPath(); ctx.moveTo(-23, 3); ctx.quadraticCurveTo(-25, -4, -16, -6); ctx.quadraticCurveTo(-13, -13, -5, -11); ctx.quadraticCurveTo(1, -17, 8, -11); ctx.quadraticCurveTo(17, -12, 17, -5); ctx.quadraticCurveTo(26, -3, 23, 3); ctx.quadraticCurveTo(15, 8, 8, 5); ctx.quadraticCurveTo(0, 9, -8, 5); ctx.quadraticCurveTo(-16, 8, -23, 3); ctx.closePath();
      ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#F4EFE2'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-23, 3); ctx.quadraticCurveTo(-16, 8, -8, 5); ctx.quadraticCurveTo(0, 9, 8, 5); ctx.quadraticCurveTo(15, 8, 23, 3); ctx.quadraticCurveTo(12, 2, 4, 1); ctx.quadraticCurveTo(-10, 3, -23, 3); ctx.moveTo(1, -6); ctx.ellipse(-4, -6, 5, 2.6, -0.3, 0, TAU); ctx.ellipse(10, -4, 4, 2.2, 0.3, 0, TAU); ctx.fillStyle = C.liq; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-15, -5); ctx.quadraticCurveTo(-11, -2, -12, 3); ctx.moveTo(-4, -10); ctx.quadraticCurveTo(1, -4, -1, 3); ctx.moveTo(9, -10); ctx.quadraticCurveTo(8, -4, 12, 1); ctx.lineWidth = 1.7; ctx.stroke();
    } else if (what === 'flask') {
      // the round bottom, broken open; the neck with its cork; three shards. One pass of ink, one fill a colour
      const cn = Math.cos(1.2 + (sd % 3) * 0.2), ss = Math.sin(1.2 + (sd % 3) * 0.2), add = (L, nk) => { for (let i = 0; i < L.length; i += 2) { const a = nk ? 19 + L[i] * cn - L[i + 1] * ss : L[i], b = nk ? L[i] * ss + L[i + 1] * cn : L[i + 1]; if (i) ctx.lineTo(a, b); else ctx.moveTo(a, b); } ctx.closePath(); };
      const glass = () => { add([-11, 2, -13, -5, -9, -12, -5, -7, -1, -13, 3, -6, 8, -10, 10, -3, 7, 3, -3, 5]); add([-3.5, 5, -3.5, -5, 3.5, -5, 3.5, 3], 1); add([-22, 3, -19, -4, -16, 2]); add([-1, 9, 3, 6, 6, 10]); add([13, 8, 16, 5, 18, 9]); }, cork = () => add([-3, -5, -3, -10, 3, -10, 3, -5], 1);
      ctx.beginPath(); glass(); cork(); ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); glass(); ctx.fillStyle = C.glass; ctx.fill(); ctx.beginPath(); cork(); ctx.fillStyle = C.cork; ctx.fill();
      ctx.beginPath(); add([-9, 1, -11, -3, -4, -4, 4, -3, 8, -2, 6, 2, -3, 3.4]); ctx.fillStyle = C.liq; ctx.fill(); ctx.beginPath(); ctx.arc(-8, -7, 1.5, 0, TAU); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    } else {
      ctx.beginPath(); ctx.moveTo(-14, 1); ctx.quadraticCurveTo(-15, -4, -7, -4); ctx.quadraticCurveTo(-3, -9, 3, -5); ctx.quadraticCurveTo(12, -6, 14, 0); ctx.quadraticCurveTo(10, 5, 2, 3); ctx.quadraticCurveTo(-8, 6, -14, 1); ctx.closePath(); ctx.lineWidth = 3.6; ctx.stroke(); ctx.fillStyle = C.dark; ctx.fill();
      ctx.beginPath(); ctx.ellipse(-3, -2, 6, 2, 0, 0, TAU); ctx.moveTo(10, -1); ctx.arc(8, -1, 2, 0, TAU); ctx.fillStyle = C.liq; ctx.fill();
    }
    ctx.restore();
  }
  const ROBE_C = { liq: '#9BE24A', dark: '#2F7A22' }, ROBE_F = { liq: '#FF8A2A', dark: '#8A2A12' }, ROBE_H = { liq: '#E0408A', dark: '#7A1F4A' };
  /** A cloud lying on the road: rolling inked puffs whose outer edge is the true edge, a light see-through film inside. The hero's own (look 0 and 1) is thin (26 Dec: with two or three of them the
   * front of the road was a solid hedge): small loose puffs, faint towards us and at the back, thicker at the sides where they show how wide it is; rags of gas and bubbles, or low flames, say what it is. */
  function A_puffCloud(ctx, s, x, y, R, al, T, look) {
    const Z = zoneAge(s), o = clamp01(Z.age / 0.22), open = o < 1 ? eOut(o) * (1 + 0.08 * Math.sin(o * PI)) : 1, end = clamp01(1 - Z.left / 0.4), ga = ctx.globalAlpha, col = PUFC[look] || 'venom', kk = LENS.k > 0 ? LENS.k : 1.6, cz = num(s.camZ, 0);
    if (R <= 0) return;
    warpOn(s);
    if (!(FLAT > 0) && s.air) {   // on a flyer: puffs that cling to it, open in the middle, dripping
      const B = Math.min(R, s.fe ? clamp(num(s.fe.radius, 30) * 1.9, 30, 60) : 38), G = lens(B) * 0.95;   // three uneven streams that wind round him, thin at both ends, and a thin film between them
      ctx.beginPath(); ctx.ellipse(x, y - 2, G * open * (1 + 0.04 * Math.sin(T * 3)), G * 0.72 * open, 0, 0, TAU); ctx.globalAlpha = ga * 0.14 * (1 - end); ctx.fillStyle = look === 1 ? '#FF9A3A' : look === 2 ? HAZ : '#A6E85A'; ctx.fill();
      if (R > 45) { const kr = q0(o) * (s.fe ? clamp(num(s.fe.radius, 30) / 72, 0.45, 0.9) : 0.75); ctx.globalAlpha = ga * (1 - end); blitR(ctx, spr(look === 1 ? 'robe_fire' : 'robe', look === 2, frameOf('robe', T, s.fe ? 5 : 9, 0)), x, y + (s.fe ? 4 : 2 + 3 * Math.sin(T * 2.2)), 0.16 * Math.sin(T * 3) - 0.1, kr, kr); }   // the robe itself: caught on his body, or adrift when he is gone
      else if (!s.fe) for (let j = 0; j < 4; j++) { const u = clamp01(Z.age * 0.9 - j * 0.1), fx = x + (j - 1.5) * 9 + 5 * Math.sin(T * 4 + j * 2), fy = y - 6 + 34 * u; ctx.globalAlpha = ga * (1 - u) * (1 - end); ctx.beginPath(); ctx.ellipse(fx, fy, 6, 2.3, 0.7 * Math.sin(T * 5 + j), 0, TAU); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke(); ctx.fillStyle = '#6E5A48'; ctx.fill(); }   // the feathers of the bird it came from
      for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) {
        const u = i / 3, a = j * TAU / 3 + T * 1.5 + u * 1.35 + rnd(33, j) * 0.7, q = clamp01(o * 1.6 - (j + u) * 0.16), e = 1 + 0.45 * end, tilt = 0.5 + 0.12 * j, rr = Math.min(B * 0.3, 16) * (0.35 + 0.65 * Math.sin((u * 0.75 + 0.2) * PI)) * q * (1 - 0.7 * end); if (rr < 1.2) continue;
        ctx.globalAlpha = ga * 0.84 * (1 - 0.4 * end); puffAt(ctx, col, x + Math.cos(a) * B * (0.95 - 0.12 * j) * e, y - 3 + (j - 1) * B * 0.16 + Math.sin(a) * B * tilt * e - 12 * end, rr, (T * 9 | 0) % 4 + (Math.sin(a) > 0 ? 4 : 0) + i);
      }
      ctx.globalAlpha = ga; return;
    }
    // the film: true size, ragged, no outline
    blobPath(ctx, s, x, y, 22, (a, i) => R * open * (0.95 + 0.04 * Math.sin(i * 2.7 + T * 1.3)));
    const own = look !== 2; ctx.globalAlpha = ga * al * (own ? 0.24 : 0.3) * (1 - end); ctx.fillStyle = look === 1 ? '#D8541E' : look === 2 ? HAZ : '#7CC93A'; ctx.fill();
    if (own) { ctx.globalAlpha = ga * al * LENS.near * 0.8 * (1 - end); ctx.setLineDash([R * 0.34, R * 0.2, R * 0.16, R * 0.26]); ctx.lineDashOffset = -T * 14; ctx.strokeStyle = look === 1 ? '#FF9A3A' : '#A6EC4E'; ctx.lineWidth = Math.min(2.6, 3.4 / kk); ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash(NOD); }   // its true edge, in torn strokes that creep round
    ctx.globalAlpha = ga * al;
    { const kd = String(s.kind || ''), big = /robe|shirt/.test(kd) && !/_cloud$/.test(kd) || kd === 'robe_toss_cloud', what = big || R > 55 ? 'robe' : 'ooze'; remains(ctx, s, x, y, what, look === 1 ? ROBE_F : look === 2 ? ROBE_H : ROBE_C, Math.min(1, o * 2) * (1 - end), 0); }
    // the puffs, far ones first: a ring on the edge and a few low ones inside
    const P = A_puffCloud.P || (A_puffCloud.P = []), m = clamp(Math.round(R / 7.5), 9, 14); P.length = 0;
    for (let i = 0; i < m; i++) { const a = i / m * TAU + T * 0.16; P.push([Math.cos(a), Math.sin(a), 0.88, i]); } for (let i = 0; i < 3; i++) { const a = i * 2.1 + T * -0.3; P.push([Math.cos(a), Math.sin(a), 0.42, i + 20]); }
    P.sort((a, b) => b[0] * b[2] - a[0] * a[2]);
    for (const Q of P) {
      const i = Q[3], inn = i >= 20, q = clamp01(o * 1.5 - (i % 5) * 0.09); if (q <= 0) continue;
      const d = R * Q[2] * open * (1 + 0.03 * Math.sin(T * 2 + i * 1.7)) * (1 + 0.16 * end), px = x + Q[0] * d, py = roadLat(s, y + Q[1] * d * (inn ? 1 : 1 - 0.17 * Q[1] * Q[1])), w = onRoad(px, py)[2], nf = cz > 0 ? clamp01((cz / w - 125) / 45) : LENS.near; if (nf <= 0.02) continue;   // at the sides the puffs stand further in, so that their outer edge is the true edge
      const tear = end > 0 && i % 3 ? clamp01(1 - end * 1.7) : 1 - 0.7 * end, thin = own ? inn ? 0.2 : lerp(0.72, Q[0] < 0 ? 0.24 : 0.34, Math.abs(Q[0])) : inn ? 0.45 : 0.92, r = Math.min(R * (inn ? 0.13 : own ? 0.17 : 0.21) * (0.8 + 0.42 * rnd(37, i)), (own ? 19 : 27) / (kk * w)) * q * tear * (1 + 0.07 * Math.sin(T * 3.4 + i * 2.2)); if (r < 0.8) continue;
      ctx.globalAlpha = ga * al * nf * thin; puffAt(ctx, col, px, py, r, (T * 10 | 0) + i * 3, r * 0.5 + (inn ? 5 : 2) * (0.5 + 0.5 * Math.sin(T * 2.2 + i)) + 16 * end);
      if (look === 1 && !inn && i % 2) { ctx.globalAlpha = ga * al * nf * Math.min(1, thin + 0.3); flameAt(ctx, px, py, Math.min(21, 40 / (kk * w)) * q * tear, rnd(5, i), T, 'fire', i % 3); }
    }
    if (look === 0) for (let i = 0; i < 7; i++) {   // rags of gas that tear off the ground, drift and thin out; and bubbles that swell and burst
      const c = T * 0.7 + i / 7, n = Math.floor(c), u = c - n, a = rnd(n * 3 + i, 14) * TAU, d = R * 0.8 * Math.sqrt(rnd(n * 5 + i, 15)) * open, px = x + Math.cos(a) * d, py = roadLat(s, y + Math.sin(a) * d), z = onRoad(px, py), w = z[2], nf = cz > 0 ? clamp01((cz / w - 125) / 45) : LENS.near, e = (1 - end) * Math.min(1, o * 1.4); if (nf <= 0.05 || e <= 0) continue;
      if (i % 2) { ctx.globalAlpha = ga * al * nf * e * 0.62 * Math.min(1, u * 5) * (1 - u); standAt(ctx, 'pf_venom', (Math.floor(T * 7) + i) % 8, px, py, Math.min(0.9, 19 / (kk * w * 14)) * (0.6 + 0.7 * u), 0.3 * Math.sin(T * 2 + i), 4 + 26 * u); continue; }
      const h = u < 0.7 ? 0 : (u - 0.7) / 0.3, rr = Math.min(6.4, 9 / (kk * w)) * (0.6 + 0.6 * rnd(n, i)) * (h ? 1 + 0.9 * h : Math.min(1, u * 2.4)) * w; ctx.globalAlpha = ga * al * nf * e * (h ? 1 - h : 0.9); ctx.save(); ctx.translate(z[0], z[1]); if (FLAT > 0) { ctx.rotate(PI / 2); ctx.scale(1, 1 / FLAT); }
      ctx.beginPath(); if (h) for (let j = 0; j < 5; j++) { const b = PI + (j + 0.5) * PI / 5; ctx.moveTo(Math.cos(b) * rr, Math.sin(b) * rr); ctx.lineTo(Math.cos(b) * rr * 1.45, Math.sin(b) * rr * 1.45); } else ctx.arc(0, -rr * 0.6, rr, 0, TAU);
      if (!h) { ctx.fillStyle = '#C8F58A'; ctx.fill(); } ctx.strokeStyle = h ? '#A6EC4E' : INK; ctx.lineWidth = (h ? 2.4 : 1.7) * Math.min(1.2, w); ctx.lineCap = 'round'; ctx.stroke(); if (!h) { ctx.beginPath(); ctx.arc(-rr * 0.3, -rr * 0.95, rr * 0.26, 0, TAU); ctx.fillStyle = '#FFFFFF'; ctx.fill(); } ctx.restore();
    }
    ctx.globalAlpha = ga;
  }
  /** A pool: ragged border in true perspective, three tones, ripples that run at the camera, bubbles that swell and pop. */
  function A_pool(ctx, s, x, y, R, al, T, hostile, seed) {
    const Z = zoneAge(s), g = eOut(clamp01(Z.age / 0.2)), end = clamp01(1 - Z.left / 0.4), ga = ctx.globalAlpha, C = hostile ? FLKH : FLK, rr = R * (0.55 + 0.45 * g) * (1 - 0.35 * end), cz = num(s.camZ, 0), kk = LENS.k > 0 ? LENS.k : 1.6;
    if (rr <= 1) return;
    warpOn(s);
    const blob = (k, ph) => blobPath(ctx, s, x, y, 24, (a, i) => rr * k * (0.93 + 0.06 * Math.sin(a * 3 + seed) + 0.05 * Math.sin(a * 5 - seed * 2) + 0.012 * Math.sin(T * 2.4 + i + ph)));
    const A = ga * al * LENS.near * (1 - end * 0.6), big = R * kk > 48;
    blob(1, 0); ctx.globalAlpha = A * 0.62; ctx.fillStyle = C.dark; ctx.fill();
    if (!big) { ctx.globalAlpha = A * 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); }
    else {   // no closed outline on a large pool: ink only here and there along its edge
      ctx.globalAlpha = A * 0.85; ctx.setLineDash([R * 0.3, R * 0.5, R * 0.62, R * 0.9]); ctx.lineDashOffset = seed * 9; ctx.strokeStyle = INK; ctx.lineWidth = Math.min(2.2, 2.8 / kk); ctx.lineCap = 'round'; ctx.stroke(); ctx.setLineDash(NOD);
    }
    blob(0.9, 1); ctx.globalAlpha = A * 0.4; ctx.fillStyle = C.liq; ctx.fill();
    // ripples: short bright arcs that run towards the camera
    ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = (T * 0.45 + i / 4) % 1, d = rr * (0.7 - 1.4 * u), w = Math.sqrt(Math.max(0, rr * rr * 0.6 - d * d)) * (0.22 + 0.2 * rnd(seed | 0, i)), oy = (rnd(3, i) - 0.5) * rr * 0.8; if (w < 4) continue; for (let j = 0; j <= 4; j++) { const v = j / 4 * 2 - 1, q = onRoad(x + d - rr * 0.13 * (1 - v * v), roadLat(s, y + oy + v * w)); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } }
    ctx.globalAlpha = A * 0.75; ctx.strokeStyle = C.foam; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
    remains(ctx, s, x - R * 0.12, y + R * 0.1, 'flask', C, Math.min(1, g * 2) * (1 - end), seed | 0);   // the bottle it ran out of
    // bubbles swell and pop into a small ring and drops; the living ones share three paths, the bursting ones two
    const Bl = [], Bp = []; for (let i = 0; i < 6; i++) {
      const cy = T * 0.85 + i * 0.37, n = Math.floor(cy), u = cy - n, a = rnd(n * 7 + i, 3) * TAU, d = rr * 0.72 * Math.sqrt(rnd(n * 5 + i, 9)), px = x + Math.cos(a) * d, py = roadLat(s, y + Math.sin(a) * d), q = onRoad(px, py), w = q[2], nf = cz > 0 ? clamp01((cz / w - 125) / 45) : 1; if (nf <= 0.05) continue;
      (u < 0.78 ? Bl : Bp).push([q[0], q[1], w * (0.3 + 0.7 * nf) * (1 - 0.6 * end), (3.2 + 3.4 * rnd(n + i, 5)) * Math.min(1, u * 1.5) * Math.min(1, R / 30), (u - 0.78) / 0.22]);
    }
    const each = (L, f) => { ctx.beginPath(); for (const b of L) { ctx.save(); ctx.translate(b[0], b[1]); if (FLAT > 0) { ctx.rotate(PI / 2); ctx.scale(b[2], b[2] / FLAT); } f(b[3], b[4]); ctx.restore(); } }, line = (c, lw) => { ctx.save(); if (FLAT > 0) { ctx.rotate(PI / 2); ctx.scale(1, 1 / FLAT); } ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.stroke(); ctx.restore(); }, fil = (c) => { ctx.fillStyle = c; ctx.fill(); };
    ctx.globalAlpha = ga * al * LENS.near;
    if (Bl.length) { each(Bl, (r) => { ctx.moveTo(-r * 0.96, -r * 0.3); ctx.arc(0, -r * 0.5, r, PI * 0.93, PI * 2.07); ctx.quadraticCurveTo(0, r * 0.4, -r * 0.96, -r * 0.3); }); line(INK, 2); fil(C.liq); each(Bl, (r) => { ctx.moveTo(-r * 0.08, -r * 0.92); ctx.arc(-r * 0.32, -r * 0.92, r * 0.24, 0, TAU); }); fil('#FFFFFF'); }
    if (Bp.length) { each(Bp, (r, v) => { const e = 3 + 5 * v; for (let j = 0; j < 4; j++) { const b = j * PI / 2 + v; ctx.moveTo(Math.cos(b) * e, Math.sin(b) * e * 0.4); ctx.ellipse(0, 0, e, e * 0.4, 0, b, b + 1.3 * (1 - v)); } }); line(C.foam, 1.8); each(Bp, (r, v) => { for (let j = 0; j < 4; j++) { const b = PI + (j + 0.5) * PI / 4, e = 4 + 8 * v, z = 1.4 * (1 - v * 0.8); ctx.moveTo(Math.cos(b) * e + z, Math.sin(b) * e + 7 * v * v); ctx.arc(Math.cos(b) * e, Math.sin(b) * e + 7 * v * v, z, 0, TAU); } }); fil(C.liq); }
    ctx.globalAlpha = ga;
  }
  /* ---- the Drakon's shadow: a flat dragon on the road. s.span01, s.h01 (height), s.rear ---- */
  FX.drakon_shadow = function (ctx, x, y, s) {
    const h = clamp01(num(s.h01, 0)), k = lerp(1, 0.7, h), W = 153 * num(s.span01, 0.7) * k * 0.72, d = s.rear ? -1 : 1, ga = ctx.globalAlpha, A = ctx.globalAlpha * lerp(0.28, 0.17, h) * LENS.near, w = (a, b, mv) => { const q = onRoad(x + a * k * d, y + b); if (mv) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); };
    if (A <= 0.004) return;
    const N = [[-66, 0], [-58, 7], [-40, 5], [-30, 12], [-40, W * 0.5], [-14, W], [26, W * 0.92], [10, W * 0.72], [42, W * 0.62], [22, W * 0.42], [48, W * 0.3], [34, 13], [56, 5], [84, 2.4], [112, 0]];
    ctx.beginPath(); N.forEach((q, i) => w(q[0], q[1], !i)); for (let i = N.length - 2; i > 0; i--) w(N[i][0], -N[i][1]); ctx.closePath();
    ctx.globalAlpha = A; ctx.fillStyle = INK; ctx.fill(); ctx.globalAlpha = ga;
  };
  /* ---- D3, D4: the landing and the take-off, flat on the road: cracks, a ring of dust that rolls out, stones that hop. x is up the road, so the far dust is drawn first ---- */
  const DUSTO = []; for (let i = 0; i < 11; i++) DUSTO.push((i % 2 ? 1 : -1) * ((i + 1) >> 1) * TAU / 11);   // from the far side round to the near one
  const STONE = [-3.6, -1.6, -0.6, -3.6, 3.6, -1.4, 2.8, 2.8, -2.6, 3];
  /** Adds a stone k large, turned by r, l above the point (x, y) of the road, to the path; it stands up like stand(). */
  function stoneOn(ctx, x, y, k, r, l) {
    const q = onRoad(x, y), X0 = q[0], Y0 = q[1], w = q[2], c = Math.cos(r) * k, e = Math.sin(r) * k;
    for (let i = 0; i < 10; i += 2) { const u = STONE[i] * c - STONE[i + 1] * e, v = STONE[i] * e + STONE[i + 1] * c - l, X = FLAT > 0 ? X0 - v * w / FLAT : X0 + u * w, Y = FLAT > 0 ? Y0 + u * w : Y0 + v * w; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.closePath();
  }
  function A_impact(ctx, s, x, y, R, p, sd, crack) {
    warpOn(s);
    const flat = FLAT > 0, tl = num(s.tilt, 0.45), px = (a, d) => (flat ? x + Math.cos(a) * d : x + Math.sin(a) * d), py = (a, d) => (flat ? y + Math.sin(a) * d : y - Math.cos(a) * d * tl);   // lying on the road, or drawn upright at its foot
    const ga = ctx.globalAlpha, o = eOut(clamp01(p * 1.05)), T = p * num(s.life, 0.6);
    if (crack && flat) {
      const g = eOut(clamp01(p / 0.14)), fd = 1 - clamp01((p - 0.62) / 0.38);
      ctx.beginPath();
      for (let i = 0; i < 9; i++) {
        const a = i * TAU / 9 + (rnd(sd, i) - 0.5) * 0.5, L = R * (0.5 + 0.34 * rnd(sd + 1, i)) * g, b = a + (rnd(sd + 2, i) - 0.5) * 0.55, w = R * 0.042 * fd, P = (r, q, k) => { const X = x + Math.cos(q) * r - Math.sin(q) * k, Y = roadLat(s, y + Math.sin(q) * r + Math.cos(q) * k), m = onRoad(X, Y); return [m[0], m[1]]; };
        const A0 = P(R * 0.06, a, w), A1 = P(L * 0.5, a, w * 0.75), A2 = P(L, b, 0), A3 = P(L * 0.5, a, -w * 0.75), A4 = P(R * 0.06, a, -w);
        ctx.moveTo(A0[0], A0[1]); for (const q of [A1, A2, A3, A4]) ctx.lineTo(q[0], q[1]); ctx.closePath();
      }
      ctx.globalAlpha = ga * LENS.near * fd * 0.85; ctx.fillStyle = '#4A3226'; ctx.fill();
    }
    ctx.globalAlpha = ga * LENS.near;
    for (let i = 0; i < 11; i++) {
      const j = rnd(sd + 5, i), a = DUSTO[i] + (j - 0.5) * 0.3, d = R * (0.3 + (0.72 + 0.2 * j) * o), r = Math.min(R * 0.19, 24) * (0.75 + 0.5 * j) * Math.min(1, p / 0.1 + 0.4) * (p < 0.4 ? 1 : 1 - eIn2((p - 0.4) / 0.6));
      if (r > 1.2) puffAt(ctx, 'dust', px(a, d), py(a, d), r, i * 3 + Math.floor(T * 9 + j * 4), r * 0.5 + 6 * o);
    }
    let nst = 0; if (crack) for (let i = 0; i < 7; i++) {   // all stones in one drawing
      const a = i * 0.9 + rnd(sd + 7, i), v = 150 + 110 * rnd(sd + 8, i), h = v * T - 420 * T * T, d = R * (0.25 + 1.3 * T * (0.6 + rnd(sd + 9, i))), sz = 3.2 + 2.4 * rnd(sd + 6, i); if (h < -2) continue;
      if (!nst++) ctx.beginPath(); stoneOn(ctx, px(a, d), py(a, d), sz / 5, T * (i % 2 ? 9 : -9), h);
    }
    if (nst) { const u = LENS.k > 0 ? 1 / LENS.k : 0.6; ctx.lineJoin = 'round'; ctx.strokeStyle = '#4A453F'; ctx.lineWidth = 2.6 * u; ctx.stroke(); ctx.fillStyle = '#A29B8F'; ctx.fill(); }
    ctx.globalAlpha = ga;
  }
  FX.dive_strike = function (ctx, x, y, s, p, sd) { A_impact(ctx, s, x, y, num(s.r, 100), p, sd, true); };
  FX.take_off = function (ctx, x, y, s, p, sd) { if (p > 0.18) A_impact(ctx, s, x, y, num(s.r, 100) * 0.7, (p - 0.18) / 0.82, sd, false); };
  /* ---- the road torn open: what a horn, a hoof or a blade does to the ground it runs over (it was a flat striped board). The road breaks into slabs of its own colour from the
   * attacker to the end of what hurts; they hop, tilt and settle back until the road is whole again; a gouge ploughs a dark furrow through the middle with prints in it and
   * throws the earth out on both sides. at(u, v) -> [X, Y, size]: the place in the drawing, u along the blow, v across; F: how flat the drawing lies (0: it is upright).
   * o = {T: seconds since the blow, LF: how long it lives, op: when the far end breaks, nu, nv: slabs along and across, gouge: half the width of the furrow (0: none; a share of wd, the width in units), print: 'hoof' | 'cloven' | '',
   * hop: how high, hot: a colour that glows in the cracks and cools, clods, sd, G: alpha, still} ---- */
  const SOILS = {}; let TORNQ = [], TORNL = [];
  function soilOf(gate) { const B = G.ART && G.ART.roadTone ? G.ART.roadTone() : null, d = (B && B.roadDark) || '#D9A35E', r = gate ? d : (B && B.road) || '#E9B872', k = r + d; return SOILS[k] || (SOILS[k] = { top: r, top2: gate ? shadeOf(d, 0.94) : d, side: shadeOf(r, 0.52), soil: shadeOf(r, 0.4), deep: shadeOf(r, 0.2), lip: shadeOf(r, 0.74) }); }   // gate: before a last boss the road is all in its darker colour
  function tornRoad(ctx, at, F, o) {
    const T = o.T, LF = o.LF, nu = o.nu || 7, nv = o.nv || 4, op = o.op || 0.07, sd = o.sd & 63, g0 = ctx.globalAlpha, GA = o.G == null ? g0 : o.G, S = soilOf(!(F > 0)), gw = o.gouge || 0, hop = o.hop || 1, u1 = 1 / (LENS.k > 0 ? LENS.k : 1.4), still = !!o.still;
    if (GA <= 0.004 || !(T > 0) || T >= LF) return; const t0 = Math.min(0.15, LF * 0.4), out = clamp01((LF - T) / 0.05), tail = clamp01((T - t0) / Math.max(0.08, LF - 0.03 - t0)); let W = 1;
    const put = (u, v, sx, sy, mv) => { const q = at(clamp01(u), clamp01(v)), w = q[2], X = F > 0 ? q[0] - sy * w / F : q[0] + sx * w, Y = F > 0 ? q[1] + sx * w : q[1] + sy * w; W = w; if (mv) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); };
    // the corners of the slabs, and a bend in each side: the same for every picture of one blow, never outside the shape
    const nd = (i, j) => i * (nv + 1) + j, N = (nu + 1) * (nv + 1); TORNQ.length = N * 2; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const a = rnd(sd, nd(i, j)), b = rnd(sd + 1, nd(i, j)); TORNQ[nd(i, j) * 2] = (i + (i === 0 ? a * 0.5 : i === nu ? -a * 0.5 : (a - 0.5) * 0.62)) / nu; TORNQ[nd(i, j) * 2 + 1] = (j + (j === 0 ? b * 0.2 : j === nv ? -b * 0.2 : (b - 0.5) * 0.56)) / nv; }
    const C = (i, j) => { const a = [nd(i, j), nd(i + 1, j), nd(i + 1, j + 1), nd(i, j + 1)], L = TORNL; L.length = 0; for (let k = 0; k < 4; k++) { const p = a[k], q = a[(k + 1) % 4], lo = Math.min(p, q), hi = Math.max(p, q), e = (rnd(sd + 2, lo * 37 + hi) - 0.5) * 0.3, su = Math.abs(p - q) > 1; L.push(TORNQ[p * 2], TORNQ[p * 2 + 1], (TORNQ[p * 2] + TORNQ[q * 2]) / 2 + (su ? 0 : e / nu), clamp((TORNQ[p * 2 + 1] + TORNQ[q * 2 + 1]) / 2 + (su ? e / nv : 0), 0, 1)); } return L; };
    const age = (u) => T - op * u, gap = (t) => (t <= 0 ? 0 : eOut(clamp01(t / 0.05)) * (1 - eIn2(tail)));
    ctx.globalAlpha = GA * out;
    // under the slabs it is dark
    ctx.beginPath(); let any = 0; for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const t = age((i + 0.5) / nu); if (t <= 0) continue; const L = C(i, j); any = 1; for (let k = 0; k < 16; k += 2) put(L[k], L[k + 1], 0, 0, !k); ctx.closePath(); }
    if (any) { const hot = o.hot ? 1 - clamp01((T - 0.06) / 0.2) : 0; ctx.fillStyle = hot > 0.55 ? o.hot : S.deep; ctx.fill(); if (hot > 0.02 && hot <= 0.55) { ctx.globalAlpha = GA * out * hot * 1.8; ctx.fillStyle = o.hot; ctx.fill(); ctx.globalAlpha = GA * out; } }
    // the furrow: a ragged trench that a head of earth runs along
    const M = 17, side = (i, z, q) => z * gw * (q ? 0.86 + 0.66 * rnd(sd + (z > 0 ? 21 : 22), i) : 0.5 + 0.55 * rnd(sd + (z > 0 ? 5 : 6), i)) * (i % 2 ? 1 : 0.86), wide = (u, i, h) => Math.min(1, Math.max(0, age(u)) / 0.045 + (h >= 1 ? 0.25 : 0)) * (1 - 0.94 * eIn2(tail)) * (i === 0 || (i === M && h >= 1) ? 0.45 : i === M ? 0 : 1);
    const furrow = (q) => { const h = clamp01(T / op); ctx.beginPath(); for (let e = 0; e < 2; e++) for (let k = 0; k <= M; k++) { const i = e ? M - k : k, u = (i + (i > 0 && i < M ? (rnd(sd + 23 + e, i) - 0.5) * 0.7 : 0)) / M * h; put(u, 0.5 + side(i, e ? 1 : -1, q) * wide(u, i, h), 0, 0, !e && !k); } ctx.closePath(); };
    if (gw) {   // the earth pushed up along it, the trench, and what lies in it: hollows and lumps, no two alike
      furrow(1); ctx.strokeStyle = S.side; ctx.lineWidth = 2.4 * u1; ctx.stroke(); ctx.fillStyle = S.lip; ctx.fill(); furrow(0); ctx.strokeStyle = INK; ctx.lineWidth = 2 * u1; ctx.stroke(); ctx.fillStyle = S.soil; ctx.fill();
      const nl = Math.round(nu * 1.6), lump = (z, k, dy) => { ctx.beginPath(); for (let i = 0; i < nl; i++) { const u = (i + 0.2 + 0.6 * rnd(sd + 24 + z, i)) / nl; if (age(u) <= 0) continue; const v = 0.5 + (rnd(sd + 26 + z, i) - 0.5) * gw * 0.95, r = gw * o.wd * (0.2 + 0.24 * rnd(sd + 28 + z, i)) * wide(u, 1, 1) * k; if (r < 0.7) continue; for (let j = 0; j < 7; j++) { const c = i + j * TAU / 7, q = r * (0.75 + 0.45 * rnd(sd + i, j + z)); put(u, v, Math.cos(c) * q * 1.25, Math.sin(c) * q * 0.62 - dy, !j); } ctx.closePath(); } };
      lump(0, 1.15, 0); ctx.fillStyle = S.deep; ctx.fill(); lump(1, 0.8, 0); ctx.fillStyle = S.deep; ctx.fill(); lump(1, 0.74, 2.2); ctx.fillStyle = S.side; ctx.fill();
    }
    // the slabs, from the far row to the near one: each has a side, hops when the blow passes and tilts away from it
    const row = (i, dn, all) => { ctx.beginPath(); let n = 0; for (let j = 0; j < nv; j++) {
      if (!all && ((i + j) & 1)) continue; const uc = (i + 0.5) / nu, vc = (j + 0.5) / nv, t0 = age(uc), t = t0 > 0 ? Math.max(0.002, t0 - 0.01 * rnd(sd + 7, nd(i, j))) : 0, dv = vc - 0.5; if (t <= 0 || (gw && Math.abs(dv) < gw * 0.8)) continue;
      const L = C(i, j), g = gap(t), kf = 1 - (0.2 + 0.16 * rnd(sd + 8, nd(i, j))) * g, v0 = (85 + 85 * rnd(sd + 3, nd(i, j))) * hop, h = still ? 0 : Math.max(0, v0 * t - 430 * t * t), tl = g * (5 + 5 * rnd(sd + 4, nd(i, j))) * hop, tv = gw ? (dv > 0 ? -1 : 1) : (rnd(sd + 9, nd(i, j)) - 0.5) * 2, tu = (rnd(sd + 10, nd(i, j)) - 0.5) * 1.6;
      for (let k = 0; k < 16; k += 2) { const u = uc + (L[k] - uc) * kf, v = vc + (L[k + 1] - vc) * kf; put(u, v, gw ? (dv > 0 ? 1 : -1) * 3 * g : 0, -(h + Math.max(0, tl * (0.55 + (L[k + 1] - vc) * nv * tv + (L[k] - uc) * nu * tu * 0.6)) - dn * 4.5 * g), !k); } ctx.closePath(); n++; } return n; };
    ctx.lineJoin = 'round'; for (let i = 0; i < nu; i++) { if (!row(i, 1, true)) continue; ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u1 * (1 - tail * tail); if (tail < 0.96) ctx.stroke(); ctx.fillStyle = S.side; ctx.fill(); row(i, 0, true); if (tail < 0.8) ctx.stroke(); ctx.fillStyle = S.top; ctx.fill(); if (row(i, 0, false)) { ctx.fillStyle = S.top2; ctx.fill(); } }
    // prints in the furrow: two rows, left and right in turn, pressed in as the hooves come down
    if (gw && o.print) { ctx.beginPath(); for (let i = 0; i < 9; i++) { const u = (i + 0.55) / 9.4, t = age(u) - 0.015; if (t <= 0) continue; const k = Math.min(1, t / 0.05) * (1 - tail) * 5.6, sx = (i & 1 ? 1 : -1) * 7.5; if (k < 0.8) continue;
      if (o.print === 'cloven') for (const z of [-1, 1]) { put(u, 0.5, sx + z * k * 0.18, -k, true); put(u, 0.5, sx + z * k * 0.95, -k * 0.2); put(u, 0.5, sx + z * k * 0.8, k * 0.75); put(u, 0.5, sx + z * k * 0.2, k * 0.6); ctx.closePath(); }
      else { for (let j = 0; j <= 8; j++) { const a = 2.5 + j / 8 * 4.4; put(u, 0.5, sx + Math.cos(a) * k, Math.sin(a) * k * 0.9, !j); } for (let j = 8; j >= 0; j--) { const a = 2.5 + j / 8 * 4.4; put(u, 0.5, sx + Math.cos(a) * k * 0.5, Math.sin(a) * k * 0.45); } ctx.closePath(); } }
      ctx.fillStyle = '#140A08'; ctx.fill(); ctx.strokeStyle = S.lip; ctx.lineWidth = 1.2 * u1; ctx.stroke(); }
    // clods of earth, thrown out to both sides; they turn, fall and are gone when they are down
    const nc = LENS.low ? Math.ceil((o.clods || 0) / 2) : o.clods || 0, clod = (k) => { let n = 0; ctx.beginPath(); for (let i = 0; i < nc; i++) { const u = (i + 0.3 + 0.5 * rnd(sd + 11, i)) / nc, t = age(u); if (t <= 0) continue; const z = i & 1 ? 1 : -1, v0 = (130 + 110 * rnd(sd + 12, i)) * Math.sqrt(hop), h = v0 * t - 380 * t * t, x = z * (6 + (50 + 90 * rnd(sd + 13, i)) * t), r = (3 + 3.6 * rnd(sd + 14, i)) * k * Math.min(1, 0.4 + t * 12); if (h < 0 && t > 0.05) continue; const a = i * 1.7 + (still ? 0 : t * z * (9 + 5 * rnd(sd, i)));
      for (let j = 0; j < 6; j++) { const b = a + j * TAU / 6, q = r * (0.72 + 0.5 * rnd(sd + 15 + i, j)); put(u, 0.5 + z * gw * 0.5, x + Math.cos(b) * q - (k < 1 ? r * 0.25 : 0), -h - 3 + Math.sin(b) * q * 0.86 - (k < 1 ? r * 0.35 : 0), !j); } ctx.closePath(); n++; } return n; };
    if (nc) { ctx.globalAlpha = GA; if (clod(1)) { ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u1; ctx.stroke(); ctx.fillStyle = S.side; ctx.fill(); clod(0.55); ctx.fillStyle = S.lip; ctx.fill(); } }
    ctx.globalAlpha = g0;
  }
  /* ---- H1: one mark per kind of blow. It lies on the road and covers exactly the shape that hurts; nothing closed, nothing that stands up as a hoop.
   * u runs along the blow (the angle of an arc, the length of a stripe, once round a circle), v from the attacker outwards (across, in a stripe) ---- */
  // colour of the inside, by family; the rim is the danger colour (jump blue for a low blow), the core white
  const BLOWC = { claw: '#FFC23A', blade: '#C8DCF4', cloth: '#F4E6C8', thread: '#FF6A5A', thrust: '#FFD86A', stomp: '#C99A64', spin: '#FFB04A', sound: '#C9A0FF' }, BLP = [0, 0, 1];
  // a stripe: slabs across it, half the width of its furrow, the prints in it, clods, how high it all jumps
  const TORN = { centaur_lunge: [4, 0.25, 'hoof', 16, 1], tusk_gore: [4, 0.22, 'cloven', 18, 1.1], bull_rush: [4, 0.25, 'cloven', 16, 1.15], pelta_bash: [4, 0.24, '', 10, 0.8], spear_jab: [4, 0.12, '', 9, 0.7], blade: [4, 0.07, '', 8, 0.6], thread: [4, 0.05, '', 6, 0.5], cloth: [4, 0.05, '', 6, 0.5], claw: [4, 0.2, '', 10, 0.8], thrust: [4, 0.2, '', 12, 0.9] };
  // blows of a mouth and how many jaws come down in an arc or a circle
  const BITES = { big_snap: 3, three_bites_down: 3, lap_snap: 3, long_necks: 6 };
  FX.blow = function (ctx, x, y, s, p, sd) {
    warpOn(s);
    const F = BLOWC[s.blow] ? s.blow : 'blade', T = p * num(s.life, 0.35), LF = num(s.life, 0.35), tail = clamp01((T - 0.13) / Math.max(0.12, LF - 0.13)), op = clamp01(T / 0.06), shp = s.shape, R = num(s.r, 60), r0 = num(s.r0, 0), ang = num(s.angle, PI), spr0 = num(s.spread, TAU), len = num(s.len, 300), wd = num(s.width, 60), dx = num(s.dir, -1) < 0 ? -1 : 1, side = (num(s.n, 0) & 1) ? -1 : 1;
    const cir = shp !== 'arc' && shp !== 'cone' && shp !== 'stripe', str = shp === 'stripe', low = !!s.low, RIM = low ? lowCol() : MAG, FILM = low ? '#2E7BFF' : '#E0286E', FAM = BLOWC[F], u1 = 1 / (LENS.k > 0 ? LENS.k : 1.6), ga = ctx.globalAlpha, G = ga * LENS.near, still = !!s.reduced;
    if (G <= 0.004) return;
    let uM = 1; if (str && LENS.z > 0 && FLAT > 0) for (uM = 1; uM > 0.3 && LENS.z / onRoad(x + dx * len * uM, y)[2] < 124; uM -= 0.02);   // the road ends there on the screen
    // a place in the shape: its road point goes to BLP; h: units above the road there
    const P = (u, v, h) => {
      let X, Y; if (str) { X = dx * len * Math.min(u, uM); Y = (v - 0.5) * wd * side; } else { const a = cir ? sd + side * u * TAU : ang + side * (u - 0.5) * spr0, r = lerp(cir ? 0 : r0, R, v); X = Math.cos(a) * r; Y = Math.sin(a) * r; }
      const q = onRoad(x + X, roadLat(s, y + Y)); BLP[0] = q[0]; BLP[1] = q[1]; BLP[2] = q[2]; if (h && FLAT > 0) BLP[0] += h * q[2] / FLAT; else if (h) BLP[1] -= h; return BLP;
    };
    const to = (u, v, mv, h) => { const q = P(u, v, h); if (mv) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); };
    // a band from u0 to u1 whose middle is c(q) and half its width t(q), q from 0 at its tail to 1 at its head
    const band = (a, b, n, c, t, k) => { if (b - a < 0.012) return; for (let i = 0; i <= n; i++) { const q = i / n; to(lerp(a, b, q), clamp(c(q) + t(q) * k, 0, 1), !i); } for (let i = n; i >= 0; i--) { const q = i / n; to(lerp(a, b, q), clamp(c(q) - t(q) * k, 0, 1)); } ctx.closePath(); };
    // ink, rim, family colour, white: the same shape drawn thinner each time
    const layers = (draw, k2, k3) => { ctx.beginPath(); draw(1); ctx.globalAlpha = G; ctx.strokeStyle = INK; ctx.lineWidth = 4.6 * u1; ctx.stroke(); ctx.fillStyle = RIM; ctx.fill(); ctx.beginPath(); draw(k2); ctx.fillStyle = FAM; ctx.fill(); if (k3 > 0) { ctx.beginPath(); draw(k3); ctx.fillStyle = WHITE; ctx.fill(); } };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // where it hurts: a film that covers the whole shape at once and then tears into streaks in the direction of the blow
    const N = cir ? 13 : Math.max(5, Math.round(spr0 / 0.24)), gap = tail * tail * 0.5;
    if (str) {   // a stripe: the road itself is torn open along it, and runs on with it (26 Dec: it was a flat board of red streaks)
      const go = num(s.roadX, 0), Z = TORN[s.move] || TORN[F] || TORN.thrust; if (s.blRoad == null) s.blRoad = go; x -= clamp(go - s.blRoad, 0, 200);
      tornRoad(ctx, (u, v) => P(u, v), FLAT, { T, LF, G, sd, wd, still, nu: Math.max(4, Math.round(len / 42)), nv: Z[0], gouge: Z[1], print: Z[2], clods: Z[3], hop: Z[4], op: 0.075 }); ctx.lineCap = 'round';
    } else {
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const a = (i + gap * (0.7 + 0.6 * rnd(sd, i))) / N, b = (i + 1 - gap * (0.7 + 0.6 * rnd(sd + 1, i))) / N, st = clamp01(tail * 1.3 - 0.3 * rnd(sd + 2, i)); if (b <= a) continue;
      for (let j = 0; j <= 3; j++) to(lerp(a, b, j / 3), op, !j); for (let j = 3; j >= 0; j--) to(lerp(a, b, j / 3), st * op);
      ctx.closePath();
    }
    ctx.globalAlpha = G * (0.44 - 0.16 * tail); ctx.fillStyle = FILM; ctx.fill();
    // its true edge: short tapering pieces, a third of the way round
    ctx.beginPath();
    for (let i = 0; i < N; i++) {
      const a = (i + 0.18 + tail * 0.3) / N, b = (i + 0.78 - tail * 0.3) / N; if (b <= a) continue; const w = 0.035 * (1 - tail);
      if (i % 2) continue; for (let j = 0; j <= 4; j++) to(lerp(a, b, j / 4), op, !j); for (let j = 3; j > 0; j--) to(lerp(a, b, j / 4), op - w * Math.sin(j / 4 * PI));
      ctx.closePath();
    }
    ctx.globalAlpha = G * (1 - tail * tail); ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u1; ctx.stroke(); ctx.fillStyle = RIM; ctx.fill();
    }
    const hd = eOut(clamp01(T / 0.1)), tl = eIn2(tail), dust = (n, f) => { for (let i = 0; i < n; i++) { const q = f(i), u = clamp01(T / LF * 1.1 - 0.08 * (i % 3)); if (u <= 0 || u >= 1) continue; const m = P(clamp01(q[0]), clamp01(q[1])); ctx.globalAlpha = G; const X = m[0], Y = m[1], w = m[2]; if (FLAT > 0) blowPuff(ctx, X, Y, w, 'dust', (7 + 5 * rnd(sd + 3, i)) * (u < 0.35 ? 0.4 + 0.6 * u / 0.35 : 1 - 0.85 * (u - 0.35) / 0.65), i * 3 + (T * 14 | 0), 4 + 12 * u); } };
    if (F === 'claw' && BITES[s.move]) {   // jaws, not claws: every tooth leaves a hole in the road, two rows to a jaw, and the road runs on with them (three coloured rips along a lane looked like a striped towel)
      const go = num(s.roadX, 0), X0 = x, S = soilOf(!(FLAT > 0)), nj = str ? 3 : BITES[s.move], v0 = str ? 0.5 : cir ? 0.8 : 0.76, rr = str ? wd * 0.3 : Math.min(36, R * 0.24), ul = Math.max(1, str ? len : (cir ? TAU : spr0) * lerp(cir ? 0 : r0, R, v0)), vl = Math.max(1, str ? wd : R - (cir ? 0 : r0)), shut = 1 - eIn2(tail);
      if (!str) { if (s.blRoad == null) s.blRoad = go; x = X0 - clamp(go - s.blRoad, 0, 120); }
      const holes = (k) => { let n = 0; ctx.beginPath(); for (let j = 0; j < nj; j++) { const u0 = str ? 0.2 + 0.27 * j : (j + 0.5) / nj, t = T - (str ? 0.05 * j : 0.012 * (j % 3)); if (t <= 0) continue; const g = eOut(clamp01(t / 0.045)) * shut; if (g < 0.05) continue;
        for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * TAU + (rnd(sd + j, i) - 0.5) * 0.2, big = i % 5 === 1 || i % 5 === 3 ? 1.35 : 0.9, z = rr * (0.2 + 0.05 * rnd(sd + 3 + j, i)) * big * g * k, ca = Math.cos(a), sa = Math.sin(a), h = (f, w, m) => to(u0 + (ca * (rr * 1.05 + f * z) - sa * w * z) / ul, clamp(v0 + (sa * (rr + f * z) + ca * w * z) / vl, 0.01, 0.99), m); h(1.5, 0, true); h(0.5, 0.72); h(-0.7, 0.6); h(-1, 0); h(-0.7, -0.6); h(0.5, -0.72); ctx.closePath(); n++; } } return n; };
      ctx.globalAlpha = G; if (holes(1.5)) { ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u1; ctx.stroke(); ctx.fillStyle = S.lip; ctx.fill(); holes(1); ctx.fillStyle = S.deep; ctx.fill(); }
      dust(6, (i) => (str ? [0.12 + 0.14 * i, i & 1 ? 1 : 0] : [(i + 0.3) / 6, 0.92])); x = X0;
    } else if (F === 'claw') {   // three rips, opening the way the paw goes, torn edges
      const V = [0.32, 0.62, 0.9];
      layers((k) => { for (let j = 0; j < 3; j++) { const h = eOut(clamp01((T - j * 0.012) / 0.1)), a = lerp(0.05, 1, eIn2(clamp01(tail * 1.25 - j * 0.12))); band(a, lerp(0.05, 0.95, h), 11, (q) => V[j] + 0.07 * Math.sin(lerp(a, 0.95, q) * PI) - 0.05, (q) => (0.095 * Math.pow(Math.sin(Math.min(1, 0.06 + q * 0.94) * PI), 0.7) + (k === 1 ? 0.035 * rnd(sd + j * 7, Math.round(q * 11)) : 0)) * (1 - tail * 0.45), k); } }, 0.6, 0.26);
      dust(4, (i) => [hd * (0.35 + 0.2 * i), 0.55 + 0.14 * i]);
    } else if (F === 'blade' && str) {   // the string lashes down the road: a thin whip of light that is gone in an eighth of a second; what it leaves is the cut
      const q0 = eIn2(clamp01((T - 0.05) / 0.11)), q1 = eOut(clamp01(T / 0.07)), w0 = still ? 0 : T * 34; if (q0 < 0.98) layers((k) => band(q0, q1, 18, (q) => 0.5 + 0.34 * Math.sin(q * 8.4 - w0) * (0.3 + 0.7 * q) * (1 - 0.7 * q0), (q) => 0.05 * Math.sin(Math.min(1, 0.12 + q * 0.95) * PI) + 0.008, k), 0.62, 0.26);
      dust(5, (i) => [0.2 + 0.17 * i, i & 1 ? 0.75 : 0.25]);
    } else if (F === 'blade') {   // one crescent: a hair at its tail, thick at its head
      const c = (q) => 0.985 - 0.3 * Math.pow(q, 1.5), t = (q) => 0.3 * Math.pow(q, 1.5) * (q > 0.88 ? Math.sqrt(Math.max(0, (1 - q) / 0.12)) : 1) + 0.008;
      layers((k) => band(lerp(0, 1, tl), hd, 16, k < 0.5 ? (q) => c(q) + t(q) * 0.55 : c, (q) => t(q) * (1 - 0.5 * tail), k), 0.7, 0.2);
      ctx.beginPath(); for (let j = 0; j < 3; j++) { const b = hd * (0.92 - 0.1 * j), a = lerp(b - 0.42 + 0.06 * j, b, tail), v = 0.24 + 0.13 * j; for (let i = 0; i <= 6; i++) to(clamp01(lerp(a, b, i / 6)), v, !i); }   // the air it cuts
      ctx.globalAlpha = G * 0.85 * (1 - tail); ctx.strokeStyle = WHITE; ctx.lineWidth = 1.9 * u1; ctx.stroke();
      dust(3, (i) => [hd - 0.04 * i, 0.55 + 0.2 * i]);
    } else if (F === 'cloth' || F === 'thread') {   // a smear that runs out in waves, and its tip that snaps
      const th = F === 'thread', w0 = still ? 0 : T * 16, wav = (q, j) => 0.56 + (th ? 0.3 : 0.2) * Math.sin(q * 7.4 - w0 + j * 0.5) * (0.35 + 0.65 * q) * (1 - 0.6 * tail) + (th ? 0.05 * (j - 1) : 0);
      if (th) layers((k) => { for (let j = 0; j < 3; j++) band(tl, hd, 18, (q) => wav(q, j), () => (str ? 0.055 : 0.026) * (1 - 0.6 * tail), k); }, 0.62, 0);
      else {
        layers((k) => band(tl, hd, 18, (q) => wav(q, 0), (q) => (0.1 + 0.2 * Math.sin(Math.min(1, q * 1.12) * PI * 0.94)) * (1 - 0.5 * tail), k), 0.78, 0);
        ctx.beginPath(); for (let j = 0; j < 5; j++) { const a = 0.14 + 0.17 * j, w = 0.03 + 0.012 * (j % 3); for (const g of [0, 1]) for (let i = 0; i <= 4; i++) { const f = g ? 1 - i / 4 : i / 4, q = a + 0.05 * f + g * w; to(lerp(tl, hd, clamp01(q)), clamp01(wav(q, 0) - 0.2 + 0.36 * f * (0.7 + 0.3 * rnd(sd, j))), !g && !i); } ctx.closePath(); }   // the shadow of its folds, across it
        ctx.globalAlpha = G * (1 - tail) * 0.8; ctx.fillStyle = '#C08A78'; ctx.fill();
      }
      const sn = clamp01((T - 0.07) / 0.12); if (sn > 0 && sn < 1) { const m = P(Math.min(0.97, hd), clamp(wav(1, 0), 0.2, 0.9)), X = m[0], Y = m[1], r = (9 + 13 * eOut(sn)) * m[2]; ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i * TAU / 14 + sd, d = i & 1 ? r * 0.42 * (1 - sn) : r; if (i) ctx.lineTo(X + Math.cos(a) * d / (FLAT > 0 ? 1 : 1), Y + Math.sin(a) * d); else ctx.moveTo(X + Math.cos(a) * d, Y + Math.sin(a) * d); } ctx.closePath(); ctx.globalAlpha = G; ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u1; ctx.stroke(); ctx.fillStyle = WHITE; ctx.fill(); }
      dust(3, (i) => [hd * (0.6 + 0.17 * i), 0.6 + 0.12 * i]);
    } else if (F === 'thrust') {   // the torn road says it all; dust rolls away from both sides of it
      dust(8, (i) => [0.12 + 0.11 * i, i & 1 ? 1 : 0]);
    } else if (F === 'stomp') {   // the road cracks open from the hoof, five slabs jump and fall back
      const go = num(s.roadX, 0); if (s.blRoad == null) s.blRoad = go; const mv = clamp(go - s.blRoad, 0, 120), X0 = x; x = X0 - mv;   // the cracks belong to the road and run with it
      ctx.beginPath(); const nc = cir ? 9 : 7;
      for (let i = 0; i < nc; i++) { const u = cir ? i / nc : 0.06 + 0.88 * i / (nc - 1), L = (0.62 + 0.34 * rnd(sd + 5, i)) * hd, k1 = (rnd(sd + 6, i) - 0.5) * (cir ? 0.07 : 0.12), w = (cir ? 0.014 : 0.026) * (1 - 0.8 * tail), q1 = clamp01(u + k1), q2 = clamp01(u - k1 * 0.6); to(u - w, 0.05, true); to(q1 - w * 0.8, L * 0.45); to(q2 - w * 0.4, L * 0.75); to(clamp01(u + k1 * 0.8), L); to(q2 + w * 0.4, L * 0.72); to(q1 + w * 0.9, L * 0.42); to(u + w, 0.05); ctx.closePath(); }
      ctx.globalAlpha = G * (1 - tail * tail); ctx.strokeStyle = '#F0C890'; ctx.lineWidth = 3.4 * u1; ctx.stroke(); ctx.fillStyle = '#2A1810'; ctx.fill();
      const slab = (top) => { ctx.beginPath(); for (let i = 0; i < 5; i++) { const v0 = 120 + 70 * rnd(sd + 8, i), g0 = 780, h = Math.max(0, v0 * T - g0 / 2 * T * T), u = cir ? (i + 0.5) / 5 + 0.05 : 0.12 + 0.19 * i, v = 0.36 + 0.4 * rnd(sd + 9, i) + 0.1 * hd, z = (8 + 5 * rnd(sd + 10, i)) * (1 - 0.75 * tail), a = i * 1.3 + (still ? 0 : (h > 0 ? T : 2 * v0 / g0) * (i & 1 ? 8 : -8)), m = P(clamp01(u), v), bx = m[0] + (FLAT > 0 ? h * m[2] / FLAT : 0), by = m[1] - (FLAT > 0 ? 0 : h), sq = FLAT > 0 ? 1 / Math.max(0.3, FLAT) : 1, tk = top ? 0 : 5; for (let j = 0; j < 5; j++) { const b = a + j * TAU / 5, rr = z * (0.8 + 0.35 * rnd(sd + i, j)) * m[2]; const px = bx + Math.sin(b) * rr * 0.62 * (FLAT > 0 ? sq : 1) - tk * m[2] * (FLAT > 0 ? sq : 0), py = by + Math.cos(b) * rr; if (j) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath(); } };
      slab(false); ctx.globalAlpha = G; ctx.strokeStyle = INK; ctx.lineWidth = 4 * u1; ctx.stroke(); ctx.fillStyle = '#8A5A34'; ctx.fill(); slab(true); ctx.stroke(); ctx.fillStyle = '#DDB27C'; ctx.fill();
      dust(6, (i) => [cir ? i / 6 + 0.04 : 0.08 + 0.17 * i, 0.5 + 0.45 * hd]); x = X0;
    } else if (F === 'spin') {   // two trailing arcs that chase each other
      const tr = still ? 0.5 : 1.15, tm = T / Math.min(LF, 0.42), sl = cir ? 0.4 : 0.46;
      layers((k) => { for (let j = 0; j < 2; j++) { const h = cir ? j * 0.5 + tm * tr : clamp01(tm * 1.7 - j * 0.42), l = sl * Math.min(1, T / 0.09) * (1 - tl), c = (q) => 0.94 - 0.2 * q, t = (q) => 0.17 * Math.pow(q, 1.2) * (q > 0.86 ? Math.sqrt(Math.max(0, (1 - q) / 0.14)) : 1) + 0.006; band(cir ? h - l : Math.max(tail, h - l), h, 13, c, t, k); } }, 0.66, 0.24);
      dust(4, (i) => [((cir ? tm * tr : tm) + (i & 1) * 0.5 - 0.06 * i + 4) % 1, 0.96]);
    } else {   // sound: three broken arcs that travel outwards, and what rides on them
      layers((k) => { for (let j = 0; j < 3; j++) { const v = clamp01(0.16 + 0.27 * j + 0.5 * T / LF), w = 0.034 * (v > 0.95 ? (1 - v) / 0.05 : 1) * Math.min(1, T / 0.06) * (1 - 0.5 * tail); if (w < 0.004) continue; const m = cir ? 5 : 3; for (let i = 0; i < m; i++) { const a = (i + 0.06 + 0.22 * ((i + j) % 2) + 0.3 * tail) / m, b = (i + 0.86 - 0.12 * ((i + j) % 2) - 0.3 * tail) / m; band(a, b, 9, (q) => v + 0.012 * Math.sin(q * 15 + j - T * 30), (q) => w * Math.min(1, 2.6 * Math.sin(q * PI)) + 0.003, k); } } }, 0.6, 0);
      for (let i = 0; i < 4; i++) { const u = cir ? i / 4 + 0.1 : 0.16 + 0.23 * i, m = P(u, clamp01(0.3 + 0.6 * T / LF + 0.1 * (i & 1))), h = 12 + 22 * Math.sin(clamp01(T / LF) * PI * 0.8) + (i & 1) * 6; ctx.globalAlpha = G * (1 - eIn2(tail)); if (s.move === 'low_chord') standRaw(ctx, spr('note', true, i & 1), m[0], m[1], m[2], 1.5 * (1 - 0.5 * tail), h); else blowPuff(ctx, m[0], m[1], m[2], s.move === 'swine_ripple' ? 'pink' : i & 1 ? 'smoke' : 'haze', 9 * (1 - 0.7 * tail) * Math.min(1, 0.4 + T / 0.08), i * 2 + (T * 12 | 0), h); }
    }
    ctx.globalAlpha = ga;
  };
  /** A picture that stands up at a place whose road point is known already (X, Y in the drawing, w its size there), lift units above it. */
  function standRaw(ctx, sp, X, Y, w, k, lift) {
    if (!sp || !sp.c || !(k > 0)) return; ctx.save(); ctx.translate(X, Y);
    if (FLAT > 0) { ctx.rotate(PI / 2); ctx.scale(k * w, k * w / FLAT); unskew(ctx); } else ctx.scale(k, k);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay - (lift || 0) / k, sp.w, sp.h); ctx.restore();
  }
  function blowPuff(ctx, X, Y, w, col, r, f, lift) { if (r < 0.8) return; const k = r / 10; standRaw(ctx, sprAt('pf_' + col, pxNow() * k * (FLAT > 0 ? w : 1), ((f % 8) + 8) % 8), X, Y, w, k, lift); }

  /* ---- H2: Poison Ring, Venom Ring. A low lip of poison runs out over the whole circle that hurts in the 0.12 s it hurts, and dries as a wet film ---- */
  const WAVEC = { medea: ['#7B3FF2', '#3E1A8C', '#C9A8FF'], deianira: ['#2F5A28', '#16280F', '#7CFF6B'] };
  FX.venom_wave = function (ctx, x, y, s, p, sd) {
    warpOn(s);
    const T = p * num(s.life, 0.55), R = num(s.r, 190), out = clamp01(T / 0.12), rr = R * lerp(0.2, 1, eOut(out)), dry = clamp01((T - 0.14) / Math.max(0.1, num(s.life, 0.55) - 0.14)), C = WAVEC[s.pal] || WAVEC.medea, ga = ctx.globalAlpha, G = ga * LENS.near, u1 = 1 / (LENS.k > 0 ? LENS.k : 1.6);
    if (G <= 0.004) return;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // the film: one sheet, that parts into pools and shrinks as it dries
    const y0 = num(s.ry0, y - R), y1 = num(s.ry1, y + R), hy = Math.min(R, Math.max(y1 - y, y - y0)), pools = (k) => { ctx.beginPath(); for (let i = 0; i < 26; i++) { const a = i * 2.39996 + sd, d = Math.sqrt((i + 0.5) / 26), cx = Math.cos(a) * d * rr, cy = Math.sin(a) * d * hy * rr / R, m = (0.33 - 0.3 * Math.min(1, dry * (0.8 + 0.6 * rnd(sd, i)))) * rr * k; if (m < 2) continue; for (let j = 0; j <= 10; j++) { const b = j * TAU / 10, w = 1 + 0.14 * Math.sin(b * 3 + i); let X = cx + Math.cos(b) * m * w, Y = cy + Math.sin(b) * m * w * 0.8; const l = Math.hypot(X, Y); if (l > rr) { X *= rr / l; Y *= rr / l; } const q = onRoad(x + X, roadLat(s, y + Y)); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); } };
    pools(1); ctx.globalAlpha = G * lerp(0.7, 0.45, dry); ctx.fillStyle = C[1]; ctx.fill(); if (dry < 0.85) { pools(0.62); ctx.globalAlpha = G * 0.5 * (1 - dry); ctx.fillStyle = C[0]; ctx.fill(); }
    // the lip: far side first, then the side that comes at the runner. Its height is 0 where the poison starts, 26 at the full speed, and falls flat at the edge
    const fall = clamp01((T - 0.1) / 0.13), H = 26 * Math.min(1, 0.35 + out) * (1 - eIn2(fall)); if (H > 1) for (const sg of [1, -1]) {
      const nb = sg > 0 ? 4 : 7, L = []; for (let i = 0; i <= nb * 4; i++) { const v = i / (nb * 4), Y = lerp(Math.max(y0 - y, -rr * 0.98), Math.min(y1 - y, rr * 0.98), v), X = sg * Math.sqrt(Math.max(0, rr * rr - Y * Y)), q = onRoad(x + X, y + Y), b = Math.abs(Math.sin(v * nb * PI)), j = Math.min(nb - 1, Math.floor(v * nb)); L.push(q[0], q[1], q[2], H * (0.35 + 0.65 * Math.pow(b, 0.6)) * (0.75 + 0.35 * rnd(sd + sg, j))); }
      const lip = (k, lo) => { ctx.beginPath(); for (let i = 0; i < L.length; i += 4) { const X = L[i] - lo * L[i + 2]; if (i) ctx.lineTo(X, L[i + 1]); else ctx.moveTo(X, L[i + 1]); } for (let i = L.length - 4; i >= 0; i -= 4) { const h = L[i + 3] * k * L[i + 2]; ctx.lineTo(L[i] + (FLAT > 0 ? h / FLAT : 0), L[i + 1] - (FLAT > 0 ? 0 : h)); } ctx.closePath(); };
      ctx.globalAlpha = G; lip(1, 0); ctx.strokeStyle = INK; ctx.lineWidth = 4.4 * u1; ctx.stroke(); ctx.fillStyle = C[1]; ctx.fill(); lip(0.72, 0); ctx.fillStyle = C[0]; ctx.fill();
      ctx.beginPath(); for (let j = 0; j < nb; j++) { const i = (j * 4 + 2) * 4, h = L[i + 3] * 0.8 * L[i + 2], X = L[i] + (FLAT > 0 ? h / FLAT : 0), Y = L[i + 1] - (FLAT > 0 ? 0 : h), r = 2.6 * L[i + 2]; ctx.moveTo(X, Y - r * 1.6); ctx.lineTo(X + r * 0.7, Y); ctx.lineTo(X, Y + r * 1.6); }
      ctx.strokeStyle = C[2]; ctx.lineWidth = 2.6 * u1; ctx.stroke();   // the light on every crest
      ctx.beginPath(); for (let i = 0; i + 8 < L.length; i += 12) { ctx.moveTo(L[i], L[i + 1]); ctx.lineTo(L[i + 4], L[i + 5]); ctx.lineTo(L[i + 8], L[i + 9]); } ctx.strokeStyle = MAG; ctx.lineWidth = 3 * u1; ctx.stroke();   // the edge that hurts
    }
    // drops thrown off the lip
    ctx.beginPath(); for (let i = 0; i < 9; i++) { const u = clamp01((T - 0.05) / 0.3); if (u <= 0 || u >= 1) continue; const a = PI + (rnd(sd + 4, i) - 0.5) * 2.6, d = rr * (0.8 + 0.18 * u), h = 60 * u * (1 - u) * (0.6 + 0.8 * rnd(sd + 5, i)), q = onRoad(x + Math.cos(a) * d, roadLat(s, y + Math.sin(a) * d)), X = q[0] + (FLAT > 0 ? (h + 8) * q[2] / FLAT : 0), Y = q[1] - (FLAT > 0 ? 0 : h + 8), r = 3.4 * (1 - u * 0.7) * q[2], ex = FLAT > 0 ? 1 / Math.max(0.3, FLAT) : 1; ctx.moveTo(X + r * ex, Y); ctx.ellipse(X, Y, r * ex, r, 0, 0, TAU); }
    ctx.globalAlpha = G; ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * u1; ctx.stroke(); ctx.fillStyle = C[2]; ctx.fill();
    ctx.globalAlpha = ga;
  };
  /* ==== ANIM P2 END ==== */

  // ---------------------------------------------------------------- telegraphs
  // Flat red shapes under the sprites (§14.4): fill 0.30, stroke 0.9 with a pulsing edge, and a brighter
  // progress element that grows as t runs 0 -> 1 toward firing. Colour is always backed by shape.
  const TG_FILL = 0.3, TG_STROKE = 0.9;
  const CHEV = [-1, -1];
  function tgPulse() { return 0.75 + 0.25 * Math.sin(NOW * 14); }
  function tgStroke(ctx, col, w) {
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * TG_STROKE * tgPulse(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.globalAlpha = ga;
  }
  function tgFill(ctx, col, a) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = ga; }
  // chevrons ( > or < ) along a band: x0..x1 at y, pointing dir (+1 right, -1 left)
  // One chevron per tile, cached per size, colour, direction and pixel bucket, then blitted 1:1 along the
  // band: cheaper than stroking a round-capped polyline per chevron on a software canvas.
  const CHEV_TILE = new Map();
  function chevTile(ctx, h, dir, col) {
    const hq = Math.round(h * 2) / 2, key = col + (dir < 0 ? '<' : '>') + hq + '@' + RESI;
    let e = CHEV_TILE.get(key);
    if (e !== undefined) return e;
    e = null;
    const step = Math.max(24, hq * 1.1), w = hq * 0.32, lw = Math.max(2, hq * 0.09), th = hq * 0.6 + lw * 2 + 2, R = RES;
    const c = mk(step * R, th * R);
    if (c) {
      const g = c.getContext('2d');
      g.scale(c.width / step, c.height / th);
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
      const cx = step / 2, cy = th / 2;
      g.beginPath(); g.moveTo(cx - w * dir, cy - hq * 0.3); g.lineTo(cx + w * dir * 0.2, cy); g.lineTo(cx - w * dir, cy + hq * 0.3); g.stroke();
      e = { c: c, step: step, th: th, w: c.width / R, h: c.height / R };
    }
    if (CHEV_TILE.size > 32) CHEV_TILE.clear();
    CHEV_TILE.set(key, e);
    return e;
  }
  function chevrons(ctx, x0, x1, y, h, dir, col, a, scroll) {
    const ga = ctx.globalAlpha, step = Math.max(24, h * 1.1), w = h * 0.32;
    const off = ((NOW * scroll * dir) % step + step) % step;
    const tile = chevTile(ctx, h, dir, col);
    if (tile) {
      // whole tiles only, so no chevron is cut at the band's ends
      const st = tile.step, o = x0 + (((NOW * scroll * dir) % st + st) % st) - st;
      const i0 = Math.ceil((x0 + w - o) / st - 0.5), i1 = Math.floor((x1 - w - o) / st - 0.5);
      if (i1 >= i0) {
        ctx.globalAlpha = ga * a;
        const R = RES, ty = Math.round((y - tile.th / 2) * R) / R;
        for (let i = i0; i <= i1; i++) ctx.drawImage(tile.c, Math.round((o + i * st) * R) / R, ty, tile.w, tile.h);
        ctx.globalAlpha = ga;
      }
      return;
    }
    ctx.globalAlpha = ga * a; ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, h * 0.09); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let cx = x0 + off - step; cx < x1 + step; cx += step) {
      if (cx < x0 + w || cx > x1 - w) continue;
      ctx.moveTo(cx - w * dir, y - h * 0.3); ctx.lineTo(cx + w * dir * 0.2, y); ctx.lineTo(cx - w * dir, y + h * 0.3);
    }
    ctx.stroke(); ctx.globalAlpha = ga;
  }
  function pigGlyph(ctx, x, y, k, col) {
    // a simple pig face: the Swine Hex circle carries it (§7.4)
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(0, 0, 12, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(-13, -15); ctx.lineTo(-5, -11); ctx.closePath(); ctx.moveTo(10, -7); ctx.lineTo(13, -15); ctx.lineTo(5, -11); ctx.closePath(); ctx.fill();
    ctx.beginPath(); pE(ctx, 0, 3, 5.4, 4, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(-2, 3, 1.3, 0, TAU); ctx.arc(2, 3, 1.3, 0, TAU); ctx.arc(-5, -3.6, 1.4, 0, TAU); ctx.arc(5, -3.6, 1.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
  function tgCircle(ctx, x, y, r, t, col, tg) {
    if (r <= 0) return;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    tgFill(ctx, col, TG_FILL);
    tgStroke(ctx, col, 2.6);
    if (t > 0) { ctx.beginPath(); ctx.arc(x, y, r * t, 0, TAU); tgFill(ctx, col, 0.22); }
    // inner ring tightens toward the moment of impact
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.7; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.setLineDash(DASH_SHORT);
    ctx.beginPath(); ctx.arc(x, y, Math.max(2, r * (1 - 0.85 * t)), 0, TAU); ctx.stroke(); ctx.setLineDash(NOD);
    ctx.globalAlpha = ga;
    if (tg.glyph === 'pig') pigGlyph(ctx, x, y, clamp(r / 40, 0.6, 1.8), col);
    else if (r >= 24) {
      // a cross-hair cue so the colour is backed by shape
      ctx.globalAlpha = ga * 0.55; ctx.strokeStyle = col; ctx.lineWidth = 2;
      const c = Math.min(10, r * 0.25);
      ctx.beginPath(); ctx.moveTo(x - c, y); ctx.lineTo(x + c, y); ctx.moveTo(x, y - c); ctx.lineTo(x, y + c); ctx.stroke();
      ctx.globalAlpha = ga;
    }
  }
  function tgCone(ctx, x, y, ang, spread, len, t, col) {
    if (len <= 0) return;
    const h = Math.min(PI, spread / 2);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len, ang - h, ang + h); ctx.closePath();
    tgFill(ctx, col, TG_FILL); tgStroke(ctx, col, 2.4);
    if (t > 0) { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, len * t, ang - h, ang + h); ctx.closePath(); tgFill(ctx, col, 0.22); }
    // range arcs
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.45; ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(x, y, len * 0.5, ang - h, ang + h); ctx.moveTo(x + Math.cos(ang - h) * len * 0.75, y + Math.sin(ang - h) * len * 0.75); ctx.arc(x, y, len * 0.75, ang - h, ang + h); ctx.stroke();
    ctx.globalAlpha = ga;
  }
  function tgBand(ctx, x0, x1, y, h, t, dir, col, safe) {
    if (x1 - x0 <= 0 || h <= 0) return;
    const fc = safe ? SAFE : col;
    ctx.beginPath(); ctx.rect(x0, y - h / 2, x1 - x0, h);
    tgFill(ctx, fc, safe ? 0.2 : TG_FILL);
    // the stroke runs along the long edges only (a band, not a box)
    ctx.beginPath(); ctx.moveTo(x0, y - h / 2); ctx.lineTo(x1, y - h / 2); ctx.moveTo(x0, y + h / 2); ctx.lineTo(x1, y + h / 2);
    tgStroke(ctx, fc, 2.4);
    if (t > 0 && !safe) {
      // progress fills from the side the danger comes from
      const w = (x1 - x0) * t;
      ctx.beginPath(); if (dir < 0) ctx.rect(x1 - w, y - h / 2, w, h); else ctx.rect(x0, y - h / 2, w, h);
      tgFill(ctx, col, 0.2);
    }
    if (dir !== 0) chevrons(ctx, x0, x1, y, h * 0.8, dir, safe ? SAFE : WHITE, safe ? 0.9 : 0.55, 60);
  }
  function tgColumn(ctx, x, w, t, col) {
    const H = viewH();
    ctx.beginPath(); ctx.rect(x - w / 2, -10, w, H + 20);
    tgFill(ctx, col, TG_FILL * 0.8);
    ctx.beginPath(); ctx.moveTo(x - w / 2, -10); ctx.lineTo(x - w / 2, H + 10); ctx.moveTo(x + w / 2, -10); ctx.lineTo(x + w / 2, H + 10);
    tgStroke(ctx, col, 2.2);
    if (t > 0) { ctx.beginPath(); ctx.rect(x - w / 2, -10, w, (H + 20) * t); tgFill(ctx, col, 0.18); }
    // downward chevrons: something falls here
    const ga = ctx.globalAlpha, step = 46, off = (NOW * 70) % step;
    ctx.globalAlpha = ga * 0.6; ctx.strokeStyle = WHITE; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let y = off; y < H; y += step) { ctx.moveTo(x - w * 0.22, y - 6); ctx.lineTo(x, y + 4); ctx.lineTo(x + w * 0.22, y - 6); }
    ctx.stroke(); ctx.globalAlpha = ga;
  }
  function tgLine(ctx, x, y, x2, y2, w, t, col) {
    const ga = ctx.globalAlpha;
    ctx.lineCap = 'round';
    if (w > 6) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2);
      ctx.globalAlpha = ga * TG_FILL; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    }
    // the aim line: dashed, marching toward the target
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x2, y2);
    ctx.globalAlpha = ga * 0.35; ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.setLineDash(DASH_AIM); ctx.lineDashOffset = -NOW * 40; ctx.stroke();
    ctx.globalAlpha = ga * TG_STROKE * tgPulse(); ctx.strokeStyle = col; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.setLineDash(NOD);
    if (t > 0) {
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(lerp(x, x2, t), lerp(y, y2, t));
      ctx.globalAlpha = ga * 0.9; ctx.strokeStyle = col; ctx.lineWidth = 1.4; ctx.stroke();
    }
    // arrowhead at the far end
    const a = Math.atan2(y2 - y, x2 - x);
    ctx.globalAlpha = ga * TG_STROKE; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x2 + Math.cos(a) * 7, y2 + Math.sin(a) * 7); ctx.lineTo(x2 + Math.cos(a + 2.5) * 9, y2 + Math.sin(a + 2.5) * 9); ctx.lineTo(x2 + Math.cos(a - 2.5) * 9, y2 + Math.sin(a - 2.5) * 9); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = ga;
  }
  function tgArc(ctx, x, y, r0, r, ang, spread, t, col) {
    if (r <= 0) return;
    const full = !(spread > 0) || spread >= TAU - 0.01;
    const h = full ? PI : spread / 2;
    r0 = clamp(r0, 0, r - 2);
    ctx.beginPath();
    if (full) { ctx.arc(x, y, r, 0, TAU); if (r0 > 0) { ctx.moveTo(x + r0, y); ctx.arc(x, y, r0, 0, TAU, true); } }
    else { ctx.arc(x, y, r, ang - h, ang + h); ctx.arc(x, y, r0, ang + h, ang - h, true); ctx.closePath(); }
    tgFill(ctx, col, TG_FILL); tgStroke(ctx, col, 2.4);
    if (t > 0 && !full) {
      // the sweep fills in the direction it will travel
      ctx.beginPath(); ctx.arc(x, y, r, ang - h, ang - h + spread * t); ctx.arc(x, y, r0, ang - h + spread * t, ang - h, true); ctx.closePath();
      tgFill(ctx, col, 0.22);
    } else if (t > 0) { ctx.beginPath(); ctx.arc(x, y, lerp(r0, r, t), 0, TAU); const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.6; ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke(); ctx.globalAlpha = ga; }
  }
  function tgBracket(ctx, tg, t, col) {
    // the bone chariot's ram: corner brackets round its lane run plus an arrow in the ram direction
    const x = num(tg.x, 0), y = num(tg.y, 0);
    const L = num(tg.len, viewW() * 0.6), w = num(tg.width, 60);
    const dir = num(tg.dir, 0) === 0 ? -1 : (Math.abs(tg.dir) > 1.6 ? (Math.cos(tg.dir) < 0 ? -1 : 1) : (tg.dir < 0 ? -1 : 1));
    const x0 = dir < 0 ? x - L : x, x1 = dir < 0 ? x : x + L;
    ctx.beginPath(); ctx.rect(x0, y - w / 2, L, w); tgFill(ctx, col, TG_FILL * 0.6);
    const c = Math.min(22, w * 0.45);
    ctx.beginPath();
    ctx.moveTo(x0 + c, y - w / 2); ctx.lineTo(x0, y - w / 2); ctx.lineTo(x0, y + w / 2); ctx.lineTo(x0 + c, y + w / 2);
    ctx.moveTo(x1 - c, y - w / 2); ctx.lineTo(x1, y - w / 2); ctx.lineTo(x1, y + w / 2); ctx.lineTo(x1 - c, y + w / 2);
    tgStroke(ctx, col, 3);
    if (t > 0) { ctx.beginPath(); const ww = L * t; if (dir < 0) ctx.rect(x1 - ww, y - w / 2, ww, w); else ctx.rect(x0, y - w / 2, ww, w); tgFill(ctx, col, 0.2); }
    chevrons(ctx, x0, x1, y, w * 0.7, dir, WHITE, 0.6, 90);
  }
  function tgPath(ctx, pts, w, t, col) {
    if (!Array.isArray(pts) || pts.length < 2) return;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(ptX(pts[0]), ptY(pts[0]));
    for (let i = 1; i < pts.length; i++) ctx.lineTo(ptX(pts[i]), ptY(pts[i]));
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * TG_FILL; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.globalAlpha = ga * 0.35; ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.setLineDash(DASH_PATH); ctx.lineDashOffset = -NOW * 50; ctx.stroke();
    ctx.globalAlpha = ga * TG_STROKE * tgPulse(); ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.setLineDash(NOD);
    // progress dot runs along the path
    if (t > 0) {
      let total = 0;
      for (let i = 1; i < pts.length; i++) total += Math.hypot(ptX(pts[i]) - ptX(pts[i - 1]), ptY(pts[i]) - ptY(pts[i - 1]));
      let d = total * t;
      for (let i = 1; i < pts.length; i++) {
        const sx = ptX(pts[i - 1]), sy = ptY(pts[i - 1]), ex = ptX(pts[i]), ey = ptY(pts[i]), l = Math.hypot(ex - sx, ey - sy);
        if (d <= l || i === pts.length - 1) { const f = l > 0 ? clamp01(d / l) : 1; ctx.globalAlpha = ga; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(lerp(sx, ex, f), lerp(sy, ey, f), Math.max(4, w * 0.2), 0, TAU); ctx.fill(); break; }
        d -= l;
      }
    }
    ctx.globalAlpha = ga;
  }
  function edgeChevron(ctx, x, y, tg) {
    // an off-screen threat marker: a magenta chevron 24 u at the screen edge (§3.4)
    const W = viewW();
    const side = num(tg.dir, x < W / 2 ? -1 : 1) < 0 || (Math.abs(num(tg.dir, 0)) > 1.6 && Math.cos(tg.dir) < 0) ? -1 : 1;
    const ex = side < 0 ? 18 : W - 18, ey = clamp(y, 30, viewH() - 30);
    const pul = 1 + 0.12 * Math.sin(NOW * 12), s = 12 * pul;
    ctx.beginPath();
    ctx.moveTo(ex + side * s, ey); ctx.lineTo(ex - side * s * 0.5, ey - s); ctx.lineTo(ex - side * s * 0.1, ey); ctx.lineTo(ex - side * s * 0.5, ey + s); ctx.closePath();
    ctx.fillStyle = MAG; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = WHITE; ctx.beginPath(); ctx.moveTo(ex + side * s * 0.6, ey - 1); ctx.lineTo(ex - side * s * 0.3, ey - s * 0.7); ctx.stroke();
  }
  function drawTelegraph(ctx, tg, scr) {
    if (!ctx || !tg) return;
    if (!inited) initFx();
    setRes(ctx);
    NOW = clock();
    ctx.save();
    if (scr && typeof scr === 'object' && typeof scr.type === 'string') {
      // RESTYLE §2.6: a G.CAM.tgShape result, already in screen space (CSS px)
      try { drawTgScreen(ctx, tg, scr); } catch (e) { warnOnce('telegraph scr', e); }
      ctx.restore();
      return;
    }
    try {
      const shape = typeof tg.shape === 'string' ? tg.shape : 'circle';
      const t = clamp01(num(tg.t, 0));
      const col = tg.low && tg.safe !== true ? lowCol() : typeof tg.color === 'string' ? tg.color : TELE;
      const x = num(tg.x, 0), y = num(tg.y, 0);
      const ga = ctx.globalAlpha;
      // fade in over the first moment so a telegraph never pops
      ctx.globalAlpha = ga * clamp01(0.35 + t * 4) * num(tg.alpha, 1);
      const safe = tg.safe === true;
      switch (shape) {
        case 'circle': case 'ring': {
          if (shape === 'ring') tgArc(ctx, x, y, num(tg.r0, num(tg.r, 60) - num(tg.width, 20)), num(tg.r, 60), 0, 0, t, col);
          else tgCircle(ctx, x, y, num(tg.r, 40), t, col, tg);
          break;
        }
        case 'cone': tgCone(ctx, x, y, angU(tg.angle), sprU(tg.spread, PI / 3), num(tg.len, num(tg.r, 240)), t, col); break;
        case 'stripe': {
          // a horizontal band across the whole road at y; chevrons point the way the danger travels
          const h = num(tg.width, (G.DATA && G.DATA.TELEGRAPH && num(G.DATA.TELEGRAPH.stripeWidth, 0)) || 50);
          const d = tgDir(tg, -1);
          const L = num(tg.len, 0);
          const x0 = L > 0 ? (d < 0 ? x - L : x) : -10, x1 = L > 0 ? (d < 0 ? x : x + L) : viewW() + 10;
          tgBand(ctx, x0, x1, y, h, t, d, col, safe);
          break;
        }
        case 'lane': {
          const lanes = lanesY();
          const ly = typeof tg.lane === 'number' && lanes[tg.lane | 0] !== undefined ? lanes[tg.lane | 0] : y;
          const h = num(tg.width, (G.DATA && G.DATA.VIEW && num(G.DATA.VIEW.laneHeight, 0)) || 70);
          const L = num(tg.len, 0), d = tgDir(tg, -1);
          const x0 = L > 0 ? (d < 0 ? x - L : x) : -10, x1 = L > 0 ? (d < 0 ? x : x + L) : viewW() + 10;
          tgBand(ctx, x0, x1, ly, h, t, d, col, safe);
          break;
        }
        case 'band': {
          const L = num(tg.len, viewW()), h = num(tg.width, 120);
          tgBand(ctx, x - L / 2, x + L / 2, y, h, t, tgDir(tg, 0), col, safe);
          break;
        }
        case 'column': tgColumn(ctx, x, num(tg.width, num(tg.r, 30) * 2), t, col); break;
        case 'line': {
          let x2 = tg.x2, y2 = tg.y2;
          if (typeof x2 !== 'number' || typeof y2 !== 'number') {
            const a = angU(tg.angle), L = num(tg.len, 600);
            x2 = x + Math.cos(a) * L; y2 = y + Math.sin(a) * L;
          }
          tgLine(ctx, x, y, x2, y2, num(tg.width, 0), t, col);
          break;
        }
        case 'arc': tgArc(ctx, x, y, num(tg.r0, 0), num(tg.r, 120), angU(tg.angle), sprU(tg.spread, 0), t, col); break;
        case 'bracket': tgBracket(ctx, tg, t, col); break;
        case 'path': tgPath(ctx, tg.points, num(tg.width, 36), t, col); break;
        case 'edge': case 'chevron_edge': edgeChevron(ctx, x, y, tg); break;
        case 'safe': case 'chevron': tgBand(ctx, x - num(tg.len, 160) / 2, x + num(tg.len, 160) / 2, y, num(tg.width, 50), 0, tgDir(tg, -1), SAFE, true); break;
        case 'glow': case 'spawn': drawSpawnGlow(ctx, x, y, 1, NOW); break;
        default: tgCircle(ctx, x, y, num(tg.r, 40), t, col, tg);
      }
      ctx.globalAlpha = ga;
    } catch (e) { warnOnce('telegraph', e); }
    ctx.restore();
  }
  function tgDir(tg, d) {
    const v = tg.dir;
    if (typeof v !== 'number' || v !== v) return d;
    if (v === 0) return 0;
    if (v === 1 || v === -1) return v;
    // a direction given as an angle in radians
    const c = Math.cos(v);
    return Math.abs(c) < 0.3 ? 0 : (c < 0 ? -1 : 1);
  }

  // ---------------------------------------------------------------- pickups: PLAYTEST3 C4 (crisp)
  // The old path shared one sprite size per 4 ms (setRes), so a pickup near the camera was drawn from the size chosen for one far
  // away and stretched up to 2.2 times. Every pickup now has its own small sprite cache: each call takes the smallest size at or
  // above the real scale (never stretched up), and is blitted to whole device pixels with no rotation. Shapes: C4.3.
  function shadowEll(ctx, x, y, rx, a) {
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga;
  }
  const PK = { coin: 0, drachma: 0, coins: 0, gold: 0, coin_big: 1, coin_silver: 1, coin5: 1, merged_coin: 1, big_coin: 1, xp: 2, xp_small: 2, xp_s: 2, xp1: 2, xp_med: 3, xp_medium: 3, xp_mid: 3, xp_m: 3, xp5: 3, xp_big: 4, xp_large: 4, xp_l: 4, xp20: 4, heal: 9, health: 9, honey: 9, honey_cake: 9, hp: 9, chest: 6, urn: 6, burial_urn: 6, treasure: 6, fate_thread: 7, fate: 7, thread: 7, fate_skein: 8, skein: 8, ambrosia: 9 };
  const PK_BUCKETS = [1, 1.5, 2, 2.5, 3, 4, 5.5, 8];
  const PK_INK = 2.2;
  // one flat shape: ink all round (PK_INK outside the edge), the base, one shade, one light facet
  function pkShape(g, path, base, edge) {
    g.beginPath(); path(g);
    if (edge) { g.strokeStyle = 'rgba(255,248,226,0.92)'; g.lineWidth = PK_INK * 2 + 2; g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = PK_INK * 2; g.stroke(); g.fillStyle = base; g.fill();
  }
  function pkPoly(g, col, a) { g.fillStyle = col; g.beginPath(); pP(g, a); g.fill(); }
  // a tall four-sided crystal, centre (cx, cy), half width w, half height h: [base, shade, light]
  function pkCrystalPath(cx, cy, w, h) { return (q) => { q.moveTo(cx, cy - h); q.lineTo(cx + w, cy - h * 0.12); q.lineTo(cx, cy + h); q.lineTo(cx - w, cy - h * 0.12); q.closePath(); }; }
  function pkFacets(g, cx, cy, w, h, C) {
    const m = cy - h * 0.12;
    pkPoly(g, C[0], [cx, cy - h, cx + w, m, cx, cy + h, cx - w, m]);
    pkPoly(g, C[2], [cx, cy - h, cx - w, m, cx - w * 0.16, m + h * 0.14]);
    pkPoly(g, C[1], [cx + w, m, cx, cy + h, cx - w * 0.16, m + h * 0.14]);
    pkPoly(g, '#FFFFFF', [cx - w * 0.2, cy - h * 0.62, cx - w * 0.62, m - h * 0.06, cx - w * 0.34, m - h * 0.02]);
  }
  const GEM_S = ['#2EA8FF', '#1573D6', '#9FE0FF'], GEM_M = ['#6C6BFF', '#3F36D0', '#C3C2FF'], GEM_L = ['#FF4FC3', '#C01E8C', '#FFB4E6'];
  // the coin: thick rim, an owl of two dots and a beak, 4 spin frames (widths 1, 0.72, 0.24, 0.72); big: a laurel ring, a white glint
  function pkCoin(g, f, big, edge) {
    const R = big ? 10 : 7, wk = [1, 0.74, 0.3, 0.74][f], rx = R * wk;
    pkShape(g, (q) => pE(q, 0, 0, rx - 0.6, R - 0.6, 0), '#C98412', edge);
    if (f === 2) { g.fillStyle = '#FFC83D'; g.beginPath(); pE(g, -rx * 0.28, 0, rx * 0.36, R * 0.82, 0); g.fill(); return; }
    const off = f === 1 ? -0.5 : f === 3 ? 0.5 : 0, ir = big ? 0.78 : 0.76;
    g.fillStyle = '#FFC83D'; g.beginPath(); pE(g, off, 0, rx * ir, R * ir, 0); g.fill();
    g.save(); g.translate(off, 0); g.scale(wk, 1);
    if (big) {
      g.fillStyle = '#B87410';
      for (let i = 0; i < 5; i++) for (const sd of [-1, 1]) { const a = PI / 2 + sd * (0.42 + i * 0.5); g.beginPath(); pE(g, Math.cos(a) * 6.2, Math.sin(a) * 6.2, 1.7, 0.95, a + PI / 2 - sd * 0.5); g.fill(); }
    }
    const s = big ? 1.02 : 1.12;
    // the owl: two round eyes under a V of brow tufts, and a beak (plain dark dots read as a skull)
    g.fillStyle = '#8A5206'; g.beginPath(); g.moveTo(-4.3 * s, -4.1 * s); g.lineTo(0, -1.7 * s); g.lineTo(4.3 * s, -4.1 * s); g.lineTo(3.6 * s, -0.6 * s); g.lineTo(-3.6 * s, -0.6 * s); g.closePath(); g.fill();
    g.fillStyle = INK; g.beginPath(); pC(g, -1.95 * s, -0.4 * s, 1.95 * s); pC(g, 1.95 * s, -0.4 * s, 1.95 * s); g.moveTo(-1.3 * s, 1.1 * s); g.lineTo(1.3 * s, 1.1 * s); g.lineTo(0, 4 * s); g.closePath(); g.fill();
    g.fillStyle = '#FFFBE6'; g.beginPath(); pC(g, -1.95 * s, -0.4 * s, 1.3 * s); pC(g, 1.95 * s, -0.4 * s, 1.3 * s); g.fill();
    g.fillStyle = INK; g.beginPath(); pC(g, -1.7 * s, -0.3 * s, 0.72 * s); pC(g, 1.7 * s, -0.3 * s, 0.72 * s); g.fill();
    g.restore();
    g.strokeStyle = '#FFFFFF'; g.lineWidth = big ? 1.7 : 1.4; g.beginPath(); g.ellipse(0, 0, rx * 0.9, R * 0.9, 0, PI * 1.08, PI * 1.42); g.stroke();
  }
  // [w, h, anchor x, anchor y, frames, paint(g, frame, edge)]; units u; the shape's own size as C4.3, plus ink and edge
  const PKD = {
    xp_s: [18, 22, 9, 11, 1, (g, f, e) => { pkShape(g, pkCrystalPath(0, 0, 5.5, 7.5), GEM_S[0], e); pkFacets(g, 0, 0, 5.5, 7.5, GEM_S); }],
    xp_m: [24, 26, 12, 13, 1, (g, f, e) => {
      const side = (q) => { for (const sd of [-1, 1]) { q.moveTo(sd * 4.6, -3.4); q.lineTo(sd * 8.2, 1.8); q.lineTo(sd * 3.6, 8.6); q.lineTo(sd * 2, 3); q.closePath(); } };
      if (e) pkShape(g, pkCrystalPath(0, 0, 5.4, 9), GEM_M[0], true);
      pkShape(g, side, GEM_M[1], e); pkPoly(g, GEM_M[2], [-4.6, -3.4, -8.2, 1.8, -5, 2.6]); pkPoly(g, GEM_M[0], [4.6, -3.4, 8.2, 1.8, 4.6, 3.4]);
      pkShape(g, pkCrystalPath(0, 0, 5.4, 9), GEM_M[0], false); pkFacets(g, 0, 0, 5.4, 9, GEM_M);
    }],
    xp_l: [30, 30, 15, 15, 1, (g, f, e) => {
      const L = [[-6.2, 2.6, 4.8, 7.6], [6.2, 2.2, 4.8, 8], [0, -0.6, 5.8, 10.4]];
      pkShape(g, (q) => { for (const a of L) pkCrystalPath(a[0], a[1], a[2], a[3])(q); }, GEM_L[0], e);
      L.forEach((a, i) => { if (i === 2) pkShape(g, pkCrystalPath(a[0], a[1], a[2], a[3]), GEM_L[0], false); pkFacets(g, a[0], a[1], a[2], a[3], GEM_L); });
    }],
    coin: [20, 20, 10, 10, 4, (g, f, e) => pkCoin(g, f, false, e)],
    coin_big: [26, 26, 13, 13, 4, (g, f, e) => pkCoin(g, f, true, e)],
    // the spindle stands on its ground point; the loose red tail waves in 4 frames
    thread: [32, 37, 15, 32, 4, (g, f, e) => {
      const sw = [0, 1.6, 0, -1.6][f], tail = (w, c) => { g.beginPath(); g.moveTo(5, -8); g.bezierCurveTo(12.4, -9, 7.6 + sw, -1.4, 10.6 + sw * 0.4, -0.6); g.strokeStyle = c; g.lineWidth = w; g.stroke(); };
      if (e) tail(8.4, 'rgba(255,248,226,0.92)'); tail(6.4, INK); tail(2.6, '#E8303C');
      const rod = (q) => { pR(q, -1.6, -25, 3.2, 25, 1.4); }, cap = (q) => { pR(q, -8, -21.6, 16, 3.4, 1.5); pR(q, -8, -5.4, 16, 3.4, 1.5); }, body = (q) => { q.moveTo(-5.4, -18.4); q.quadraticCurveTo(-7.6, -12, -5.4, -5.4); q.lineTo(5.4, -5.4); q.quadraticCurveTo(7.6, -12, 5.4, -18.4); q.closePath(); };
      pkShape(g, (q) => { rod(q); cap(q); body(q); }, '#8A4A1E', e);
      g.fillStyle = '#FFC83D'; g.beginPath(); body(g); g.fill();
      g.save(); g.beginPath(); body(g); g.clip(); g.fillStyle = '#E39A1C'; g.beginPath(); g.rect(3, -20, 8, 16); g.fill(); g.strokeStyle = '#9A5608'; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(-9, -13.4 + i * 4.2); g.lineTo(9, -16.2 + i * 4.2); } g.stroke(); g.fillStyle = '#FFFFFF'; g.beginPath(); pE(g, -4, -14, 1.2, 2.6, 0.2); g.fill(); g.restore();
      g.fillStyle = '#C87A3A'; g.beginPath(); pR(g, -7.2, -21.1, 14.4, 1.4, 0.7); pR(g, -7.2, -4.9, 14.4, 1.4, 0.7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-7, -18.2); g.lineTo(7, -18.2); g.moveTo(-7, -5.4); g.lineTo(7, -5.4); g.stroke();
    }],
    // a hank: three fat gold strands pinched by a red tie
    skein: [36, 36, 18, 32, 1, (g, f, e) => {
      const strand = (x, r) => (q) => { q.moveTo(x * 0.3, -14.6); q.bezierCurveTo(x - 5, -20, x - 5.4, -26, x, -26.4); q.bezierCurveTo(x + 5.4, -26, x + 5, -20, x * 0.3, -14.6); q.bezierCurveTo(x * 1.1 + r, -8, x * 1.1 + r, -1.6, x * 1.1, -1.4); q.bezierCurveTo(x * 1.1 - r, -1.6, x * 1.1 - r, -8, x * 0.3, -14.6); q.closePath(); };
      const S = [[-7.6, 5.6], [7.6, 5.6], [0, 5.8]].map((a) => strand(a[0], a[1]));
      pkShape(g, (q) => { for (const p of S) p(q); }, '#FFC83D', e);
      S.forEach((p, i) => { g.beginPath(); p(g); g.strokeStyle = INK; g.lineWidth = 1.7; g.fillStyle = i === 1 ? '#E39A1C' : i ? '#FFD75E' : '#FFC83D'; g.fill(); g.stroke(); });
      g.strokeStyle = '#A86208'; g.lineWidth = 1.1; g.beginPath(); for (const x of [-7.6, 0, 7.6]) { g.moveTo(x, -23.4); g.lineTo(x * 0.6, -18.4); g.moveTo(x * 1.06, -4.4); g.lineTo(x * 0.72, -10); } g.stroke();
      g.beginPath(); pR(g, -5.6, -16.8, 11.2, 4.6, 2); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke(); g.fillStyle = '#E8303C'; g.fill();
      g.fillStyle = '#FFFFFF'; g.beginPath(); pE(g, -9.4, -22.4, 1, 2, 0.3); pE(g, -2, -22.6, 1.1, 2.2, 0.2); g.fill();
    }],
    // the ambrosia pot: round and green with a white plus, gold lip; never like a heart
    ambrosia: [28, 30, 14, 15, 1, (g, f, e) => {
      const belly = (q) => { q.moveTo(-5.4, -7.4); q.bezierCurveTo(-13, -5, -12, 9.6, -5.6, 10.6); q.lineTo(5.6, 10.6); q.bezierCurveTo(12, 9.6, 13, -5, 5.4, -7.4); q.closePath(); }, lip = (q) => pR(q, -6.8, -11, 13.6, 4.4, 1.8);
      pkShape(g, (q) => { belly(q); lip(q); }, '#3FCB5B', e);
      g.save(); g.beginPath(); belly(g); g.clip(); g.fillStyle = '#1F9440'; g.beginPath(); g.rect(-14, -12, 28, 26); g.fill(); g.fillStyle = '#3FCB5B'; g.beginPath(); pE(g, -2, -1.4, 10.4, 11, 0); g.fill(); g.restore();
      g.fillStyle = '#FFC83D'; g.beginPath(); lip(g); g.fill(); g.fillStyle = '#FFF0A8'; g.beginPath(); pR(g, -5.8, -10.2, 8, 1.4, 0.7); g.fill();
      g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-5.8, -6.6); g.lineTo(5.8, -6.6); g.stroke();
      g.lineJoin = 'miter'; g.fillStyle = '#FFFFFF'; g.beginPath(); g.rect(-2.1, -4.6, 4.2, 12.6); g.rect(-6.3, -0.4, 12.6, 4.2); g.strokeStyle = '#0E5A28'; g.lineWidth = 1.6; g.stroke(); g.fill();
      g.beginPath(); pE(g, -8.2, -1.6, 1, 2.2, 0.25); g.fill();
    }],
  };
  const PKC = new Map(), PKST = { px: 0, probe: null };
  const PK_MAX_PX = 375e3;   // 1.5 MB
  function pkBucket(sc) { for (let i = 0; i < PK_BUCKETS.length; i++) if (PK_BUCKETS[i] >= sc - 1e-3) return PK_BUCKETS[i]; return Math.ceil(sc); }
  function pkSprite(name, f, b, edge) {
    const key = name + ':' + f + ':' + b + (edge ? ':e' : '');
    let e = PKC.get(key);
    if (e) { if (PKST.px > PK_MAX_PX * 0.8) { PKC.delete(key); PKC.set(key, e); } return e; }
    const D = PKD[name], cv = mk(D[0] * b, D[1] * b);
    if (!cv) return null;
    const g = cv.getContext('2d'); g.scale(b, b); g.translate(D[2], D[3]); g.lineJoin = 'round'; g.lineCap = 'round';
    D[5](g, f, edge);
    e = { c: cv, px: cv.width * cv.height }; PKC.set(key, e); PKST.px += e.px;
    for (const [k, v] of PKC) { if (PKST.px <= PK_MAX_PX || k === key) break; PKC.delete(k); PKST.px -= v.px; freeCv(v.c); }
    return e;
  }
  function pkLowLight(s) {
    if (s.lowLight != null) return !!s.lowLight;
    if (num(s.night, 0) > 0.35) return true;
    const U = G.ART && G.ART.util;
    return !!(U && typeof U.lowLight === 'function' && U.lowLight());
  }
  // blit the sprite with its anchor at (x, y), its corner on a whole device pixel, never drawn larger than it was painted
  function pkBlit(ctx, name, f, x, y, k, edge, kind) {
    const D = PKD[name], m = ctx.getTransform ? ctx.getTransform() : null, sc = (m ? Math.hypot(m.a, m.b) || 1 : 1) * k, b = pkBucket(sc), e = pkSprite(name, f, b, edge);
    PKST.m = null;
    if (!e) return;
    const st = sc / b, P = PKST.probe;
    if (P) { const q = P[kind] || (P[kind] = { n: 0, maxStretch: 0, minStretch: 9 }); q.n++; if (st > q.maxStretch) q.maxStretch = st; if (st < q.minStretch) q.minStretch = st; }
    if (m && Math.abs(m.b) < 1e-4 && Math.abs(m.c) < 1e-4 && m.a > 0 && Math.abs(m.a - m.d) < 0.02 * m.a) {
      const dx = Math.round(m.e + (x - D[2] * k) * m.a), dy = Math.round(m.f + (y - D[3] * k) * m.d);
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(e.c, dx, dy, Math.min(e.c.width, Math.round(e.c.width * st)), Math.min(e.c.height, Math.round(e.c.height * st)));   // (the transform comes back with the sparkle or the caller's restore(): one state change less for each of 40 pickups)
      PKST.m = m;
    } else ctx.drawImage(e.c, x - D[2] * k, y - D[3] * k, D[0] * k, D[1] * k);   // a leaning or squashed camera: as is
  }
  // a four-point white star on one corner, 0.25 s every 1.8 to 2.6 s by uid; at most 6 at once
  const PKSP = { t: -1, n: 0 };
  function pkSparkle(ctx, x, y, T, id, r) {
    const per = 1.8 + 0.8 * hashi(id * 13 + 5), q = (((T + hashi(id * 7 + 1) * per) % per) + per) % per;
    if (q >= 0.25) return;
    const now = perfNow(); if (now - PKSP.t > 8) { PKSP.t = now; PKSP.n = 0; } if (++PKSP.n > 6) return;
    if (PKST.m) ctx.setTransform(PKST.m);
    const a = Math.sin(q / 0.25 * PI) * r;
    ctx.beginPath(); pStar(ctx, x, y, a, a * 0.3, 0); ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  }
  const PK_NAME = ['coin', 'coin_big', 'xp_s', 'xp_m', 'xp_l', null, null, 'thread', 'skein', 'ambrosia'];
  function drawPickup(ctx, kind, x, y, t, s) {
    if (!ctx) return;
    if (!inited) initFx();
    s = s || EMPTY;
    const VW = typeof s.view === 'string';   // RESTYLE: core draws the contact shadow and scales by the camera
    let k = PK[kind];
    if (k === undefined) k = typeof kind === 'string' && kind.indexOf('xp') === 0 ? 2 : 0;
    x = +x || 0; y = +y || 0;
    const T = num(t, clock());
    const id = s.uid != null ? num(+s.uid, strHash(String(s.uid)) % 9973) : (x * 7 + y * 13) | 0, ph = hashi(id * 31 + 3) * TAU, nm = PK_NAME[k];
    ctx.save();
    try {
      if (k === 6) {
        setRes(ctx);
        if (!VW) shadowEll(ctx, x, y + 1, 12, 0.28);
        addGlow(ctx, '#FFD54A', x, y - 14, 26 + 3 * Math.sin(T * 3), 0.35);
        const wob = Math.sin(T * 2.2 + ph) * 0.04;
        blitR(ctx, spr('chest', false, 0), x, y, wob, 1, 1);
        const gl = (T * 0.6 + ph) % 1.6;
        if (gl < 0.35) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * Math.sin(gl / 0.35 * PI); blit(ctx, spr('spk_gold', false, 0), x + 4, y - 26, 1.2); ctx.globalAlpha = ga; }
      } else {
        const edge = pkLowLight(s);
        if (k === 7 || k === 8) {
          const bob = Math.sin(T * (k === 7 ? 4.4 : 3) + ph) * (k === 7 ? 1.6 : 2.2);
          if (!VW) shadowEll(ctx, x, y + 1, k === 7 ? 7 : 12, 0.28);
          if (k === 8) addGlow(ctx, '#FFD54A', x, y - 14 + bob, 27, 0.4);
          pkBlit(ctx, nm, k === 7 ? ((T * 6 + ph) | 0) & 3 : 0, x, y - 1 + bob, 1, edge, kind);
          pkSparkle(ctx, x + (k === 7 ? 5 : 10), y - (k === 7 ? 21 : 24) + bob, T, id, 6);
        } else if (k === 9) {
          const bob = Math.sin(T * 3 + ph) * 1.8;
          if (!VW) shadowEll(ctx, x, y + 11, 8, 0.25);
          addGlow(ctx, '#5CF08A', x, y + bob, 24 + 2 * Math.sin(T * 5), 0.4);
          pkBlit(ctx, nm, 0, x, y - 1 + bob, 1, edge, kind);
          pkSparkle(ctx, x + 8, y - 9 + bob, T, id, 6);
        } else {
          const coin = k <= 1, R = [7, 10, 7.5, 9, 11][k], bob = Math.sin(T * 3.2 + ph) * 1.5;
          if (!VW) shadowEll(ctx, x, y + R, R * 0.7, 0.25);
          pkBlit(ctx, nm, coin ? ((T * 7 + ph) | 0) & 3 : 0, x, y - 2 + bob, 1, edge, kind);
          pkSparkle(ctx, x + R * (coin ? 0.6 : 0.45), y - 2 - R * 0.65 + bob, T, id, 6);
        }
      }
    } catch (e) { warnOnce('pickup ' + kind, e); }
    ctx.restore();
  }
  // the pickups painted ahead for the scales a run uses most, one a call (the title screen calls through initFx's timer)
  function warmPickups(scales) {
    const L = [];
    for (const b of scales) for (const n in PKD) if (n !== 'skein' && n !== 'thread') for (let f = 0; f < PKD[n][4]; f++) L.push([n, f, b]);
    let i = 0;
    const step = () => { const t0 = perfNow(); while (i < L.length && perfNow() - t0 < 2) { const q = L[i++]; try { pkSprite(q[0], q[1], q[2], false); } catch (e) { return; } } if (i < L.length) setTimeout(step, 40); };
    if (typeof setTimeout === 'function') setTimeout(step, 400);
  }
  function pickupProbe(on) {
    // pickupProbe(true) starts (or restarts) counting; pickupProbe() -> {kind: {n, maxStretch, minStretch}} so far
    if (on === true || !PKST.probe) PKST.probe = {}; else if (on === false) { const p = PKST.probe; PKST.probe = null; return p; }
    return PKST.probe;
  }
  // a pickup painted as large as fits a size x size square, for the DOM's coin and thread icons: ctx in px of its own canvas
  function drawPickupIcon(g, kind, cx, cy, size) {
    const n = PK_NAME[PK[kind] === undefined ? 0 : PK[kind]]; if (!n) return false;
    const D = PKD[n], k = size / Math.max(D[0], D[1]);
    g.save(); g.translate(cx, cy); g.scale(k, k); g.translate(D[2] - D[0] / 2, D[3] - D[1] / 2); g.lineJoin = 'round'; g.lineCap = 'round'; try { D[5](g, 0, false); } finally { g.restore(); }
    return true;
  }

  // ---------------------------------------------------------------- allies
  // RESTYLE D4: with s.view set, core has already scaled by the camera: no y-derived depth scale, no own shadow
  let CUR_VIEW = null;
  function depthK(y) {
    if (CUR_VIEW) return 1;
    const u = G.ART && G.ART.util;
    if (u && typeof u.depthScale === 'function') { const v = u.depthScale(y); if (typeof v === 'number' && v === v) return v; }
    if (G.DATA && typeof G.DATA.depthScale === 'function') { try { const v = G.DATA.depthScale(y); if (typeof v === 'number' && v === v) return v; } catch (e) { /* fall through */ } }
    return clamp(0.85 + 0.30 * ((y - 300) / 210), 0.78, 1.22);
  }
  function hpBar(ctx, x, y, s, w) {
    const hp = num(s.hp, -1), mh = num(s.maxHp, num(s.hpMax, -1));
    if (hp < 0 || mh <= 0 || hp >= mh) return;
    const f = clamp01(hp / mh);
    ctx.fillStyle = INK; ctx.fillRect(x - w / 2 - 1, y - 1, w + 2, 4);
    ctx.fillStyle = '#3A2E2A'; ctx.fillRect(x - w / 2, y, w, 2);
    ctx.fillStyle = f > 0.35 ? '#6BE36B' : '#FFB347'; ctx.fillRect(x - w / 2, y, w * f, 2);
  }
  function allyFacing(s) {
    if (s.facing > 0 || s.dir === 1) return 1;
    if (s.facing < 0 || s.dir === -1) return -1;
    const vx = num(s.vx, 0);
    if (vx > 4) return 1;
    if (vx < -4) return -1;
    return -1;   // the horde presses from the left
  }
  function allyFrame(s, T, sd) {
    const st = s.state || s.anim || '';
    if (st === 'attack' || st === 'strike' || s.attacking === true) return 4;
    if (st === 'throw' || s.throwing === true) return 5;
    return ((T * 10 + sd) | 0) & 3;
  }
  function drawWarrior(ctx, name, x, y, s, T) {
    const sd = salt(s) * 7;
    const dk = depthK(y) * num(s.scale, 1);
    const fb = CUR_VIEW === 'front' ? '_f' : (CUR_VIEW === 'back' ? '_b' : '');
    const dir = fb ? 1 : allyFacing(s);
    const age = num(s.age, num(s.spawnT, 9));
    if (!CUR_VIEW) shadowEll(ctx, x, y, 11 * dk, 0.25);
    const fr = allyFrame(s, T, sd);
    const sp = spr(name + fb, false, fb ? (fr > 3 ? 4 : fr) : fr);
    if (!sp || !sp.c) return;
    const rise = age < 0.4 ? clamp01(age / 0.4) : 1;
    ctx.save();
    if (rise < 1) {
      ctx.beginPath(); ctx.rect(x - 40, y - 80, 80, 80.5); ctx.clip();
      FX.sprout(ctx, x, y, s, rise, (sd | 0) + 3);
    }
    ctx.translate(x, y + (1 - eOut(rise)) * 44 * dk);
    ctx.scale(dir * dk, dk);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    if (num(s.flash, 0) > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.6; ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); }
    ctx.restore();
    hpBar(ctx, x, y - 48 * dk, s, 22);
  }
  function drawSerpent(ctx, x, y, s, T) {
    // a golden serpent: live segment chain behind the head, following its orbit
    const ox = num(s.cx, num(s.ox, num(s.ownerX, NaN))), oy = num(s.cy, num(s.oy, num(s.ownerY, NaN)));
    let heading;
    if (ox === ox && oy === oy && !CUR_VIEW) {
      const a = Math.atan2(y - oy, x - ox), R = Math.hypot(x - ox, y - oy);
      const spin = num(s.spin, 1) < 0 ? -1 : 1;
      heading = a + spin * PI / 2;
      const seg = spr('segment', false, 0);
      for (let i = 7; i >= 1; i--) {
        const aa = a - spin * i * 0.11, rr = R + Math.sin(T * 9 - i * 0.9) * 4;
        blit(ctx, seg, ox + Math.cos(aa) * rr, oy + Math.sin(aa) * rr, 1 - i * 0.06);
      }
    } else {
      heading = num(s.angle, Math.atan2(num(s.vy, 0), num(s.vx, 1)));
      const c = Math.cos(heading), sn = Math.sin(heading), seg = spr('segment', false, 0);
      for (let i = 7; i >= 1; i--) {
        const d = i * 6.5, w = Math.sin(T * 9 - i * 0.9) * 4;
        blit(ctx, seg, x - c * d - sn * w, y - sn * d + c * w, 1 - i * 0.06);
      }
    }
    addGlow(ctx, '#FFC24A', x, y, 16, 0.35);
    blitR(ctx, spr('snakehead', false, 0), x, y, heading, 1, Math.cos(heading) < 0 ? -1 : 1);
  }
  function drawGate(ctx, x, y, s, T) {
    // Labyrinth Gate: low maze walls in a square ring, red and ochre (§4.7)
    const S = num(s.size, num(s.w, num(s.r, 0) > 0 ? s.r * 2 : 200)), h = S / 2;
    const li = lifeInfo(s), al = li.a;
    const grow = li.p >= 0 ? clamp01(li.p * 12) : 1;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al * 0.12; ctx.fillStyle = '#D9A441'; ctx.fillRect(x - h, y - h, S, S);
    ctx.globalAlpha = ga * al;
    const wallH = 12 * grow, th = 9;
    // four walls, each with a gap in the middle third of one side so the ring reads as a maze
    const seg = (x0, y0, x1, y1) => {
      const horiz = y0 === y1;
      const wx = Math.min(x0, x1) - (horiz ? 0 : th / 2), wy = Math.min(y0, y1) - (horiz ? th / 2 : 0);
      const ww = horiz ? Math.abs(x1 - x0) : th, wh = horiz ? th : Math.abs(y1 - y0);
      ctx.fillStyle = '#8A5A1E'; ctx.fillRect(wx, wy, ww, wh);
      ctx.fillStyle = '#D9A441'; ctx.fillRect(wx, wy - wallH, ww, wh);
      ctx.fillStyle = '#F2C46D'; ctx.fillRect(wx, wy - wallH, ww, Math.min(2, wh));
      ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.strokeRect(wx, wy - wallH, ww, wh + wallH);
      // red meander band along the face
      ctx.strokeStyle = '#D3242E'; ctx.lineWidth = 1.6; ctx.beginPath();
      if (horiz) { for (let px = wx + 3; px < wx + ww - 6; px += 8) { ctx.moveTo(px, wy - wallH * 0.3); ctx.lineTo(px, wy - wallH * 0.7); ctx.lineTo(px + 5, wy - wallH * 0.7); ctx.lineTo(px + 5, wy - wallH * 0.45); } }
      else { ctx.moveTo(wx + th / 2, wy - wallH * 0.5); ctx.lineTo(wx + th / 2, wy + wh - wallH * 0.5); }
      ctx.stroke();
    };
    const g3 = S / 3;
    seg(x - h, y - h, x - h + g3, y - h); seg(x + h - g3, y - h, x + h, y - h);
    seg(x + h, y - h, x + h, y + h);
    seg(x - h, y + h, x + h, y + h);
    seg(x - h, y - h, x - h, y + h);
    // inner wall stubs (the maze)
    seg(x - h + g3, y - h + 12, x - h + g3, y - h + g3);
    seg(x + h - g3, y + h - g3, x + h - g3, y + h - 12);
    ctx.globalAlpha = ga;
  }
  function drawTurret(ctx, x, y, s, T) {
    // fallback summon: a bronze tripod brazier with a gold flame
    shadowEll(ctx, x, y, 10, 0.25);
    ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - 8, y); ctx.lineTo(x - 3, y - 14); ctx.moveTo(x + 8, y); ctx.lineTo(x + 3, y - 14); ctx.moveTo(x, y - 1); ctx.lineTo(x, y - 14); ctx.stroke();
    ctx.strokeStyle = '#C9862B'; ctx.lineWidth = 1.6; ctx.stroke();
    form(ctx, (q) => { q.moveTo(-9 + x, y - 16); q.lineTo(9 + x, y - 16); q.quadraticCurveTo(8 + x, y - 10, x, y - 10); q.quadraticCurveTo(-8 + x, y - 10, -9 + x, y - 16); q.closePath(); }, '#C9862B', '#8A5A1E', '#F2C46D', 1.4, 1.4, 0.6);
    blit(ctx, spr('flame_gold', false, ((T * 10) | 0) % 3), x, y - 15, 1);
    addGlow(ctx, '#FFD54A', x, y - 20, 14, 0.4);
    hpBar(ctx, x, y - 34, s, 18);
  }
  const ALLY = {
    sown_warrior: 0, sown_warriors: 0, sown: 0, warrior: 0, dragon_teeth: 0, spartoi_ally: 0, sown_spearman: 0,
    army_of_colchis: 1, colchis_warrior: 1, bronze_warrior: 1, army_warrior: 1, army: 1, colchian_warrior: 1,
    echo_spirit: 2, echo_spirits: 2, echo_choir: 2, echo: 2, spirit: 2,
    helios_serpent: 3, helios_serpents: 3, serpent: 3, golden_serpent: 3,
    labyrinth_gate: 4, gate: 4, labyrinth: 4, maze: 4,
    hopes_light: 5, hope: 5, hope_orb: 5, hopes_light_orb: 5,
    fleece_ward: 6, tuft: 6, fleece: 6,
    labrys: 7, borrowed_axe: 7, axe: 7, labrys_whirl: 7, borrowed_labrys: 7,
    pig: 8, swine: 8, golden_pig: 9, gpig: 9,
    turret: 10, summon: 10, ally: 10,
  };
  function drawAllyImpl(ctx, kind, x, y, s) {
    const T = num(s.t, clock());
    let k = ALLY[kind];
    if (k === undefined && typeof s.draw === 'string') k = ALLY[s.draw];
    if (k === undefined && typeof kind === 'string') {
      if (kind.indexOf('warrior') >= 0 || kind.indexOf('sown') >= 0) k = kind.indexOf('colchis') >= 0 || kind.indexOf('army') >= 0 ? 1 : 0;
      else if (kind.indexOf('echo') >= 0) k = 2;
      else if (kind.indexOf('serpent') >= 0) k = 3;
      else if (kind.indexOf('pig') >= 0) k = kind.indexOf('gold') >= 0 ? 9 : 8;
      else k = 10;
    }
    switch (k) {
      case 0: drawWarrior(ctx, 'warrior', x, y, s, T); break;
      case 1: drawWarrior(ctx, 'army', x, y, s, T); break;
      case 2: {
        const dk = depthK(y), dir = allyFacing(s), bob = Math.sin(T * 3 + salt(s)) * 3;
        const al = CUR_VIEW ? 0.55 : num(s.alpha, 0.55);
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * 0.12; ctx.fillStyle = '#000'; ctx.beginPath(); ctx.ellipse(x, y, 9 * dk, 3 * dk, 0, 0, TAU); ctx.fill();
        ctx.globalAlpha = ga * al;
        const sp = spr('echo', false, ((T * 6 + salt(s)) | 0) & 1);
        if (sp && sp.c) { ctx.save(); ctx.translate(x, y - 22 * dk + bob); ctx.scale(-dir * dk * 1.2, dk * 1.2); ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore(); }
        ctx.globalAlpha = ga;
        addGlow(ctx, '#FFE9A8', x, y - 24 * dk + bob, 18 * dk, 0.3);
        break;
      }
      case 3: drawSerpent(ctx, x, y, s, T); break;
      case 4: drawGate(ctx, x, y, s, T); break;
      case 11: drawWarrior(ctx, 'myrm', x, y, s, T); break;
      case 12: drawHound(ctx, x, y, s, T); break;
      case 5: {
        const R = num(s.r, num(s.radius, 0)) > 30 ? num(s.r, s.radius) : 120;
        const ga = ctx.globalAlpha;
        ctx.globalAlpha = ga * 0.35; ctx.strokeStyle = '#FFE9A0'; ctx.lineWidth = 1.4; ctx.setLineDash(DASH_RING); ctx.lineDashOffset = -T * 10;
        ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.setLineDash(NOD);
        ctx.globalAlpha = ga;
        addGlow(ctx, '#FFE9A0', x, y, 26 + 3 * Math.sin(T * 4), 0.55);
        blit(ctx, spr('hope', false, ((T * 4) | 0) & 1), x, y + Math.sin(T * 2.4) * 2, 1);
        break;
      }
      case 6: PJ.fleece_ward(ctx, x, y, 0, s, '', false); break;
      case 7: blitR(ctx, spr('labrys', false, 0), x, y, T * 14, 1, 1); break;
      case 8: case 9: {
        const fb = CUR_VIEW === 'front' ? '_f' : (CUR_VIEW === 'back' ? '_b' : '');
        const dk = depthK(y), dir = fb ? 1 : (s.facing > 0 ? 1 : (s.facing < 0 ? -1 : (num(s.vx, -1) > 0 ? 1 : -1)));
        if (!CUR_VIEW) shadowEll(ctx, x, y, 9 * dk, 0.25);
        const sp = spr((k === 9 ? 'gpig' : 'pig') + fb, false, ((T * 10 + salt(s)) | 0) & 1);
        if (sp && sp.c) { ctx.save(); ctx.translate(x, y - Math.abs(Math.sin(T * 10)) * 1.5); ctx.scale(dir * dk, dk); ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore(); }
        break;
      }
      default: drawTurret(ctx, x, y, s, T);
    }
  }
  function drawAlly(ctx, kind, x, y, s) {
    if (!ctx) return;
    if (!inited) initFx();
    setRes(ctx, s && s.view ? +s.px : 0);
    s = s || EMPTY;
    NOW = clock();
    ctx.save();
    CUR_VIEW = typeof s.view === 'string' ? s.view : null;
    try {
      if (CUR_VIEW && num(s.alpha, 1) < 1 && s.alpha >= 0) ctx.globalAlpha *= s.alpha;
      drawAllyImpl(ctx, typeof kind === 'string' ? kind : String(kind), +x || 0, +y || 0, s);
    } catch (e) { warnOnce('ally ' + kind, e); }
    CUR_VIEW = null;
    ctx.restore();
  }

  // ---------------------------------------------------------------- icons
  // Icons are drawn in a 100-unit design space, centred on (50, 50), cached per (kind, id, pixel size).
  const BANNER = { alkaios: '#C9862B', deianira: '#5B2A86', atalanta: '#3E7A3A', medea: '#8E1B2C', circe: '#1F7A74', penthesilea: '#2F6FB0', ariadne: '#D9A441', pandora: '#E05A9B', orpheus: '#5DA9E9' };
  const SLOT_COL = { A: '#E0A040', B: '#49A3FF', C: '#6BE36B', D: '#B36BFF' };
  // weapon id -> [sprite, rotation, frame, size in icon units, slot]
  const WI = {
    nemean_club: ['club', -0.7, 0, 76, 'A'], hoplite_javelin: ['javelin', -PI / 4, 0, 96, 'B'], olympic_discus: ['discus', 0, 0, 62, 'C'], hoplon_bash: ['hoplon', 0, 0, 64, 'D'],
    robe_of_nessus: ['robe', 0, 1, 66, 'A'], hydra_darts: ['dart', -PI / 4, 0, 74, 'B'], centaur_blood: ['vial', -0.35, 0, 54, 'C'], pyre_of_oeta: ['pyre', 0, 1, 70, 'D'],
    calydonian_bow: ['arrow', -PI / 4, 0, 90, 'A'], boar_tusk_spear: ['tusk', -PI / 4, 0, 96, 'B'], golden_apples: ['apple', 0, 0, 56, 'C'], hunters_mark: ['reticle', 0, 0, 70, 'D'],
    dragon_teeth: ['tooth', 0.3, 0, 54, 'A'], hecates_bolt: ['orb', -PI / 4, 1, 68, 'B', 7], cauldron_splash: ['cauldron', 0, 0, 62, 'C'], fleece_ward: ['tuft', 0, 0, 58, 'D'],
    swine_wand: ['wandbolt', -PI / 4, 0, 68, 'A', 7], kykeon_goblet: ['goblet', -0.45, 0, 72, 'B'], loom_threads: ['woven', 0, 0, 72, 'C'], moly_bloom: ['flower', 0, 0, 50, 'D'],
    labrys_whirl: ['labrys', -0.4, 0, 70, 'A'], pelta_rush: ['pelta', 0, 0, 62, 'B'], amazon_riders: ['rider', 0, 1, 84, 'C'], war_cry: ['horn', -0.3, 0, 72, 'D'],
    red_thread: ['ball', 0, 0, 58, 'A'], corona_burst: ['star', 0, 0, 54, 'B'], ghost_bull: ['bull', 0, 1, 86, 'C'], dionysus_vine: ['vine', 0, 0, 64, 'D'],
    jar_of_ills: ['wisp_ill', -PI / 4, 0, 68, 'A'], swarm_of_woes: ['moth', 0, 1, 58, 'B'], borrowed_gift: ['gift', 0, 0, 58, 'C'], hopes_light: ['hope', 0, 0, 66, 'D'],
    lyre_pulse: ['lyre', 0, 0, 64, 'A'], skipping_song: ['note', 0, 0, 52, 'B'], lament: ['lament', 0, 0, 56, 'C'], echo_choir: ['echo', 0, 0, 64, 'D'],
    twelve_labours: ['labours', -0.7, 1, 80, 'A'], shirt_of_fire: ['robe_fire', 0, 1, 70, 'A'], bow_of_the_moon: ['arrow_moon', -PI / 4, 0, 90, 'A'], army_of_colchis: ['army', 0, 4, 74, 'A'],
    aeaean_sorcery: ['sorcery', -PI / 4, 0, 66, 'A', 7], queens_cyclone: ['cyclone', -0.4, 0, 72, 'A'], labyrinth_unwound: ['ball', 0, 0, 52, 'A'], all_the_gifts: ['wisp_gold', -PI / 4, 0, 68, 'A'], lyre_of_the_gods: ['lyre_gods', 0, 0, 64, 'A'],
  };
  const EVOS = new Set(['twelve_labours', 'shirt_of_fire', 'bow_of_the_moon', 'army_of_colchis', 'aeaean_sorcery', 'queens_cyclone', 'labyrinth_unwound', 'all_the_gifts', 'lyre_of_the_gods']);
  function shade(hex, f) {
    const c = hexRgb(hex);
    if (f < 0) return 'rgb(' + (c[0] * (1 + f) | 0) + ',' + (c[1] * (1 + f) | 0) + ',' + (c[2] * (1 + f) | 0) + ')';
    return 'rgb(' + (c[0] + (255 - c[0]) * f | 0) + ',' + (c[1] + (255 - c[1]) * f | 0) + ',' + (c[2] + (255 - c[2]) * f | 0) + ')';
  }
  function F3(g, path, col, w, sd, ld) { form(g, path, col, shade(col, -0.38), shade(col, 0.42), w === undefined ? 3 : w, sd === undefined ? 4 : sd, ld === undefined ? 1.6 : ld); }
  // draw a cached-sprite emblem live (vector) in icon space
  function emblem(g, name, cx, cy, size, rot, frame, hostile) {
    const d = SDEF[name];
    if (!d) return;
    const k = size / (d.o.fit || Math.max(d.w, d.h));
    g.save(); g.translate(cx, cy); if (rot) g.rotate(rot); g.scale(k, k);
    g.translate(-(d.w / 2 - d.ax), -(d.h / 2 - d.ay));
    const keep = inkCol, P = hostile ? (d.o.hpal || HOST) : d.pal;
    if (P && P.ink) inkCol = P.ink;
    try { d.fn(g, P, frame || 0); } catch (e) { warnOnce('icon emblem ' + name, e); }
    inkCol = keep;
    g.restore();
  }
  // backdrops
  function discBack(g, col, r) {
    r = r || 46;
    F3(g, (q) => pC(q, 50, 50, r), col, 3.4, 5, 2);
    g.fillStyle = 'rgba(18,12,16,0.32)'; g.beginPath(); g.arc(51, 52, r - 7, 0, TAU); g.fill();
    g.strokeStyle = shade(col, 0.55); g.lineWidth = 1.6; g.beginPath(); g.arc(50, 50, r - 3, PI * 1.05, PI * 1.6); g.stroke();
  }
  function plaqueBack(g, col) {
    F3(g, (q) => pR(q, 5, 5, 90, 90, 16), col, 3.4, 5, 2);
    g.fillStyle = 'rgba(18,12,16,0.3)'; g.beginPath(); pR(g, 13, 13, 74, 74, 10); g.fill();
    g.fillStyle = shade(col, 0.5); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(i & 1 ? 86 : 14, i & 2 ? 86 : 14, 2.6, 0, TAU); g.fill(); }
  }
  function hexBack(g, col) {
    F3(g, (q) => { for (let i = 0; i < 6; i++) { const a = -PI / 2 + i * PI / 3; if (i === 0) q.moveTo(50 + Math.cos(a) * 47, 50 + Math.sin(a) * 47); else q.lineTo(50 + Math.cos(a) * 47, 50 + Math.sin(a) * 47); } q.closePath(); }, col, 3.4, 5, 2);
    g.fillStyle = 'rgba(18,12,16,0.3)'; g.beginPath(); for (let i = 0; i < 6; i++) { const a = -PI / 2 + i * PI / 3; if (i === 0) g.moveTo(50 + Math.cos(a) * 38, 51 + Math.sin(a) * 38); else g.lineTo(50 + Math.cos(a) * 38, 51 + Math.sin(a) * 38); } g.closePath(); g.fill();
  }
  function diamondBack(g, col) {
    F3(g, (q) => { q.moveTo(50, 3); q.quadraticCurveTo(52, 3, 97, 50); q.quadraticCurveTo(52, 97, 50, 97); q.quadraticCurveTo(48, 97, 3, 50); q.quadraticCurveTo(48, 3, 50, 3); q.closePath(); }, col, 3.2, 4, 1.8);
    g.fillStyle = 'rgba(18,12,16,0.3)'; g.beginPath(); g.moveTo(50, 13); g.lineTo(87, 50); g.lineTo(50, 87); g.lineTo(13, 50); g.closePath(); g.fill();
  }
  function shieldBack(g, col) {
    F3(g, (q) => { q.moveTo(10, 8); q.lineTo(90, 8); q.lineTo(90, 46); q.bezierCurveTo(90, 72, 64, 88, 50, 96); q.bezierCurveTo(36, 88, 10, 72, 10, 46); q.closePath(); }, col, 3.4, 5, 2);
    g.fillStyle = 'rgba(18,12,16,0.3)'; g.beginPath(); g.moveTo(18, 16); g.lineTo(82, 16); g.lineTo(82, 46); g.bezierCurveTo(82, 66, 62, 80, 50, 87); g.bezierCurveTo(38, 80, 18, 66, 18, 46); g.closePath(); g.fill();
  }
  function laurel(g, cx, cy, r, col, n) {
    n = n || 9;
    for (let side = -1; side <= 1; side += 2) {
      g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.arc(cx, cy, r, PI / 2 + side * 0.25, PI / 2 + side * 2.6, side < 0); g.stroke();
      g.strokeStyle = shade(col, -0.3); g.lineWidth = 1.6; g.stroke();
      for (let i = 0; i < n; i++) {
        const a = PI / 2 + side * (0.4 + i * 2.1 / n);
        const lx = cx + Math.cos(a) * r, ly = cy + Math.sin(a) * r;
        g.save(); g.translate(lx, ly); g.rotate(a + (side < 0 ? -PI / 2 + 0.5 : PI / 2 - 0.5));
        F3(g, (q) => { q.moveTo(0, 0); q.quadraticCurveTo(3.4, -4, 0, -10); q.quadraticCurveTo(-3.4, -4, 0, 0); q.closePath(); }, col, 1.4, 1.2, 0.6);
        g.restore();
      }
    }
  }
  function star5(g, x, y, r, col) { F3(g, (q) => pStar(q, x, y, r, r * 0.45, -PI / 2), col, 2.4, 2, 1); }

  // glyphs (100-unit space)
  function gHelm(g, col, crest, dark) {
    if (crest) F3(g, (q) => { q.moveTo(28, 26); q.bezierCurveTo(30, 6, 70, 4, 78, 22); q.quadraticCurveTo(62, 16, 44, 30); q.closePath(); }, crest, 2.8, 3, 1.2);
    F3(g, (q) => { q.moveTo(28, 70); q.bezierCurveTo(22, 40, 30, 22, 52, 22); q.bezierCurveTo(74, 22, 80, 42, 74, 70); q.lineTo(62, 76); q.lineTo(60, 52); q.lineTo(54, 50); q.lineTo(53, 78); q.lineTo(47, 78); q.lineTo(46, 50); q.lineTo(40, 52); q.lineTo(38, 76); q.closePath(); }, col, 3.2, 5, 2);
    g.fillStyle = dark ? '#5CF2D6' : '#1A1012';
    g.beginPath(); pE(g, 41, 45, 5, 3, 0.25); pE(g, 61, 45, 5, 3, -0.25); g.fill();
  }
  function gOwl(g) {
    F3(g, (q) => { q.moveTo(50, 18); q.bezierCurveTo(74, 18, 80, 44, 74, 64); q.bezierCurveTo(70, 82, 30, 82, 26, 64); q.bezierCurveTo(20, 44, 26, 18, 50, 18); q.closePath(); }, '#9A8A70', 3, 5, 2);
    F3(g, (q) => { q.moveTo(28, 26); q.lineTo(34, 12); q.lineTo(42, 22); q.closePath(); q.moveTo(72, 26); q.lineTo(66, 12); q.lineTo(58, 22); q.closePath(); }, '#9A8A70', 2.4, 1.6, 0.8);
    F3(g, (q) => { pC(q, 40, 40, 10); }, '#F2E6C8', 2.2, 1.4, 0.8);
    F3(g, (q) => { pC(q, 60, 40, 10); }, '#F2E6C8', 2.2, 1.4, 0.8);
    g.fillStyle = '#FFB020'; g.beginPath(); g.arc(40, 41, 5.4, 0, TAU); g.arc(60, 41, 5.4, 0, TAU); g.fill();
    g.fillStyle = '#1A1012'; g.beginPath(); g.arc(40, 41, 2.8, 0, TAU); g.arc(60, 41, 2.8, 0, TAU); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(38.6, 39.4, 1.2, 0, TAU); g.arc(58.6, 39.4, 1.2, 0, TAU); g.fill();
    F3(g, (q) => { q.moveTo(46, 50); q.lineTo(54, 50); q.lineTo(50, 60); q.closePath(); }, '#E0A040', 1.8, 1, 0.5);
    g.strokeStyle = '#6E6048'; g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i < 3; i++) { g.moveTo(38 + i * 8, 66); g.quadraticCurveTo(42 + i * 8, 70, 46 + i * 8, 66); }
    g.stroke();
  }
  function gSun(g, col) {
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = 2.4;
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12, l = i & 1 ? 40 : 44;
      g.beginPath(); g.moveTo(50 + Math.cos(a - 0.12) * 24, 50 + Math.sin(a - 0.12) * 24); g.lineTo(50 + Math.cos(a) * l, 50 + Math.sin(a) * l); g.lineTo(50 + Math.cos(a + 0.12) * 24, 50 + Math.sin(a + 0.12) * 24); g.closePath(); g.fill(); g.stroke();
    }
    F3(g, (q) => pC(q, 50, 50, 22), col, 3, 4, 2);
    g.fillStyle = shade(col, -0.35); g.beginPath(); g.arc(43, 47, 2.6, 0, TAU); g.arc(57, 47, 2.6, 0, TAU); g.fill();
    g.strokeStyle = shade(col, -0.35); g.lineWidth = 2; g.beginPath(); g.arc(50, 52, 8, 0.3, PI - 0.3); g.stroke();
  }
  function gMoonArrow(g) {
    F3(g, (q) => { q.moveTo(58, 14); q.bezierCurveTo(16, 14, 16, 86, 58, 86); q.bezierCurveTo(34, 74, 34, 26, 58, 14); q.closePath(); }, '#E6EEF8', 3, 4, 1.6);
    g.save(); g.translate(50, 52); g.rotate(-PI / 4); g.scale(2.3, 2.3); E_arrow(g, PL.moon, 30); g.restore();
  }
  function gSandal(g, col, wingCol) {
    F3(g, (q) => { q.moveTo(46, 40); q.bezierCurveTo(30, 20, 14, 30, 10, 22); q.bezierCurveTo(14, 40, 30, 44, 42, 50); q.closePath(); q.moveTo(48, 46); q.bezierCurveTo(30, 34, 18, 46, 12, 40); q.bezierCurveTo(18, 54, 32, 56, 44, 56); q.closePath(); }, wingCol || '#F2F0F8', 2.4, 2, 1);
    F3(g, (q) => { q.moveTo(40, 72); q.lineTo(44, 40); q.lineTo(58, 36); q.lineTo(62, 62); q.bezierCurveTo(74, 64, 88, 68, 88, 76); q.lineTo(40, 78); q.closePath(); }, col, 3, 4, 1.6);
    g.strokeStyle = shade(col, -0.45); g.lineWidth = 2.2; g.beginPath(); g.moveTo(46, 48); g.lineTo(58, 44); g.moveTo(46, 56); g.lineTo(60, 52); g.moveTo(66, 64); g.lineTo(70, 72); g.stroke();
    F3(g, (q) => pR(q, 36, 76, 54, 6, 3), '#7A4E2A', 2.4, 1.4, 0.6);
  }
  function gHammer(g) {
    F3(g, (q) => { q.moveTo(22, 70); q.lineTo(78, 70); q.lineTo(70, 78); q.lineTo(64, 78); q.lineTo(66, 88); q.lineTo(34, 88); q.lineTo(36, 78); q.lineTo(30, 78); q.closePath(); }, '#5A5866', 3, 3, 1.4);
    g.save(); g.translate(50, 44); g.rotate(-0.6);
    F3(g, (q) => pR(q, -4, -6, 8, 46, 3), '#8A5A2E', 2.6, 2, 0.8);
    F3(g, (q) => pR(q, -18, -18, 36, 16, 3), '#9AA6B4', 3, 3, 1.4);
    g.restore();
    g.fillStyle = '#FFB347'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(64 + i * 5, 58 - (i & 1) * 6, 1.8, 0, TAU); g.fill(); }
  }
  function gTrident(g) {
    F3(g, (q) => { q.moveTo(47, 92); q.lineTo(47, 40); q.lineTo(53, 40); q.lineTo(53, 92); q.closePath(); }, '#C9862B', 2.6, 2, 0.8);
    F3(g, (q) => {
      q.moveTo(28, 26); q.lineTo(32, 12); q.lineTo(36, 26); q.lineTo(36, 38); q.lineTo(46, 40); q.lineTo(46, 22); q.lineTo(50, 6); q.lineTo(54, 22); q.lineTo(54, 40); q.lineTo(64, 38); q.lineTo(64, 26); q.lineTo(68, 12); q.lineTo(72, 26); q.lineTo(72, 40); q.quadraticCurveTo(66, 50, 50, 50); q.quadraticCurveTo(34, 50, 28, 40); q.closePath();
    }, '#E0C060', 3, 3, 1.4);
    g.strokeStyle = '#7FD8F8'; g.lineWidth = 3; g.beginPath(); g.moveTo(14, 78); g.quadraticCurveTo(24, 68, 34, 78); g.quadraticCurveTo(44, 88, 54, 78); g.quadraticCurveTo(64, 68, 74, 78); g.quadraticCurveTo(80, 84, 88, 78); g.stroke();
  }
  function gWheat(g) {
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(50, 92); g.quadraticCurveTo(48, 60, 40, 22); g.moveTo(50, 92); g.lineTo(50, 18); g.moveTo(50, 92); g.quadraticCurveTo(52, 60, 60, 22); g.stroke();
    g.strokeStyle = '#B8901E'; g.lineWidth = 2; g.stroke();
    const ear = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a); for (let i = 0; i < 5; i++) { F3(g, (q) => { q.moveTo(0, -i * 7); q.quadraticCurveTo(-6, -i * 7 - 3, -3, -i * 7 - 9); q.quadraticCurveTo(0, -i * 7 - 5, 0, -i * 7); q.closePath(); q.moveTo(0, -i * 7); q.quadraticCurveTo(6, -i * 7 - 3, 3, -i * 7 - 9); q.quadraticCurveTo(0, -i * 7 - 5, 0, -i * 7); q.closePath(); }, '#F2C84A', 1.6, 1, 0.5); } g.restore(); };
    ear(41, 50, -0.25); ear(59, 50, 0.25); ear(50, 46, 0);
    F3(g, (q) => pR(q, 38, 64, 24, 8, 3), '#C9862B', 2.4, 1.4, 0.6);
  }
  function gCup(g) {
    F3(g, (q) => { q.moveTo(14, 40); q.lineTo(86, 40); q.bezierCurveTo(84, 58, 66, 64, 50, 64); q.bezierCurveTo(34, 64, 16, 58, 14, 40); q.closePath(); }, '#D2652D', 3, 4, 1.6);
    g.fillStyle = '#1A1A1A'; g.beginPath(); g.moveTo(20, 46); g.lineTo(80, 46); g.quadraticCurveTo(70, 56, 50, 57); g.quadraticCurveTo(30, 56, 20, 46); g.closePath(); g.fill();
    g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.arc(14, 46, 7, PI * 0.4, PI * 1.6); g.moveTo(86 + 7 * Math.cos(-PI * 0.6), 46 + 7 * Math.sin(-PI * 0.6)); g.arc(86, 46, 7, -PI * 0.6, PI * 0.6); g.stroke();
    F3(g, (q) => { q.moveTo(44, 64); q.lineTo(56, 64); q.lineTo(54, 78); q.lineTo(64, 84); q.lineTo(36, 84); q.lineTo(46, 78); q.closePath(); }, '#D2652D', 2.6, 2, 0.8);
    g.fillStyle = '#5A1A6A'; g.beginPath(); pE(g, 50, 40, 34, 4, 0); g.fill();
    for (let i = 0; i < 6; i++) F3(g, (q) => pC(q, 58 + (i % 3) * 7 - (i > 2 ? -3.5 : 0), 22 + (i > 2 ? 7 : 0) + (i > 4 ? 4 : 0), 4.6), '#8A3AA0', 1.6, 1, 0.5);
    F3(g, (q) => { q.moveTo(64, 14); q.quadraticCurveTo(74, 6, 80, 14); q.quadraticCurveTo(72, 16, 64, 14); q.closePath(); }, '#5E9A3A', 1.6, 1, 0.5);
  }
  // PLAYTEST3 C4.3: every coin icon is the road's coin (the laurel one for the big coin)
  function gCoin(g, x, y, r, big) {
    const R = big ? 11.6 : 8.6;   // the coin's radius with its ink
    g.save(); g.translate(x, y); g.scale(r / R, r / R); g.lineJoin = 'round'; g.lineCap = 'round'; pkCoin(g, 0, !!big, false); g.restore();
  }
  function gWheelOfFortune(g) {
    gCoin(g, 50, 50, 38);
    g.strokeStyle = '#9A6E10'; g.lineWidth = 2.4; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.moveTo(50 + Math.cos(a) * 8, 50 + Math.sin(a) * 8); g.lineTo(50 + Math.cos(a) * 26, 50 + Math.sin(a) * 26); }
    g.moveTo(76, 50); g.arc(50, 50, 26, 0, TAU); g.stroke();
    F3(g, (q) => pC(q, 50, 50, 8), '#3A9A6A', 2, 1.4, 0.6);
  }
  function gHeart(g, col) {
    F3(g, (q) => { q.moveTo(50, 84); q.bezierCurveTo(6, 56, 18, 12, 50, 32); q.bezierCurveTo(82, 12, 94, 56, 50, 84); q.closePath(); }, col, 3.2, 6, 2.4);
    g.strokeStyle = shade(col, -0.4); g.lineWidth = 2; g.beginPath(); g.moveTo(50, 34); g.quadraticCurveTo(46, 52, 52, 72); g.stroke();
  }
  function gBlade(g) {
    F3(g, (q) => { q.moveTo(14, 70); q.lineTo(86, 70); q.lineTo(80, 86); q.lineTo(20, 86); q.closePath(); }, '#7A7A86', 3, 3, 1.4);
    g.save(); g.translate(50, 46); g.rotate(-0.7);
    F3(g, (q) => { q.moveTo(-4, 14); q.lineTo(-5, -28); q.lineTo(0, -38); q.lineTo(5, -28); q.lineTo(4, 14); q.closePath(); }, '#D8E0EA', 2.6, 2.4, 1.2);
    F3(g, (q) => pR(q, -12, 13, 24, 6, 2), '#C9862B', 2.2, 1.2, 0.6);
    F3(g, (q) => pR(q, -3.4, 19, 6.8, 14, 2), '#7A4E2A', 2.2, 1.2, 0.6);
    g.restore();
    g.fillStyle = '#FFE08A'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(30 + i * 6, 66 - (i & 1) * 4, 1.6, 0, TAU); g.fill(); }
  }
  function gWheel(g, col, rays) {
    if (rays) { g.fillStyle = '#FFD54A'; for (let i = 0; i < 16; i++) { const a = i * TAU / 16; g.beginPath(); g.moveTo(50 + Math.cos(a - 0.09) * 36, 50 + Math.sin(a - 0.09) * 36); g.lineTo(50 + Math.cos(a) * 47, 50 + Math.sin(a) * 47); g.lineTo(50 + Math.cos(a + 0.09) * 36, 50 + Math.sin(a + 0.09) * 36); g.closePath(); g.fill(); } }
    g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.arc(50, 50, 32, 0, TAU); g.stroke();
    g.strokeStyle = col; g.lineWidth = 6; g.stroke();
    g.strokeStyle = shade(col, 0.45); g.lineWidth = 2; g.beginPath(); g.arc(50, 50, 33, PI * 1.05, PI * 1.6); g.stroke();
    g.strokeStyle = INK; g.lineWidth = 5; g.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; g.moveTo(50 + Math.cos(a) * 8, 50 + Math.sin(a) * 8); g.lineTo(50 + Math.cos(a) * 30, 50 + Math.sin(a) * 30); }
    g.stroke(); g.strokeStyle = col; g.lineWidth = 2.6; g.stroke();
    F3(g, (q) => pC(q, 50, 50, 9), col, 2.4, 1.6, 0.8);
  }
  function gSundial(g) {
    F3(g, (q) => pE(q, 50, 58, 40, 26, 0), '#E8DEC4', 3, 4, 1.6);
    g.strokeStyle = '#9A927A'; g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i < 7; i++) { const a = PI + i * PI / 6; g.moveTo(50, 62); g.lineTo(50 + Math.cos(a) * 34, 62 + Math.sin(a) * 20); }
    g.stroke();
    g.fillStyle = 'rgba(18,12,16,0.45)'; g.beginPath(); g.moveTo(50, 62); g.lineTo(78, 50); g.lineTo(76, 56); g.closePath(); g.fill();
    F3(g, (q) => { q.moveTo(46, 62); q.lineTo(50, 22); q.lineTo(54, 62); q.closePath(); }, '#C9862B', 2.4, 1.6, 0.8);
    gSunSmall(g, 22, 22, 10);
  }
  function gSunSmall(g, x, y, r) {
    g.strokeStyle = '#FFD54A'; g.lineWidth = 2.4; g.beginPath();
    for (let i = 0; i < 8; i++) { const a = i * PI / 4; g.moveTo(x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r * 1.2); g.lineTo(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7); }
    g.stroke();
    F3(g, (q) => pC(q, x, y, r), '#FFD54A', 2.2, 1.6, 0.8);
  }
  function gBellows(g) {
    F3(g, (q) => { q.moveTo(20, 30); q.lineTo(62, 44); q.lineTo(62, 58); q.lineTo(20, 72); q.quadraticCurveTo(10, 50, 20, 30); q.closePath(); }, '#8A5A2E', 3, 4, 1.6);
    g.strokeStyle = '#5A3A1E'; g.lineWidth = 2; g.beginPath(); g.moveTo(26, 40); g.lineTo(56, 48); g.moveTo(24, 51); g.lineTo(58, 51); g.moveTo(26, 62); g.lineTo(56, 54); g.stroke();
    F3(g, (q) => { q.moveTo(62, 46); q.lineTo(80, 49); q.lineTo(80, 53); q.lineTo(62, 56); q.closePath(); }, '#C9862B', 2.4, 1.4, 0.6);
    F3(g, (q) => pR(q, 6, 26, 16, 6, 3), '#7A4E2A', 2, 1, 0.5); F3(g, (q) => pR(q, 6, 70, 16, 6, 3), '#7A4E2A', 2, 1, 0.5);
    g.save(); g.translate(88, 50); g.scale(1.3, 1.3); E_flame(g, PF.fire, 1); g.restore();
  }
  function gPurse(g) {
    gSandalWing(g, 22, 42, -1); gSandalWing(g, 78, 42, 1);
    F3(g, (q) => { q.moveTo(36, 30); q.bezierCurveTo(14, 46, 18, 84, 50, 84); q.bezierCurveTo(82, 84, 86, 46, 64, 30); q.closePath(); }, '#8A5A2E', 3, 5, 1.8);
    F3(g, (q) => { q.moveTo(36, 30); q.lineTo(32, 18); q.lineTo(44, 24); q.lineTo(50, 14); q.lineTo(56, 24); q.lineTo(68, 18); q.lineTo(64, 30); q.closePath(); }, '#A87449', 2.4, 1.6, 0.8);
    g.strokeStyle = '#FFD54A'; g.lineWidth = 3; g.beginPath(); g.moveTo(36, 31); g.quadraticCurveTo(50, 36, 64, 31); g.stroke();
    gCoin(g, 50, 60, 11);
  }
  function gSandalWing(g, x, y, side) {
    F3(g, (q) => { q.moveTo(x, y + 8); q.bezierCurveTo(x + side * 12, y - 6, x + side * 18, y - 10, x + side * 20, y - 16); q.bezierCurveTo(x + side * 20, y + 2, x + side * 12, y + 10, x, y + 14); q.closePath(); }, '#F2F0F8', 2.2, 1.6, 0.8);
  }
  function gMagnet(g) {
    g.strokeStyle = '#FFD54A'; g.lineWidth = 2; g.setLineDash(DASH_SHORT);
    g.beginPath(); g.arc(50, 50, 40, PI * 1.15, PI * 1.85); g.moveTo(50 + 32 * Math.cos(PI * 1.2), 50 + 32 * Math.sin(PI * 1.2)); g.arc(50, 50, 32, PI * 1.2, PI * 1.8); g.stroke(); g.setLineDash(NOD);
    F3(g, (q) => { q.moveTo(30, 44); q.lineTo(46, 34); q.lineTo(66, 38); q.lineTo(76, 54); q.lineTo(68, 74); q.lineTo(42, 78); q.lineTo(26, 64); q.closePath(); }, '#4A4656', 3, 5, 2);
    g.strokeStyle = '#8A86A0'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(40, 50); g.lineTo(52, 46); g.lineTo(60, 56); g.stroke();
    gCoin(g, 22, 26, 8); gCoin(g, 80, 24, 7);
    g.save(); g.translate(50, 16); g.scale(1.3, 1.3); xpShard(g, 11.5, '#9CCBFF', '#4A7AB0', '#E0F0FF', null); g.restore();
  }
  function gScales(g) {
    F3(g, (q) => { q.moveTo(50, 10); q.lineTo(84, 22); q.quadraticCurveTo(84, 66, 50, 90); q.quadraticCurveTo(16, 66, 16, 22); q.closePath(); }, '#C9862B', 3.2, 5, 2);
    g.save(); g.beginPath(); g.moveTo(50, 10); g.lineTo(84, 22); g.quadraticCurveTo(84, 66, 50, 90); g.quadraticCurveTo(16, 66, 16, 22); g.closePath(); g.clip();
    g.strokeStyle = '#8A5A1E'; g.lineWidth = 2;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 6; c++) { const x = 18 + c * 13 + (r & 1) * 6.5, y = 20 + r * 11; g.beginPath(); g.arc(x, y, 7, 0.1, PI - 0.1); g.stroke(); }
    g.restore();
    g.strokeStyle = '#F2C46D'; g.lineWidth = 2; g.beginPath(); g.moveTo(24, 26); g.quadraticCurveTo(26, 50, 38, 70); g.stroke();
  }
  function gJugPour(g) {
    g.save(); g.translate(40, 42); g.rotate(0.5);
    F3(g, (q) => { q.moveTo(-8, -26); q.lineTo(8, -26); q.lineTo(6, -18); q.bezierCurveTo(22, -12, 22, 16, 8, 22); q.lineTo(-8, 22); q.bezierCurveTo(-22, 16, -22, -12, -6, -18); q.closePath(); }, '#D2652D', 3, 4, 1.6);
    g.fillStyle = '#1A1A1A'; g.fillRect(-16, -4, 32, 6);
    g.restore();
    g.strokeStyle = '#7FD8F8'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(56, 26); g.quadraticCurveTo(70, 34, 70, 70); g.stroke();
    g.strokeStyle = WHITE; g.lineWidth = 1.6; g.beginPath(); g.moveTo(58, 27); g.quadraticCurveTo(68, 34, 68, 60); g.stroke();
    F3(g, (q) => pE(q, 70, 80, 18, 6, 0), '#4A9AD0', 2.4, 1.6, 0.8);
  }
  function gCornucopia(g) {
    F3(g, (q) => { q.moveTo(14, 26); q.bezierCurveTo(30, 30, 30, 70, 70, 74); q.lineTo(80, 50); q.bezierCurveTo(52, 52, 34, 40, 14, 26); q.closePath(); }, '#C9862B', 3, 4, 1.6);
    g.strokeStyle = '#8A5A1E'; g.lineWidth = 1.6; g.beginPath(); for (let i = 0; i < 4; i++) { g.moveTo(30 + i * 10, 40 + i * 5); g.lineTo(34 + i * 9, 58 + i * 3); } g.stroke();
    gCoin(g, 82, 66, 9); gCoin(g, 74, 46, 8);
    F3(g, (q) => pC(q, 88, 48, 6), '#8A3AA0', 1.6, 1, 0.5);
    F3(g, (q) => { q.moveTo(80, 36); q.quadraticCurveTo(90, 28, 94, 36); q.quadraticCurveTo(88, 40, 80, 36); q.closePath(); }, '#5E9A3A', 1.6, 1, 0.5);
  }
  function gTripod(g) {
    g.strokeStyle = INK; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(30, 88); g.lineTo(42, 54); g.moveTo(70, 88); g.lineTo(58, 54); g.moveTo(50, 90); g.lineTo(50, 56); g.stroke();
    g.strokeStyle = '#C9862B'; g.lineWidth = 2.6; g.stroke();
    F3(g, (q) => { q.moveTo(26, 50); q.lineTo(74, 50); q.quadraticCurveTo(70, 64, 50, 64); q.quadraticCurveTo(30, 64, 26, 50); q.closePath(); }, '#C9862B', 3, 3, 1.4);
    g.strokeStyle = '#C8B8E8'; g.lineWidth = 4; g.beginPath(); g.moveTo(50, 46); g.bezierCurveTo(36, 36, 64, 28, 48, 16); g.stroke();
    // reroll arrows
    g.strokeStyle = '#FFE08A'; g.lineWidth = 4; g.beginPath(); g.arc(50, 32, 22, -PI * 0.9, -PI * 0.15); g.stroke();
    g.fillStyle = '#FFE08A'; g.beginPath(); const a = -PI * 0.15; g.moveTo(50 + Math.cos(a) * 30, 32 + Math.sin(a) * 30); g.lineTo(50 + Math.cos(a) * 14, 32 + Math.sin(a) * 14); g.lineTo(50 + Math.cos(a + 0.4) * 22, 32 + Math.sin(a + 0.4) * 22); g.closePath(); g.fill();
  }
  function gRod(g) {
    F3(g, (q) => pR(q, 46, 12, 8, 80, 4), '#8A5A2E', 2.6, 2, 0.8);
    g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(50, 84); g.bezierCurveTo(28, 76, 72, 64, 50, 54); g.bezierCurveTo(28, 44, 72, 34, 52, 24); g.stroke();
    g.strokeStyle = '#6FAE3E'; g.lineWidth = 6; g.stroke();
    g.strokeStyle = '#C8F59A'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(44, 80); g.bezierCurveTo(32, 74, 64, 66, 48, 58); g.stroke();
    F3(g, (q) => pE(q, 56, 20, 9, 6, 0.4), '#6FAE3E', 2.4, 1.4, 0.6);
    g.fillStyle = '#1A1012'; g.beginPath(); g.arc(59, 18, 1.6, 0, TAU); g.fill();
  }
  function gCoinStack(g) {
    for (let i = 0; i < 5; i++) F3(g, (q) => pE(q, 38, 78 - i * 8, 20, 7, 0), i & 1 ? '#E0A93A' : GOLD, 2.4, 2, 1);
    for (let i = 0; i < 3; i++) F3(g, (q) => pE(q, 66, 80 - i * 8, 18, 6.4, 0), i & 1 ? '#E0A93A' : GOLD, 2.4, 2, 1);
    gCoin(g, 62, 30, 14);
  }
  function gGhost(g) {
    F3(g, (q) => { q.moveTo(30, 80); q.lineTo(30, 44); q.bezierCurveTo(30, 18, 70, 18, 70, 44); q.lineTo(70, 80); q.lineTo(63, 72); q.lineTo(56, 82); q.lineTo(50, 72); q.lineTo(43, 82); q.lineTo(37, 72); q.closePath(); }, '#C8C4D0', 3, 4, 1.6);
    g.fillStyle = '#2A2433'; g.beginPath(); pE(g, 42, 44, 4, 6, 0); pE(g, 58, 44, 4, 6, 0); g.fill();
    g.strokeStyle = TEAL; g.lineWidth = 3; g.beginPath(); g.moveTo(50, 22); g.bezierCurveTo(56, 12, 44, 8, 50, 2); g.stroke();
  }
  function gTemple(g) {
    F3(g, (q) => { q.moveTo(10, 34); q.lineTo(50, 12); q.lineTo(90, 34); q.closePath(); }, '#E8DEC4', 3, 3, 1.4);
    F3(g, (q) => pR(q, 12, 34, 76, 8, 1), '#D9D0B8', 2.6, 2, 0.8);
    for (let i = 0; i < 5; i++) F3(g, (q) => pR(q, 17 + i * 14.5, 44, 8, 34, 1), '#EDE4CC', 2.2, 2, 0.8);
    F3(g, (q) => pR(q, 10, 78, 80, 10, 1), '#C8BCA0', 2.6, 2, 0.8);
    gCoin(g, 50, 26, 6);
  }
  function gLionHead(g, roar) {
    // a maned lion face, three-quarter front
    g.fillStyle = '#8A5A1E';
    g.beginPath();
    for (let i = 0; i <= 16; i++) { const a = i * TAU / 16, r = i & 1 ? 32 : 42; if (i === 0) g.moveTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); else g.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); }
    g.closePath(); g.fill(); g.lineWidth = 3; g.strokeStyle = INK; g.stroke();
    F3(g, (q) => pE(q, 50, 54, 24, 26, 0), '#E0A040', 3, 4, 1.8);
    F3(g, (q) => { pC(q, 32, 32, 6); pC(q, 68, 32, 6); }, '#E0A040', 2.2, 1.4, 0.6);
    g.fillStyle = '#1A1012';
    g.beginPath(); pE(g, 41, 46, 3.4, 2.4, 0.3); pE(g, 59, 46, 3.4, 2.4, -0.3); g.fill();
    F3(g, (q) => { q.moveTo(44, 54); q.lineTo(56, 54); q.lineTo(50, 61); q.closePath(); }, '#6A3A2A', 1.8, 1, 0.5);
    if (roar) {
      F3(g, (q) => pE(q, 50, 70, 10, 9, 0), '#5A0F1A', 2.4, 1.6, 0.6);
      g.fillStyle = WHITE; g.beginPath(); g.moveTo(42, 64); g.lineTo(45, 70); g.lineTo(47, 64); g.moveTo(53, 64); g.lineTo(55, 70); g.lineTo(58, 64); g.fill();
      g.strokeStyle = '#FFD54A'; g.lineWidth = 3; g.beginPath(); g.arc(50, 70, 30, 0.6, PI - 0.6); g.moveTo(50 + 40 * Math.cos(0.7), 70 + 40 * Math.sin(0.7)); g.arc(50, 70, 40, 0.7, PI - 0.7); g.stroke();
    } else {
      g.strokeStyle = '#6A3A2A'; g.lineWidth = 2; g.beginPath(); g.moveTo(50, 61); g.lineTo(50, 66); g.moveTo(44, 68); g.quadraticCurveTo(50, 72, 56, 68); g.stroke();
    }
  }
  function gHorseHead(g, col) {
    F3(g, (q) => { q.moveTo(36, 90); q.bezierCurveTo(30, 60, 36, 34, 50, 22); q.lineTo(54, 8); q.lineTo(60, 20); q.bezierCurveTo(70, 24, 80, 40, 86, 56); q.bezierCurveTo(88, 64, 80, 68, 74, 62); q.bezierCurveTo(68, 58, 62, 58, 60, 66); q.bezierCurveTo(58, 76, 66, 84, 70, 90); q.closePath(); }, col, 3.2, 5, 2);
    g.fillStyle = '#1A1012'; g.beginPath(); pE(g, 62, 38, 3.4, 2.6, 0.4); pE(g, 82, 58, 2, 1.4, 0.6); g.fill();
    F3(g, (q) => { q.moveTo(50, 22); q.bezierCurveTo(36, 28, 26, 52, 30, 84); q.lineTo(38, 82); q.bezierCurveTo(36, 56, 42, 36, 54, 26); q.closePath(); }, '#C8102E', 2.4, 2, 0.8);
  }
  function gSerpents(g) {
    for (let k = 0; k < 2; k++) {
      g.save(); if (k) { g.translate(100, 0); g.scale(-1, 1); }
      g.strokeStyle = INK; g.lineWidth = 11; g.lineCap = 'round';
      g.beginPath(); g.moveTo(40, 90); g.bezierCurveTo(14, 74, 50, 58, 30, 42); g.bezierCurveTo(18, 32, 26, 18, 38, 16); g.stroke();
      g.strokeStyle = '#FFC24A'; g.lineWidth = 7.4; g.stroke();
      g.strokeStyle = '#FFF0A0'; g.lineWidth = 2; g.beginPath(); g.moveTo(36, 86); g.bezierCurveTo(14, 72, 46, 58, 27, 44); g.stroke();
      F3(g, (q) => pE(q, 40, 16, 8, 6, -0.3), '#FFC24A', 2.4, 1.4, 0.6);
      g.fillStyle = '#1A1012'; g.beginPath(); g.arc(42, 13, 1.6, 0, TAU); g.fill();
      g.strokeStyle = '#FF3B3B'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(47, 18); g.lineTo(53, 20); g.lineTo(55, 17); g.moveTo(53, 20); g.lineTo(55, 23); g.stroke();
      g.restore();
    }
    gSunSmall(g, 50, 50, 8);
  }
  function gPigFace(g, col) {
    F3(g, (q) => { q.moveTo(22, 36); q.lineTo(18, 14); q.lineTo(38, 26); q.closePath(); q.moveTo(78, 36); q.lineTo(82, 14); q.lineTo(62, 26); q.closePath(); }, shade(col, -0.15), 2.4, 1.6, 0.8);
    F3(g, (q) => pE(q, 50, 54, 34, 30, 0), col, 3.2, 5, 2);
    F3(g, (q) => pE(q, 50, 64, 14, 10, 0), shade(col, 0.2), 2.6, 1.6, 0.8);
    g.fillStyle = '#8A3A50'; g.beginPath(); pE(g, 45, 64, 2.6, 4, 0); pE(g, 55, 64, 2.6, 4, 0); g.fill();
    g.fillStyle = '#1A1012'; g.beginPath(); g.arc(37, 46, 3.4, 0, TAU); g.arc(63, 46, 3.4, 0, TAU); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(36, 45, 1.2, 0, TAU); g.arc(62, 45, 1.2, 0, TAU); g.fill();
  }
  function gMaze(g) {
    F3(g, (q) => { q.moveTo(10, 10); q.lineTo(90, 10); q.lineTo(90, 90); q.lineTo(10, 90); q.closePath(); q.moveTo(20, 20); q.lineTo(20, 80); q.lineTo(80, 80); q.lineTo(80, 20); q.closePath(); }, '#D9A441', 3, 3, 1.4);
    g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'square'; g.beginPath(); g.moveTo(32, 20); g.lineTo(32, 66); g.lineTo(66, 66); g.lineTo(66, 34); g.lineTo(46, 34); g.lineTo(46, 52); g.stroke();
    g.strokeStyle = '#D9A441'; g.lineWidth = 5.4; g.stroke();
    g.strokeStyle = '#D3242E'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(50, 92); g.lineTo(50, 74); g.lineTo(26, 74); g.lineTo(26, 26); g.lineTo(40, 26); g.lineTo(40, 58); g.lineTo(56, 58); g.lineTo(56, 44); g.stroke();
  }
  function gJar(g, open) {
    F3(g, (q) => { q.moveTo(36, 28); q.lineTo(64, 28); q.lineTo(62, 34); q.bezierCurveTo(84, 40, 86, 76, 60, 90); q.lineTo(40, 90); q.bezierCurveTo(14, 76, 16, 40, 38, 34); q.closePath(); }, '#C2622D', 3.2, 5, 2);
    g.fillStyle = '#1A1A1A'; g.beginPath(); g.moveTo(22, 54); g.quadraticCurveTo(50, 60, 78, 54); g.lineTo(76, 66); g.quadraticCurveTo(50, 72, 24, 66); g.closePath(); g.fill();
    g.strokeStyle = '#E05A9B'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 40); g.quadraticCurveTo(50, 46, 70, 40); g.stroke();
    if (open) {
      g.save(); g.translate(66, 16); g.rotate(0.6);
      F3(g, (q) => { q.moveTo(-14, 4); q.quadraticCurveTo(0, -8, 14, 4); q.closePath(); }, '#C2622D', 2.4, 1.6, 0.8);
      g.restore();
      for (let i = 0; i < 3; i++) { g.save(); g.translate(34 + i * 14, 16 - (i & 1) * 6); g.rotate(-PI / 2 + (i - 1) * 0.5); g.scale(1.1, 1.1); E_wisp(g, i === 0 ? WISP.burn : (i === 1 ? WISP.ill : WISP.frost), 0); g.restore(); }
    } else F3(g, (q) => { q.moveTo(34, 28); q.quadraticCurveTo(50, 16, 66, 28); q.closePath(); }, '#C2622D', 2.4, 1.6, 0.8);
  }
  function gHush(g) {
    g.save(); g.translate(40, 52); g.scale(2.1, 2.1); E_lyre(g, PL.lyre); g.restore();
    g.strokeStyle = '#9CC8F0'; g.lineWidth = 3.2; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(60, 52, 14 + i * 9, -0.7, 0.7); g.stroke(); }
  }
  function gGiftBox(g) { g.save(); g.translate(50, 54); g.scale(3, 3); E_gift(g, PL.gift); g.restore(); }
  function gCrownAxes(g) {
    for (let s = -1; s <= 1; s += 2) { g.save(); g.translate(50 + s * 18, 58); g.rotate(s * 0.5); g.scale(1.5, 1.5); E_labrys(g, PL.labrys); g.restore(); }
    F3(g, (q) => { q.moveTo(26, 44); q.lineTo(22, 18); q.lineTo(36, 30); q.lineTo(50, 12); q.lineTo(64, 30); q.lineTo(78, 18); q.lineTo(74, 44); q.closePath(); }, '#FFD54A', 3, 3, 1.4);
    F3(g, (q) => pC(q, 50, 34, 4), '#49A3FF', 1.6, 1, 0.5);
  }
  function gMetronome(g) {
    F3(g, (q) => { q.moveTo(36, 88); q.lineTo(44, 16); q.lineTo(56, 16); q.lineTo(64, 88); q.closePath(); }, '#B07A3A', 3, 4, 1.6);
    g.strokeStyle = INK; g.lineWidth = 4; g.beginPath(); g.moveTo(50, 76); g.lineTo(66, 26); g.stroke();
    g.strokeStyle = '#FFD66B'; g.lineWidth = 2; g.stroke();
    F3(g, (q) => pR(q, 58, 40, 10, 8, 2), '#FFD66B', 2, 1, 0.5);
    g.save(); g.translate(22, 40); g.scale(1.6, 1.6); E_note(g, PL.note); g.restore();
    g.save(); g.translate(80, 60); g.scale(1.3, 1.3); E_note(g, PL.note); g.restore();
  }
  function gFlowerDrop(g) {
    g.save(); g.translate(46, 50); g.scale(4.2, 4.2); E_flower(g, pal(['#9CFF8E', '#2F9A2A', '#E0FFD8'], ['#7A3AB0', '#3A1460', '#B07AE0'], K.leaf)); g.restore();
    F3(g, (q) => { q.moveTo(80, 56); q.quadraticCurveTo(88, 70, 80, 76); q.quadraticCurveTo(72, 70, 80, 56); q.closePath(); }, '#7CFF6B', 2.2, 1.4, 0.6);
  }
  function gToothShard(g) {
    g.save(); g.translate(38, 50); g.rotate(0.3); g.scale(3.4, 3.4); E_tooth(g, PL.tooth); g.restore();
    g.save(); g.translate(70, 60); g.scale(2.4, 2.4); xpShard(g, 11.5, '#4DA3FF', '#1E5AB0', '#A8D4FF', null); g.restore();
  }
  function gPigHeart(g) {
    g.save(); g.translate(8, 10); g.scale(0.74, 0.74); gPigFace(g, '#F4A6B8'); g.restore();
    g.save(); g.translate(74, 28); g.scale(2.2, 2.2);
    form(g, (q) => { q.moveTo(0, 4); q.bezierCurveTo(-6.4, -0.6, -2.6, -5.6, 0, -2.2); q.bezierCurveTo(2.6, -5.6, 6.4, -0.6, 0, 4); q.closePath(); }, '#FF7AB0', '#C83A78', '#FFD0E4', 1.2, 1.2, 0.6);
    g.restore();
  }
  // a dragon head (Colchian Drakon), boar, bull, three hounds, jar-on-legs: mount glyphs
  function gBoar(g) {
    F3(g, (q) => { q.moveTo(14, 70); q.bezierCurveTo(14, 36, 40, 22, 66, 28); q.lineTo(90, 52); q.bezierCurveTo(92, 62, 84, 70, 76, 68); q.lineTo(66, 80); q.lineTo(30, 82); q.closePath(); }, '#5A4A3A', 3.2, 5, 2);
    g.fillStyle = TEAL; g.beginPath(); for (let i = 0; i < 6; i++) { const x = 22 + i * 8; g.moveTo(x, 36 - i * 1.2); g.lineTo(x + 4, 22 - i * 1.5); g.lineTo(x + 7, 36 - i * 1.4); } g.fill();
    F3(g, (q) => { q.moveTo(80, 64); q.quadraticCurveTo(84, 48, 74, 40); q.quadraticCurveTo(80, 52, 74, 62); q.closePath(); }, '#F2EEE0', 2, 1.2, 0.6);
    g.fillStyle = '#FF3D7F'; g.beginPath(); g.arc(66, 44, 3, 0, TAU); g.fill();
    F3(g, (q) => pE(q, 88, 58, 5, 7, 0), '#8A6A5A', 2, 1, 0.5);
  }
  function gDragon(g) {
    F3(g, (q) => { q.moveTo(10, 86); q.bezierCurveTo(20, 50, 30, 36, 50, 30); q.bezierCurveTo(70, 24, 88, 34, 92, 46); q.lineTo(70, 52); q.lineTo(86, 60); q.bezierCurveTo(70, 66, 56, 58, 48, 64); q.bezierCurveTo(40, 70, 36, 80, 34, 90); q.closePath(); }, '#3E5A3A', 3.2, 5, 2);
    F3(g, (q) => { q.moveTo(50, 30); q.lineTo(40, 10); q.lineTo(58, 28); q.closePath(); q.moveTo(62, 28); q.lineTo(60, 8); q.lineTo(70, 28); q.closePath(); }, '#C9862B', 2.2, 1.4, 0.6);
    g.fillStyle = '#FFD54A'; g.beginPath(); pE(g, 64, 38, 4, 2.6, -0.2); g.fill();
    g.fillStyle = '#1A1012'; g.beginPath(); pE(g, 65, 38, 1.4, 2.2, 0); g.fill();
    g.fillStyle = MAG; g.beginPath(); g.moveTo(88, 52); g.lineTo(98, 48); g.lineTo(96, 58); g.closePath(); g.fill();
  }
  function gBull(g) {
    F3(g, (q) => { q.moveTo(20, 30); q.bezierCurveTo(4, 26, 4, 10, 12, 6); q.bezierCurveTo(14, 18, 24, 22, 34, 24); q.closePath(); q.moveTo(80, 30); q.bezierCurveTo(96, 26, 96, 10, 88, 6); q.bezierCurveTo(86, 18, 76, 22, 66, 24); q.closePath(); }, '#EDE4CC', 2.6, 2, 1);
    F3(g, (q) => { q.moveTo(26, 26); q.bezierCurveTo(36, 18, 64, 18, 74, 26); q.bezierCurveTo(80, 50, 66, 70, 64, 84); q.bezierCurveTo(56, 92, 44, 92, 36, 84); q.bezierCurveTo(34, 70, 20, 50, 26, 26); q.closePath(); }, '#5A3A2A', 3.2, 5, 2);
    F3(g, (q) => pE(q, 50, 78, 14, 10, 0), '#8A6A5A', 2.4, 1.6, 0.8);
    g.fillStyle = '#1A1012'; g.beginPath(); pE(g, 45, 78, 2, 3, 0); pE(g, 55, 78, 2, 3, 0); g.fill();
    g.fillStyle = TEAL; g.beginPath(); pE(g, 38, 44, 4, 2.6, 0.3); pE(g, 62, 44, 4, 2.6, -0.3); g.fill();
    g.strokeStyle = '#FFD54A'; g.lineWidth = 3; g.beginPath(); g.arc(50, 86, 6, 0, TAU); g.stroke();
  }
  function gHounds(g) {
    for (let i = 0; i < 3; i++) {
      const cx = 22 + i * 28, cy = 50 + (i === 1 ? -10 : 4);
      F3(g, (q) => { q.moveTo(cx - 12, cy + 26); q.bezierCurveTo(cx - 14, cy, cx - 10, cy - 14, cx, cy - 14); q.lineTo(cx - 6, cy - 26); q.lineTo(cx + 4, cy - 16); q.bezierCurveTo(cx + 12, cy - 12, cx + 22, cy - 2, cx + 22, cy + 6); q.lineTo(cx + 6, cy + 8); q.lineTo(cx + 8, cy + 26); q.closePath(); }, '#2A2430', 2.8, 4, 1.6);
      g.fillStyle = TEAL; g.beginPath(); g.arc(cx + 4, cy - 6, 2.6, 0, TAU); g.fill();
      g.fillStyle = MAG; g.beginPath(); g.moveTo(cx + 10, cy + 6); g.lineTo(cx + 20, cy + 6); g.lineTo(cx + 12, cy + 10); g.closePath(); g.fill();
    }
  }
  function gCentaur(g) {
    F3(g, (q) => { q.moveTo(10, 70); q.bezierCurveTo(10, 52, 30, 48, 56, 50); q.lineTo(60, 30); q.bezierCurveTo(60, 20, 72, 18, 74, 28); q.lineTo(72, 52); q.bezierCurveTo(86, 56, 88, 70, 82, 76); q.lineTo(80, 92); q.lineTo(72, 92); q.lineTo(72, 78); q.lineTo(30, 78); q.lineTo(26, 92); q.lineTo(18, 92); q.lineTo(18, 76); q.closePath(); }, '#2A2433', 3.2, 5, 2);
    F3(g, (q) => pC(q, 68, 18, 8), '#7A6A5A', 2.4, 1.6, 0.8);
    g.strokeStyle = '#5E9A3A'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 5; i++) { g.moveTo(60 + i * 4, 12); g.lineTo(58 + i * 4, 4); } g.stroke();
    g.fillStyle = TEAL; g.beginPath(); g.arc(71, 18, 1.8, 0, TAU); g.fill();
    g.strokeStyle = '#5B2A86'; g.lineWidth = 3; g.beginPath(); g.moveTo(58, 50); g.lineTo(76, 54); g.stroke();
  }
  function gPithos(g) {
    for (let i = 0; i < 4; i++) { const sx = 24 + i * 17; g.strokeStyle = INK; g.lineWidth = 4.6; g.beginPath(); g.moveTo(sx + 4, 70); g.lineTo(sx - 6 + i * 2, 84); g.lineTo(sx + i * 2, 96); g.stroke(); g.strokeStyle = '#3A2A2A'; g.lineWidth = 2.2; g.stroke(); }
    g.save(); g.translate(0, -8); gJar(g, false); g.restore();
  }

  // id -> [backdrop, glyph, colour]
  const BLESS = {
    ares_fury: ['#9A2A24', (g) => gHelm(g, '#C9862B', '#E0302A', false)],
    athena_aegis: ['#5A6E8E', gOwl],
    apollo_light: ['#C98A1A', (g) => gSun(g, '#FFD54A')],
    artemis_aim: ['#3A5A8A', gMoonArrow],
    hermes_sandals: ['#2E8A7A', (g) => gSandal(g, '#B07A3A')],
    hephaestus_forge: ['#A8481E', gHammer],
    poseidon_tide: ['#1E4E8E', gTrident],
    demeter_harvest: ['#6E7A22', gWheat],
    dionysus_cup: ['#5E2A7A', gCup],
    tyche_coin: ['#2E7A52', gWheelOfFortune],
    hades_helm: ['#2A2433', (g) => gHelm(g, '#4A4656', null, true)],
  };
  const UPG = {
    bronze_heart: (g) => gHeart(g, '#C9862B'),
    whetstone: gBlade,
    sun_axle: (g) => gWheel(g, '#C9862B', true),
    sundial_of_delos: gSundial,
    forge_bellows: gBellows,
    owl_of_athena: gOwl,
    purse_of_hermes: gPurse,
    lodestone: gMagnet,
    bronze_plating: gScales,
    spring_of_hebe: gJugPour,
    favour_of_tyche: gCornucopia,
    oracle_reroll: gTripod,
    victors_laurel: (g) => { laurel(g, 50, 52, 32, '#6FAE3E', 8); },
    breath_of_asclepius: gRod,
    heros_ransom: gCoinStack,
    shade_bond: gGhost,
    treasury_of_delphi: gTemple,
    laurels_of_olympus: (g) => { laurel(g, 50, 54, 32, '#FFD54A', 8); star5(g, 50, 46, 14, '#FFD54A'); },
  };
  const ABIL = {
    nemean_roar: ['alkaios', (g) => gLionHead(g, true)],
    poisoned_gift: ['deianira', (g) => { g.save(); g.translate(50, 52); g.scale(3.2, 3.2); g.translate(0, 0); const d = SDEF.mark_hand; if (d) d.fn(g, HOST, 0); g.restore(); }],
    swift_foot: ['atalanta', (g) => gSandal(g, '#8A6A3A', '#C8F59A')],
    helios_serpents: ['medea', gSerpents],
    swinefall: ['circe', (g) => { gPigFace(g, '#F4A6B8'); star5(g, 20, 20, 9, '#FFE08A'); star5(g, 82, 22, 7, '#FFE08A'); }],
    amazon_charge: ['penthesilea', (g) => gHorseHead(g, '#E8E4F0')],
    labyrinth_gate: ['ariadne', gMaze],
    open_the_lid: ['pandora', (g) => gJar(g, true)],
    song_of_stillness: ['orpheus', gHush],
  };
  const TRAIT = {
    lion_pelt: ['alkaios', (g) => gLionHead(g, false)],
    venom_bloom: ['deianira', gFlowerDrop],
    fleetfoot: ['atalanta', (g) => gSandal(g, '#8A6A3A', '#FFE9A8')],
    witchs_bargain: ['medea', gToothShard],
    enchantress: ['circe', gPigHeart],
    battle_queen: ['penthesilea', gCrownAxes],
    clew: ['ariadne', (g) => { g.save(); g.translate(50, 52); g.scale(3, 3); E_ball(g, PL.ball); g.restore(); }],
    gift_bearer: ['pandora', gGiftBox],
    tempo: ['orpheus', gMetronome],
  };
  const MOUNT = {
    nessus: ['deianira', gCentaur], calydonian_boar: ['atalanta', gBoar], colchian_drakon: ['medea', gDragon], aiaian_lion: ['circe', (g) => gLionHead(g, false)],
    amazon_warhorse: ['penthesilea', (g) => gHorseHead(g, '#C8D0E0')], minotaur: ['ariadne', gBull], pithos_of_ills: ['pandora', gPithos], cerberus: ['orpheus', gHounds],
  };
  const RUNNER_A = { alkaios: 'nemean_club', deianira: 'robe_of_nessus', atalanta: 'calydonian_bow', medea: 'dragon_teeth', circe: 'swine_wand', penthesilea: 'labrys_whirl', ariadne: 'red_thread', pandora: 'jar_of_ills', orpheus: 'lyre_pulse' };

  // UI icons: light glyphs with an ink outline so they read on any panel
  const UI_LIGHT = '#F2E6C8';
  function uiStroke(g, w) { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = w + 6; g.stroke(); g.strokeStyle = UI_LIGHT; g.lineWidth = w; g.stroke(); }
  function uiFill(g) { g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = 6; g.stroke(); g.fillStyle = UI_LIGHT; g.fill(); }
  function uiArrowHead(g, x, y, a, s) { g.beginPath(); g.moveTo(x + Math.cos(a) * s, y + Math.sin(a) * s); g.lineTo(x + Math.cos(a + 2.3) * s, y + Math.sin(a + 2.3) * s); g.lineTo(x + Math.cos(a - 2.3) * s, y + Math.sin(a - 2.3) * s); g.closePath(); uiFill(g); }
  function uiSpeaker(g) { g.beginPath(); g.moveTo(14, 38); g.lineTo(30, 38); g.lineTo(50, 20); g.lineTo(50, 80); g.lineTo(30, 62); g.lineTo(14, 62); g.closePath(); uiFill(g); }
  const UI = {
    pause: (g) => { g.beginPath(); pR(g, 26, 18, 16, 64, 4); pR(g, 58, 18, 16, 64, 4); uiFill(g); },
    play: (g) => { g.beginPath(); g.moveTo(30, 16); g.lineTo(82, 50); g.lineTo(30, 84); g.closePath(); uiFill(g); },
    resume: null,
    autopilot: (g) => {
      g.beginPath(); g.arc(50, 50, 32, 0, TAU); uiStroke(g, 6);
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * PI / 3 + 0.3; g.moveTo(50 + Math.cos(a) * 8, 50 + Math.sin(a) * 8); g.lineTo(50 + Math.cos(a) * 30, 50 + Math.sin(a) * 30); } uiStroke(g, 3.6);
      g.beginPath(); g.arc(50, 50, 9, 0, TAU); uiFill(g);
      g.beginPath(); g.arc(50, 50, 44, -PI * 0.35, PI * 0.15); uiStroke(g, 4); uiArrowHead(g, 50 + Math.cos(PI * 0.15) * 44, 50 + Math.sin(PI * 0.15) * 44, PI * 0.15 + PI / 2, 9);
    },
    reroll: (g) => {
      g.beginPath(); g.arc(50, 50, 28, -PI * 0.95, -PI * 0.15); uiStroke(g, 7); uiArrowHead(g, 50 + Math.cos(-PI * 0.15) * 28, 50 + Math.sin(-PI * 0.15) * 28, -PI * 0.15 + PI / 2, 12);
      g.beginPath(); g.arc(50, 50, 28, PI * 0.05, PI * 0.85); uiStroke(g, 7); uiArrowHead(g, 50 + Math.cos(PI * 0.85) * 28, 50 + Math.sin(PI * 0.85) * 28, PI * 0.85 + PI / 2, 12);
    },
    skip: (g) => { g.beginPath(); g.moveTo(14, 22); g.lineTo(46, 50); g.lineTo(14, 78); g.closePath(); g.moveTo(44, 22); g.lineTo(76, 50); g.lineTo(44, 78); g.closePath(); uiFill(g); g.beginPath(); pR(g, 78, 22, 10, 56, 3); uiFill(g); },
    sound: (g) => { uiSpeaker(g); g.beginPath(); g.arc(52, 50, 16, -0.8, 0.8); g.moveTo(52 + 28 * Math.cos(-0.85), 50 + 28 * Math.sin(-0.85)); g.arc(52, 50, 28, -0.85, 0.85); uiStroke(g, 5); },
    sound_off: (g) => { uiSpeaker(g); g.beginPath(); g.moveTo(62, 36); g.lineTo(86, 64); g.moveTo(86, 36); g.lineTo(62, 64); uiStroke(g, 6); },
    music: (g) => { g.beginPath(); g.moveTo(40, 72); g.lineTo(40, 20); g.lineTo(76, 12); g.lineTo(76, 62); uiStroke(g, 6); g.beginPath(); pE(g, 30, 74, 12, 9, -0.3); pE(g, 66, 64, 12, 9, -0.3); uiFill(g); },
    music_off: (g) => { UI.music(g); g.beginPath(); g.moveTo(16, 16); g.lineTo(86, 86); uiStroke(g, 6); },
    settings: (g) => {
      g.beginPath();
      for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = (i & 2) ? 40 : 30; const a2 = a + TAU / 16; if (i === 0) g.moveTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); else g.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); g.lineTo(50 + Math.cos(a2) * r, 50 + Math.sin(a2) * r); }
      g.closePath(); g.moveTo(62, 50); g.arc(50, 50, 12, 0, TAU, true); uiFill(g);
    },
    close: (g) => { g.beginPath(); g.moveTo(22, 22); g.lineTo(78, 78); g.moveTo(78, 22); g.lineTo(22, 78); uiStroke(g, 10); },
    back: (g) => { g.beginPath(); g.moveTo(84, 50); g.lineTo(26, 50); uiStroke(g, 9); uiArrowHead(g, 22, 50, PI, 20); },
    forward: (g) => { g.beginPath(); g.moveTo(16, 50); g.lineTo(74, 50); uiStroke(g, 9); uiArrowHead(g, 78, 50, 0, 20); },
    check: (g) => { g.beginPath(); g.moveTo(18, 52); g.lineTo(40, 74); g.lineTo(82, 26); uiStroke(g, 10); },
    lock: (g) => { g.beginPath(); g.arc(50, 40, 18, PI, 0); uiStroke(g, 8); g.beginPath(); pR(g, 24, 40, 52, 44, 6); uiFill(g); g.fillStyle = INK; g.beginPath(); g.arc(50, 58, 5, 0, TAU); g.fill(); g.fillRect(48, 58, 4, 14); },
    heart: (g) => gHeart(g, '#E04A5A'),
    hp: null,
    xp: (g) => { g.save(); g.translate(50, 50); g.scale(5.4, 5.4); xpShard(g, 14.5, '#4DA3FF', '#1E5AB0', '#A8D4FF', null); g.restore(); },
    coin: (g) => gCoin(g, 50, 50, 38),
    timer: (g) => { g.beginPath(); g.moveTo(26, 14); g.lineTo(74, 14); g.lineTo(52, 50); g.lineTo(74, 86); g.lineTo(26, 86); g.lineTo(48, 50); g.closePath(); uiFill(g); g.fillStyle = '#E0A93A'; g.beginPath(); g.moveTo(36, 80); g.lineTo(64, 80); g.lineTo(50, 66); g.closePath(); g.fill(); },
    distance: (g) => { g.beginPath(); g.moveTo(30, 88); g.lineTo(30, 30); g.quadraticCurveTo(30, 12, 50, 12); g.quadraticCurveTo(70, 12, 70, 30); g.lineTo(70, 88); g.closePath(); uiFill(g); g.strokeStyle = '#8A7A60'; g.lineWidth = 3; g.beginPath(); g.moveTo(40, 40); g.lineTo(60, 40); g.moveTo(40, 52); g.lineTo(60, 52); g.stroke(); },
    star: (g) => star5(g, 50, 52, 40, '#FFD54A'),
    info: (g) => { g.beginPath(); g.arc(50, 50, 38, 0, TAU); uiStroke(g, 6); g.fillStyle = UI_LIGHT; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.arc(50, 30, 6, 0, TAU); g.fill(); g.stroke(); g.beginPath(); pR(g, 44, 42, 12, 32, 3); g.fill(); g.stroke(); },
    fullscreen: (g) => { g.beginPath(); g.moveTo(16, 36); g.lineTo(16, 16); g.lineTo(36, 16); g.moveTo(64, 16); g.lineTo(84, 16); g.lineTo(84, 36); g.moveTo(84, 64); g.lineTo(84, 84); g.lineTo(64, 84); g.moveTo(36, 84); g.lineTo(16, 84); g.lineTo(16, 64); uiStroke(g, 8); },
    menu: (g) => { g.beginPath(); g.moveTo(18, 28); g.lineTo(82, 28); g.moveTo(18, 50); g.lineTo(82, 50); g.moveTo(18, 72); g.lineTo(82, 72); uiStroke(g, 9); },
    home: (g) => { gTemple(g); },
    temple: (g) => { gTemple(g); },
    trophy: (g) => { laurel(g, 50, 52, 32, '#FFD54A', 8); },
    oath: (g) => { shieldBack(g, '#C9862B'); laurel(g, 50, 50, 22, '#FFD54A', 6); },
    sky: (g) => {
      const P = [[20, 30], [42, 20], [60, 40], [80, 26], [70, 70], [34, 66]];
      g.beginPath(); g.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0], P[i][1]); uiStroke(g, 2);
      for (let i = 0; i < P.length; i++) star5(g, P[i][0], P[i][1], i === 2 ? 11 : 8, '#FFE08A');
    },
    plus: (g) => { g.beginPath(); g.moveTo(50, 18); g.lineTo(50, 82); g.moveTo(18, 50); g.lineTo(82, 50); uiStroke(g, 10); },
    minus: (g) => { g.beginPath(); g.moveTo(18, 50); g.lineTo(82, 50); uiStroke(g, 10); },
    shake: (g) => { g.beginPath(); pR(g, 32, 22, 36, 56, 6); uiFill(g); g.beginPath(); g.moveTo(18, 30); g.lineTo(10, 42); g.lineTo(18, 54); g.lineTo(10, 66); g.moveTo(82, 30); g.lineTo(90, 42); g.lineTo(82, 54); g.lineTo(90, 66); uiStroke(g, 4); },
    flash: (g) => { g.beginPath(); g.moveTo(58, 8); g.lineTo(24, 56); g.lineTo(48, 56); g.lineTo(40, 92); g.lineTo(78, 40); g.lineTo(54, 40); g.closePath(); uiFill(g); },
    damage_numbers: (g) => { g.save(); g.translate(50, 50); g.rotate(-PI / 4); g.beginPath(); g.moveTo(-6, 20); g.lineTo(-6, -30); g.lineTo(0, -40); g.lineTo(6, -30); g.lineTo(6, 20); g.closePath(); uiFill(g); g.beginPath(); pR(g, -16, 20, 32, 7, 3); pR(g, -4, 27, 8, 14, 3); uiFill(g); g.restore(); },
    touch: (g) => { g.beginPath(); g.moveTo(42, 88); g.lineTo(30, 60); g.quadraticCurveTo(28, 52, 36, 54); g.lineTo(42, 62); g.lineTo(42, 22); g.quadraticCurveTo(48, 14, 54, 22); g.lineTo(54, 48); g.lineTo(72, 52); g.quadraticCurveTo(80, 56, 76, 70); g.lineTo(70, 88); g.closePath(); uiFill(g); },
    left: (g) => { g.beginPath(); g.moveTo(64, 16); g.lineTo(30, 50); g.lineTo(64, 84); uiStroke(g, 10); },
    right: (g) => { g.beginPath(); g.moveTo(36, 16); g.lineTo(70, 50); g.lineTo(36, 84); uiStroke(g, 10); },
    up: (g) => { g.beginPath(); g.moveTo(16, 64); g.lineTo(50, 30); g.lineTo(84, 64); uiStroke(g, 10); },
    down: (g) => { g.beginPath(); g.moveTo(16, 36); g.lineTo(50, 70); g.lineTo(84, 36); uiStroke(g, 10); },
    ability: (g) => { g.beginPath(); g.moveTo(58, 8); g.lineTo(24, 56); g.lineTo(48, 56); g.lineTo(40, 92); g.lineTo(78, 40); g.lineTo(54, 40); g.closePath(); g.strokeStyle = INK; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#FFD54A'; g.fill(); },
    bowl: (g) => gBowl(g),
    chariot: (g) => gWingedSandal(g),   // DUEL §4.7: the old chariot id now shows the winged sandal
    thread: (g) => { drawPickupIcon(g, 'fate_thread', 50, 50, 96); }, fleece: (g) => gFleece(g), favour: (g) => gFavour(g), loom: (g) => gLoom(g),
    sandal: (g) => gWingedSandal(g),
    skull: (g) => { g.beginPath(); g.arc(50, 42, 30, PI * 0.8, PI * 2.2); g.lineTo(66, 78); g.lineTo(34, 78); g.closePath(); uiFill(g); g.fillStyle = INK; g.beginPath(); g.arc(39, 46, 7, 0, TAU); g.arc(61, 46, 7, 0, TAU); g.fill(); g.fillStyle = TEAL; g.beginPath(); g.arc(39, 46, 2.4, 0, TAU); g.arc(61, 46, 2.4, 0, TAU); g.fill(); },
    exit: null, restart: null, ok: null, cancel: null, mute: null, volume: null, gear: null, options: null, hamburger: null, help: null, question: null, deaths: null,
  };
  // ECONOMY §7.2: the Training Grounds button, a sword over a rising chevron
  UI.train = (g) => {
    g.beginPath(); g.moveTo(18, 94); g.lineTo(50, 72); g.lineTo(82, 94); uiStroke(g, 9);
    g.beginPath(); g.moveTo(45, 42); g.lineTo(45, 14); g.lineTo(50, 4); g.lineTo(55, 14); g.lineTo(55, 42); g.closePath(); uiFill(g);
    g.beginPath(); pR(g, 33, 41, 34, 7, 3); uiFill(g);
    g.beginPath(); pR(g, 46, 48, 8, 10, 2); uiFill(g);
  };
  UI.training = UI.train;
  UI.resume = UI.play; UI.hp = UI.heart; UI.exit = UI.back; UI.restart = UI.reroll; UI.ok = UI.check; UI.cancel = UI.close; UI.mute = UI.sound_off; UI.volume = UI.sound;
  UI.gear = UI.settings; UI.options = UI.settings; UI.hamburger = UI.menu; UI.help = UI.info; UI.question = UI.info; UI.deaths = UI.skull; UI.sfx = UI.sound; UI.audio = UI.sound;
  UI.coins = UI.coin; UI.drachma = UI.coin; UI.level = UI.xp; UI.auto = UI.autopilot; UI.next = UI.forward; UI.prev = UI.back; UI.gallery = UI.sky; UI.stars = UI.sky; UI.upgrades = UI.temple;
  function gBowl(g) {
    F3(g, (q) => { q.moveTo(12, 50); q.lineTo(88, 50); q.bezierCurveTo(86, 74, 66, 82, 50, 82); q.bezierCurveTo(34, 82, 14, 74, 12, 50); q.closePath(); }, '#D2652D', 3, 4, 1.6);
    g.fillStyle = '#1A1A1A'; g.beginPath(); g.moveTo(18, 58); g.lineTo(82, 58); g.quadraticCurveTo(76, 66, 50, 68); g.quadraticCurveTo(24, 66, 18, 58); g.closePath(); g.fill();
    for (let i = 0; i < 5; i++) gCoin(g, 28 + i * 11, 46 - (i === 2 ? 8 : (i & 1 ? 4 : 0)), 9);
    F3(g, (q) => pR(q, 40, 82, 20, 6, 2), '#D2652D', 2.2, 1, 0.5);
  }

  // icon cache: kind -> id -> px -> canvas
  const ICACHE = new Map();
  const ENEMY_IMG = new Map();
  function enemyImage(id) {
    let e = ENEMY_IMG.get(id);
    if (e !== undefined) return e;
    e = null;
    const DE = G.DATA && G.DATA.ENEMIES, ed = DE ? (Array.isArray(DE) ? DE.find((q) => q && q.id === id) : DE[id]) : null;
    // GODS §4: the heart runner (Teumessian Fox) is drawn by art_chars' drawHeartRunner, not drawEnemy
    const de = (ed && ed.heartRunner && typeof ART.drawHeartRunner === 'function') ? ART.drawHeartRunner : ART.drawEnemy;
    if (typeof de === 'function' && HAS_DOM) {
      const W = 360, H = 360, c = mk(W, H);
      if (c) {
        const g = c.getContext('2d');
        try {
          g.scale(2, 2);
          de.call(ART, g, id, 90, 150, { t: 0.15, facing: 1, depth: 1, scale: 1, icon: true, vx: 0, state: 'run' });
          const img = g.getImageData(0, 0, W, H).data;
          // trim to the solid body: the soft ground shadow and faint glows (low alpha) are left out of the box,
          // so flyers drawn above their shadow fill the icon instead of floating small at the top
          let x0 = W, y0 = H, x1 = -1, y1 = -1;
          for (let pass = 0; pass < 2 && x1 < 0; pass++) {
            const th = pass ? 24 : 168;
            for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (img[(y * W + x) * 4 + 3] > th) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          }
          if (x1 > x0 && y1 > y0) { const m = 5; e = { c: c, x: Math.max(0, x0 - m), y: Math.max(0, y0 - m), w: Math.min(W, x1 + m + 2) - Math.max(0, x0 - m), h: Math.min(H, y1 + m + 2) - Math.max(0, y0 - m) }; }
        } catch (err) { warnOnce('icon enemy ' + id, err); e = null; }
      }
    }
    ENEMY_IMG.set(id, e);
    return e;
  }
  function enemyGlyph(g, id) {
    // a fallback when the world art is missing: a hooded silhouette with teal soulfire eyes
    F3(g, (q) => { q.moveTo(22, 90); q.bezierCurveTo(18, 50, 26, 16, 50, 14); q.bezierCurveTo(74, 16, 82, 50, 78, 90); q.closePath(); }, '#4A4458', 3.2, 5, 2);
    g.fillStyle = '#0C0A10'; g.beginPath(); pE(g, 50, 44, 16, 14, 0); g.fill();
    g.fillStyle = TEAL; g.beginPath(); g.arc(44, 44, 3, 0, TAU); g.arc(56, 44, 3, 0, TAU); g.fill();
  }
  function iconPaint(g, kind, id) {
    const k = kind === 'evolution' || kind === 'apotheosis' ? 'weapon' : kind;
    if (k === 'variant' || k === 'relic') { paintVariantIcon(g, id); return; }
    if (k === 'charm') { paintCharmIcon(g, id); return; }
    if (k === 'weapon') {
      const w = WI[id];
      if (!w) { discBack(g, '#7A6A5A'); emblem(g, 'fshot', 50, 50, 40, 0, 0, false); return; }
      const evo = EVOS.has(id) || kind === 'apotheosis' || kind === 'evolution';
      let slot = w[4];
      const DW = G.DATA && G.DATA.WEAPONS && G.DATA.WEAPONS[id];
      if (DW && typeof DW.slot === 'string' && SLOT_COL[DW.slot]) slot = DW.slot;
      let col = SLOT_COL[slot] || '#E0A040';
      const DS = G.DATA && G.DATA.SLOTS && G.DATA.SLOTS[slot];
      if (DS && typeof DS.color === 'string' && DS.color[0] === '#') col = DS.color;
      if (evo) {
        discBack(g, '#E0A040', 46);
        laurel(g, 50, 50, 40, '#FFD54A', 7);
        g.fillStyle = 'rgba(18,12,16,0.35)'; g.beginPath(); g.arc(50, 50, 31, 0, TAU); g.fill();
      } else discBack(g, col, 46);
      if (id === 'bow_of_the_moon') { for (let i = -1; i <= 1; i++) emblem(g, w[0], 50 + i * 6, 52 - i * 6, w[3] * 0.86, w[1] + i * 0.35, 0, false); }
      else if (id === 'labyrinth_unwound') { g.strokeStyle = '#D3242E'; g.lineWidth = 3.4; g.strokeRect(24, 24, 52, 52); emblem(g, w[0], 50, 50, w[3], w[1], w[2], false); }
      else if (id === 'hydra_darts') { emblem(g, w[0], 44, 56, w[3] * 0.8, w[1], 0, false); emblem(g, w[0], 56, 44, w[3] * 0.8, w[1], 0, false); }
      else emblem(g, w[0], 50 - (w[5] || 0), 50 + (w[5] || 0), w[3], w[1], w[2], false);
      if (evo) star5(g, 50, 12, 9, '#FFF3B0');
      return;
    }
    if (k === 'blessing') {
      const b = BLESS[id];
      discBack(g, b ? b[0] : '#6A5A4A', 46);
      g.strokeStyle = '#E0A040'; g.lineWidth = 2.6; g.beginPath(); g.arc(50, 50, 43, 0, TAU); g.stroke();
      if (b) { g.save(); g.translate(50, 50); g.scale(0.82, 0.82); g.translate(-50, -50); b[1](g); g.restore(); }
      else star5(g, 50, 52, 26, '#FFD54A');
      return;
    }
    if (k === 'upgrade' || k === 'temple') {
      if (typeof id === 'string' && id.indexOf('oath_') === 0) { iconPaint(g, 'oath', id.slice(5)); return; }
      plaqueBack(g, '#7A5A3A');
      const u = UPG[id];
      g.save(); g.translate(50, 50); g.scale(0.78, 0.78); g.translate(-50, -50);
      if (u) u(g); else star5(g, 50, 52, 26, '#FFD54A');
      g.restore();
      return;
    }
    if (k === 'oath') {
      const rid = typeof id === 'string' && id.indexOf('oath_') === 0 ? id.slice(5) : id;
      shieldBack(g, BANNER[rid] || '#7A5A3A');
      laurel(g, 50, 48, 30, '#FFD54A', 6);
      const wid = RUNNER_A[rid], w = wid && WI[wid];
      if (w) emblem(g, w[0], 50 - (w[5] || 0) * 0.62, 46 + (w[5] || 0) * 0.62, w[3] * 0.62, w[1], w[2], false);
      return;
    }
    if (k === 'ability') {
      const a = ABIL[id];
      hexBack(g, a ? BANNER[a[0]] : '#7A5A3A');
      g.save(); g.translate(50, 50); g.scale(0.74, 0.74); g.translate(-50, -50);
      if (a) a[1](g); else UI.ability(g);
      g.restore();
      return;
    }
    if (k === 'trait') {
      const a = TRAIT[id];
      diamondBack(g, a ? BANNER[a[0]] : '#7A5A3A');
      g.save(); g.translate(50, 50); g.scale(0.6, 0.6); g.translate(-50, -50);
      if (a) a[1](g); else star5(g, 50, 52, 26, '#FFD54A');
      g.restore();
      return;
    }
    if (k === 'mount') {
      const m = MOUNT[id];
      discBack(g, m ? shade(BANNER[m[0]], -0.35) : '#3A3448', 46);
      g.save(); g.translate(50, 50); g.scale(0.78, 0.78); g.translate(-50, -50);
      if (m) m[1](g); else enemyGlyph(g, id);
      g.restore();
      return;
    }
    if (k === 'enemy' || k === 'boss') {
      if (MOUNT[id]) { iconPaint(g, 'mount', id); return; }
      discBack(g, '#3A3448', 46);
      const e = enemyImage(id);
      if (e) {
        const f = Math.min(78 / e.w, 78 / e.h);
        g.save(); g.beginPath(); g.arc(50, 50, 44, 0, TAU); g.clip();
        g.drawImage(e.c, e.x, e.y, e.w, e.h, 50 - e.w * f / 2, 52 - e.h * f / 2, e.w * f, e.h * f);
        g.restore();
      } else { g.save(); g.translate(50, 50); g.scale(0.75, 0.75); g.translate(-50, -50); enemyGlyph(g, id); g.restore(); }
      return;
    }
    if (k === 'runner' || k === 'portrait' || k === 'hero') {
      discBack(g, BANNER[id] || '#7A5A3A', 46);
      // the runner's own bust from art_chars when it is there (guarded), else her weapon on her banner colour
      if (typeof ART.drawPortrait === 'function' && BANNER[id]) {
        let ok = false;
        g.save();
        try { g.beginPath(); g.arc(50, 50, 42.5, 0, TAU); g.clip(); ART.drawPortrait(g, id, 100, 100); ok = true; } catch (err) { warnOnce('icon portrait ' + id, err); }
        g.restore();
        if (ok) { g.strokeStyle = INK; g.lineWidth = 3.4; g.beginPath(); g.arc(50, 50, 44, 0, TAU); g.stroke(); return; }
      }
      const wid = RUNNER_A[id], w = wid && WI[wid];
      if (w) emblem(g, w[0], 50 - (w[5] || 0) * 0.8, 50 + (w[5] || 0) * 0.8, w[3] * 0.8, w[1], w[2], false);
      return;
    }
    if (k === 'coin') {
      if (id === 'bowl' || id === 'offering_bowl' || id === 'offering') { gBowl(g); return; }
      if (id === 'stack' || id === 'bank' || id === 'coins' || id === 'pile') { gCoinStack(g); return; }
      gCoin(g, 50, 50, 40, id === 'coin_big' || id === 'silver' || id === 'merged');
      return;
    }
    if (k === 'pickup') {
      const map = { coin: 'coin', coin_big: 'coin_big', xp: 'xp_s', xp_big: 'xp_l', heal: 'heal', ambrosia: 'ambrosia', chest: 'chest', fate_thread: 'fate_spindle', fate_skein: 'fate_skein' };
      if (id !== 'chest' && drawPickupIcon(g, id === 'xp_big' ? 'xp_big' : id, 50, 50, 92)) return;   // the same drawings as on the road
      emblem(g, map[id] || 'coin', 50, 50, 80, 0, 0, false);
      return;
    }
    if (k === 'train') { paintTrainIcon(g, id); return; }
    if (k === 'status' || k === 'effect') {
      const sp = { burn: 'flame_fire', poison: 'bub_green', charm: 'heart', stun: 'stunstar', slow: 'snail', petrify: 'p_stone', mark: 'reticle', frost: 'shard_ice', vulnerable: 'shield_ic' }[id];
      emblem(g, sp || 'spk_white', 50, 50, 70, 0, 0, false);
      return;
    }
    // ui (and anything unknown)
    const u = UI[id];
    if (u) { u(g); return; }
    if (WI[id]) { iconPaint(g, 'weapon', id); return; }
    if (BLESS[id]) { iconPaint(g, 'blessing', id); return; }
    if (UPG[id]) { iconPaint(g, 'upgrade', id); return; }
    if (ABIL[id]) { iconPaint(g, 'ability', id); return; }
    if (TRAIT[id]) { iconPaint(g, 'trait', id); return; }
    if (MOUNT[id]) { iconPaint(g, 'mount', id); return; }
    if (BANNER[id]) { iconPaint(g, 'runner', id); return; }
    if (typeof id === 'string' && id.indexOf('oath_') === 0) { iconPaint(g, 'oath', id); return; }
    // a plain medallion with a star: never blank
    discBack(g, '#5A4E44', 44); star5(g, 50, 52, 24, '#FFD54A');
  }
  // ECONOMY §9.5: drawIcon(ctx, 'train', 'atk' | 'spc' | 'ult', s): a round plaque in the track colour
  // (HERO_TRAINING.tracks[t].color) with a white emblem: crossed swords, a swirl bolt, a four-point star burst.
  const TRAIN_COL = { atk: '#FF7A2E', spc: '#2EA8FF', ult: '#B36BFF' };
  const TRAIN_ALIAS = { attack: 'atk', special: 'spc', ultimate: 'ult', ability: 'ult', ult: 'ult', atk: 'atk', spc: 'spc' };
  function trainCol(t) {
    const H = G.DATA && G.DATA.HERO_TRAINING, tr = H && H.tracks && H.tracks[t];
    return tr && typeof tr.color === 'string' && tr.color[0] === '#' ? tr.color : (TRAIN_COL[t] || '#C9862B');
  }
  function whiteForm(g, path, w) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); path(g); g.strokeStyle = INK; g.lineWidth = w; g.stroke();
    g.fillStyle = WHITE; g.fill();
  }
  function trainSword(g, a) {
    // one white sword lying along angle a through (50, 50), point up-right before rotation
    g.save(); g.translate(50, 50); g.rotate(a);
    whiteForm(g, (q) => { q.moveTo(-4.2, 14); q.lineTo(-4.2, -24); q.lineTo(0, -33); q.lineTo(4.2, -24); q.lineTo(4.2, 14); q.closePath(); }, 5);
    whiteForm(g, (q) => pR(q, -13, 13, 26, 6.4, 3), 5);
    whiteForm(g, (q) => pR(q, -3.4, 19, 6.8, 11, 2.4), 4.4);
    whiteForm(g, (q) => pC(q, 0, 33, 4.4), 4.4);
    g.strokeStyle = 'rgba(26,16,32,0.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, -25); g.lineTo(0, 11); g.stroke();
    g.restore();
  }
  function paintTrainIcon(g, id) {
    const t = TRAIN_ALIAS[id] || (id === 'oath' ? 'oath' : 'atk');
    if (t === 'oath') { shieldBack(g, '#C9862B'); laurel(g, 50, 48, 24, '#FFFFFF', 6); return; }
    discBack(g, trainCol(t), 46);
    if (t === 'atk') { trainSword(g, -PI / 4); trainSword(g, PI / 4); return; }
    if (t === 'spc') {
      // a swirl (an open spiral arc with a head) around a lightning bolt
      g.lineCap = 'round';
      g.beginPath(); g.arc(50, 50, 28, -PI * 0.15, PI * 1.25); g.strokeStyle = INK; g.lineWidth = 11; g.stroke();
      g.strokeStyle = WHITE; g.lineWidth = 5.5; g.stroke();
      const hx = 50 + Math.cos(PI * 1.25) * 28, hy = 50 + Math.sin(PI * 1.25) * 28, ha = PI * 1.25 + PI / 2;
      whiteForm(g, (q) => { q.moveTo(hx + Math.cos(ha) * 11, hy + Math.sin(ha) * 11); q.lineTo(hx + Math.cos(ha + 2.2) * 9, hy + Math.sin(ha + 2.2) * 9); q.lineTo(hx + Math.cos(ha - 2.2) * 9, hy + Math.sin(ha - 2.2) * 9); q.closePath(); }, 5);
      whiteForm(g, (q) => { q.moveTo(56, 26); q.lineTo(38, 54); q.lineTo(50, 54); q.lineTo(44, 76); q.lineTo(64, 46); q.lineTo(52, 46); q.closePath(); }, 5);
      return;
    }
    // ult: a four-point star burst with four short rays between the points
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2; g.moveTo(50 + Math.cos(a) * 22, 50 + Math.sin(a) * 22); g.lineTo(50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34); }
    g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.strokeStyle = WHITE; g.lineWidth = 4; g.stroke();
    whiteForm(g, (q) => pStar(q, 50, 50, 36, 10, 0), 5);
    g.fillStyle = trainCol('ult'); g.beginPath(); g.arc(50, 50, 5, 0, TAU); g.fill();
  }
  function buildIcon(kind, id, px) {
    const c = mk(px, px);
    if (!c) return null;
    const g = c.getContext('2d');
    g.scale(px / 100, px / 100); g.lineJoin = 'round'; g.lineCap = 'round';
    const keepI = ICON, keepM = inkMul;
    ICON = true; inkMul = 1.35;
    try { iconPaint(g, kind, id); } catch (e) { warnOnce('icon ' + kind + ' ' + id, e); }
    ICON = keepI; inkMul = keepM;
    return c;
  }
  function drawIcon(ctx, kind, id, size) {
    if (!ctx) return;
    if (!inited) initFx();
    size = num(size, 48);
    if (size <= 0) return;
    kind = typeof kind === 'string' ? kind : 'ui';
    id = typeof id === 'string' ? id : String(id);
    ctx.save();
    try {
      let sc = 1;
      if (typeof ctx.getTransform === 'function') { const m = ctx.getTransform(); sc = Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)) || 1; }
      const px = clamp(Math.ceil(size * sc / 8) * 8, 16, 512);
      let km = ICACHE.get(kind);
      if (!km) { km = new Map(); ICACHE.set(kind, km); }
      let im = km.get(id);
      if (!im) { im = new Map(); km.set(id, im); }
      let c = im.get(px);
      if (c === undefined) { c = buildIcon(kind, id, px); im.set(px, c); }
      if (c) ctx.drawImage(c, 0, 0, size, size);
    } catch (e) { warnOnce('drawIcon', e); }
    ctx.restore();
  }

  // ================================================================ RESTYLE (Dec 2026): P5 additions
  // RESTYLE.md §2.6 (screen-space telegraphs), §4.4 (hearts), §1.6 (rear chevrons), §5 (impact, ult_shock).
  const CT = () => (G.DATA && G.DATA.CARTOON) || null;
  function ctCol(key, d) { const c = CT(); return (c && c.palette && typeof c.palette[key] === 'string') ? c.palette[key] : d; }
  function darken(hex, f) { const c = hexRgb(hex); return 'rgb(' + ((c[0] * (1 - f)) | 0) + ',' + ((c[1] * (1 - f)) | 0) + ',' + ((c[2] * (1 - f)) | 0) + ')'; }

  // ---------------------------------------------------------------- the heart (§4.4)
  const HEART_DEF = 'M0.5 0.92 C0.12 0.66 0 0.42 0.1 0.24 C0.2 0.06 0.42 0.04 0.5 0.22 C0.58 0.04 0.8 0.06 0.9 0.24 C1 0.42 0.88 0.66 0.5 0.92 Z';
  let HEART_OPS = null, HEART_SRC = '';
  function parsePath(str) {
    const tok = String(str).match(/[MLCZmlcz]|-?\d*\.?\d+(?:e-?\d+)?/g) || [];
    const ops = [];
    let i = 0, cmd = '';
    const nx = () => parseFloat(tok[i++]);
    while (i < tok.length) {
      if (/[A-Za-z]/.test(tok[i])) cmd = tok[i++].toUpperCase();
      if (cmd === 'Z') { ops.push(['Z']); cmd = ''; continue; }
      if (cmd === 'M' || cmd === 'L') { ops.push([cmd, nx(), nx()]); if (cmd === 'M') cmd = 'L'; continue; }
      if (cmd === 'C') { ops.push(['C', nx(), nx(), nx(), nx(), nx(), nx()]); continue; }
      i++;   // unknown token: skip
    }
    return ops;
  }
  function heartOps() {
    const c = CT();
    const src = (c && typeof c.heartPath === 'string') ? c.heartPath : HEART_DEF;
    if (HEART_OPS && HEART_SRC === src) return HEART_OPS;
    let ops = parsePath(src);
    if (ops.length < 3 || ops.some((o) => o.slice(1).some((v) => !(v === v)))) ops = parsePath(HEART_DEF);
    HEART_OPS = ops; HEART_SRC = src; HEART_POLY = null; SHARDS.clear();
    return ops;
  }
  // the heart path in a box of side `size` centred on (cx, cy)
  function heartTrace(g, cx, cy, size) {
    const ops = heartOps(), ox = cx - size / 2, oy = cy - size / 2;
    for (let i = 0; i < ops.length; i++) {
      const o = ops[i];
      if (o[0] === 'M') g.moveTo(ox + o[1] * size, oy + o[2] * size);
      else if (o[0] === 'L') g.lineTo(ox + o[1] * size, oy + o[2] * size);
      else if (o[0] === 'C') g.bezierCurveTo(ox + o[1] * size, oy + o[2] * size, ox + o[3] * size, oy + o[4] * size, ox + o[5] * size, oy + o[6] * size);
      else g.closePath();
    }
  }
  // the heart as a polygon in unit coords centred on (0, 0) (box centre), 32 points per curve
  let HEART_POLY = null;
  function heartPoly() {
    if (HEART_POLY) return HEART_POLY;
    const ops = heartOps(), out = [];
    let px = 0, py = 0;
    for (const o of ops) {
      if (o[0] === 'M' || o[0] === 'L') { px = o[1]; py = o[2]; out.push([px - 0.5, py - 0.5]); }
      else if (o[0] === 'C') {
        for (let j = 1; j <= 32; j++) {
          const t = j / 32, u = 1 - t;
          const x = u * u * u * px + 3 * u * u * t * o[1] + 3 * u * t * t * o[3] + t * t * t * o[5];
          const y = u * u * u * py + 3 * u * u * t * o[2] + 3 * u * t * t * o[4] + t * t * t * o[6];
          out.push([x - 0.5, y - 0.5]);
        }
        px = o[5]; py = o[6];
      }
    }
    // drop a closing point equal to the first
    if (out.length > 2) { const a = out[0], b = out[out.length - 1]; if (Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9) out.pop(); }
    HEART_POLY = out;
    return out;
  }
  function polyArea(P) { let a = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += (P[j][0] + P[i][0]) * (P[j][1] - P[i][1]); return Math.abs(a) / 2; }
  function polyCentroid(P) {
    let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const f = P[j][0] * P[i][1] - P[i][0] * P[j][1];
      a += f; cx += (P[j][0] + P[i][0]) * f; cy += (P[j][1] + P[i][1]) * f;
    }
    if (Math.abs(a) < 1e-12) { let sx = 0, sy = 0; for (const p of P) { sx += p[0]; sy += p[1]; } return [sx / P.length, sy / P.length]; }
    return [cx / (3 * a), cy / (3 * a)];
  }
  function inPoly(P, x, y) {
    let c = false;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      if (((P[i][1] > y) !== (P[j][1] > y)) && (x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0])) c = !c;
    }
    return c;
  }
  // keep the side of the line through m with normal n where (p - m)·n <= 0 (Sutherland-Hodgman, one plane)
  function clipHalf(P, mx, my, nx, ny) {
    const out = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length];
      const da = (a[0] - mx) * nx + (a[1] - my) * ny, db = (b[0] - mx) * nx + (b[1] - my) * ny;
      if (da <= 0) out.push(a);
      if ((da < 0 && db > 0) || (da > 0 && db < 0)) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
    }
    return out;
  }
  // 14 shards tiling the heart: a Voronoi split of the heart polygon around 14 seeded points (deterministic)
  const SHARDS = new Map();
  const N_SHARDS = 14;
  function heartShards(seed) {
    seed = num(seed, 1) | 0;
    const hit = SHARDS.get(seed);
    if (hit) return hit.map((s) => ({ pts: s.pts.map((p) => [p[0], p[1]]), cx: s.cx, cy: s.cy }));
    const H = heartPoly();
    const seeds = [];
    let minD = 0.2, tries = 0;
    while (seeds.length < N_SHARDS && tries < 4000) {
      const x = -0.46 + 0.92 * rnd(seed, tries * 2 + 1), y = -0.46 + 0.88 * rnd(seed, tries * 2 + 2);
      tries++;
      if (tries % 300 === 0) minD *= 0.85;
      if (!inPoly(H, x, y)) continue;
      let ok = true;
      for (const s of seeds) if (Math.hypot(s[0] - x, s[1] - y) < minD) { ok = false; break; }
      if (ok) seeds.push([x, y]);
    }
    while (seeds.length < N_SHARDS) seeds.push([(seeds.length - 7) * 0.03, 0.05]);   // never short (unreachable in practice)
    const out = [];
    for (let i = 0; i < seeds.length; i++) {
      let P = H;
      const a = seeds[i];
      for (let j = 0; j < seeds.length && P.length; j++) {
        if (j === i) continue;
        const b = seeds[j];
        P = clipHalf(P, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1]);
      }
      // tidy: drop repeated points
      const Q = [];
      for (const p of P) { const l = Q[Q.length - 1]; if (!l || Math.abs(l[0] - p[0]) > 1e-6 || Math.abs(l[1] - p[1]) > 1e-6) Q.push(p); }
      if (Q.length < 3) { Q.length = 0; Q.push([a[0], a[1]], [a[0] + 1e-4, a[1]], [a[0], a[1] + 1e-4]); }
      const c = polyCentroid(Q);
      out.push({ pts: Q, cx: c[0], cy: c[1] });
    }
    if (SHARDS.size > 16) SHARDS.clear();
    SHARDS.set(seed, out);
    return out.map((s) => ({ pts: s.pts.map((p) => [p[0], p[1]]), cx: s.cx, cy: s.cy }));
  }
  // crack polylines from the top notch, in unit box coords (0..1), per stage, seeded
  function heartCracks(seed) {
    const r = (i) => rnd(seed + 911, i);
    const main = [[0.5, 0.2]];
    let x = 0.5;
    for (let i = 1; i <= 5; i++) { x = 0.5 + (i & 1 ? 1 : -1) * (0.035 + 0.04 * r(i)); main.push([x, 0.2 + i * 0.105]); }
    const br = (p, dx, dy, n, s0) => { const o = [[p[0], p[1]]]; let px = p[0], py = p[1]; for (let i = 0; i < n; i++) { px += dx * (0.8 + 0.4 * r(s0 + i)); py += dy * (0.8 + 0.4 * r(s0 + i + 7)) + (i & 1 ? 0.025 : -0.025); o.push([px, py]); } return o; };
    return [
      [main],
      [br(main[2], -0.09, 0.02, 3, 20), br(main[3], 0.09, 0.03, 3, 30)],
      [br(main[1], 0.08, -0.04, 2, 40), br(main[4], -0.07, 0.05, 2, 50), br(main[3], -0.05, 0.08, 2, 60)],
    ];
  }
  function strokePolys(g, lines, ox, oy, size) {
    g.beginPath();
    for (const L of lines) { g.moveTo(ox + L[0][0] * size, oy + L[0][1] * size); for (let i = 1; i < L.length; i++) g.lineTo(ox + L[i][0] * size, oy + L[i][1] * size); }
    g.stroke();
  }
  /** G.ART.drawHeart(ctx, cx, cy, size, o): o = {crack: 0..1, white: 0..1, empty: bool, seed}. size = the unit box side. */
  function drawHeart(ctx, cx, cy, size, o) {
    if (!ctx) return;
    o = o || EMPTY; cx = num(cx, 0); cy = num(cy, 0); size = num(size, 16);
    if (size <= 0) return;
    ctx.save();
    try {
      const lw = size * 0.07, ink = (CT() && CT().ink) || INK;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (o.empty) {
        ctx.beginPath(); heartTrace(ctx, cx, cy, size);
        ctx.globalAlpha *= 0.35; ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke();
        ctx.restore(); return;
      }
      const base = ctCol('heart', '#FF3B5C');
      ctx.beginPath(); heartTrace(ctx, cx, cy, size); ctx.fillStyle = base; ctx.fill();
      ctx.save();
      ctx.beginPath(); heartTrace(ctx, cx, cy, size); ctx.clip();
      // cel shadow: the right half, 22% darker, with a soft wavy edge (hard-edged, no gradient)
      ctx.fillStyle = darken(base, 0.22);
      ctx.beginPath(); ctx.moveTo(cx + size * 0.04, cy - size); ctx.quadraticCurveTo(cx - size * 0.02, cy, cx + size * 0.06, cy + size);
      ctx.lineTo(cx + size, cy + size); ctx.lineTo(cx + size, cy - size); ctx.closePath(); ctx.fill();
      // highlight at (0.30, 0.30), 0.09 x 0.06, white 75%
      ctx.globalAlpha *= 0.75; ctx.fillStyle = WHITE;
      ctx.beginPath(); pE(ctx, cx - size * 0.2, cy - size * 0.2, size * 0.09, size * 0.06, -0.55); ctx.fill();
      ctx.globalAlpha /= 0.75;
      const crack = clamp01(num(o.crack, 0));
      if (crack >= 0.01) {
        const C = heartCracks(num(o.seed, 1) | 0), ox = cx - size / 2, oy = cy - size / 2;
        const lines = crack >= 0.67 ? C[0].concat(C[1], C[2]) : (crack >= 0.34 ? C[0].concat(C[1]) : C[0]);
        ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1, size * 0.045); strokePolys(ctx, lines, ox, oy, size);
        if (crack >= 0.67) { ctx.strokeStyle = '#FFE3EA'; ctx.lineWidth = Math.max(0.6, size * 0.016); strokePolys(ctx, C[0].concat(C[1]), ox, oy, size); }
      }
      const wh = clamp01(num(o.white, 0));
      if (wh > 0) { ctx.globalAlpha *= wh; ctx.fillStyle = WHITE; ctx.fillRect(cx - size, cy - size, size * 2, size * 2); ctx.globalAlpha /= wh; }
      ctx.restore();
      ctx.beginPath(); heartTrace(ctx, cx, cy, size); ctx.lineWidth = lw; ctx.strokeStyle = ink; ctx.stroke();
    } catch (e) { warnOnce('drawHeart', e); }
    ctx.restore();
  }
  /** G.ART.drawHeartShard(ctx, shard, x, y, size, rot, alpha): the shard's centroid at (x, y); size = the heart's box side. */
  function drawHeartShard(ctx, shard, x, y, size, rot, alpha) {
    if (!ctx || !shard || !Array.isArray(shard.pts) || shard.pts.length < 3) return;
    size = num(size, 16); alpha = clamp01(num(alpha, 1));
    if (size <= 0 || alpha <= 0) return;
    ctx.save();
    try {
      const ink = (CT() && CT().ink) || INK, base = ctCol('heart', '#FF3B5C');
      const scx = num(shard.cx, 0), scy = num(shard.cy, 0);
      ctx.globalAlpha *= alpha;
      ctx.translate(num(x, 0), num(y, 0)); ctx.rotate(num(rot, 0)); ctx.scale(size, size);
      ctx.lineJoin = 'round';
      const path = () => { ctx.beginPath(); const P = shard.pts; ctx.moveTo(P[0][0] - scx, P[0][1] - scy); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0] - scx, P[i][1] - scy); ctx.closePath(); };
      path(); ctx.fillStyle = base; ctx.fill();
      ctx.save(); ctx.clip();
      // the heart's cel shadow continues across the shard (heart x > 0.04 is the shadow side)
      ctx.fillStyle = darken(base, 0.22); ctx.fillRect(0.04 - scx, -1, 2, 2);
      // a white glint on the upper-left edge
      ctx.globalAlpha *= 0.7; ctx.strokeStyle = WHITE; ctx.lineWidth = 0.035;
      ctx.translate(0.03, 0.03); path(); ctx.stroke();
      ctx.restore();
      path(); ctx.lineWidth = 0.035; ctx.strokeStyle = ink; ctx.stroke();
    } catch (e) { warnOnce('drawHeartShard', e); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- rear chevron (§1.6)
  /** G.ART.drawRearChevron(ctx, x, y, size, t[, angle]): a red cartoon chevron pointing up (or along angle), pulsing at 4 Hz. */
  function drawRearChevron(ctx, x, y, size, t, angle) {
    if (!ctx) return;
    size = num(size, 28); x = num(x, 0); y = num(y, 0);
    if (size <= 0) return;
    ctx.save();
    try {
      const T = num(t, clock()), ph = Math.sin(T * TAU * 4);
      const s = size * (1 + 0.1 * ph);
      ctx.translate(x, y); ctx.rotate(num(angle, -PI / 2) + PI / 2);
      ctx.globalAlpha *= 0.82 + 0.18 * ph;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const h = s / 2;
      ctx.beginPath();
      ctx.moveTo(0, -h); ctx.lineTo(h, h * 0.45); ctx.lineTo(h * 0.55, h * 0.8); ctx.lineTo(0, -h * 0.05);
      ctx.lineTo(-h * 0.55, h * 0.8); ctx.lineTo(-h, h * 0.45); ctx.closePath();
      ctx.fillStyle = '#FF3B4E'; ctx.fill();
      ctx.save(); ctx.clip(); ctx.fillStyle = '#C21A3A'; ctx.fillRect(0, -h, h * 1.2, h * 2); ctx.restore();
      ctx.lineWidth = Math.max(2, s * 0.1); ctx.strokeStyle = INK; ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = Math.max(1, s * 0.05);
      ctx.beginPath(); ctx.moveTo(-h * 0.72, h * 0.3); ctx.lineTo(-h * 0.1, -h * 0.62); ctx.stroke();
    } catch (e) { warnOnce('drawRearChevron', e); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- screen-space telegraphs (§2.6)
  const TG_MAG = '#FF2E88', TG_YEL = '#FFD23F';
  function scrPath(ctx, scr) {
    ctx.beginPath();
    if (scr.type === 'ellipse') {
      const rx = Math.max(0.5, num(scr.rx, 0)), ry = Math.max(0.5, num(scr.ry, 0)), cx = num(scr.cx, 0), cy = num(scr.cy, 0);
      const f0 = clamp01(num(scr.r0Frac, 0));
      if (scr.shape === 'arc' && num(scr.spread, 0) > 0 && scr.spread < TAU - 0.01) {
        // world angle a -> ellipse parameter a - PI/2 (world +x runs up the screen, world +y to the right)
        const a0 = num(scr.angle, 0) - scr.spread / 2 - PI / 2, a1 = a0 + scr.spread;
        ctx.ellipse(cx, cy, rx, ry, 0, a0, a1);
        if (f0 > 0) ctx.ellipse(cx, cy, rx * f0, ry * f0, 0, a1, a0, true); else ctx.lineTo(cx, cy);
        ctx.closePath();
        return;
      }
      ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
      if (f0 > 0) { ctx.moveTo(cx + rx * f0, cy); ctx.ellipse(cx, cy, rx * f0, ry * f0, 0, 0, TAU, true); }
      return;
    }
    const P = scr.pts;
    if (!Array.isArray(P) || !P.length) return;
    ctx.moveTo(num(P[0][0], 0), num(P[0][1], 0));
    for (let i = 1; i < P.length; i++) ctx.lineTo(num(P[i][0], 0), num(P[i][1], 0));
    if (!scr.open) ctx.closePath();
  }
  function scrBox(scr) {
    if (scr.type === 'ellipse') return [scr.cx - scr.rx, scr.cy - scr.ry, scr.cx + scr.rx, scr.cy + scr.ry];
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const p of scr.pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; }
    const pad = scr.open ? num(scr.lw, 20) : 0;
    return [x0 - pad, y0 - pad, x1 + pad, y1 + pad];
  }
  // a chevron (V) at (x, y) pointing along (dx, dy), arm length h
  function vChevron(ctx, x, y, dx, dy, h) {
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const px = -dy, py = dx;
    ctx.moveTo(x - dx * h * 0.5 + px * h * 0.7, y - dy * h * 0.5 + py * h * 0.7);
    ctx.lineTo(x + dx * h * 0.5, y + dy * h * 0.5);
    ctx.lineTo(x - dx * h * 0.5 - px * h * 0.7, y - dy * h * 0.5 - py * h * 0.7);
  }
  // the two ends of a road strip poly (corners at 0, q, 2q, 3q): [x0-end centre, x1-end centre, half width]
  function stripAxis(P) {
    if (!Array.isArray(P) || P.length < 4 || P.length % 4) return null;
    const q = P.length / 4, a = P[0], b = P[q], c = P[2 * q], d = P[3 * q];
    return [[(a[0] + d[0]) / 2, (a[1] + d[1]) / 2], [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2], Math.hypot(a[0] - d[0], a[1] - d[1]) / 2, Math.hypot(b[0] - c[0], b[1] - c[1]) / 2];
  }
  /** The aim of one arrow or spear: a narrow strip with a blunt end looked like a plank under the hero. It is a blade now: it grows from the hand of the one who aims, and it ends in a point beyond the
   * hero; chevrons run down it, closer together the nearer the shot is, and it draws itself down the road when it begins. false: not a narrow strip that comes at the camera. */
  function tgDart(ctx, ax, ga, t, T, main) {
    if (!ax) return false; const n = ax[0][1] > ax[1][1] ? 0 : 1, N = ax[n], F = ax[1 - n], w = ax[2 + n], wf = ax[3 - n], X = N[0] - F[0], Y = N[1] - F[1], L = Math.hypot(X, Y); if (w > 26 || L < w * 7 || Y < L * 0.3) return false;
    const dx = X / L, dy = Y / L, e = eOut3(clamp01(t * 5)), at = (u, o) => { const h = lerp(wf, w, u) * o; return [F[0] + X * u * e - dy * h, F[1] + Y * u * e + dx * h]; }, hd = clamp(1 - w * 5.5 / L, 0.5, 0.95), beat = 1 + 0.12 * Math.sin(T * lerp(12, 30, t));
    const O = [at(0, 0.75), at(hd * 0.9, 1.05 * beat), at(hd, 0.92), at(1, 0), at(hd, -0.92), at(hd * 0.9, -1.05 * beat), at(0, -0.75)], P = () => { ctx.beginPath(); O.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); ctx.closePath(); };
    P(); ctx.globalAlpha = ga * 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = TG_YEL; ctx.lineWidth = 2.6; ctx.stroke(); ctx.globalAlpha = ga * (0.42 + 0.3 * t); ctx.fillStyle = t > 0.8 && Math.sin(T * TAU * 12) > 0 ? WHITE : main; ctx.fill();
    const m = clamp(Math.round(L / 34), 3, 9), run = (T * (1.4 + 1.6 * t)) % 1; ctx.beginPath(); for (let i = 0; i < m; i++) { const u = (i + run) / m * hd, a = at(Math.max(0, u - 0.7 * w / L), 0.5), b = at(u, 0), c = at(Math.max(0, u - 0.7 * w / L), -0.5); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); } ctx.globalAlpha = ga * 0.95; ctx.strokeStyle = TG_YEL; ctx.lineWidth = clamp(w * 0.26, 1.6, 4); ctx.stroke(); return true;
  }
  /* SPEED: a marked area used to be painted through a clip with soft edges (five drawings of the whole lane, the dearest thing of a fight after the boss himself). A lane is nearly always a
   * plain convex shape (its 24 points lie on four straight lines), so its stripes and its inner line are worked out here and laid down without a clip. Same colours, widths and rhythm. */
  /** The corners of scr, only as far as the screen reaches (40 dots beyond it), or null: not convex, or too slim for an inner line. */
  function tgCorners(ctx, scr) {
    const P = scr.pts; let Q;
    if (scr.type === 'ellipse') {
      const fan = scr.shape === 'arc' && num(scr.spread, 0) > 0 && scr.spread < TAU - 0.01, k = fan ? scr.spread : TAU, n = Math.max(8, Math.ceil(k * 7)), a0 = fan ? num(scr.angle, 0) - k / 2 - PI / 2 : 0;   // (a fan of a circle: its tip and its rim)
      if (fan && k > 3 || clamp01(num(scr.r0Frac, 0)) > 0 || !(scr.rx > 9 && scr.ry > 9)) return null;
      Q = fan ? [[scr.cx, scr.cy]] : []; for (let i = fan ? 0 : 1; i <= n; i++) { const a = a0 + i / n * k; Q.push([scr.cx + Math.cos(a) * scr.rx, scr.cy + Math.sin(a) * scr.ry]); }
    } else {
      if (!Array.isArray(P) || P.length < 3) return null; Q = [];
      for (const p of P) { const x = p[0], y = p[1], n = Q.length; if (!(isFinite(x) && isFinite(y))) return null; if (n && Math.abs(Q[n - 1][0] - x) + Math.abs(Q[n - 1][1] - y) < 0.05) continue; Q.push([x, y]); }
      for (let i = 0; i < Q.length && Q.length > 3;) { const a = Q[(i + Q.length - 1) % Q.length], b = Q[i], c = Q[(i + 1) % Q.length], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.hypot(dx, dy); if (l < 0.05 || Math.abs((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / l < 0.12) Q.splice(i, 1); else i++; }   // points on a straight edge
    }
    const m = ctx.getTransform && ctx.canvas ? ctx.getTransform() : null; if (m && m.a > 0 && m.d > 0 && Math.abs(m.b) + Math.abs(m.c) < 0.2 * m.a) {
      const cw = ctx.canvas.width / m.a, ch = ctx.canvas.height / m.d, o = 40 + (Math.abs(m.b) + Math.abs(m.c)) / m.a * (cw + ch), X = -m.e / m.a, Y = -m.f / m.d;
      for (const [i, lim, sg] of [[0, X - o, 1], [0, X + cw + o, -1], [1, Y - o, 1], [1, Y + ch + o, -1]]) {
      const R = []; for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length], u = (a[i] - lim) * sg, v = (b[i] - lim) * sg; if (u >= 0) R.push(a); if ((u >= 0) !== (v >= 0)) { const f = u / (u - v); R.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); } } Q = R; if (Q.length < 3) return null;
      }
    }
    let s = 0, area = 0, per = 0; for (let k = 0; k < Q.length; k++) { const a = Q[k], b = Q[(k + 1) % Q.length], c = Q[(k + 2) % Q.length], z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); area += a[0] * b[1] - b[0] * a[1]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); if (Math.abs(z) > 0.5) { if (s && (z > 0) !== (s > 0)) return null; s = z; } }
    if (!s || Math.abs(area) / per < 9) return null; Q.turn = s > 0 ? 1 : -1; return Q;
  }
  const tgLines = (ctx, Q) => { ctx.beginPath(); for (let i = 0; i < Q.length; i++) if (i) ctx.lineTo(Q[i][0], Q[i][1]); else ctx.moveTo(Q[i][0], Q[i][1]); ctx.closePath(); };
  /** The body of a marked area: tint, moving stripes, white flash, yellow (or white) inner line, ink. False: this shape needs the clip. */
  function tgPlain(ctx, scr, box, ga, t, T, safe, main) {
    const Q = tgCorners(ctx, scr); if (!Q) return false; const n = Q.length;
    tgLines(ctx, Q); ctx.globalAlpha = ga * (safe ? 0.22 : 0.18 + 0.22 * t); ctx.fillStyle = main; ctx.fill();
    if (!safe) {
      let lo = 1e9, hi = -1e9; for (const q of Q) { const s = q[0] + q[1]; if (s < lo) lo = s; if (s > hi) hi = s; }
      const h = 3 * Math.SQRT2, c0 = box[0] + box[3] + (T * 60) % 18 - (box[3] - box[1]) - 18; ctx.beginPath();
      for (let c = c0 + 18 * Math.ceil((lo - h - c0) / 18); c < hi + h; c += 18) {   // a stripe is the part of the shape between two slanted lines
        let on = false; for (let i = 0; i < n; i++) {
          const a = Q[i], b = Q[i + 1 < n ? i + 1 : 0], u = a[0] + a[1] - c, v = b[0] + b[1] - c, d = v - u; let f = 0, g = 1; if (Math.abs(d) < 1e-6) { if (u < -h || u > h) continue; } else { const p = (-h - u) / d, q = (h - u) / d; f = Math.max(0, Math.min(p, q)); g = Math.min(1, Math.max(p, q)); if (f >= g) continue; }
          for (const k of [f, g]) { const x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k; if (on) ctx.lineTo(x, y); else { ctx.moveTo(x, y); on = true; } if (g === f) break; }
        } if (on) ctx.closePath();
      }
      ctx.globalAlpha = ga * (0.22 + 0.18 * t); ctx.fillStyle = TG_YEL; ctx.fill();
      if (t > 0.8 && Math.sin(T * TAU * 12) > 0) { tgLines(ctx, Q); ctx.globalAlpha = ga * 0.45; ctx.fillStyle = WHITE; ctx.fill(); }
    }
    ctx.beginPath(); for (let i = 0; i < n; i++) {   // the inner line, 3 dots inside the edge
      const a = Q[(i + n - 1) % n], b = Q[i], c = Q[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, m = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, x0 = -(b[1] - a[1]) / l, y0 = (b[0] - a[0]) / l, x1 = -(c[1] - b[1]) / m, y1 = (c[0] - b[0]) / m, k = 2.9 * Q.turn / Math.max(0.25, 1 + x0 * x1 + y0 * y1);
      if (i) ctx.lineTo(b[0] + (x0 + x1) * k, b[1] + (y0 + y1) * k); else ctx.moveTo(b[0] + (x0 + x1) * k, b[1] + (y0 + y1) * k);
    }
    ctx.closePath(); ctx.globalAlpha = ga; ctx.strokeStyle = safe ? WHITE : TG_YEL; ctx.lineWidth = 2.2; ctx.stroke(); tgLines(ctx, Q); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    return true;
  }
  function drawTgScreen(ctx, tg, scr) {
    if (tg.low && scr.style !== 'safe' && scr.type !== 'point') { drawTgLow(ctx, tg, scr); return; }   // PLAYTEST2 I13.5
    const T = NOW, t = clamp01(num(scr.t, num(tg.t, 0))), safe = scr.style === 'safe';
    const ga = ctx.globalAlpha * clamp01(num(scr.vis, 1)) * num(tg.alpha, 1) * (safe ? 1 : clamp01(0.35 + t * 4));
    if (ga <= 0) return;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (scr.type === 'point') {
      const sh = scr.shape;
      if (sh === 'glow' || sh === 'spawn') { ctx.globalAlpha = ga; ctx.save(); ctx.translate(scr.cx, scr.cy); const k = clamp(num(scr.k, 1), 0.3, 4); ctx.scale(k, k); drawSpawnGlow(ctx, 0, 0, 1, T); ctx.restore(); return; }
      ctx.globalAlpha = 1;
      const d = num(scr.dir, 0);
      drawRearChevron(ctx, scr.cx, scr.cy, 26, T, d < 0 ? PI / 2 : (d > 0 ? -PI / 2 : -PI / 2));
      return;
    }
    const main = safe ? SAFE : (typeof tg.color === 'string' && tg.color[0] === '#' ? tg.color : TG_MAG);
    const box = scrBox(scr);
    // open paths (path, bracket polylines): a fat ribbon
    if (scr.open) {
      const lw = Math.max(4, num(scr.lw, 24));
      scrPath(ctx, scr);
      ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = lw + 8; ctx.stroke();
      ctx.strokeStyle = safe ? '#FFFFFF' : TG_YEL; ctx.lineWidth = lw + 4; ctx.stroke();
      ctx.strokeStyle = main; ctx.lineWidth = lw; ctx.globalAlpha = ga * (safe ? 0.6 : 0.55 + 0.4 * t); ctx.stroke();
      if (!safe) {
        ctx.globalAlpha = ga * 0.5; ctx.strokeStyle = TG_YEL; ctx.lineWidth = Math.max(2, lw * 0.18); ctx.setLineDash([lw * 0.5, lw * 0.6]); ctx.lineDashOffset = -T * 60; ctx.stroke(); ctx.setLineDash(NOD);
        if (t > 0.8 && Math.sin(T * TAU * 12) > 0) { ctx.globalAlpha = ga * 0.6; ctx.strokeStyle = WHITE; ctx.lineWidth = lw; ctx.stroke(); }
      }
      ctx.globalAlpha = ga;
      return;
    }
    if (!safe && !(num(scr.dir, 0) > 0) && scr.type !== 'ellipse' && tgDart(ctx, stripAxis(scr.pts), ga, t, T, main)) { ctx.globalAlpha = ga; return; }
    if (!tgPlain(ctx, scr, box, ga, t, T, safe, main)) {
    // fill
    scrPath(ctx, scr);
    ctx.globalAlpha = ga * (safe ? 0.22 : 0.18 + 0.22 * t); ctx.fillStyle = main; ctx.fill('evenodd');
    ctx.save();
    scrPath(ctx, scr); ctx.clip('evenodd');
    if (!safe) {
      // diagonal hazard stripes every 18 px moving at 60 px/s
      const off = (T * 60) % 18, w = box[2] - box[0], h = box[3] - box[1];
      ctx.globalAlpha = ga * (0.22 + 0.18 * t); ctx.strokeStyle = TG_YEL; ctx.lineWidth = 6; ctx.lineCap = 'butt';
      ctx.beginPath();
      for (let d = -h - 18 + off; d < w + 18; d += 18) { ctx.moveTo(box[0] + d, box[3]); ctx.lineTo(box[0] + d + h, box[1]); }
      ctx.stroke(); ctx.lineCap = 'round';
      // the white flash at 12 Hz in the last 20%
      if (t > 0.8 && Math.sin(T * TAU * 12) > 0) { ctx.globalAlpha = ga * 0.45; ctx.fillStyle = WHITE; ctx.fillRect(box[0] - 2, box[1] - 2, box[2] - box[0] + 4, box[3] - box[1] + 4); }
    }
    // inner outline: 2 px ink then 2 px yellow (white when safe) inside the edge
    scrPath(ctx, scr);
    ctx.globalAlpha = ga; ctx.strokeStyle = safe ? WHITE : TG_YEL; ctx.lineWidth = 8; ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    // outer half of the 4 px ink outline
    scrPath(ctx, scr); ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    }
    // progress
    if (scr.type === 'ellipse') {
      const cx = scr.cx, cy = scr.cy;
      if (!safe) {
        // a ring that shrinks from twice the size down to the real radius as t runs 0 -> 1
        const f = 1 + (1 - t);
        ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(0.5, scr.rx * f), Math.max(0.5, scr.ry * f), 0, 0, TAU);
        ctx.globalAlpha = ga * (0.35 + 0.6 * t); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
        ctx.strokeStyle = TG_YEL; ctx.lineWidth = 2.5; ctx.stroke();
        if (tg.glyph === 'pig') { ctx.globalAlpha = ga; pigGlyph(ctx, cx, cy, clamp(scr.ry / 30, 0.5, 2), INK); }
        else if (scr.rx > 18) {
          // a bullseye dot
          ctx.globalAlpha = ga * 0.85; ctx.fillStyle = TG_YEL; ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(2, scr.rx * 0.08), Math.max(1.5, scr.ry * 0.08), 0, 0, TAU); ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = INK; ctx.stroke();
        }
      } else {
        ctx.globalAlpha = ga; ctx.strokeStyle = WHITE; ctx.lineWidth = 3;
        ctx.beginPath(); const h = Math.min(scr.ry * 0.7, 14);
        for (let i = -1; i <= 1; i++) vChevron(ctx, cx, cy + i * h * 0.9, 0, -1, h);
        ctx.stroke();
      }
      ctx.globalAlpha = ga;
      return;
    }
    // polys: direction chevrons along the strip axis
    const ax = stripAxis(scr.pts);
    let dir = num(scr.dir, 0);
    if (safe && ax) {
      // upward (away from the camera) chevrons along the safe lane
      const n = 3;
      ctx.globalAlpha = ga; ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) / n, x = lerp(ax[0][0], ax[1][0], u), y = lerp(ax[0][1], ax[1][1], u), hw = lerp(ax[2], ax[3], u);
        vChevron(ctx, x, y, 0, -1, clamp(hw * 0.6, 5, 40));
      }
      ctx.strokeStyle = INK; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = WHITE; ctx.lineWidth = 4; ctx.stroke();
    } else if (ax && dir !== 0) {
      // dir +1: the danger runs toward +x (up the screen, away); -1: toward the camera
      const from = dir > 0 ? ax[0] : ax[1], to = dir > 0 ? ax[1] : ax[0];
      const wf = dir > 0 ? ax[2] : ax[3], wt = dir > 0 ? ax[3] : ax[2];
      const dx = to[0] - from[0], dy = to[1] - from[1], L = Math.hypot(dx, dy);
      if (L > 6) {
        const n = clamp(Math.round(L / 46), 1, 6), sc = (T * 1.2) % 1;
        ctx.lineWidth = 4;
        for (let pass = 0; pass < 2; pass++) {
          ctx.beginPath();
          for (let i = 0; i < n; i++) {
            const u = (i + sc) / n, x = from[0] + dx * u, y = from[1] + dy * u, hw = lerp(wf, wt, u);
            vChevron(ctx, x, y, dx, dy, clamp(hw * 0.75, 5, 30));
          }
          ctx.globalAlpha = ga * (pass ? 0.95 : 0.7); ctx.strokeStyle = pass ? WHITE : INK; ctx.lineWidth = pass ? 3 : 6.5; ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = ga;
  }

  // ---------------------------------------------------------------- new FX kinds (§5)
  // impact: a cartoon comic-book burst at a hit point (SPECIAL first hit, a boss's big hit)
  function burstStar(ctx, x, y, n, r0, r1, rot, sd) {
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = rot + i * PI / n, r = i & 1 ? r0 : r1 * (0.8 + 0.35 * rnd(sd, i));
      const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  FX.impact = function (ctx, x, y, s, p, sd) {
    let R = num(s.r, 34) * num(s.scale, 1); if (LENS.k > 0) R = Math.min(R, 40 / LENS.k);   // ANIM P2, L1
    const ga = ctx.globalAlpha, e = eOut3(clamp01(p / 0.35));
    const col = s.color || (s.hostile ? TG_MAG : '#FFD23F');
    ctx.lineJoin = 'round';
    if (p < 0.55) {
      const q = 1 - p / 0.55;
      ctx.globalAlpha = ga * Math.min(1, q * 1.4);
      burstStar(ctx, x, y, 9, R * 0.45 * (0.6 + 0.4 * e), R * (0.6 + 0.5 * e), sd * 0.1, sd);
      ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
      burstStar(ctx, x, y, 9, R * 0.25 * (0.6 + 0.4 * e), R * (0.36 + 0.3 * e), sd * 0.1 + 0.2, sd + 3);
      ctx.fillStyle = WHITE; ctx.fill();
    }
    // speed lines out from the centre
    ctx.globalAlpha = ga * (1 - p); ctx.strokeStyle = INK; ctx.lineCap = 'round';
    ctx.lineWidth = 2.6 * (1 - p) + 0.8;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8 + rnd(sd, i + 40) * 0.5, r0 = R * (0.7 + 0.9 * eOut(p)), r1 = r0 + R * 0.45 * (1 - p);
      ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
    }
    ctx.stroke();
    ringStroke(ctx, x, y, R * (0.5 + 1.1 * eOut(p)), 4 * (1 - p) + 1, WHITE, (1 - p) * 0.9);
    ctx.globalAlpha = ga;
    QB.spr = s.hostile ? 'spk_mag' : 'spk_gold'; QB.host = false; QB.grav = 120; QB.v0 = R * 1.6; QB.v1 = R; QB.n = 8; QB.spin = 10;
    parts(ctx, x, y, p, sd, QB, 1);
  };
  // ult_shock: the ULTIMATE cast ring (flat on the ground when s.ground; core squashes it)
  FX.ult_shock = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 160) * num(s.scale, 1), e = eOut3(p), ga = ctx.globalAlpha;
    const col = s.color || '#B36BFF';
    if (p < 0.25) flashDisc(ctx, x, y, R * 0.5 * (0.5 + p * 2), (1 - p / 0.25) * 0.9, WHITE);
    const r = R * (0.15 + 0.85 * e);
    // thick ink ring, colour ring, gold inner rim
    ctx.globalAlpha = ga * (1 - p);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 14 * (1 - p) + 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 9 * (1 - p) + 2; ctx.strokeStyle = col; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - 5 * (1 - p)), 0, TAU); ctx.lineWidth = 2.4; ctx.strokeStyle = '#FFC83D'; ctx.stroke();
    // a second, lagging ring
    const r2 = R * 0.7 * eOut3(clamp01((p - 0.12) / 0.88));
    if (r2 > 1) { ctx.beginPath(); ctx.arc(x, y, r2, 0, TAU); ctx.lineWidth = 5 * (1 - p) + 1; ctx.strokeStyle = WHITE; ctx.stroke(); }
    // radial cartoon spikes
    ctx.globalAlpha = ga;
    spikes(ctx, x, y, 12, r * 0.85, r * 1.15, sd * 0.01, sd, '#FFC83D', 4 * (1 - p) + 1, 1 - p);
    QB.spr = 'spk_gold'; QB.host = false; QB.grav = 0; QB.v0 = R * 1.2; QB.v1 = R * 0.4; QB.n = 12; QB.spin = 6;
    parts(ctx, x, y, p, sd + 5, QB, 1);
    ctx.globalAlpha = ga;
  };

  // ================================================================ PLAYTEST2 (Dec 2026): Q3 additions
  // §5.3 the tap marker, I11.5 heals and ambrosia, I13.5 jump dust and the blue "jump over it" look, §4.3 the boss tag, §3.5 the
  // reveal of a relic / offering / gift. Flat fills and strokes; nothing here allocates a canvas except the reveal item (1 kept).
  const P2G = '#5CF08A';
  function lowCol() { const L = G.DATA && G.DATA.TELEGRAPH && G.DATA.TELEGRAPH.low; return L && typeof L.color === 'string' ? L.color : '#2FD4FF'; }
  /** A shout seen from the front: brush strokes that swell in their middle and fly apart, never a closed hoop (ANIM P2, L1). */
  function shoutArcs(ctx, x, y, rx, ry, w, col, a, turn) {
    if (rx < 1 || a <= 0) return;
    const ga = ctx.globalAlpha, n = 7, path = (g) => { ctx.beginPath(); for (let i = 0; i < n; i++) { const m = (i + 0.5) * TAU / n + turn + 0.2 * (rnd(3, i) - 0.5), h = TAU / n * (0.24 + 0.14 * rnd(5, i)); for (let e = 0; e < 2; e++) for (let k = 0; k <= 6; k++) { const f = e ? 1 - k / 6 : k / 6, b = m + (f * 2 - 1) * h, o = (e ? 1 : -1) * (w * 0.5 * Math.sin(f * PI) + g); if (e || k) ctx.lineTo(x + Math.cos(b) * (rx + o), y + Math.sin(b) * (ry + o)); else ctx.moveTo(x + Math.cos(b) * (rx + o), y + Math.sin(b) * (ry + o)); } ctx.closePath(); } };
    ctx.globalAlpha = ga * a; ctx.lineJoin = 'round'; path(0); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = ga;
  }
  function inkedRing(ctx, x, y, rx, ry, w, col, a) {
    if (rx < 0.5 || a <= 0) return;
    if (LENS.k > 0 && Math.max(rx, ry) * LENS.k > (FLAT > 0 ? 32 : 40)) {   // ANIM P2, L1: no closed outline larger than that
      if (Math.abs(rx - ry) < 0.01 && FLAT > 0) { ringWedges(ctx, x, y, rx, w, col, a); return; }
      const g0 = ctx.globalAlpha; ctx.globalAlpha = g0 * a; ctx.lineCap = 'round'; ctx.beginPath(); for (const q of WEDGE) { ctx.moveTo(x + Math.cos(q[0]) * rx, y + Math.sin(q[0]) * ry); ctx.ellipse(x, y, rx, ry, 0, q[0], q[1]); } ctx.strokeStyle = INK; ctx.lineWidth = w + 2.4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = g0; return;
    }
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
    ctx.strokeStyle = INK; ctx.lineWidth = w + 2.4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.globalAlpha = ga;
  }
  FX.tap_mark = function (ctx, x, y, s, p) {   // drawn flat (s.ground: core squashes it to the road)
    const e = eOut(p), a = p > 0.55 ? (1 - p) / 0.45 : 1, ga = ctx.globalAlpha;
    inkedRing(ctx, x, y, lerp(26, 14, e), lerp(26, 14, e), 3.4, '#FFC83D', a);
    // the chevron points down the screen at the spot: from above, tapping in once
    const dy = -9 * (1 - eOut(Math.min(1, p * 2)));
    ctx.globalAlpha = ga * a; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x - 7, y - 6 + dy); ctx.lineTo(x, y + 5 + dy); ctx.lineTo(x + 7, y - 6 + dy);
    ctx.strokeStyle = INK; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = '#FFF2C0'; ctx.lineWidth = 3.8; ctx.stroke();
    ctx.globalAlpha = ga;
  };
  function plusSign(ctx, x, y, r) {
    const w = r * 0.38;
    ctx.beginPath();
    ctx.moveTo(x - w, y - r); ctx.lineTo(x + w, y - r); ctx.lineTo(x + w, y - w); ctx.lineTo(x + r, y - w); ctx.lineTo(x + r, y + w); ctx.lineTo(x + w, y + w);
    ctx.lineTo(x + w, y + r); ctx.lineTo(x - w, y + r); ctx.lineTo(x - w, y + w); ctx.lineTo(x - r, y + w); ctx.lineTo(x - r, y - w); ctx.lineTo(x - w, y - w); ctx.closePath();
  }
  function healFx(ctx, x, y, s, p, sd, n, R, rise, big) {
    const ga = ctx.globalAlpha, fy = y + num(s.h, 20);   // the effect sits h above the feet
    ctx.lineJoin = 'round';
    if (big) {
      inkedRing(ctx, x, fy, R * eOut3(p), R * 0.34 * eOut3(p), 5 * (1 - p) + 1, P2G, 1 - p);
      const q = clamp01(p * 1.4 - 0.15); if (q > 0) inkedRing(ctx, x, fy, R * 0.7 * eOut3(q), R * 0.24 * eOut3(q), 2.4 * (1 - q) + 0.6, '#E9FFEF', (1 - q) * 0.9);
    } else inkedRing(ctx, x, fy, R * 0.8 * eOut3(p), R * 0.27 * eOut3(p), 2.6 * (1 - p) + 0.6, P2G, (1 - p) * 0.9);
    for (let i = 0; i < n; i++) {
      const q = clamp01(p * 1.35 - i * (0.35 / n)); if (q <= 0 || q >= 1) continue;
      const u = (i + 0.5) / n * 2 - 1, k = ((i * 5) % n) / n, px = x + (i & 1 ? 1 : -1) * R * (0.3 + 0.55 * Math.abs(u)) + Math.sin(q * 5 + i) * 3, py = fy - 6 - rise * (0.65 + 0.5 * k) * eOut(q);
      ctx.globalAlpha = ga * Math.min(1, q * 7) * (q > 0.65 ? (1 - q) / 0.35 : 1);
      plusSign(ctx, px, py, (big ? 6.6 : 5.6) * (0.75 + 0.35 * rnd(sd, i)) * Math.min(1, 0.5 + q * 3));
      ctx.strokeStyle = INK; ctx.lineWidth = 2.8; ctx.stroke(); ctx.fillStyle = i % 3 === 2 ? '#FFFFFF' : P2G; ctx.fill();
    }
    if (big) for (let i = 0; i < 6; i++) {
      const q = clamp01(p * 1.25 - 0.04 * i), a = i * TAU / 6 + q * 1.6; if (q <= 0 || q >= 1) continue;
      ctx.globalAlpha = ga * (q > 0.6 ? (1 - q) / 0.4 : 1);
      ctx.save(); ctx.translate(x + Math.cos(a) * R * 0.72, fy - 10 - (rise * 0.85) * q + Math.sin(a) * 6); ctx.rotate(a + q * 3);
      ctx.beginPath(); ctx.moveTo(-6, 0); ctx.quadraticCurveTo(0, -4.6, 6, 0); ctx.quadraticCurveTo(0, 4.6, -6, 0); ctx.closePath();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = '#7CCB3F'; ctx.fill(); ctx.restore();
    }
    ctx.globalAlpha = ga;
  }
  FX.heal_big = function (ctx, x, y, s, p, sd) { healFx(ctx, x, y, s, p, sd, 8, num(s.r, 60), 96, true); };
  FX.heal_small = function (ctx, x, y, s, p, sd) { healFx(ctx, x, y, s, p, sd, 4, num(s.r, 34), 62, false); };
  FX.collect_ambrosia = function (ctx, x, y, s, p, sd) { healFx(ctx, x, y, { h: 0 }, p, sd, 4, 24, 34, false); };
  function dustPuff(ctx, x, y, r, a) {
    if (r <= 0.3 || a <= 0) return;
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * a;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, Math.max(0.2, r - 1.6), 0, TAU); ctx.fillStyle = '#F3E2BE'; ctx.fill();
    ctx.globalAlpha = ga;
  }
  FX.jump_dust = function (ctx, x, y, s, p) {
    const R = num(s.r, 30), a = p > 0.5 ? (1 - p) * 2 : 1;
    for (const d of [-1, 1]) { const q = eOut(p); dustPuff(ctx, x + d * R * (0.35 + 0.95 * q), y + 2, R * 0.3 * (1 - p * 0.6), a); dustPuff(ctx, x + d * R * (0.2 + 0.6 * q), y - 6 * q, R * 0.2 * (1 - p * 0.7), a); }
  };
  FX.land_dust = function (ctx, x, y, s, p) {
    const R = num(s.r, 34), a = (p > 0.45 ? (1 - p) / 0.55 : 1) * LENS.near, q = eOut(p); if (a <= 0.01) return;
    inkedRing(ctx, x, y, R * (0.4 + 0.85 * q), R * (0.4 + 0.85 * q), 3.4 * (1 - p) + 0.6, '#FFF3D0', a * 0.85);
    for (let i = 0; i < 4; i++) { const t = PI * (0.12 + 0.25 * i) * (i < 2 ? 1 : 1) + (i === 1 ? 0.25 : i === 2 ? -0.05 : 0); dustPuff(ctx, x + Math.cos(t) * R * (0.5 + 0.8 * q), y + Math.sin(t) * R * 0.5 * q, R * (0.27 - 0.03 * (i & 1)) * (1 - p * 0.65), a); }
  };
  // a low attack jumped over: a faint blue ring under the runner; and the flat wave a low attack leaves when it lands
  FX.low_clear = function (ctx, x, y, s, p) { const R = num(s.r, 34); inkedRing(ctx, x, y, R * (0.5 + 0.9 * eOut(p)), R * (0.5 + 0.9 * eOut(p)), 3 * (1 - p) + 0.6, lowCol(), (1 - p) * 0.75); };
  function lowRipple(ctx, x, y, R, a, T) {   // a rolling wave: ink, blue crest, white inner line, small wavelets
    if (R <= 1 || a <= 0) return;
    if (FLAT > 0 && LENS.k > 0) { crestRow(ctx, x, y, R, FULLT, clamp(R * 0.14, 6, 17), T, ['#1B5FB0', lowCol(), WHITE], a); return; }   // ANIM P2, L1
    const ga = ctx.globalAlpha, w = clamp(R * 0.12, 5, 13), n = 40;
    ctx.globalAlpha = ga * a; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n * TAU, r = R + Math.sin(t * 10 + T * 12) * w * 0.28; if (i) ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); else ctx.moveTo(x + r, y); } ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = w + 5; ctx.stroke(); ctx.strokeStyle = lowCol(); ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = WHITE; ctx.lineWidth = w * 0.3; ctx.stroke();
    if (R > 26) { ctx.globalAlpha = ga * a * 0.55; ctx.beginPath(); ctx.arc(x, y, R - w * 1.7, 0, TAU); ctx.strokeStyle = lowCol(); ctx.lineWidth = w * 0.4; ctx.stroke(); }
    ctx.globalAlpha = ga;
  }
  FX.low_wave = function (ctx, x, y, s, p) { warpOn(s); lowRipple(ctx, x, y, num(s.r, 90) * (0.2 + 0.8 * eOut(p)), p > 0.6 ? (1 - p) / 0.4 : 1, NOW); };
  const ringFx = FX.enemy_ring;
  FX.enemy_ring = function (ctx, x, y, s, p, sd) {
    if (!s.low || (Array.isArray(s.gaps) && s.gaps.length)) { ringFx(ctx, x, y, s, p, sd); return; }
    warpOn(s); lowRipple(ctx, x, y, num(s.r, 60), p > 0.85 ? (1 - p) / 0.15 : 1, NOW);
  };

  // I13.5: a low attack's warning: blue, never red; ripple lines roll out across it and white chevrons point up ("jump")
  function drawTgLow(ctx, tg, scr) {
    const T = NOW, t = clamp01(num(scr.t, num(tg.t, 0))), col = lowCol(), base = ctx.globalAlpha;
    const ga = base * clamp01(num(scr.vis, 1)) * num(tg.alpha, 1) * clamp01(0.45 + t * 4);
    if (ga <= 0) return;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const upChev = (x, y, h) => {
      const b = Math.abs(Math.sin(T * 7)) * h * 0.22;
      for (let pass = 0; pass < 2; pass++) { ctx.beginPath(); for (let i = 0; i < 2; i++) vChevron(ctx, x, y - b - h * 0.42 + i * h * 0.78, 0, -1, h * 0.86); ctx.globalAlpha = ga; ctx.strokeStyle = pass ? WHITE : INK; ctx.lineWidth = pass ? Math.max(2.6, h * 0.2) : Math.max(6, h * 0.42); ctx.stroke(); }
    };
    if (scr.open) {
      const lw = Math.max(4, num(scr.lw, 24));
      scrPath(ctx, scr); ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = lw + 7; ctx.stroke(); ctx.strokeStyle = WHITE; ctx.lineWidth = lw + 3; ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); ctx.globalAlpha = ga * 0.7; ctx.strokeStyle = WHITE; ctx.lineWidth = Math.max(2, lw * 0.16); ctx.setLineDash([lw * 0.5, lw * 0.6]); ctx.lineDashOffset = -T * 60; ctx.stroke(); ctx.setLineDash(NOD);
      const P = scr.pts; if (P && P.length) { const m = P[P.length >> 1]; upChev(m[0], m[1], clamp(lw * 0.7, 10, 24)); }
      ctx.globalAlpha = base; return;
    }
    const box = scrBox(scr);
    scrPath(ctx, scr); ctx.globalAlpha = ga * (0.58 + 0.2 * t); ctx.fillStyle = col; ctx.fill('evenodd');
    ctx.save(); scrPath(ctx, scr); ctx.clip('evenodd');
    ctx.globalAlpha = ga * 0.8; ctx.strokeStyle = WHITE;
    if (scr.type === 'ellipse') {
      for (let i = 0; i < 3; i++) { const q = (T * 0.7 + i / 3) % 1; ctx.globalAlpha = ga * 0.85 * (1 - q * 0.6); ctx.lineWidth = Math.max(1.6, scr.ry * 0.05); ctx.beginPath(); ctx.ellipse(scr.cx, scr.cy, Math.max(0.5, scr.rx * q), Math.max(0.5, scr.ry * q), 0, 0, TAU); ctx.stroke(); }
    } else {
      // wavy lines rolling toward the camera
      const w = box[2] - box[0], h = box[3] - box[1], gap = clamp(h / 4, 12, 34), n = Math.min(12, Math.ceil(h / gap) + 1), off = (T * 0.9 % 1) * gap, st = Math.max(10, w / 26);
      ctx.lineWidth = 2.6; ctx.beginPath();
      for (let i = 0; i < n; i++) { const y = box[1] - gap + i * gap + off; for (let x = box[0] - 4, j = 0; x <= box[2] + st; x += st, j++) { const Y = y + Math.sin(j * 1.25 + T * 5) * gap * 0.16; if (j) ctx.lineTo(x, Y); else ctx.moveTo(x, Y); } }
      ctx.stroke();
    }
    if (t > 0.8 && Math.sin(T * TAU * 9) > 0) { ctx.globalAlpha = ga * 0.4; ctx.fillStyle = WHITE; ctx.fillRect(box[0] - 2, box[1] - 2, box[2] - box[0] + 4, box[3] - box[1] + 4); }
    scrPath(ctx, scr); ctx.globalAlpha = ga; ctx.strokeStyle = WHITE; ctx.lineWidth = 8; ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
    scrPath(ctx, scr); ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
    if (scr.type === 'ellipse') {
      const f = 1 + (1 - t), full = !(scr.shape === 'arc' && num(scr.spread, 0) > 0 && scr.spread < TAU - 0.01);
      if (full) { ctx.beginPath(); ctx.ellipse(scr.cx, scr.cy, Math.max(0.5, scr.rx * f), Math.max(0.5, scr.ry * f), 0, 0, TAU); ctx.globalAlpha = ga * (0.35 + 0.6 * t); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2.6; ctx.stroke(); }
      if (full) upChev(scr.cx, scr.cy, clamp(scr.ry * 0.5, 9, 30));
      else { const a = num(scr.angle, 0) - PI / 2, m = (1 + clamp01(num(scr.r0Frac, 0))) / 2; for (const d of [-0.3, 0, 0.3]) { const q = a + d * scr.spread; upChev(scr.cx + Math.cos(q) * scr.rx * m, scr.cy + Math.sin(q) * scr.ry * m, clamp(scr.ry * 0.22, 8, 22)); } }
    } else {
      // chevrons across a wide strip, or up along a long one
      const cx = (box[0] + box[2]) / 2, cy = (box[1] + box[3]) / 2, ax = stripAxis(scr.pts), bw = ax ? ax[2] + ax[3] : box[2] - box[0], bh = box[3] - box[1], h = clamp(Math.min(bw, bh) * 0.28, 9, 26);
      if (ax && bh > bw * 1.2) for (const u of [0.2, 0.5, 0.8]) upChev(lerp(ax[0][0], ax[1][0], u), lerp(ax[0][1], ax[1][1], u), clamp(lerp(ax[2], ax[3], u) * 0.5, 8, 28));
      else for (const u of bw > h * 7 ? [-1, 0, 1] : [0]) upChev(cx + u * bw * 0.28, cy, h);
    }
    ctx.globalAlpha = base;
  }

  // the ambrosia jar (I11.5): round gold-rimmed pot, white plus on a green belly; no heart anywhere
  function defineP2Sprites() {
    def('ambrosia', 28, 30, 14, 17, 1, (g) => {
      form(g, (q) => { q.moveTo(-5, -8.4); q.bezierCurveTo(-14.6, -5.6, -13, 10.4, -5.4, 11.4); q.lineTo(5.4, 11.4); q.bezierCurveTo(13, 10.4, 14.6, -5.6, 5, -8.4); q.closePath(); }, '#2FBF5B', '#17803C', '#8CF5A8', 1.8, 2.2, 1);
      form(g, (q) => pR(q, -7.6, -12.4, 15.2, 4.6, 2), '#FFC83D', '#C98A14', '#FFF0A8', 1.6, 1.2, 0.8);
      form(g, (q) => pR(q, -5.6, 9.6, 11.2, 3, 1.4), '#FFC83D', '#C98A14', '#FFF0A8', 1.4, 0.8, 0.6);
      g.lineJoin = 'round'; plusSign(g, 0, 1.4, 6.4); g.strokeStyle = INK; g.lineWidth = 2.4; g.stroke(); g.fillStyle = '#FFFFFF'; g.fill();
      g.fillStyle = '#FFFFFF'; g.beginPath(); pE(g, -7.6, -3.4, 1.3, 2.4, 0.4); g.fill();
    }, HOST, { noHalo: true });
  }
  // ---- §4.3 the boss tag: drawBossTag(ctx, x, y, {n, hpPct, dmgPct, align: 'left'|'center'|'right', scale}) -> {w, h} in ctx units.
  // (x, y) = the top edge of the pill at the aligned side. Row 1: "BOSS n" and min(n, 5) skulls; row 2 (n >= 2): the growth.
  function skullPip(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y - r * 0.15, r, PI * 0.86, PI * 0.14); ctx.lineTo(x + r * 0.55, y + r * 0.95); ctx.lineTo(x - r * 0.55, y + r * 0.95); ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = r * 0.5; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#FFF4DC'; ctx.fill();
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x - r * 0.4, y, r * 0.27, 0, TAU); ctx.arc(x + r * 0.4, y, r * 0.27, 0, TAU); ctx.fill();
    ctx.fillRect(x - r * 0.07, y + r * 0.5, r * 0.14, r * 0.42);
  }
  function drawBossTag(ctx, x, y, o) {
    o = o || EMPTY;
    const n = Math.max(1, num(o.n, 1) | 0), k = num(o.scale, 1), pips = Math.min(n, 5), hp = Math.round(num(o.hpPct, 0)), dm = Math.round(num(o.dmgPct, 0));
    const F = '"Trebuchet MS", "Arial Rounded MT Bold", system-ui, sans-serif', two = n >= 2 && (hp > 0 || dm > 0);
    const t1 = 'BOSS ' + n, t2 = [hp > 0 ? '+' + hp + '% HP' : '', dm > 0 ? '+' + dm + '% DMG' : ''].filter(Boolean).join('  ');
    if (o.final) {   // PLAYTEST3 C3.5: FINAL BOSS over ONE CHANCE in gold, both framed by spear points
      const f1 = 'FINAL BOSS', f2 = 'ONE CHANCE', fid = o.bossId || o.id, LK = o.look && o.look.panel ? o.look : fid && fid !== 'ares' && G.DATA && G.DATA.finalLook ? G.DATA.finalLook(fid) : null;   // WORLDS C: each world's own colours
      ctx.save(); ctx.font = '900 19px ' + F; const w1 = ctx.measureText(f1).width, W = w1 + 44, H = 52;
      ctx.translate(x, y); ctx.scale(k, k); ctx.translate(o.align === 'left' ? 0 : o.align === 'right' ? -W : -W / 2, 0);
      ctx.textBaseline = 'middle'; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
      const box = () => { ctx.beginPath(); pP(ctx, [0, 14, 9, 0, W - 9, 0, W, 14, W, H - 14, W - 9, H, 9, H, 0, H - 14]); };
      box(); ctx.fillStyle = LK ? hexShade(LK.panel, -0.5) : '#2A0C12'; ctx.fill();
      ctx.save(); box(); ctx.clip(); ctx.fillStyle = LK ? (LK.ray === '#FFC83D' ? '#B8800E' : LK.ray) : '#C3152A'; ctx.fillRect(0, 0, W, 29); ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(0, 0, W, 4); ctx.restore();
      box(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#FFC83D'; ctx.lineWidth = 2.2; ctx.stroke();
      ctx.strokeStyle = INK; ctx.lineWidth = 4.2; ctx.strokeText(f1, W / 2, 16); ctx.fillStyle = '#FFFFFF'; ctx.fillText(f1, W / 2, 16);
      ctx.font = '900 14px ' + F; ctx.lineWidth = 3.4; ctx.strokeText(f2, W / 2, 40); ctx.fillStyle = '#FFC83D'; ctx.fillText(f2, W / 2, 40);
      for (const sd of [-1, 1]) { ctx.save(); ctx.translate(W / 2 + sd * (W / 2 - 15), 40); ctx.beginPath(); pP(ctx, [-sd * 7, -4.4, sd * 6, 0, -sd * 7, 4.4]); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = LK ? LK.tag : '#FF5A2E'; ctx.fill(); ctx.restore(); }
      ctx.restore();
      return { w: W * k, h: H * k };
    }
    ctx.save();
    ctx.font = '900 15px ' + F; const w1 = ctx.measureText(t1).width, W1 = 12 + w1 + 8 + pips * 13 + 9;
    ctx.font = '800 12px ' + F; const w2 = two ? ctx.measureText(t2).width : 0, W = Math.max(W1, two ? w2 + 20 : 0), H = two ? 43 : 25;
    ctx.translate(x, y); ctx.scale(k, k); ctx.translate(o.align === 'left' ? 0 : o.align === 'right' ? -W : -W / 2, 0);
    ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.beginPath(); pR(ctx, 0, 0, W, H, 12); ctx.fillStyle = '#2A1220'; ctx.fill();
    ctx.save(); ctx.beginPath(); pR(ctx, 0, 0, W, H, 12); ctx.clip(); ctx.fillStyle = n >= 5 ? '#D4122E' : n >= 3 ? '#E03A2E' : '#B8322C'; ctx.fillRect(0, 0, W, 25); ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, 0, W, 4); ctx.restore();
    ctx.beginPath(); pR(ctx, 0, 0, W, H, 12); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#FFC83D'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = '900 15px ' + F; const x0 = (W - W1) / 2;
    ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.strokeText(t1, x0 + 12, 13.4); ctx.fillStyle = '#FFFFFF'; ctx.fillText(t1, x0 + 12, 13.4);
    for (let i = 0; i < pips; i++) skullPip(ctx, x0 + 12 + w1 + 8 + 5.5 + i * 13, 12.6, 5);
    if (two) { ctx.textAlign = 'center'; ctx.font = '800 12px ' + F; ctx.fillStyle = '#FFD98A'; ctx.fillText(t2, W / 2, 34); }
    ctx.restore();
    return { w: W * k, h: H * k };
  }

  // ================================================================ PLAYTEST3: resurrection, boom, portal, Ares's blows
  const fract = (v) => v - Math.floor(v);
  const rgbaOf = (hex, a) => { const c = hexRgb(hex); return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')'; };
  const P3 = { GOLD: '#FFC83D', PALE: '#FFF3C4', RED: '#FF3B1E', EMB: '#FF7A2E' };
  function p3Line(ctx, path, w, col, inkW) { ctx.beginPath(); path(ctx); ctx.strokeStyle = INK; ctx.lineWidth = w + (inkW || 4.4); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); }
  function p3Spark(ctx, x, y, r, col) { if (r < 0.4) return; ctx.beginPath(); pStar(ctx, x, y, r, r * 0.3, 0); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
  // a small dust cloud: three puffs inked as one shape
  function p3Puff(ctx, x, y, r, a, j) {
    if (a <= 0.02 || r < 1) return;
    const ga = ctx.globalAlpha, Q = [[-0.62, 0.1, 0.56], [0.1, -0.22, 0.74], [0.72, 0.14, 0.5]], f = j & 1 ? -1 : 1; ctx.globalAlpha = ga * a;
    for (const q of [[INK, Math.min(2.4, r * 0.3), 1, 0], ['#D9BE96', 0, 1, 0], ['#FFF2D6', 0, 0.68, 0.2]]) { ctx.fillStyle = q[0]; ctx.beginPath(); for (const p of Q) pC(ctx, x + f * p[0] * r - p[2] * r * q[3], y + p[1] * r - p[2] * r * q[3], p[2] * r * q[2] + q[1]); ctx.fill(); }
    ctx.globalAlpha = ga;
  }
  // C1.2 the rise. t01 runs over s.sec (1.4 s): the column falls (0 to 0.45 s), sparks run inwards, the runner lifts inside it
  // (0.45 to 0.8 s, core moves the figure), then at 0.8 s the landing star; the column is gone by 1.05 s.
  function drawResurrect(ctx, x, y, t01, s) {
    s = s || EMPTY;
    if (!inited) initFx();
    const sec = num(s.sec, 1.4), T = clamp01(num(t01, 0)) * sec, ga = ctx.globalAlpha, red = !!s.reduced;
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const fall = eOut3(clamp01(T / 0.16)), out = clamp01((T - 0.78) / 0.27), al = clamp01(T / 0.06) * (1 - out);
    if (al > 0.01) {
      const H = 620, w = 34 * (1 + 0.5 * out), y0 = -H, y1 = lerp(-H, 0, fall);
      for (const q of [[w + 10, '#FFC83D', 0.28], [w, '#FFE08A', 0.42], [w * 0.5, '#FFFBE8', 0.5]]) {
        const g = ctx.createLinearGradient(0, y0, 0, 4); g.addColorStop(0, 'rgba(255,240,190,0)'); g.addColorStop(0.35, rgbaOf(q[1], q[2] * 0.7)); g.addColorStop(1, rgbaOf(q[1], q[2]));
        ctx.globalAlpha = ga * al; ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(-q[0] * 0.72, y0); ctx.lineTo(q[0] * 0.72, y0); ctx.lineTo(q[0], y1); if (fall > 0.98) ctx.ellipse(0, 0, q[0], q[0] * 0.3, 0, 0, PI); ctx.lineTo(-q[0], y1); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = ga;
      if (fall > 0.9) inkedRing(ctx, 0, 0, w + 14 + 3 * Math.sin(T * 22), (w + 14) * 0.3, 3.2, P3.GOLD, al);
      // sparks run in along the ground and up the column
      for (let i = 0; i < (red ? 6 : 12); i++) {
        const u = clamp01((T - 0.03 - (i % 6) * 0.045) / 0.4); if (u <= 0 || u >= 1) continue;
        const a = i * TAU / 12 + 0.4, R = lerp(110, 16, u * u);
        ctx.globalAlpha = ga * Math.min(1, u * 5); p3Spark(ctx, Math.cos(a) * R, Math.sin(a) * R * 0.34 - 30 * u * u, 6.5 - 2.5 * u, i & 1 ? '#FFFFFF' : P3.GOLD);
      }
      for (let i = 0; i < 6; i++) { const u = fract(T * 1.5 + i / 6), sx = Math.sin(i * 2.4 + T * 5) * w * 0.8; ctx.globalAlpha = ga * al * Math.sin(u * PI); p3Spark(ctx, sx, -10 - u * 130, 5, i & 1 ? '#FFFFFF' : '#FFE08A'); }
      ctx.globalAlpha = ga;
    }
    const L = (T - 0.8) / 0.34;
    if (L > 0 && L < 1) {
      ctx.globalAlpha = ga * (1 - L) * (red ? 0.5 : 0.9);
      const R = lerp(24, 92, eOut3(L));
      for (const q of [[INK, 5], [P3.GOLD, 0], ['#FFFFFF', -14]]) { ctx.beginPath(); for (let i = 0; i < 20; i++) { const a = i * PI / 10, r = (i & 1 ? R * 0.42 : R * (i % 4 ? 0.82 : 1)) + q[1]; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.42 - 6); } ctx.closePath(); ctx.fillStyle = q[0]; ctx.fill(); }
      ctx.globalAlpha = ga;
      for (let i = 0; i < 6; i++) { const a = PI * (i / 5), d = 30 + 60 * eOut3(L); p3Puff(ctx, Math.cos(a) * d, Math.sin(a) * d * 0.3, 13 * (1 - L * 0.4), 1 - L * L, i); }
    }
    ctx.restore();
  }
  // a world ring round (s.wx, s.wy) as local points of the caller's frame (translated to the centre's screen point, scaled by s.k)
  const P3R = [], P3P = {}, P3Q = {};
  function worldRing(r, s, n) {
    P3R.length = 0;
    const C = G.CAM, ok = C && C.project && s.wx != null && s.k > 0;
    if (ok) C.project(s.wx, num(s.wy, 405), 0, P3P);
    for (let i = 0; i <= n; i++) {
      const a = i / n * TAU;
      if (!ok) { P3R.push(Math.sin(a) * r, -Math.cos(a) * r * 0.3, 1); continue; }
      C.project(s.wx + Math.cos(a) * r, num(s.wy, 405) + Math.sin(a) * r, 0, P3Q);
      if (P3Q.vis <= 0 && P3Q.zr <= P3Q.z - 1) { P3R.push(NaN, 0, 0); continue; }   // behind the camera
      P3R.push((P3Q.sx - P3P.sx) / s.k, (P3Q.sy - P3P.sy) / s.k, P3Q.k / s.k);
    }
    return P3R;
  }
  // C1.2 the boom: the ring at radius r (world u) in perspective; a gold wall of light standing on it, dust and stones riding on it
  function drawBoom(ctx, x, y, t01, r, s) {
    s = s || EMPTY; r = num(r, 0); if (r <= 2) return;
    if (!inited) initFx();
    const al = clamp01(num(s.alpha, 1 - clamp01((num(t01, 0) - 0.7) / 0.3))), n = 56, L = worldRing(r, s, n), ga = ctx.globalAlpha;
    if (al <= 0) return;
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const W = (k, w) => clamp(w * k, 1.2, w * 2.2), h = 46 * (1 - 0.5 * clamp01(r / 1100));
    ctx.fillStyle = '#FFD95E'; ctx.globalAlpha = ga * al * 0.34; ctx.beginPath();
    for (let i = 0; i < n; i++) { const a = i * 3, b = a + 3; if (L[a] !== L[a] || L[b] !== L[b]) continue; ctx.moveTo(L[a], L[a + 1]); ctx.lineTo(L[b], L[b + 1]); ctx.lineTo(L[b], L[b + 1] - h * L[b + 2]); ctx.lineTo(L[a], L[a + 1] - h * L[a + 2]); ctx.closePath(); }
    ctx.fill();
    for (const q of [[INK, 21], [P3.GOLD, 14], ['#FFFDF0', 5.5]]) {
      ctx.globalAlpha = ga * al; ctx.strokeStyle = q[0];
      for (let i = 0; i < n; i++) { const a = i * 3, b = a + 3; if (L[a] !== L[a] || L[b] !== L[b]) continue; ctx.lineWidth = W((L[a + 2] + L[b + 2]) / 2, q[1]); ctx.beginPath(); ctx.moveTo(L[a], L[a + 1]); ctx.lineTo(L[b], L[b + 1]); ctx.stroke(); }
    }
    if (!s.reduced) for (let i = 0; i < n; i += 3) {
      const a = i * 3; if (L[a] !== L[a]) continue;
      const k = clamp(L[a + 2], 0.2, 2.4), j = rnd(7, i);
      if (i % 2) p3Puff(ctx, L[a], L[a + 1] - 6 * k, (13 + 8 * j) * k, al, i);
      else { ctx.globalAlpha = ga * al; p3Spark(ctx, L[a], L[a + 1] - (22 + 34 * j) * k, 8 * k, j > 0.5 ? '#FFFFFF' : P3.GOLD); }
    }
    ctx.restore();
  }
  // C3.7 the portal: an oval of light, bottom centre at (x, y). o: {a (0..1 brightness and size), color, color2, flicker (0..1), reduced}
  function drawPortal(ctx, x, y, w, h, t, o) {
    o = o || EMPTY; w = num(w, 120); h = num(h, 200); t = num(t, 0);
    if (!inited) initFx();
    const a = clamp01(num(o.a, 1)), fl = clamp01(num(o.flicker, 0)), c1 = o.color || '#5CF2D6', c2 = o.color2 || '#7B3FF2';
    if (a <= 0.01 || fl >= 0.995) return;
    const ga = ctx.globalAlpha, pop = eOut3(a), blink = fl > 0 ? Math.max(0, 1 - fl) * (Math.sin(fl * PI * 6) > -0.35 ? 1 : 0.25) : 1;
    const rx = w / 2 * (0.2 + 0.8 * pop), ry = h / 2 * (0.3 + 0.7 * pop), cy = y - h / 2, sp = o.reduced ? 0.4 : 1.7;
    ctx.save(); ctx.globalAlpha = ga * blink; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    addGlow(ctx, c1, x, cy, Math.max(rx, ry) * 1.55, 0.6 * pop * blink);
    ctx.translate(x, cy); ctx.scale(rx / 100, ry / 100);
    ctx.beginPath(); ctx.arc(0, 0, 100, 0, TAU); ctx.fillStyle = c2; ctx.fill();
    ctx.save(); ctx.clip();
    // five log-spiral arms turning inwards, a pale one in every second
    for (let i = 0; i < 6; i++) {
      const a0 = i * TAU / 6 - t * sp; ctx.beginPath();
      for (let j = 0; j <= 14; j++) { const q = j / 14, r = 104 * Math.pow(1 - q, 1.35) + 4, b = a0 + q * 4.2; ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); }
      for (let j = 14; j >= 0; j--) { const q = j / 14, r = 104 * Math.pow(1 - q, 1.35) + 4, b = a0 + q * 4.2 + 0.52 * (1 - q * 0.5); ctx.lineTo(Math.cos(b) * r, Math.sin(b) * r); }
      ctx.closePath(); ctx.fillStyle = i & 1 ? c1 : '#C9FFF4'; ctx.globalAlpha = ga * blink * (i & 1 ? 0.95 : 0.7); ctx.fill();
    }
    ctx.globalAlpha = ga * blink; ctx.fillStyle = c1; ctx.beginPath(); ctx.arc(0, 0, 25 + 3 * Math.sin(t * 6), 0, TAU); ctx.fill(); ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(0, 0, 16 + 2 * Math.sin(t * 6), 0, TAU); ctx.fill();
    ctx.restore(); ctx.restore();
    ctx.save(); ctx.globalAlpha = ga * blink; ctx.translate(x, cy);
    const lw = clamp(w * 0.045, 2.4, 9);
    ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = lw * 1.9; ctx.stroke(); ctx.strokeStyle = '#EFFFFB'; ctx.lineWidth = lw; ctx.stroke();
    for (let i = 0; i < 7; i++) { const q = fract(t * 0.7 + i / 7), b = i * 2.4 + t * 0.8, d = 1.32 - 0.5 * q; ctx.globalAlpha = ga * blink * Math.sin(q * PI) * pop; p3Spark(ctx, Math.cos(b) * rx * d, Math.sin(b) * ry * d, clamp(w * 0.045, 2, 8), i & 1 ? '#FFFFFF' : c1); }
    ctx.restore();
  }
  // C3.3 what Ares's blows look like as they land. art_chars calls it from drawBoss: feet at (0, 0), the runner down the screen.
  // u runs 0..1 over about 0.42 s from the moment the blow lands. P(d, lat) puts a road point d nearer the camera on the screen.
  let P3Z = 455, P3H = 140, P3L = 1.15;
  function strikePersp(sc) {
    const C = G.CAM; if (!C || !C.frame) return;
    const f = C.frame(); P3H = num(f.height, 140) / 1.45 / sc; P3L = num(f.latMul, 1.15) / 1.45 / sc;   // 1.45: core draws the duel boss larger than the road
    P3Z = 455;
    const B = strikePersp.bx != null ? C.project(strikePersp.bx, 405, 0, P3Q) : null; if (B) P3Z = B.z;
  }
  function gp(d, lat, sc) { const k = P3Z / Math.max(90, P3Z - d); return [lat * P3L * k, P3H * (k - 1), k]; }
  function drawLordStrike(ctx, att, u, s, L) {
    if (!(u >= 0 && u < 1)) return;
    if (!inited) initFx();
    s = s || EMPTY; const sc = num(s.scale, 1), ga = ctx.globalAlpha, e = eOut3(clamp01(u * 2.4)), a = u > 0.45 ? (1 - u) / 0.55 : 1;
    strikePersp.bx = s.bx != null ? +s.bx : null; strikePersp(sc);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const T = u * 0.42, live = LORDB[att];
    setRes(ctx, 0); NOW = num(s.now, clock()); if (live) { live(ctx, att, T, L || null, Math.floor(NOW * 0.7) & 63, !!s.reduced); ctx.restore(); return; }   // ANIM REPAIR
    ctx.globalAlpha = ga * a;
    if (att === 'spear_thrust' || att === 'spear_reap' || att === 'shield_wall') { /* all in LORDB */
    } else if (att === 'war_stomp') {
      // cracks run out from under his foot, slabs jump; the rolling wave itself is core's low ring
      const o = gp(70, 0);
      for (let i = 0; i < 9; i++) { const b = i * TAU / 9 + 0.2, L = (70 + 55 * rnd(5, i)) * e, c = Math.cos(b), n = Math.sin(b), m = gp(70 + c * L * 0.55, n * L * 0.55 + (i & 1 ? 9 : -9)), g = gp(70 + c * L, n * L), w = 5 * m[2]; ctx.beginPath(); ctx.moveTo(o[0] - n * w, o[1] - w * 0.4); ctx.lineTo(m[0] + w * 0.7, m[1]); ctx.lineTo(g[0], g[1]); ctx.lineTo(m[0] - w * 0.7, m[1] + w * 0.5); ctx.lineTo(o[0] + n * w, o[1] + w * 0.4); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = P3.EMB; ctx.lineWidth = 1.4; ctx.stroke(); }
      for (let i = 0; i < 7; i++) { const b = i * TAU / 7, g = gp(70 + Math.cos(b) * 95 * e, Math.sin(b) * 95 * e), up = 60 * Math.sin(Math.min(1, u * 1.5) * PI) * (0.5 + 0.6 * rnd(9, i)); if (i & 1) { ctx.save(); ctx.translate(g[0], g[1] - up); ctx.rotate(i + u * 5); ctx.beginPath(); pP(ctx, [-7, -4, 3, -7, 8, 1, 1, 7, -6, 5]); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#7A6660'; ctx.fill(); ctx.restore(); } else p3Puff(ctx, g[0], g[1] - 5, 19 * g[2] * (1 - u * 0.3), 1, i); }
    } else if (att === 'war_shout' || att === 'war_cry' || att === 'plant_spear') {
      for (let i = 0; i < 3; i++) { const v = clamp01(u * 1.5 - i * 0.22); if (v <= 0 || v >= 1) continue; const R = 30 + 150 * eOut(v); shoutArcs(ctx, 0, -84, R, R * 0.62, 11 * (1 - v) + 3, i === 1 ? '#FFD98A' : P3.RED, Math.min(1, (1 - v) * 1.1), i * 0.45 + v * 0.25); }
    } else worldStrike(ctx, att, u, e, s);
    ctx.restore();
  }

  /* ==== ANIM REPAIR (effects) BEGIN ==== the lunges, the low reaps, the shield wall and the bolt lance of the four lords. The real weapon runs down the lane or round him (ART.lordWeapon
   * in art_chars.js draws it from his hand, L), strikes the road, throws up what the road is made of or what the god is made of, and is drawn back. The film on the road is exactly the shape
   * that hurts; it is there at once and tears into streaks. In the units of the boss drawing: feet at 0, 0; gp(d, lat): the road d nearer the camera. No game random number is used. */
  const lpuff = (ctx, col, x, y, r, sd, u) => { if (u > 0 && u < 1 && r > 0.6) puffLive(ctx, x, y, r, sd, u, col, pxNow()); };
  const LQ = (ctx, d, l, mv, h) => { const g = gp(d, l); if (mv) ctx.moveTo(g[0], g[1] - (h || 0)); else ctx.lineTo(g[0], g[1] - (h || 0)); };
  const lEase = (v) => v * v * (3 - 2 * v);
  /** The stripe that hurts: the road breaks into slabs along it, hop and settle back, what the god is made of shines out of the cracks (it was a flat pink board). */
  function lordLane(ctx, d0, d1, hw, T, sd, hot, still, hop) {
    tornRoad(ctx, (u, v) => gp(lerp(d0, d1, u), lerp(-hw, hw, v)), 0, { T, LF: 0.42, nu: 7, nv: 4, op: 0.06, sd, hot, still, wd: hw * 2, hop: hop || 0.8, clods: 5 }); ctx.lineCap = 'round';
  }
  /** The part of a ring that hurts, r0 to r1, half: its half angle; low: jump blue. */
  function lordFan(ctx, r0, r1, half, op, tear, low, sd) {
    const ga = ctx.globalAlpha, N = Math.max(5, Math.round(half / 0.18)), e = lerp(r0, r1, op), P = (b, r, mv) => LQ(ctx, Math.cos(b) * r, Math.sin(b) * r, mv), g = tear * tear * 0.45; ctx.beginPath();
    for (let i = 0; i < N; i++) { const a = -half + 2 * half * (i + g * (0.7 + 0.6 * rnd(sd, i))) / N, b = -half + 2 * half * (i + 1 - g * (0.7 + 0.6 * rnd(sd + 1, i))) / N, st = lerp(r0, r1, clamp01(tear * 1.3 - 0.3 * rnd(sd + 2, i))), m = (a + b) / 2; if (b <= a || st >= e) continue; P(a, st, 1); P(a, e); P(m, e); P(b, e); P(b, st); P(m, st); ctx.closePath(); }
    ctx.globalAlpha = ga * (0.42 - 0.16 * tear); ctx.fillStyle = low ? '#2E7BFF' : '#E0286E'; ctx.fill();
    ctx.beginPath(); for (let i = 0; i < N; i += 2) { const a = -half + 2 * half * (i + 0.2 + 0.3 * tear) / N, b = -half + 2 * half * (i + 0.95 - 0.3 * tear) / N, w = 5 * (1 - tear); if (b <= a || w < 0.4) continue; P(a, e, 1); P((a + b) / 2, e); P(b, e); P((a + b) / 2, e - w); ctx.closePath(); }
    ctx.globalAlpha = ga * (1 - tear * tear); ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = low ? lowCol() : MAG; ctx.fill(); ctx.globalAlpha = ga;
  }
  /** The road torn open from d0 to d1 at lat: jagged, a dark inside with a lit edge; it closes again (shut 0..1) instead of fading. */
  function lordRip(ctx, d0, d1, lat, w, shut, glow, sd) {
    const n = 7, W = (i) => w * (0.55 + 0.75 * rnd(sd, i)) * Math.sin(PI * clamp01(0.12 + 0.86 * i / n)) * (1 - shut), J = (i) => lat + (rnd(sd + 3, i) - 0.5) * w * 1.7; if (d1 - d0 < 6 || shut >= 1) return;
    ctx.beginPath(); for (let i = 0; i <= n; i++) LQ(ctx, lerp(d0, d1, i / n), J(i) - W(i), !i); for (let i = n; i >= 0; i--) LQ(ctx, lerp(d0, d1, i / n), J(i) + W(i)); ctx.closePath();
    ctx.strokeStyle = glow; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = '#24131F'; ctx.fill();
  }
  /** Stones (or splinters of light) thrown up out of the road, T s ago: one path. */
  function lordStones(ctx, x, y, k, n, T, sd, col, wide) {
    if (T <= 0) return; ctx.beginPath(); let any = 0;
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n * 2 - 1) * (wide || 0.9) + (rnd(sd, i) - 0.5) * 0.4, v = (85 + 90 * rnd(sd + 1, i)) * k, X = x + Math.sin(a) * v * T, Y = y - Math.cos(a) * v * T + 330 * k * T * T, r = (1.7 + 2.2 * rnd(sd + 2, i)) * k * Math.min(1, 1.6 - T * 3.4); if (Y > y + 5 * k || r < 0.5) continue; any = 1; const t = i * 1.7 + T * (i & 1 ? 13 : -11); for (let j = 0; j < 4; j++) { const b = t + j * 1.57 + (rnd(sd + 4, i * 4 + j) - 0.5) * 0.7, q = r * (j & 1 ? 0.72 : 1.1); if (j) ctx.lineTo(X + Math.cos(b) * q, Y + Math.sin(b) * q); else ctx.moveTo(X + Math.cos(b) * q, Y + Math.sin(b) * q); } ctx.closePath(); }
    if (any) { ctx.strokeStyle = INK; ctx.lineWidth = 1.9; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
  }
  /** Water flung up, T s ago: drops that point the way they fly. */
  function lordDrops(ctx, x, y, k, n, T, sd, wide, up) {
    if (T <= 0) return; ctx.beginPath(); let any = 0;
    for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n * 2 - 1) * (wide || 0.8) + (rnd(sd, i) - 0.5) * 0.3, v = (up || 120) * (0.6 + 0.7 * rnd(sd + 1, i)) * k, vx = Math.sin(a) * v, vy = -Math.cos(a) * v + 660 * k * T, X = x + vx * T, Y = y - Math.cos(a) * v * T + 330 * k * T * T, r = (1.5 + 1.7 * rnd(sd + 2, i)) * k * Math.min(1, 1.7 - T * 3.6); if (Y > y + 6 * k || r < 0.45) continue; any = 1; dropP(ctx, X, Y, r, Math.atan2(vy, vx)); }
    if (any) { ctx.strokeStyle = INK; ctx.lineWidth = 1.7; ctx.stroke(); ctx.fillStyle = '#C9F4FF'; ctx.fill(); }
  }
  /** What flies up where a god strikes: 0 Ares: earth, stones and sparks; 1 Hades: soul fire; 2 Poseidon: water; 3 Zeus: sparks. u: its life, i: which one. */
  function lordStuff(ctx, W, x, y, k, i, u, sd) {
    if (u <= 0 || u >= 1) return;
    if (W === 0) lpuff(ctx, i % 3 ? 'dust' : 'earth', x, y - 5 * k - 9 * k * u, (6.5 + 4 * rnd(sd, i)) * k, i + sd, u);
    else if (W === 1) { if (i & 1) lpuff(ctx, 'smoke', x, y - 4 * k - 12 * k * u, (6 + 3 * rnd(sd, i)) * k, i + sd, u); else flameAt(ctx, x, y + 1, (15 + 11 * rnd(sd, i)) * k * Math.sin(PI * Math.pow(u, 0.6)), i + sd * 0.1, NOW, 'teal', i % 3, i & 2 ? 1 : -1, 0, pxNow()); }
    else if (W === 2) { lpuff(ctx, i % 3 ? 'ice' : 'sea', x, y - 4 * k - 8 * k * u, (6 + 4 * rnd(sd, i)) * k, i + sd, u); }
    else lpuff(ctx, i & 1 ? 'gold' : 'dust', x, y - 4 * k - 9 * k * u, (5 + 3 * rnd(sd, i)) * k, i + sd, u);
  }
  const LTH = { spear_thrust: [0, 300, 28, '#FF9A3C', '#8A6A4C'], fork_lunge: [1, 310, 28, '#5CF2D6', '#5A4E72'], tide_lunge: [2, 320, 33, '#8CF5E4', '#7E8C90'] };
  /** A lunge: the point flies down the lane, sticks in the road, shakes, and is pulled back. */
  function lordThrust(ctx, att, T, L, sd, still) {
    const C = LTH[att], W = C[0], D = 232, out = clamp01(T / 0.066), back = clamp01((T - 0.2) / 0.19), f = back > 0 ? 1 - lEase(back) : eOut3(out);
    lordLane(ctx, 10, C[1], C[2], T, sd, C[3], still);
    const reach = lerp(46, D + 16, eOut3(out)); for (const l of W === 1 ? [-8, 8] : W === 2 ? [-13, 0, 13] : [0]) lordRip(ctx, 46, reach, l, W ? 3.4 : 6, clamp01((T - 0.24) / 0.18), C[3], sd + l);
    for (let i = 0; i < 6; i++) { const d = 64 + 32 * i, z = i & 1 ? 1 : -1, u = (T - 0.008 * i) / (0.22 + 0.08 * rnd(sd, i)), g = gp(d, z * (C[2] * 0.72 + 10 * clamp01(u))); lordStuff(ctx, W, g[0], g[1], Math.min(1.7, g[2]), i, u, sd); }
    const g = gp(D, 0), k = Math.min(1.8, g[2]), jy = T > 0.066 && T < 0.2 && !still ? Math.sin(T * 95) * 3.4 * (1 - (T - 0.066) / 0.14) : 0, G = G_LW();
    if (L && G) { const f2 = f, tx = lerp(L.tx, g[0], f2) + jy, ty = lerp(L.ty, g[1] + 3 * k, f2), hx = L.hx, hy = L.hy; G(ctx, L, hx, hy, tx, ty, lerp(1.15, Math.min(1.75, 0.92 * k), f2)); }
    if (T > 0.05) { const q = T - 0.05; if (W === 2) lordDrops(ctx, g[0], g[1], k, 9, q, sd, 0.9, 135); else lordStones(ctx, g[0], g[1], k, 7, q, sd, C[4], 0.95); for (let i = 0; i < 3; i++) lordStuff(ctx, W, g[0] + (i - 1) * 15 * k * (0.5 + q * 2.4), g[1] + 3, k, i + 7, q / 0.3, sd); }
  }
  const G_LW = () => G.ART && G.ART.lordWeapon;
  const LRP = { spear_reap: [0, 220, 1.745, '#8A6A4C'], fork_reap: [1, 220, 1.745, '#5A4E72'], tide_reap: [2, 225, 1.745, ''], sky_sweep: [3, 230, 1.833, '#FFE36B'] };
  /** A low reap: the weapon goes round him a hand above the road, from his left to his right; a short trail behind its head, and what it throws up lies where it has passed. */
  function lordReap(ctx, att, T, L, sd, still) {
    const C = LRP[att], W = C[0], R1 = C[1], S = C[2], sw = 0.21, q = clamp01(T / sw), run = 1 - Math.pow(1 - q, 1.5), b = -S + 2 * S * run, tear = clamp01((T - 0.16) / 0.25), R = R1 - 16;
    lordFan(ctx, 30, R1, S, clamp01(T / 0.05), tear, true, sd);
    const M = 10, at = (i) => { const f = (i + 0.5) / M; return sw * (1 - Math.pow(1 - f, 1 / 1.5)); };
    const bits = (front) => { for (let i = 0; i < M; i++) { const c = -S + 2 * S * (i + 0.5) / M; if ((Math.cos(c) > 0.35) !== front) continue; const u = (T - at(i)) / 0.26, g = gp(Math.cos(c) * (R - 6 + 22 * clamp01(u)), Math.sin(c) * (R - 6 + 22 * clamp01(u))); lordStuff(ctx, W, g[0], g[1], Math.min(1.8, g[2]) * (W === 1 ? 1.25 : 1), i, u, sd); } };
    bits(false);
    // the trail: a crescent that is as thick as the blade at its head and a hair at its end, gone a moment after the head has stopped
    const tl = Math.max(-S, b - 1.25 * (0.35 + 0.65 * Math.sin(PI * clamp01(q * 0.85 + 0.12)))), t0 = lerp(tl, b, clamp01((T - sw) / 0.1));
    if (b - t0 > 0.05) {
      const n = 12, cres = (w, off) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const c = lerp(t0, b, i / n); LQ(ctx, Math.cos(c) * (R + 9 - off), Math.sin(c) * (R + 9 - off), !i, 7); } for (let i = n; i >= 0; i--) { const c = lerp(t0, b, i / n), r = R + 9 - off - w * Math.pow(i / n, 1.4); LQ(ctx, Math.cos(c) * r, Math.sin(c) * r, 0, 7); } ctx.closePath(); };
      cres(26, 0); ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = lowCol(); ctx.fill(); cres(11, 1.5); ctx.fillStyle = '#FFFFFF'; ctx.fill();
    }
    if (W === 3 && T < 0.27) { const j = still ? 0 : Math.floor(T * 30); for (let i = 0; i < 3; i++) { const c = b - 0.2 - i * 0.42; if (c < -S) break; const g = gp(Math.cos(c) * (R - 24), Math.sin(c) * (R - 24)), h = gp(Math.cos(c - 0.2) * (R1 + 6), Math.sin(c - 0.2) * (R1 + 6)); w4Bolt(ctx, g[0], g[1] - 20, h[0], h[1], 4.6, i * 5 + j * 7); } }
    if (W === 0) for (let i = 1; i < 4; i++) { const c = -S + 2 * S * i / 4, t = T - sw * (1 - Math.pow(1 - i / 4, 1 / 1.5)), g = gp(Math.cos(c) * R, Math.sin(c) * R); lordStones(ctx, g[0], g[1], Math.min(1.5, g[2]), 4, t, sd + i, C[3], 1.1); }
    if (W === 2) for (let i = 0; i < 4; i++) { const c = -S + 2 * S * (i + 0.5) / 4, t = T - sw * (1 - Math.pow(1 - (i + 0.5) / 4, 1 / 1.5)), g = gp(Math.cos(c) * R, Math.sin(c) * R); lordDrops(ctx, g[0], g[1] - 6, Math.min(1.6, g[2]), 5, t, sd + i, 1, 120); }
    const G = G_LW(); if (L && G) { const bk = lEase(clamp01((T - sw - 0.02) / 0.15)), g = gp(Math.cos(b) * (R - 2), Math.sin(b) * (R - 2)), k = clamp(0.95 * g[2], 0.8, 1.7); G(ctx, L, L.hx, L.hy, lerp(g[0], L.tx, bk), lerp(g[1] - 8 * g[2], L.ty, bk), lerp(k, 1.3, bk)); }
    bits(true);
  }
  /** The shield wall: five shields in a line come out of him over the road, stop with a jolt, and fall back into the dust. */
  function lordWall(ctx, att, T, L, sd, still) {
    const out = clamp01(T / 0.11), f = 1 - (1 - out) * (1 - out), tear = clamp01((T - 0.16) / 0.25), R = lerp(58, 163, f), dn = clamp01((T - 0.25) / 0.15);
    lordFan(ctx, 30, 180, 0.96, clamp01(T / 0.05), tear, false, sd);
    for (let i = 0; i < 5; i++) { const b = (i - 2) * 0.4, u = (T - 0.02 - 0.012 * i) / 0.27, g = gp(Math.cos(b) * R * 0.72, Math.sin(b) * R * 0.86); lordStuff(ctx, 0, g[0], g[1], Math.min(1.7, g[2]), i, u, sd); }   // the dust they push up behind them
    for (const i of [0, 4, 1, 3, 2]) {   // the outer ones stand further back
      const b = (i - 2) * 0.4, g = gp(Math.cos(b) * R, Math.sin(b) * R), jo = T > 0.11 && !still ? Math.abs(Math.sin((T - 0.11) * 42)) * 5 * Math.max(0, 1 - (T - 0.11) / 0.12) : 0, r = 21 * Math.min(1.75, g[2]), d = clamp01(dn * 1.35 - 0.09 * Math.abs(i - 2)); if (d >= 1) continue;
      const sp = sprAt('w_boarshield', pxNow() * r / 20, 0), kx = r / 20 * (1 - 0.12 * d), ky = r / 20 * (1 - 0.86 * d * d); ctx.save(); ctx.translate(g[0], g[1] - r * 0.94 * (1 - 0.9 * d) - jo); ctx.rotate((i - 2) * 0.07 + (i & 1 ? -1 : 1) * 0.25 * d); ctx.scale(kx, ky); ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore();
    }
    if (T > 0.1) { const q = T - 0.1; for (let i = 0; i < 4; i++) { const b = (i - 1.5) * 0.4, g = gp(Math.cos(b) * (R + 4), Math.sin(b) * (R + 4)), k = Math.min(1.7, g[2]); if (q < 0.16) p3Spark(ctx, g[0], g[1] - 22 * k, 9 * k * (1 - q / 0.16), i & 1 ? '#FFFFFF' : P3.GOLD); lordStuff(ctx, 0, g[0], g[1] + 3, k, i + 3, q / 0.29, sd); } lordStones(ctx, 0, gp(R, 0)[1], 1.5, 6, q, sd, '#8A6A4C', 1.25); }
  }
  /** The bolt lance: a thin branching stroke that changes its shape three times and is gone, then the burnt line it leaves in the road, which cools and closes. */
  function lordBoltLance(ctx, att, T, L, sd, still) {
    const D = 262, g = gp(D, 0), k = Math.min(1.8, g[2]), j = still ? 0 : Math.floor(T / 0.045);
    lordLane(ctx, 10, 340, 28, T, sd, '#FFE36B', still, 1);
    lordRip(ctx, 40, lerp(60, 335, eOut(clamp01(T / 0.05))), 0, 5, clamp01((T - 0.2) / 0.22), T < 0.2 ? '#FFE36B' : '#FF9A3C', sd + 9);
    for (let i = 0; i < 6; i++) { const u = (T - 0.02 - 0.006 * i) / 0.27, z = i & 1 ? 1 : -1, q = gp(74 + 34 * i, z * (12 + 14 * clamp01(u))); lordStuff(ctx, 3, q[0], q[1], Math.min(1.7, q[2]), i, u, sd); }
    if (T < (still ? 0.2 : 0.16)) { const x0 = L ? L.tx : -8, y0 = L ? L.ty : -64; w4Bolt(ctx, x0, y0, g[0], g[1], [15, 11, 13, 7][Math.min(3, j)], sd + j * 11); const m = gp(120, 0); if (T > 0.03) w4Bolt(ctx, m[0], m[1] - 6, gp(210, 24)[0], gp(210, 24)[1], 5, sd + j * 5 + 3); }
    if (T > 0.03) { lordStones(ctx, g[0], g[1], k, 8, T - 0.03, sd, T < 0.18 ? '#FFE36B' : '#8A84A8', 1.05); for (let i = 0; i < 3; i++) lordStuff(ctx, 3, g[0] + (i - 1) * 16 * k * (0.5 + 2 * T), g[1] + 2, k * 1.2, i + 8, (T - 0.03) / 0.3, sd); }
  }
  const LORDB = { spear_thrust: lordThrust, fork_lunge: lordThrust, tide_lunge: lordThrust, spear_reap: lordReap, fork_reap: lordReap, tide_reap: lordReap, sky_sweep: lordReap, shield_wall: lordWall, bolt_lance: lordBoltLance };

  // ---- WORLDS C.1-C.3: the blows of Hades, Poseidon and Zeus. Low blows keep the blue of their warnings.
  // a stroke of lightning between two points (ANIM REPAIR: a body that is broad at its root and a point at its end, with thin branches, not a zigzag of one width). w = width, sd = shape
  function w4Bolt(ctx, x0, y0, x1, y1, w, sd, col) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 3) return; const n = L > 90 ? 7 : 5, q = zigP(x0, y0, x1, y1, sd, L * (L > 90 ? 0.085 : 0.12), n);
    ctx.beginPath(); boltBody(ctx, q, w * 0.95, 0.3);
    if (L > 60) for (let i = 0; i < 2; i++) { const o = q[2 + i * 2], d = (sd + i) & 1 ? 1 : -1, l = L * (0.24 - 0.07 * i), dx = (x1 - x0) / L, dy = (y1 - y0) / L; boltBody(ctx, zigP(o[0], o[1], o[0] + (dx * 0.75 - dy * d * 0.65) * l, o[1] + (dy * 0.75 + dx * d * 0.65) * l, sd + i + 5, l * 0.16, 3), w * 0.5, 0.1); }
    ctx.strokeStyle = INK; ctx.lineWidth = Math.min(3, 1.4 + w * 0.14); ctx.stroke(); ctx.fillStyle = col || '#FFD23C'; ctx.fill(); ctx.beginPath(); boltBody(ctx, q, w * 0.42, 0.3); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  }
  // a shade of the soul tide, r = the size of its head, (x, y) its middle (ANIM REPAIR: three figures of four drawings each that reach out, wail or creep, instead of one hood copied). j: which one and its beat
  function w4Soul(ctx, x, y, r, j, col, lean) {
    // memory: 12 pictures instead of 24 (each of the three dead has his own colour), in two sizes instead of five (they held 3.6 M pixels in Hades's last third)
    const teal = col === '#8FE8D8' || col === 'teal', n = teal ? 1 : (j & 1) * 2, k = r / 9, px = pxNow() * k, sp = sprAt(teal ? 'w_shade_t' : 'w_shade_v', px > 2.2 ? clamp(px, 4.5, 6) : px, n * 4 + (Math.floor(NOW * 11 + j * 1.7) & 3)); if (!sp || !sp.c) return;
    ctx.save(); ctx.translate(x, y); if (lean) ctx.rotate(lean); ctx.scale((j & 4 ? -1 : 1) * k, k); ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h); ctx.restore();
  }
  function E_shade(g, P, f) {
    const n = f >> 2, a = (f & 3) / 4 * TAU, w = (i, m) => Math.sin(a - i * 0.9) * m, sh = (path, col) => { g.beginPath(); path(); g.strokeStyle = '#150A2C'; g.lineWidth = 3.4; g.lineJoin = 'round'; g.stroke(); g.fillStyle = col; g.fill(); };
    const arm = (x0, y0, x1, y1, x2, y2, d) => { g.moveTo(x0 - 1.6, y0 + 3); g.quadraticCurveTo(x1 - 1, y1 + 3, x2 - d * 1, y2 + 2.2); for (let i = 0; i < 3; i++) { const b = -0.9 + i * 0.9; g.lineTo(x2 + d * (4.6 * Math.cos(b)), y2 + 4.6 * Math.sin(b)); g.lineTo(x2 + d * 1.4 * Math.cos(b + 0.45), y2 + 1.6 * Math.sin(b + 0.45)); } g.quadraticCurveTo(x1 + 1, y1 - 3, x0 + 1, y0 - 3); g.closePath(); };
    const tail = (hx, hy, W, L, lean) => { g.moveTo(hx - 9, hy); g.bezierCurveTo(hx - 10, hy - 13, hx + 10, hy - 13, hx + 9, hy); g.bezierCurveTo(hx + W, hy + 10, hx + W * 0.8 + lean, hy + 18, hx + 6 + lean + w(1, 3), hy + L * 0.86); g.lineTo(hx + 3 + lean * 0.8 + w(2, 1.6), hy + L * 0.66); g.lineTo(hx + 1 + lean + w(2, 4), hy + L); g.lineTo(hx - 3 + lean * 0.7 + w(1, 1.4), hy + L * 0.68); g.lineTo(hx - 8 + lean + w(3, 3), hy + L * 0.82); g.bezierCurveTo(hx - W * 0.9 + lean * 0.5, hy + 16, hx - W, hy + 10, hx - 9, hy); g.closePath(); };
    const face = (x, y, q, open) => { g.fillStyle = '#150A2C'; g.beginPath(); pE(g, x - 3.4, y, 1.9, 2.9, q); pE(g, x + 3.4, y, 1.9, 2.9, -q); pE(g, x, y + 6 + open * 0.4, 2.2, open, 0); g.fill(); };
    if (n === 0) { const u = w(0, 2.4); sh(() => arm(-7, 3, -15, 0, -18, -11 + u, -1), P.d); sh(() => arm(7, 3, 15, 1, 18, -9 - u, 1), P.d); sh(() => tail(0, -8, 11, 36, 0), P.m); face(0, -9, 0.25, 4.4 + w(1, 0.8)); }   // wails with both arms up
    else if (n === 1) { const u = w(0, 2.6); sh(() => arm(5, 2, 13, 3, 21, 5 + u, 1), P.d); sh(() => tail(2, -6, 10, 34, -9), P.m); sh(() => arm(-4, 4, 2, 10, 13 + u, 13, 1), P.m); face(4, -7, 0.1, 3); }   // leans forward and grabs
    else { const u = w(0, 1.4); sh(() => tail(-1, -2, 12, 30, 6), P.m); sh(() => arm(-6, 6, -7, 12, -2 + u, 12, 1), P.d); sh(() => arm(6, 6, 8, 13, 5 - u, 14, 1), P.d); face(0, -3, -0.35, 2.2); g.strokeStyle = P.d; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-6, -9); g.quadraticCurveTo(0, -13, 6, -9); g.stroke(); }   // creeps, hood low
    g.strokeStyle = P.l; g.lineCap = 'round'; g.lineWidth = 1.7; g.beginPath(); const hx = n === 1 ? 2 : n === 2 ? -1 : 0, hy = n === 0 ? -8 : n === 1 ? -6 : -2; g.arc(hx, hy, 7, 3.5, 4.5); g.stroke();
  }
  // a burst of water, r wide at its foot, h high (ANIM REPAIR: five strands that shoot up, each to its own height, and break into foam; not one pillar). cut 0..1: torn off the road, the rest of it still flying
  function w4Spout(ctx, x, y, r, h, sd, cut) {
    if (h < 3) return; cut = cut || 0; const T = NOW * 9 + sd * 1.7, S = [[-0.56, 0.62, -0.62], [0.58, 0.55, 0.66], [-0.24, 0.86, -0.3], [0.28, 0.76, 0.3], [0, 1, 0.04]], tip = [];
    ctx.beginPath();
    for (let i = 0; i < 5; i++) { const q = S[i], H = h * q[1] * (0.94 + 0.09 * Math.sin(T * 1.3 + i * 2)), lift = H * cut * (0.75 + 0.1 * i), x0 = x + q[0] * r * (1 + cut * 0.6), w = r * 0.38 * (1 - 0.55 * cut), tx = x + q[2] * r * 1.35 + Math.sin(T + i * 1.9) * r * 0.1, ty = y - H, yb = y + (i > 3 ? 4 : 1) - lift; tip.push(tx, ty); ctx.moveTo(x0 - w * (1 - cut), yb); ctx.bezierCurveTo(x0 - w * 0.62, y - lift - (H - lift) * 0.35, tx - w * 0.62, ty + (H - lift) * 0.3, tx, ty); ctx.bezierCurveTo(tx + w * 0.4, ty + (H - lift) * 0.26, x0 + w * 0.7, y - lift - (H - lift) * 0.32, x0 + w * (1 - cut), yb); ctx.quadraticCurveTo(x0, yb + 4, x0 - w * (1 - cut), yb); ctx.closePath(); }
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#2F9AC8'; ctx.fill();
    ctx.beginPath(); for (const i of [2, 3, 4]) { const q = S[i], H = h * q[1], x0 = x + q[0] * r - r * 0.12, w = r * 0.13 * (1 - cut * 0.7), tx = tip[i * 2], ty = tip[i * 2 + 1] + H * 0.08, yb = y - H * (0.08 + cut * 0.8); if (yb - ty < 4) continue; ctx.moveTo(x0 - w, yb); ctx.quadraticCurveTo(x0 - w * 0.8, (yb + ty) / 2, tx, ty); ctx.quadraticCurveTo(x0 + w, (yb + ty) / 2, x0 + w, yb); ctx.closePath(); } ctx.fillStyle = '#A9EEF8'; ctx.fill();
    const f = T * 1.3; for (const i of [4, 2, 3]) puffAt(ctx, 'ice', tip[i * 2], tip[i * 2 + 1] - r * 0.04, r * (0.3 + 0.08 * Math.sin(T + i)), f + i * 3, 0); if (cut < 0.6) for (let i = 0; i < 3; i++) puffAt(ctx, 'ice', x + (i - 1) * r * 0.86, y + 2 + (i === 1 ? 3 : 0), r * 0.3 * (1 - cut), f + i * 5, 0);
  }
  function w4Drops(ctx, x, y, n, u, R, H, cols, sd) {
    ctx.strokeStyle = INK; ctx.lineWidth = 1.6;
    for (let i = 0; i < n; i++) { const b = i / (n - 1) * 2 - 1, r = 4.6 * (1 - u * 0.6) * (0.7 + 0.6 * rnd(sd, i)); if (r < 0.5) continue; ctx.beginPath(); pC(ctx, x + b * R * eOut(u), y - Math.sin(Math.min(1, u * 1.15) * PI) * H * (0.5 + 0.6 * rnd(sd + 1, i)), r); ctx.stroke(); ctx.fillStyle = cols[i % cols.length]; ctx.fill(); }
  }
  function w4Arc(ctx, R, cols, e, u, sparkCol, spread) {   // a low reap from his left to his right, a hand above the road
    const S = spread || 1.75, b1 = -S + 2 * S * eOut(clamp01(u * 2)), b0 = Math.max(-S, b1 - 2.7 * (1 - clamp01(u * 1.3 - 0.3)));
    if (b1 > b0) for (const q of cols) { ctx.beginPath(); for (let i = 0; i <= 20; i++) { const b = lerp(b0, b1, i / 20), g = gp(Math.cos(b) * (R + q[2]), Math.sin(b) * (R + q[2])); ctx.lineTo(g[0], g[1] - 7); } ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.stroke(); }
    const g = gp(Math.cos(b1) * R, Math.sin(b1) * R); p3Spark(ctx, g[0], g[1] - 7, 15, sparkCol); return b1;
  }
  function w4Cracks(ctx, e, u, glow, slab, sd) {
    const o = gp(70, 0);
    for (let i = 0; i < 9; i++) { const b = i * TAU / 9 + 0.2, L = (74 + 60 * rnd(sd, i)) * e, c = Math.cos(b), n = Math.sin(b), m = gp(70 + c * L * 0.55, n * L * 0.55 + (i & 1 ? 9 : -9)), g = gp(70 + c * L, n * L), w = 5 * m[2]; ctx.beginPath(); ctx.moveTo(o[0] - n * w, o[1] - w * 0.4); ctx.lineTo(m[0] + w * 0.7, m[1]); ctx.lineTo(g[0], g[1]); ctx.lineTo(m[0] - w * 0.7, m[1] + w * 0.5); ctx.lineTo(o[0] + n * w, o[1] + w * 0.4); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = glow; ctx.lineWidth = 1.6; ctx.stroke(); }
    if (slab) for (let i = 1; i < 7; i += 2) { const b = i * TAU / 7, g = gp(70 + Math.cos(b) * 95 * e, Math.sin(b) * 95 * e), up = 60 * Math.sin(Math.min(1, u * 1.5) * PI) * (0.5 + 0.6 * rnd(9, i)); ctx.save(); ctx.translate(g[0], g[1] - up); ctx.rotate(i + u * 5); ctx.beginPath(); pP(ctx, [-7, -4, 3, -7, 8, 1, 1, 7, -6, 5]); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = slab; ctx.fill(); ctx.restore(); }
  }
  function w4Rings(ctx, u, cols, y, R1, R0) { for (let i = 0; i < 3; i++) { const v = clamp01(u * 1.5 - i * 0.22); if (v <= 0 || v >= 1) continue; const R = (R0 || 30) + (R1 || 150) * eOut(v); shoutArcs(ctx, 0, y, R, R * 0.62, 11 * (1 - v) + 3, cols[i % cols.length], Math.min(1, (1 - v) * 1.1), i * 0.45 + v * 0.25); } }
  function w4Flame(ctx, x, y, w, h, cols, j) {
    if (h < 4) return;
    for (let p = 0; p < 3; p++) { const k = [1, 0.7, 0.38][p], lean = Math.sin(NOW * 9 + j * 1.7) * w * 0.3; ctx.beginPath(); ctx.moveTo(x - w * k * 0.5, y); ctx.quadraticCurveTo(x - w * k * 0.6, y - h * k * 0.5, x + lean * k, y - h * k); ctx.quadraticCurveTo(x + w * k * 0.62, y - h * k * 0.42, x + w * k * 0.5, y); ctx.closePath(); if (!p) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); } ctx.fillStyle = cols[p]; ctx.fill(); }
  }
  const SOULF = ['#1FA878', '#5CF2A0', '#EFFFF0'];
  function worldStrike(ctx, att, u, e, s) {
    const still = !!s.reduced;
    if (att === 'fork_lunge') { /* the lunges, the reaps and the bolt lance: LORDB */
    } else if (att === 'cerberus_bites') { const g = gp(18, -34); for (const z of [-1, 0, 1]) lpuff(ctx, 'dust', g[0] + z * 22 * (0.6 + u), g[1] - 4, 11, z + 1, u);
    } else if (att === 'soul_tide' || att === 'breaker' || att === 'ground_current' || att === 'flood_road') {
      const h = Math.sin(clamp01(u * 1.15) * PI), T = u * 0.42;
      if (att === 'breaker' || att === 'flood_road') { for (const z of [-1, 1, 0]) { const g = gp(z ? 48 : 58, z * 58), v = clamp01(u * 1.2 - (z ? 0.08 : 0)); w4Spout(ctx, g[0], g[1], 17, (att === 'breaker' ? 50 : 74) * eOut(clamp01(v * 3.4)) * (1 - 0.35 * v), z + 2, clamp01((v - 0.5) / 0.5)); lordDrops(ctx, g[0], g[1] - 26, 1, 5, T - 0.08, z + 4, 0.9, 105); } }
      else if (att === 'soul_tide') { w4Cracks(ctx, e * 0.8, u, '#8A5AE0', null, 4); for (const z of [-1, 1, 0]) { const v = clamp01(u * 1.25 - (z ? 0.1 : 0)), g = gp(34 + 50 * v, z * (30 + 34 * v)); if (v <= 0 || v >= 1) continue; w4Soul(ctx, g[0], g[1] - 6 - 34 * Math.sin(PI * Math.min(1, v * 0.8)), 13 * Math.min(1, v * 5) * (1 - 0.7 * clamp01((v - 0.7) / 0.3)), z + 1, z ? '' : 'teal', z * 0.16); lpuff(ctx, 'smoke', g[0], g[1], 12, z + 2, v); } }
      else { w4Cracks(ctx, e, u, '#FFE36B', null, 12); if (T < 0.17) for (const z of [-1, 1]) { const g = gp(70, z * 30), q = gp(140 * e + 20, z * 92); w4Bolt(ctx, g[0], g[1] - 4, q[0], q[1] - 4, 7 * (1 - u), (still ? 0 : Math.floor(T / 0.045) * 3) + z + 1); } lordStones(ctx, 0, gp(70, 0)[1], 1.3, 7, T - 0.01, 5, '#8A84A8', 1.2); }
      if (att === 'flood_road') { const D = 420 * eOut(u), a = gp(Math.min(360, D), -96), b = gp(Math.min(360, D), 96), m = Math.min(1.9, a[2]) * (1 - 0.7 * clamp01(u * 2 - 1)); for (let i = 0; i <= 7; i++) puffAt(ctx, 'ice', lerp(a[0], b[0], i / 7), a[1] + Math.sin(i * 2 + NOW * 8) * 3, 8 * m * (0.8 + 0.4 * rnd(3, i)), NOW * 11 + i * 3, 0); }
      void h;
    } else if (att === 'grave_quake' || att === 'open_graves') {
      w4Cracks(ctx, e, u, '#5CF2A0', '#5E5870', 5);
      const h = Math.sin(clamp01(u * 1.2) * PI);
      if (att === 'grave_quake') for (let i = 0; i < 5; i++) { const b = i * TAU / 5 + 0.5, g = gp(70 + Math.cos(b) * 62, Math.sin(b) * 74); w4Flame(ctx, g[0], g[1], 20, 52 * h, SOULF, i); }
      else for (const sd of [-1, 1]) for (let i = 5; i >= 0; i--) { const d = -150 + i * 72, v = clamp01(u * 2.6 - Math.abs(i - 2) * 0.16), g = gp(d, sd * 112); w4Flame(ctx, g[0], g[1], 24 * g[2], 74 * g[2] * Math.sin(v * PI * 0.8), SOULF, i + sd); }
    } else if (att === 'earth_shaker') {
      w4Cracks(ctx, e, u, '#8CF5E4', '#6A7A80', 8); const h = Math.sin(clamp01(u * 1.2) * PI);
      for (let i = 0; i < 5; i++) { const b = i * TAU / 5 + 0.3, g = gp(70 + Math.cos(b) * 64, Math.sin(b) * 78); w4Spout(ctx, g[0], g[1], 11, 58 * h * (0.7 + 0.4 * rnd(4, i)), i); }
    } else if (att === 'thunderclap') {
      w4Cracks(ctx, e, u, '#FFE36B', '#8A84A8', 6); const R = 30 + 120 * e, g = gp(70, 0); inkedRing(ctx, 0, g[1] - 6, R, R * 0.4, 9 * (1 - u) + 2, '#FFFFFF', 1 - u * 0.6);
      const j = still ? 0 : Math.floor(u * 12); for (let i = 0; i < 6; i++) { const b = i * TAU / 6, c = Math.cos(b), n = Math.sin(b); w4Bolt(ctx, n * R * 0.45, g[1] - 10 + c * R * 0.18, n * R * 1.12, g[1] - 8 + c * R * 0.46, 4 * (1 - u * 0.5), i * 3 + j); }
    } else if (att === 'dead_wail') {
      w4Rings(ctx, u, ['#8A5AE0', '#7CFFE0'], -84);
      for (let i = 0; i < 6; i++) { const b = i * TAU / 6 + 0.4, R = 50 + 110 * eOut(u); w4Soul(ctx, Math.cos(b) * R, -74 + Math.sin(b) * R * 0.6, 11 + 4 * rnd(3, i), i, i & 1 ? '#A98AF0' : '#8FE8D8'); }
    } else if (att === 'deep_call' || att === 'raise_tide') {
      w4Rings(ctx, u, ['#2F9AC8', '#FFFFFF'], att === 'deep_call' ? -84 : -128, att === 'deep_call' ? 150 : 70, att === 'deep_call' ? 30 : 62);
      const h = Math.sin(clamp01(u * 1.15) * PI);
      if (att === 'raise_tide') for (const sd of [-1, 1]) for (let i = 2; i >= 0; i--) { const g = gp(-60 + i * 85, sd * (138 + i * 6)); w4Spout(ctx, g[0], g[1], 24 * g[2], 150 * h * (1 - i * 0.16) * g[2], i + sd); }
      else w4Drops(ctx, 0, -60, 12, u, 150, 70, ['#FFFFFF', '#8CF5E4', '#2F9AC8'], 5);
    } else if (att === 'falling_bolts' || att === 'gather_storm' || att === 'storm_lanes' || att === 'call_storm' || att === 'kings_wrath' || att === 'call_eagle') {
      const j = still ? 0 : Math.floor(u * 10);
      if (att === 'gather_storm' || att === 'kings_wrath') w4Rings(ctx, u, ['#FFE36B', '#FFFFFF'], -84, att === 'kings_wrath' ? 180 : 150);
      if (att === 'call_eagle') { w4Rings(ctx, u, ['#FFFFFF', '#FFC83D'], -112, 70, 62); for (let i = 0; i < 6; i++) { const q = clamp01(u * 1.2 - i * 0.05), x = (i - 2.5) * 34 + Math.sin(q * 9 + i) * 10, y = -190 + q * 180; ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(q * 9 + i) * 0.7); ctx.beginPath(); ctx.moveTo(0, -9); ctx.quadraticCurveTo(6, 0, 0, 10); ctx.quadraticCurveTo(-6, 0, 0, -9); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = i & 1 ? '#6A4A2E' : '#F4EFE2'; ctx.fill(); ctx.restore(); } }
      else if (att === 'gather_storm') for (let i = 0; i < 5; i++) { const b = i * TAU / 5 + 0.3, R = 90 + 80 * eOut(u), x = Math.cos(b) * R, y = -20 + Math.sin(b) * R * 0.34; if (u < 0.75) w4Bolt(ctx, x + 14, y - 190, x, y, 6 * (1 - u), i + j * 5); }
      else if (att === 'kings_wrath') { for (let i = 0; i < 7; i++) { const b = -PI / 2 + (i - 3) * 0.44, R = 60 + 90 * eOut(clamp01(u * 1.6)); w4Bolt(ctx, Math.cos(b) * 34, -112 + Math.sin(b) * 34, Math.cos(b) * R, -112 + Math.sin(b) * R, 6 * (1 - u * 0.6), i + j * 7); } }
      else if (u < 0.8 && att !== 'storm_lanes') {   // the sky answers the raised bolt; falling_bolts lands at the runner, so here only the bolt in his hand crackles
        const f = att === 'falling_bolts', hx = f ? -26 : att === 'storm_lanes' ? -92 : -38, hy = f ? 14 : att === 'storm_lanes' ? -180 : -226, w = 1 - u * 0.6;
        if (f) for (const sd of [-1, 0, 1]) w4Bolt(ctx, hx + sd * 8, hy - 4, hx + sd * 56, hy + 8 - Math.abs(sd) * 26, 4 * w, sd + 2 + j);
        else { w4Bolt(ctx, hx + 46, hy - 240, hx, hy, 9 * w, 2 + j); if (att === 'call_storm') w4Bolt(ctx, hx - 70, hy - 220, hx, hy, 6 * w, 9 + j); }
        p3Spark(ctx, hx, hy, 24 * (1 - u), '#FFFFFF');
      }
    } else if (att === 'don_helm' || att === 'helm_veil') {
      w4Rings(ctx, u, ['#4A2E8A', '#7CFFE0'], -118, att === 'don_helm' ? 90 : 34, 52);
      for (let i = 0; i < 8; i++) { const b = i * TAU / 8 + u, R = (att === 'don_helm' ? 74 : 60) * (1 - u) + 14; ctx.globalAlpha *= 1; ctx.fillStyle = i & 1 ? '#3A2A62' : '#7B5AC8'; ctx.beginPath(); pC(ctx, Math.cos(b) * R, -110 + Math.sin(b) * R * 0.7, 11 * (1 - u * 0.7)); ctx.fill(); }
    }
  }
  const LSQ = [0, 0, 1], LANE = Object.create(null), LOOK = Object.create(null);   // RIVALS (X1): the lane pictures and the ground pictures of the worlds' own rivals (js/art_rivals_*.js)
  // C.1: one lane of a whole-lane wave, standing on the road at (0, 0), s.w wide, seen by the runner it comes at. A strike lies along the
  // whole lane instead: s.q holds its road rectangle (near-left, far-left, far-right, near-right in local units).
  function drawLaneWave(ctx, att, u, s) {
    if (!inited) initFx(); s = s || EMPTY; NOW = num(s.now, clock());
    if (LANE[att]) { ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; try { LANE[att](ctx, att, u, s); } finally { ctx.restore(); } return; }   // RIVALS (X1)
    const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null, half = num(s.w, 66) / 2 * num(f && f.latMul, 1.15), q = s.q, T = num(s.t, NOW), j = num(s.lane, 0), z = LENS.k > 0 ? LENS.z : 330, still = !!s.reduced;
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (att === 'soul_tide') {   // five different dead of different sizes, each with its own gait; they climb out of the road, reach for him, and rush by
      const up = eOut(clamp01(T / 0.16)), g = clamp01((330 - z) / 90); ctx.fillStyle = 'rgba(74,46,138,0.5)'; ctx.beginPath(); { const a = []; for (let i = 0; i < 10; i++) { const b = i / 10 * TAU, m = 0.9 + 0.13 * Math.sin(T * 6 + i * 2.6 + j); a.push(Math.cos(b) * half * m, Math.sin(b) * half * 0.27 * m); } softP(a)(ctx); } ctx.fill();
      for (let i = 0; i < 5; i++) { const o = [[-0.55, 0, 12.5, 0], [0.56, -2, 11, 1], [0.04, -5, 15, 0], [-0.42, 7, 9.5, 2], [0.36, 8, 10.5, 1]][i], b = T * (5.2 + i * 0.7) + i * 2.1 + j, hop = Math.abs(Math.sin(b)) * 7, r = o[2] * up * (1 + 0.1 * g); w4Soul(ctx, o[0] * half + Math.sin(b * 0.7) * 3, o[1] - r * 1.9 - hop, r, o[3] + 3 * ((i + j) & 1) + (i & 1 ? 3 : 0), i === 2 ? 'teal' : '', Math.sin(b) * 0.09 + (o[0] > 0 ? -0.05 : 0.05) * g); }
      for (let i = 0; i < 2; i++) { const v = (T * 2.2 + i * 0.5) % 1; puffLive(ctx, (i ? 0.62 : -0.6) * half, 3 - 7 * v, 7, i + j, v, 'smoke', pxNow()); }
    } else if (att === 'breaker') {   // low: it comes up to the knee, so the jump over it reads. It swells up, its crest leans over, falls at the hero's feet and runs out as foam
      const rise = eOut(clamp01(T / 0.18)), c = clamp01((430 - z) / 150), v = clamp01((252 - z) / 70), H = 36 * (0.45 + 0.55 * rise) * (1 - 0.66 * lEase(v)), w = burstInk(), n = 6;
      const J = j * n, bw = half * 1.07, top = (i) => -H * (0.93 + 0.1 * Math.sin(T * 9 + (i + J) * 1.3) + 0.06 * Math.sin(T * 14 - (i + J) * 2.3)), X = (i) => lerp(-bw, bw, i / n), lip = (i) => top(i) + H * (0.13 + 0.4 * c * c) + 3.4 * Math.sin(T * 12 + (i + J) * 2.1) * (0.4 + c), line = (Y, rev) => { for (let i = 0; i < n; i++) { const a = rev ? n - i : i, b = rev ? a - 1 : a + 1; ctx.quadraticCurveTo(X(a), Y(a), (X(a) + X(b)) / 2, (Y(a) + Y(b)) / 2); } ctx.lineTo(X(rev ? 0 : n), Y(rev ? 0 : n)); };
      ctx.beginPath(); ctx.moveTo(-bw, top(0)); line(top); ctx.strokeStyle = INK; ctx.lineWidth = w * 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-bw, 5); ctx.lineTo(-bw, top(0)); line(top); ctx.lineTo(bw, 5); ctx.closePath(); ctx.fillStyle = '#1F78BE'; ctx.fill();
      ctx.beginPath(); ctx.moveTo(-bw, 5); const mid = (i) => -H * (0.3 + 0.1 * Math.sin(T * 7 + (i + J) * 1.6)); ctx.lineTo(-bw, mid(0)); line(mid); ctx.lineTo(bw, 5); ctx.closePath(); ctx.fillStyle = '#3BA7E0'; ctx.fill();
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const u1 = (T * 2 + i * 0.29 + j * 0.13) % 1, x = -half * 0.85 + half * 1.7 * (i + 0.5) / 4, y = -H * 0.8 * u1, l = H * 0.42 * Math.sin(u1 * PI); if (l < 1) continue; ctx.moveTo(x, y + l * 0.5); ctx.quadraticCurveTo(x + 3.4, y, x + 1.6, y - l * 0.5); ctx.quadraticCurveTo(x - 1.6, y, x, y + l * 0.5); } ctx.fillStyle = '#D8F6FF'; ctx.fill();   // the water climbs its face
      ctx.beginPath(); ctx.moveTo(-bw, top(0)); line(top); ctx.lineTo(bw, lip(n) + 5); line((i) => lip(i) + 5, true); ctx.closePath(); ctx.fillStyle = 'rgba(16,58,104,0.5)'; ctx.fill();   // the hollow under the crest
      ctx.beginPath(); ctx.moveTo(-bw, top(0)); line(top); ctx.lineTo(bw, lip(n)); line(lip, true); ctx.closePath(); ctx.fillStyle = '#9BE2F8'; ctx.fill();   // the crest that falls forward
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const m = i + 0.5 + 0.22 * Math.sin(T * 6 + i * 2.2 + J), a = top(m) + 2 + 4 * ((T * 3 + i * 0.37) % 1), b = lip(m) - 1; if (b - a < 3) continue; ctx.moveTo(X(m), a); ctx.quadraticCurveTo(X(m) + 2.6, (a + b) / 2, X(m) + 0.8 * Math.sin(T * 9 + i), b); } ctx.strokeStyle = '#E9FBFF'; ctx.lineWidth = w * 1.1; ctx.stroke(); ctx.beginPath(); for (let i = 0; i < 3; i++) { const m = i * 2 + 1.1 + 0.2 * Math.sin(T * 7 + i), a = top(m) + 5, b = lip(m) - 2; if (b - a < 4) continue; ctx.moveTo(X(m), a); ctx.quadraticCurveTo(X(m) - 2, (a + b) / 2, X(m) - 0.5, b); } ctx.strokeStyle = '#4FB4E4'; ctx.lineWidth = w * 1.3; ctx.stroke();   // it is water, not a wall: it runs over the crest
      for (let i = 0; i < 5; i++) puffAt(ctx, 'ice', lerp(-half, half, (i + 0.5) / 5), lip(i + 0.5) + 1 + Math.sin(T * 10 + i * 2) * 1.4, (5.2 + 3 * rnd(j + 3, i)) * (0.75 + 0.5 * c) * (1 + 0.35 * v), T * 12 + i * 3, 0);
      for (let i = 0; i < 4; i++) puffAt(ctx, 'ice', lerp(-half, half, (i + 0.5) / 4) + 3 * Math.sin(T * 5 + i), 4 + 13 * v * (0.6 + 0.6 * rnd(j, i)), (4 + 2 * rnd(j + 5, i)) * (1 + 0.8 * v) * (1 - 0.5 * v * v), T * 10 + i * 5, 0);
      ctx.beginPath(); for (let i = 0; i < 5; i++) { const u1 = (T * 2.4 + i * 0.2 + j * 0.31) % 1, m = rnd(j + 11, i + 5 * (Math.floor(T * 2.4 + i * 0.2 + j * 0.31) % 7)), r = 2.1 * (1 - u1 * 0.6); dropP(ctx, (m * 2 - 1) * half * 0.95, -H * (0.95 + 0.9 * Math.sin(u1 * PI) * (0.5 + 0.5 * m)) + 24 * u1 * u1, r, 1.57 * (u1 * 2 - 1)); } inked(ctx, '#DDF4FF', w * 1.1);
    } else {
      // a strike lies along the whole lane: the road breaks up with light in its cracks, the stroke in three shapes and gone, then the scar it burnt into the road, which cools and closes
      const st = att === 'storm_lanes', t = u * 0.3, k = still ? 0 : Math.floor(t / 0.045), Q = q && q.length === 8 ? q : [-half, 20, -half * 0.5, -60, half * 0.5, -60, half, 20];
      const at = (g, l) => [lerp(lerp(Q[0], Q[2], g), lerp(Q[6], Q[4], g), l), lerp(Q[1], Q[3], g)], kz = (g) => Math.abs(at(g, 1)[0] - at(g, 0)[0]) / (2 * half), P = (g, l, mv) => { const p = at(g, l); if (mv) ctx.moveTo(p[0], p[1]); else ctx.lineTo(p[0], p[1]); };
      tornRoad(ctx, (a, b) => { const p = at(1 - a, b); LSQ[0] = p[0]; LSQ[1] = p[1]; LSQ[2] = kz(1 - a); return LSQ; }, 0, { T: t, LF: 0.3, nu: 7, nv: 4, op: 0.04, sd: j * 7 + 3, hot: st ? '#FFE36B' : '#5CC8FF', still, wd: 2 * half, hop: st ? 1 : 0.7, clods: 0 }); ctx.lineCap = 'round';
      for (const l of st ? [0.5] : [0.28, 0.74]) {
        const n = 9, shut = clamp01((t - 0.14) / 0.16), W = (i) => (st ? 0.05 : 0.036) * (0.5 + 0.8 * rnd(j + 5, i)) * (1 - shut) * (t < 0.14 ? 1.3 : 1), J = (i) => l + (rnd(j + 9 + (st ? 0 : k * 3), i + (l > 0.5 ? 20 : 0)) - 0.5) * (st ? 0.16 : 0.34), G1 = (i) => 1 - Math.pow(i / n, 1.6);
        if (shut < 1) { ctx.beginPath(); for (let i = 0; i <= n; i++) P(G1(i), J(i) - W(i), !i); for (let i = n; i >= 0; i--) P(G1(i), J(i) + W(i)); ctx.closePath(); ctx.strokeStyle = t < 0.14 ? INK : '#FF9A3C'; ctx.lineWidth = t < 0.14 ? 3.4 : 2.4; ctx.stroke(); ctx.fillStyle = t < 0.14 ? '#FFE36B' : '#24131F'; ctx.fill(); if (t < 0.14) { ctx.strokeStyle = '#FFFFFF'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i <= n; i++) P(G1(i), J(i), !i); ctx.stroke(); } }
      }
      const hit = st ? [[0.66, 0.4, 0], [0.2, 0.6, 1]] : [[0.72, 0.5, 0], [0.4, 0.3, 1], [0.16, 0.72, 2]];
      for (const h of hit) {
        const p = at(h[0], h[1]), m = clamp(kz(h[0]), 0.3, 1.5), t1 = t - 0.02 * h[2]; if (t1 <= 0) continue;
        if (st && t1 < (still ? 0.16 : 0.13)) w4Bolt(ctx, p[0] + (rnd(j + h[2], k + 3) - 0.5) * 70 * m, p[1] - 330 * m, p[0], p[1], [12, 8, 5][Math.min(2, still ? 0 : k)] * m, j * 5 + h[2] * 3 + k * 7);
        lordStones(ctx, p[0], p[1], m, 6, t1, j + h[2], '#8A84A8', 1.05); for (let i = 0; i < 3; i++) lpuff(ctx, i === 1 ? 'gold' : 'dust', p[0] + (i - 1) * 15 * m * (0.6 + 3 * t1), p[1] - 4 * m - 22 * m * t1, 8.5 * m, i + h[2], t1 / 0.27);
      }
    }
    ctx.restore();
  }
  const LW = { t: 0, w: 66, lane: 0, view: 'back', q: null, reduced: false }, LWQ = new Array(8), LWA = {}, LWB = {};
  function laneShot(kind) {
    return function (ctx, x, y, ang, s) {
      LW.w = num(s.width, 66); LW.lane = num(s.lane, 0); LW.now = s.now; LW.t = num(s.t, NOW); LW.q = null; LW.reduced = !!s.reduced;
      let u = num(s.maxLife, 0) > 0 ? clamp01(1 - num(s.life, 0) / s.maxLife) : clamp01(num(s.t, 0) / 0.3);
      if (s.strike && s.len > 0 && G.CAM && G.CAM.project) {
        const b = G.CAM.project(+s.x, +s.y, 0, LWA), k = Math.max(1e-4, b.k), bx = b.sx, by = b.sy, c = [[-30, -1], [s.len, -1], [s.len, 1], [-30, 1]];
        for (let i = 0; i < 4; i++) { const p = G.CAM.project(+s.x - s.len / 2 + c[i][0], +s.y + c[i][1] * LW.w / 2, 0, LWB); LWQ[i * 2] = (p.sx - bx) / k; LWQ[i * 2 + 1] = (p.sy - by) / k; }
        LW.q = LWQ;
      }
      ctx.save(); ctx.translate(x, y + (s.view ? 22 : 0)); drawLaneWave(ctx, kind, u, LW); ctx.restore();   // shots are drawn 22 above the road
    };
  }
  for (const k of ['soul_tide', 'breaker', 'storm_lanes', 'ground_current']) PJ[k] = laneShot(k);
  // the blows that land at the runner: the columns stand where they hit; everything else is drawn by drawLordStrike at the boss
  const NOFX = function () {};
  for (const k of ['spear_thrust', 'shield_wall', 'fork_lunge', 'fork_reap', 'grave_quake', 'dead_wail', 'helm_veil', 'don_helm', 'open_graves', 'tide_lunge', 'tide_reap', 'steed_charge', 'earth_shaker', 'deep_call', 'raise_tide', 'flood_road', 'bolt_lance', 'sky_sweep', 'eagle_dive', 'thunderclap', 'gather_storm', 'call_eagle', 'call_storm', 'kings_wrath']) FX[k] = NOFX;
  /** The round place on the road that hurts, under an effect that stands up (s.tilt: how flat the road lies there): wedges that tear apart, its true edge in short pieces. */
  function spotFilm(ctx, x, y, s, R, p, sd) {
    const rx = R * 1.15, ry = rx * num(s.tilt, 0.42), op = clamp01(p / 0.12), tear = clamp01((p - 0.38) / 0.62), ga = ctx.globalAlpha, N = 11, g = tear * tear * 0.45, P = (b, r, mv) => { const X = x + Math.cos(b) * rx * r, Y = y + Math.sin(b) * ry * r; if (mv) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); };
    ctx.beginPath(); for (let i = 0; i < N; i++) { const a = (i + g * (0.7 + 0.6 * rnd(sd, i))) / N * TAU, b = (i + 1 - g * (0.7 + 0.6 * rnd(sd + 1, i))) / N * TAU, st = clamp01(tear * 1.3 - 0.3 * rnd(sd + 2, i)); if (b <= a || st >= op) continue; P(a, st, 1); P(a, op); P((a + b) / 2, op); P(b, op); P(b, st); ctx.closePath(); }
    ctx.globalAlpha = ga * (0.42 - 0.16 * tear); ctx.fillStyle = '#E0286E'; ctx.fill();
    ctx.beginPath(); for (let i = 0; i < N; i += 2) { const a = (i + 0.2 + 0.3 * tear) / N * TAU, b = (i + 0.95 - 0.3 * tear) / N * TAU, w = 0.06 * (1 - tear); if (b <= a || w < 0.006) continue; P(a, op, 1); P((a + b) / 2, op); P(b, op); P((a + b) / 2, op - w); ctx.closePath(); } ctx.globalAlpha = ga * (1 - tear * tear); ctx.strokeStyle = INK; ctx.lineWidth = 1.3; ctx.stroke(); ctx.fillStyle = MAG; ctx.fill(); ctx.globalAlpha = ga;
  }
  /** The road bursts open from (x, y): short jagged rips to all sides, lying on it, that close again. */
  function spotCracks(ctx, x, y, s, R, g, shut, glow, sd) {
    if (shut >= 1) return; const tl = num(s.tilt, 0.42); ctx.beginPath();
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(sd, i) * 0.5, L = R * (0.55 + 0.45 * rnd(sd + 1, i)) * g, w = R * 0.05 * (1 - shut), b = a + (rnd(sd + 2, i) - 0.5) * 0.5, P = (r, q, k, mv) => { const X = x + (Math.cos(q) * r - Math.sin(q) * k) * 1.15, Y = y + (Math.sin(q) * r + Math.cos(q) * k) * tl * 1.15; if (mv) ctx.moveTo(X, Y); else ctx.lineTo(X, Y); }; P(R * 0.08, a, w, 1); P(L * 0.5, a, w * 0.8); P(L, b, 0); P(L * 0.5, a, -w * 0.8); P(R * 0.08, a, -w); ctx.closePath(); }
    ctx.strokeStyle = glow; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = '#24131F'; ctx.fill();
  }
  FX.geysers = function (ctx, x, y, s, p, sd) {   // the road cracks, the water shoots up in strands, tears off the road and comes down as drops into a puddle
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const T = p * num(s.life, 0.35), v = clamp01((p - 0.06) / 0.94);
    spotFilm(ctx, x, y, s, 78, p, sd); spotCracks(ctx, x, y, s, 66, eOut(clamp01(p / 0.12)), clamp01((p - 0.6) / 0.4), '#8CF5E4', sd & 31);
    if (v > 0) { const cut = clamp01((v - 0.45) / 0.5); if (v < 0.95) w4Spout(ctx, x, y + 5, 38, 158 * eOut3(clamp01(v / 0.3)) * (1 - 0.42 * cut), sd & 7, cut); lordDrops(ctx, x, y - 95, 1.5, 9, T - 0.1, sd & 15, 1.3, 95); lordDrops(ctx, x, y, 1.5, 7, T - 0.02, (sd & 15) + 3, 1.25, 150); for (let i = 0; i < 5; i++) lpuff(ctx, i & 1 ? 'sea' : 'ice', x + (i - 2) * 17 * (0.7 + 0.9 * v), y + 6 - Math.abs(i - 2) * 3, 13, i + (sd & 3), v * 0.98); }
  };
  FX.falling_bolts = function (ctx, x, y, s, p, sd) {   // out of the sky in three shapes, gone in an eighth of a second; the road glows and cools
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'; const T = p * num(s.life, 0.35), k = s.reduced ? 0 : Math.floor(T / 0.045);
    spotFilm(ctx, x, y, s, 74, p, sd); spotCracks(ctx, x, y, s, 70, eOut(clamp01(p / 0.1)), clamp01((p - 0.5) / 0.5), p < 0.5 ? '#FFE36B' : '#FF9A3C', sd & 31);
    if (T < (s.reduced ? 0.2 : 0.14)) w4Bolt(ctx, x + (rnd(sd, k) - 0.5) * 120, y - 430, x, y, [17, 11, 7][Math.min(2, k)], (sd & 7) + k * 5);
    lordStones(ctx, x, y, 1.6, 8, T - 0.01, sd & 15, T < 0.12 ? '#FFE36B' : '#8A84A8', 1.1); for (let i = 0; i < 5; i++) lpuff(ctx, i % 2 ? 'gold' : 'dust', x + (i - 2) * 17 * (0.5 + 1.3 * p), y - 3 - 12 * p + Math.abs(i - 2) * 2, 13, i + (sd & 3), clamp01(p * 1.02 - 0.02));
  };
  /** A bite (ANIM REPAIR: no set of teeth in the air: the beast's own jaws are drawn by whoever bites). Two thin strokes snap together, then splinters fly off and dust is knocked up. col: the light in the strokes. */
  function biteSnap(ctx, x, y, R, ang, p, sd, col) {
    const q = clamp01(p / 0.22), sh = clamp01((p - 0.16) / 0.2), ga = ctx.globalAlpha, c = Math.cos(ang), n = Math.sin(ang), at = (u, v) => [x + (c * u - n * v) * R, y + (n * u + c * v) * R];
    if (sh < 1) { ctx.beginPath(); for (const z of [-1, 1]) { const g = lerp(0.95, 0.06, eIn2(q)) * z, w = 0.17 * z * (1 - sh); for (let i = 0; i <= 8; i++) { const u = lerp(-0.95, 0.95, i / 8) * (1 - 0.5 * sh), k = at(u, g + z * 0.34 * u * u); if (i) ctx.lineTo(k[0], k[1]); else ctx.moveTo(k[0], k[1]); } for (let i = 8; i >= 0; i--) { const u = lerp(-0.95, 0.95, i / 8) * (1 - 0.5 * sh), k = at(u, g + z * 0.34 * u * u + w * Math.sin(i / 8 * PI)); ctx.lineTo(k[0], k[1]); } ctx.closePath(); } ctx.strokeStyle = INK; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    const v = clamp01((p - 0.2) / 0.5); if (v > 0 && v < 1) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = ang + (i < 3 ? 0 : PI) + ((i % 3) - 1) * 0.55 + (rnd(sd, i) - 0.5) * 0.3, r0 = R * (0.35 + 0.85 * eOut(v)), l = R * 0.5 * (1 - v) * (0.7 + 0.6 * rnd(sd + 1, i)), w = R * 0.06 * (1 - v * 0.5), C = Math.cos(a), S = Math.sin(a); ctx.moveTo(x + C * r0, y + S * r0); ctx.lineTo(x + C * (r0 + l * 0.6) - S * w, y + S * (r0 + l * 0.6) + C * w); ctx.lineTo(x + C * (r0 + l), y + S * (r0 + l)); ctx.lineTo(x + C * (r0 + l * 0.6) + S * w, y + S * (r0 + l * 0.6) - C * w); ctx.closePath(); } ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
    ctx.globalAlpha = ga;
  }
  FX.cerberus_bites = function (ctx, x, y, s, p, sd) {
    ctx.lineJoin = 'round'; spotFilm(ctx, x, y, s, 62, p, sd); biteSnap(ctx, x, y - 30, 27, (sd % 3 - 1) * 0.35, p, sd, '#7CFFE0');
    for (let i = 0; i < 5; i++) lpuff(ctx, i & 1 ? 'smoke' : 'dust', x + (i - 2) * 16 * (0.6 + p), y + 2 - 9 * p + (i === 2 ? 3 : 0), 11.5, i + (sd & 3), clamp01(p * 1.05 - 0.05)); lordStones(ctx, x, y, 1.4, 5, (p - 0.1) * num(s.life, 0.35), sd & 15, '#5A4E72', 1.1);
  };

  // ---- §3.5 the reveal of an item: drawRevealItem(ctx, itemId, w, h, tSec, {still, mini})
  const RIT = { key: '', cv: null, s: 0 };   // the item painted once; one kept, freed by trimFxCaches
  function dropRevealItem() { if (RIT.cv) freeCv(RIT.cv); RIT.cv = null; RIT.key = ''; }
  function revealItemArt(kind, ref, S, px) {
    const key = kind + ':' + ref + ':' + Math.round(S * px);
    if (RIT.key === key && RIT.cv && RIT.cv.width) return RIT.cv;
    dropRevealItem();
    const cv = mk(Math.ceil(S * px), Math.ceil(S * px)), g = cv.getContext('2d');
    g.setTransform(cv.width / 100, 0, 0, cv.height / 100, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round';
    if (kind === 'v') {
      const V = variantDef(ref), w = V && WI[V.weapon];
      if (w) tintedWeapon(g, V, w, 50, 50, 86 / w[3]); else iconPaint(g, 'variant', ref);
    } else if (kind === 'c') iconPaint(g, 'charm', ref);
    else if (/fleece/.test(ref)) iconPaint(g, 'ui', 'fleece');
    else iconPaint(g, 'coin', 'stack');
    RIT.key = key; RIT.cv = cv;
    return cv;
  }
  function drawRevealItem(ctx, itemId, w, h, t, o) {
    if (!inited) initFx();
    setRes(ctx); NOW = clock(); o = o || EMPTY; t = Math.max(0, num(t, 0));
    const id = String(itemId || ''), i = id.indexOf(':'), kd = i > 0 ? id.slice(0, i) : 'p', kind = kd === 'w' ? 'v' : kd, ref = i > 0 ? id.slice(i + 1) : id;   // 'w:' relic, 'c:' offering, 'p:' gift
    const C = (G.DATA && G.DATA.REVEAL && G.DATA.REVEAL.item) || EMPTY, S = Math.min(num(C.relicPx, 150), w * 0.72, h * 0.66), still = !!o.still;
    const V = kind === 'v' ? variantDef(ref) : null, gc = V ? V.tint.glow || V.tint.main : kind === 'c' ? '#FFE08A' : '#FFD54A', cx = w / 2, cy = h * 0.47, k = S / 150;
    ctx.save();
    try {
      // the ground shadow, then the glow
      const bob = still || kind === 'v' ? 0 : Math.sin(t * 2.6) * num(C.bobPx, 6) * k;
      ctx.globalAlpha *= 1; ctx.fillStyle = 'rgba(26,16,32,0.26)'; ctx.beginPath(); ctx.ellipse(cx, h * 0.9, S * (0.3 - bob * 0.003), S * 0.062, 0, 0, TAU); ctx.fill();
      addGlow(ctx, gc, cx, cy + bob, S * (0.62 + (still ? 0 : 0.05 * Math.sin(t * 3.2))), 0.55);
      const m = ctx.getTransform ? ctx.getTransform() : null, px = clamp(m ? Math.hypot(m.a, m.b) : 1, 1, 3), art = revealItemArt(kind === 'v' && !V ? 'p' : kind, ref, S, px);
      if (kind === 'v') {
        // two swings on entry (0.12 s and 0.42 s), then a slow turn of +/- 12 degrees
        let a = still ? 0 : Math.sin((t - 0.8) * 1.7) * num(C.turnDeg, 12) * PI / 180 * clamp01((t - 0.75) * 3);
        for (let j = 0; j < 2 && !still; j++) {
          const u = (t - 0.12 - j * 0.3) / 0.36, d = j ? -1 : 1; if (u <= 0 || u >= 1) continue;
          a += d * Math.sin(Math.min(1, u * 1.3) * PI) * 0.6 * (1 - u * 0.4);
          const e = eOut3(clamp01(u * 1.8)), al = u > 0.55 ? (1 - u) / 0.45 : 1, R = S * 0.56, a0 = d > 0 ? -2.5 : -0.64, a1 = a0 + d * 2.3 * e, b0 = a0 + d * 2.3 * eOut3(clamp01((u - 0.3) * 1.5)), ga = ctx.globalAlpha;
          ctx.globalAlpha = ga * al; ctx.lineCap = 'round';
          for (const q of [[INK, 17], [V ? V.tint.main : '#FFD54A', 12], ['#FFFFFF', 4.4]]) { ctx.beginPath(); ctx.arc(cx, cy, R, b0, a1, d < 0); ctx.strokeStyle = q[0]; ctx.lineWidth = q[1] * k; ctx.stroke(); }
          ctx.globalAlpha = ga;
        }
        const pop = still ? 1 : t < 0.3 ? 0.55 + 0.45 * eOut3(t / 0.3) : 1;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a); ctx.scale(pop, pop); ctx.drawImage(art, -S / 2, -S / 2, S, S);
        ctx.restore();
        // a glint running up the weapon every 1.6 s
        const gs = num(C.glintSec, 1.6), g = still ? 0.5 : (t % gs) / 0.45;
        if (g > 0 && g < 1 && t > 0.8 || still) { const r = S * 0.13 * Math.sin(g * PI), gx = cx + S * lerp(-0.2, 0.24, g), gy = cy - S * lerp(-0.2, 0.26, g); burstStar(ctx, gx, gy, 4, r * 0.28, r, t * 3, 1); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.2; ctx.stroke(); }
        if (V && V.decal) { const dr = S * 0.13, dx = cx + S * 0.36, dy = cy + S * 0.36; ctx.beginPath(); ctx.arc(dx, dy, dr, 0, TAU); ctx.fillStyle = hexShade(V.tint.main, -0.6); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 5 * k; ctx.stroke(); ctx.strokeStyle = rarityCol(V.rarity); ctx.lineWidth = 2.6 * k; ctx.stroke(); ctx.save(); ctx.translate(dx, dy); ctx.scale(dr / 7.4, dr / 7.4); paintDecal(ctx, V.decal, V.tint.main, V.tint.glow, 1.1); ctx.restore(); }
      } else {
        const N = num(C.sparks, 6), spark = (front) => {
          for (let j = 0; j < N; j++) {
            const a = (still ? 0.4 : t * 1.5) + j * TAU / N, z = Math.sin(a); if ((z > 0) !== front) continue;
            const r = S * 0.062 * (1 + 0.3 * z) * (0.8 + 0.25 * Math.sin(t * 7 + j * 2)); burstStar(ctx, cx + Math.cos(a) * S * 0.6, cy + bob + z * S * 0.17, 4, r * 0.4, r, a, 1);
            ctx.fillStyle = j % 2 ? '#FFFFFF' : gc; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
          }
        };
        spark(false); ctx.drawImage(art, cx - S * 0.42, cy + bob - S * 0.42, S * 0.84, S * 0.84); spark(true);
      }
    } catch (e) { warnOnce('drawRevealItem ' + id, e); }
    ctx.restore();
  }

  // ================================================================ DUEL (Dec 2026): D6 additions
  // DUEL.md §3.10 (the duel FX kinds), §4.4 (relic tints and decals on projectiles and icons), §4.7 (the Loom of the
  // Fates: urn, shards, spindle, thread and the gacha icons). No per-frame gradients, filters or shadowBlur: glows and
  // rays are baked once per colour, everything else is flat fills and strokes.
  const RARITY_DEF = { common: '#FFF4D6', rare: '#2EA8FF', epic: '#B36BFF', legendary: '#FFC83D' };
  function rarityKey(r) { return (typeof r === 'string' && RARITY_DEF[r]) ? r : 'common'; }
  function rarityCol(r) {
    r = rarityKey(r);
    const R = G.DATA && G.DATA.GACHA && G.DATA.GACHA.rarities, e = R && R[r];
    return (e && typeof e.color === 'string' && e.color[0] === '#') ? e.color : RARITY_DEF[r];
  }
  // a hex colour moved toward black (f < 0) or white (f > 0), as hex (form() and F3 want hex)
  function hexShade(hex, f) {
    const c = hexRgb(hex), h2 = (v) => { v = clamp(Math.round(v), 0, 255); return (v < 16 ? '0' : '') + v.toString(16); };
    if (f < 0) return '#' + h2(c[0] * (1 + f)) + h2(c[1] * (1 + f)) + h2(c[2] * (1 + f));
    return '#' + h2(c[0] + (255 - c[0]) * f) + h2(c[1] + (255 - c[1]) * f) + h2(c[2] + (255 - c[2]) * f);
  }
  // a relic (weapon variant): an id from G.DATA.VARIANTS, or an object carrying {tint: {main, glow}, decal}
  function variantDef(v) {
    if (!v) return null;
    if (typeof v === 'object') {
      if (v.tint && typeof v.tint.main === 'string') return v;
      return typeof v.id === 'string' ? variantDef(v.id) : null;
    }
    const D = G.DATA || {}, V = D.VARIANTS || (D.GACHA && D.GACHA.variants) || null;
    const d = V && V[String(v)];
    return (d && d.tint && typeof d.tint.main === 'string') ? d : null;
  }
  function variantKey(V) { return (typeof V.id === 'string' ? V.id : '') + ':' + V.tint.main + ':' + (V.decal || ''); }

  // ---------------------------------------------------------------- relic tints (sprite copies)
  // While TINT is set (drawProjectile with s.variant), spr() hands out a copy of each friendly sprite recoloured with
  // the relic's main colour ('color' blend: the sprite keeps its light and shade and ink, takes the relic's hue).
  // One copy per sprite, frame, pixel bucket and relic, built once; rotated copies hang off it as usual.
  function tintOf(s, main, key) {
    let T = s.tints;
    if (!T) T = s.tints = Object.create(null);
    let t = T[key];
    if (t !== undefined) return t;
    t = s;
    const c = mk(s.c.width, s.c.height);
    if (c) {
      const g = c.getContext('2d');
      g.drawImage(s.c, 0, 0);
      g.globalCompositeOperation = 'color'; g.fillStyle = main; g.fillRect(0, 0, c.width, c.height);
      g.globalCompositeOperation = 'destination-in'; g.drawImage(s.c, 0, 0);
      t = { c: c, w: s.w, h: s.h, ax: s.ax, ay: s.ay, r24: undefined, r48: undefined };
    }
    T[key] = t;
    return t;
  }

  // ---------------------------------------------------------------- relic decals (DUEL §4.4)
  // Each decal is a small mark centred on (0, 0), about 5 units in radius, in the relic's main colour with its glow
  // colour as the light edge and an ink outline. Shared by the projectile decal sprites and the relic icons.
  const DECAL = {
    oak_leaf: (q) => {
      q.moveTo(0, 5.4);
      const L = [[-1.6, 3.4], [-3.6, 3.2], [-2.6, 1.2], [-4.4, 0], [-2.8, -1.4], [-3.4, -3.4], [-1.2, -2.8], [0, -5.4],
        [1.2, -2.8], [3.4, -3.4], [2.8, -1.4], [4.4, 0], [2.6, 1.2], [3.6, 3.2], [1.6, 3.4]];
      for (let i = 0; i < L.length; i += 1) q.lineTo(L[i][0], L[i][1]);
      q.closePath();
    },
    wing: (q) => {
      q.moveTo(-4.6, 3.6); q.bezierCurveTo(-4, -2, 0, -5.4, 5, -5); q.lineTo(3.2, -2.8); q.lineTo(5, -2.2); q.lineTo(2.8, -0.4);
      q.lineTo(4.4, 0.6); q.lineTo(1.6, 2); q.quadraticCurveTo(-1, 3.8, -4.6, 3.6); q.closePath();
    },
    flame: (q) => {
      q.moveTo(0, 5); q.bezierCurveTo(-4.6, 4.6, -4.4, 0, -1.4, -2.6); q.quadraticCurveTo(-1, -0.6, 0.4, 0.2);
      q.quadraticCurveTo(0.2, -3.6, 1.8, -5.6); q.bezierCurveTo(3, -2.4, 4.8, 0.4, 3.6, 3); q.quadraticCurveTo(2.6, 5, 0, 5); q.closePath();
    },
    serpent_coil: (q) => {
      q.moveTo(-4.2, 4); q.bezierCurveTo(-5.2, 0.4, 2.8, 2.2, 1.8, -1); q.bezierCurveTo(1, -3.2, -3, -1.8, -2.4, -3.6);
      q.quadraticCurveTo(-1, -5.6, 2.2, -5); q.quadraticCurveTo(4.6, -4.4, 4, -3.2); q.quadraticCurveTo(1.4, -3.8, 0.4, -3.2);
      q.bezierCurveTo(4.6, -2.4, 5.4, 2.4, 0.6, 2.8); q.bezierCurveTo(-2.4, 3.2, -1.4, 4.4, -1.6, 5.2); q.closePath();
    },
    moon: (q) => { q.moveTo(1.6, -5); q.bezierCurveTo(-5.4, -4.6, -5.4, 4.6, 1.6, 5); q.bezierCurveTo(-2, 3, -2, -3, 1.6, -5); q.closePath(); },
    star: (q) => {
      for (let i = 0; i < 10; i++) {
        const a = -PI / 2 + i * PI / 5, r = i & 1 ? 2.3 : 5.4;
        if (i === 0) q.moveTo(Math.cos(a) * r, Math.sin(a) * r); else q.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      q.closePath();
    },
    bull_head: (q) => {
      q.moveTo(-2.4, -1.6); q.quadraticCurveTo(-5.6, -1.8, -5.4, -5.2); q.quadraticCurveTo(-4.2, -2.8, -1.6, -3); q.lineTo(1.6, -3);
      q.quadraticCurveTo(4.2, -2.8, 5.4, -5.2); q.quadraticCurveTo(5.6, -1.8, 2.4, -1.6); q.quadraticCurveTo(3, 2, 1.8, 4.6);
      q.quadraticCurveTo(0, 5.6, -1.8, 4.6); q.quadraticCurveTo(-3, 2, -2.4, -1.6); q.closePath();
    },
    jar_spout: (q) => {
      q.moveTo(-1.4, -4.6); q.lineTo(1.4, -4.6); q.lineTo(1.2, -3.2); q.lineTo(4.8, -4.4); q.lineTo(3.2, -2.2);
      q.bezierCurveTo(4.4, -0.6, 4.2, 3.4, 1.4, 4.6); q.lineTo(-1.4, 4.6); q.bezierCurveTo(-4.4, 3.4, -4.4, -1.6, -1.2, -3.2); q.closePath();
    },
    lyre_string: (q) => {
      q.moveTo(-4.4, -4.6); q.quadraticCurveTo(-5, 2, -1.6, 4.4); q.lineTo(1.6, 4.4); q.quadraticCurveTo(5, 2, 4.4, -4.6);
      q.lineTo(3, -4.6); q.quadraticCurveTo(3.2, 1.2, 1, 2.8); q.lineTo(-1, 2.8); q.quadraticCurveTo(-3.2, 1.2, -3, -4.6); q.closePath();
    },
  };
  function paintDecal(g, id, main, glow, inkW) {
    const path = DECAL[id] || ((q) => pC(q, 0, 0, 4.6));
    form(g, path, main, hexShade(main, -0.42), glow || hexShade(main, 0.5), inkW, 1.4, 0.8);
    // small inner marks so each decal reads at a glance
    g.strokeStyle = inkCol; g.lineWidth = inkW * 0.55; g.lineCap = 'round'; g.beginPath();
    if (id === 'oak_leaf') { g.moveTo(0, 4.4); g.lineTo(0, -3.6); }
    else if (id === 'wing') { g.moveTo(-2.4, 2.2); g.quadraticCurveTo(0, -1.4, 3.4, -3); }
    else if (id === 'lyre_string') {
      // the strings in the light colour, then the crossbar
      g.stroke(); g.beginPath(); g.strokeStyle = glow || WHITE; g.lineWidth = inkW * 0.75;
      g.moveTo(-1.5, -3.6); g.lineTo(-0.8, 2.6); g.moveTo(0, -3.8); g.lineTo(0, 2.6); g.moveTo(1.5, -3.6); g.lineTo(0.8, 2.6);
      g.stroke(); g.beginPath(); g.strokeStyle = inkCol; g.lineWidth = inkW * 0.9; g.moveTo(-4.4, -3.9); g.lineTo(4.4, -3.9);
    }
    else if (id === 'bull_head') { g.moveTo(-1, 3.6); g.lineTo(-1, 3.7); g.moveTo(1, 3.6); g.lineTo(1, 3.7); }
    else if (id === 'serpent_coil') { g.moveTo(3, -3.9); g.lineTo(3.1, -3.9); }
    g.stroke();
  }
  // the decal sprite for one relic (built on first use per pixel bucket)
  function decalSprite(V) {
    const nm = 'vdecal:' + variantKey(V);
    if (!SDEF[nm]) def(nm, 16, 16, 8, 8, 1, (g) => paintDecal(g, V.decal, V.tint.main, V.tint.glow, iw(0.9)), HOST, { noHalo: true });
    return spr(nm, false, 0);
  }

  // ---------------------------------------------------------------- duel particle sprites
  function defineDuelSprites() {
    const P0 = { noHalo: true };
    def('spk_orange', 12, 12, 6, 6, 1, sparkle('#FF8A2A', '#FFE0A0'), HOST, P0);
    def('spk_ice', 12, 12, 6, 6, 1, sparkle('#7FD8FF', WHITE), HOST, P0);
    def('star_gold', 16, 16, 8, 8, 1, (g) => form(g, (q) => { for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, r = i & 1 ? 2.9 : 6.6; if (i === 0) q.moveTo(Math.cos(a) * r, Math.sin(a) * r); else q.lineTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); }, '#FFD23F', '#C9862B', '#FFF6C0', iw(1.1), 1.2, 0.6), HOST, P0);
  }

  // ---------------------------------------------------------------- duel FX kinds (DUEL §3.10)
  const Q_HS1 = { n: 4, spr: 'spk_white', host: false, v0: 150, v1: 130, ang: 0, spread: 1.4, grav: 180, dur: 0.15, k0: 0.7, k1: 0.5, spin: 0, fadeAt: 0.5 };
  const Q_HS2 = { n: 4, spr: 'spk_orange', host: false, v0: 120, v1: 140, ang: 0, spread: 1.7, grav: 220, dur: 0.15, k0: 0.6, k1: 0.6, spin: 0, fadeAt: 0.45 };
  const Q_CLASH = { n: 12, spr: 'spk_gold', host: false, v0: 170, v1: 150, ang: 0, spread: TAU, grav: 260, dur: 0.3, k0: 0.7, k1: 0.6, spin: 8, fadeAt: 0.5 };
  const Q_PERF = { n: 6, spr: 'spk_ice', host: false, v0: 70, v1: 60, ang: -PI / 2, spread: TAU, grav: -40, dur: 0.4, k0: 0.6, k1: 0.5, spin: 0, fadeAt: 0.4 };
  const SLASH_PTS = new Float32Array(64);
  // slash_arc: a white crescent with an orange core and an ink outline (0.18 s). s.angle: the direction the arc
  // faces (radians, or degrees above 13), s.r its radius, s.dir +1/-1 the swing direction, s.big for the final step.
  FX.slash_arc = function (ctx, x, y, s, p, sd) {
    const big = s.big === true || s.size === 'big';
    const R = num(s.r, 54) * num(s.scale, 1) * (big ? 1.45 : 1);
    const a = angU(s.angle), dir = num(s.dir, 1) < 0 ? -1 : 1, span = big ? 2.7 : 2.2;
    const head = eOut3(clamp01(p / 0.4)), tail = clamp01((p - 0.25) / 0.75);
    const u0 = tail * 0.85, u1 = Math.max(u0 + 0.02, head);
    const a0 = a - dir * span / 2, n = 14;
    const T = R * (big ? 0.4 : 0.32) * (1 - 0.5 * p);
    const pts = SLASH_PTS;
    // outer edge (radius R) then the inner edge back (radius R - thickness), thickness tapering to both tips
    for (let i = 0; i <= n; i++) {
      const u = u0 + (u1 - u0) * i / n, an = a0 + dir * span * u, w = T * Math.sin(PI * clamp01((u - u0) / (u1 - u0)));
      const c = Math.cos(an), sn = Math.sin(an);
      pts[i * 4] = x + c * R; pts[i * 4 + 1] = y + sn * R; pts[i * 4 + 2] = x + c * (R - w); pts[i * 4 + 3] = y + sn * (R - w);
    }
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (p < 0.6 ? 1 : (1 - p) / 0.4);
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 1; i <= n; i++) ctx.lineTo(pts[i * 4], pts[i * 4 + 1]);
    for (let i = n; i >= 0; i--) ctx.lineTo(pts[i * 4 + 2], pts[i * 4 + 3]);
    ctx.closePath();
    ctx.fillStyle = WHITE; ctx.fill();
    ctx.lineJoin = 'round'; ctx.lineWidth = big ? 3 : 2.2; ctx.strokeStyle = INK; ctx.stroke();
    // the orange core: the middle third of the crescent's thickness
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const ox = pts[i * 4], oy = pts[i * 4 + 1], ix = pts[i * 4 + 2], iy = pts[i * 4 + 3];
      const px = ox + (ix - ox) * 0.3, py = oy + (iy - oy) * 0.3;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    for (let i = n; i >= 0; i--) {
      const ox = pts[i * 4], oy = pts[i * 4 + 1], ix = pts[i * 4 + 2], iy = pts[i * 4 + 3];
      ctx.lineTo(ox + (ix - ox) * 0.62, oy + (iy - oy) * 0.62);
    }
    ctx.closePath(); ctx.fillStyle = '#FF8A2A'; ctx.fill();
    ctx.globalAlpha = ga;
  };
  // hit_spark: 8 white and orange sparks and a small ink-outlined star at the contact point, sprayed toward s.angle
  // (away from the weapon side), 0.15 s
  FX.hit_spark = function (ctx, x, y, s, p, sd) {
    const k = num(s.r, 20) / 20 * num(s.scale, 1), a = angU(s.angle), ga = ctx.globalAlpha;
    if (p < 0.65) {
      const q = p / 0.65;
      ctx.globalAlpha = ga * (1 - q * q);
      burstStar(ctx, x, y, 5, 4.4 * k * (1 - 0.3 * q), 14 * k * (0.7 + 0.5 * eOut(q)), a + sd * 0.1, sd);
      ctx.fillStyle = WHITE; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 1.6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.globalAlpha = ga;
    }
    Q_HS1.ang = a; Q_HS2.ang = a;
    parts(ctx, x, y, p, sd, Q_HS1, k);
    parts(ctx, x, y, p, sd + 7, Q_HS2, k);
  };
  // clash_spark: a gold 8-point star burst with 12 sparks and 6 rays (0.3 s), at the clash midpoint
  FX.clash_spark = function (ctx, x, y, s, p, sd) {
    const k = num(s.r, 40) / 40 * num(s.scale, 1), ga = ctx.globalAlpha;
    if (p < 0.2) flashDisc(ctx, x, y, 34 * k * (0.6 + p * 2), (1 - p / 0.2) * 0.9, WHITE);
    if (p < 0.7) {
      const q = p / 0.7, e = eOut3(clamp01(q * 2.2));
      ctx.globalAlpha = ga * (q < 0.6 ? 1 : (1 - q) / 0.4);
      burstStar(ctx, x, y, 8, 9 * k * e, 30 * k * e * (1 - 0.25 * q), sd * 0.05, sd);
      ctx.fillStyle = '#FFC83D'; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
      burstStar(ctx, x, y, 8, 4 * k * e, 15 * k * e, sd * 0.05 + PI / 8, sd + 2);
      ctx.fillStyle = '#FFF6C0'; ctx.fill();
      ctx.globalAlpha = ga;
    }
    spikes(ctx, x, y, 6, 16 * k * (0.5 + eOut(p)), 52 * k * (0.6 + 0.6 * eOut(p)), sd * 0.3, sd + 4, WHITE, 3.2 * (1 - p) + 0.6, 1 - p);
    parts(ctx, x, y, p, sd + 9, Q_CLASH, k);
  };
  // combo_ring: a ground shock ring (s.ground: core has applied the flat squash), the combo final's thump
  FX.combo_ring = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 80) * num(s.scale, 1), e = eOut3(p), r = R * (0.2 + 0.8 * e);
    const ga = ctx.globalAlpha;
    if (FLAT > 0 && LENS.k > 0) {   /* ANIM REPAIR (effects): the last blow of a combo splits the road; stones hop, dust rolls out to the edge of what it hits, the light in front of it breaks up */
      A_impact(ctx, s, x, y, R, p, sd, true);
      const o = eOut3(clamp01(p / 0.62)), al = 1 - eIn2(clamp01((p - 0.2) / 0.6)); if (al > 0.02) ringWedges(ctx, x, y, R * (0.25 + 0.75 * o), (6.5 - 3.5 * o) / LENS.k, s.color || '#FFB347', al * LENS.near, o * 0.5);
      return;
    }
    ctx.globalAlpha = ga * (1 - p);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 9 * (1 - p) + 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 6 * (1 - p) + 1.2; ctx.strokeStyle = s.color || '#FFB347'; ctx.stroke();
    const r2 = R * 0.62 * eOut3(clamp01((p - 0.1) / 0.9));
    if (r2 > 1) { ctx.beginPath(); ctx.arc(x, y, r2, 0, TAU); ctx.lineWidth = 3 * (1 - p) + 0.8; ctx.strokeStyle = WHITE; ctx.stroke(); }
    ctx.globalAlpha = ga;
    puffs(ctx, x, y, p, sd, 5, '#C8A47A', R * 0.42, s.ground ? 0 : R * 0.1, 0.6);
  };
  // break_stars: three gold stars orbiting the broken boss's head (follow; loops over the break's life)
  FX.break_stars = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 30) * num(s.scale, 1), ga = ctx.globalAlpha;
    const fade = p < 0.06 ? 0.4 + 0.6 * p / 0.06 : (p > 0.9 ? 0.15 + 0.85 * (1 - p) / 0.1 : 1);
    const pop = p < 0.08 ? 0.6 + 0.6 * eOut(p / 0.08) : 1;
    const st = spr('star_gold', false, 0), sp = spr('spk_gold', false, 0);
    for (let i = 0; i < 3; i++) {
      const a = NOW * 4.2 + i * TAU / 3, front = Math.sin(a);
      const k = (1.05 + 0.3 * front) * pop * (R / 30);
      ctx.globalAlpha = ga * fade * (0.65 + 0.35 * front);
      blitR(ctx, st, x + Math.cos(a) * R, y + front * R * 0.32, NOW * 3 + i, k, k);
    }
    // a twinkle trailing each star, alternating
    ctx.globalAlpha = ga * fade * 0.8;
    const j = ((NOW * 6) | 0) % 3, a2 = NOW * 4.2 + j * TAU / 3 - 0.5;
    blit(ctx, sp, x + Math.cos(a2) * R, y + Math.sin(a2) * R * 0.32, 0.7);
    ctx.globalAlpha = ga;
  };
  // the "!" glyph: a rounded wedge and a dot, ink outlined
  function bangPath(q, x, y, h) {
    const w = h * 0.2;
    q.moveTo(x - w, y - h * 0.5); q.quadraticCurveTo(x, y - h * 0.62, x + w, y - h * 0.5);
    q.lineTo(x + w * 0.45, y + h * 0.16); q.lineTo(x - w * 0.45, y + h * 0.16); q.closePath();
    q.moveTo(x + w * 0.78, y + h * 0.4); q.arc(x, y + h * 0.4, w * 0.78, 0, TAU);
  }
  // opening: a "!" in a yellow burst over the boss (0.5 s)
  FX.opening = function (ctx, x, y, s, p, sd) {
    const k = num(s.r, 24) / 24 * num(s.scale, 1), ga = ctx.globalAlpha;
    const pop = p < 0.2 ? (0.45 + 0.75 * eOut3(p / 0.2)) : (p < 0.3 ? 1.2 - 0.2 * (p - 0.2) / 0.1 : 1);
    const yy = y - p * 8 * k;
    ctx.globalAlpha = ga * (p < 0.75 ? 1 : (1 - p) / 0.25);
    burstStar(ctx, x, yy, 7, 13 * k * pop, 24 * k * pop, 0.2 + sd * 0.01, sd);
    ctx.fillStyle = '#FFD23F'; ctx.fill(); ctx.lineJoin = 'round'; ctx.lineWidth = 2.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.beginPath(); bangPath(ctx, x, yy, 26 * k * pop);
    ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 2.4; ctx.strokeStyle = INK; ctx.stroke();
    ctx.globalAlpha = ga;
  };
  // the runner's silhouette echo for `perfect`: a head and a running body, outline only
  function echoPath(q, x, y, h) {
    const u = h / 100;
    q.moveTo(x + 9 * u, y - 82 * u); q.arc(x, y - 82 * u, 9 * u, 0, TAU);
    q.moveTo(x - 10 * u, y - 70 * u); q.lineTo(x + 10 * u, y - 70 * u); q.lineTo(x + 13 * u, y - 36 * u);
    q.lineTo(x + 18 * u, y - 4 * u); q.lineTo(x + 8 * u, y - 2 * u); q.lineTo(x + 2 * u, y - 30 * u);
    q.lineTo(x - 4 * u, y - 2 * u); q.lineTo(x - 14 * u, y - 4 * u); q.lineTo(x - 12 * u, y - 36 * u); q.closePath();
  }
  // perfect: a blue ring plus the runner's silhouette echo spreading out (perfect dodge)
  FX.perfect = function (ctx, x, y, s, p, sd) {
    /* ANIM REPAIR (effects): not a ring that grows but the air he left behind: two blades of blue wind whirl round him once and thin out from the tail, slivers of light fly off */
    const R = num(s.r, 60) * num(s.scale, 1), ga = ctx.globalAlpha, u = LENS.k > 0 ? 1 / LENS.k : 0.62, col = s.color || '#4DA3FF', cy = y - R * 0.62, rr = Math.min(R * 1.05, 60 * u);
    const grow = eOut(clamp01(p / 0.16)), tail = eIn2(clamp01((p - 0.2) / 0.8)), turn = (s.reduced ? 0.5 : 0.5 + 3.6 * eOut(p)) + sd * 0.7;
    const blade = (k) => { ctx.beginPath(); for (let j = 0; j < 2; j++) {
      const a1 = turn + j * PI, len = 2.3 * grow * (1 - tail), n = 12, th = rr * 0.26 * k; if (len < 0.08) continue;
      for (let i = 0; i <= n * 2; i++) { const q = (i <= n ? i : n * 2 - i) / n, a = a1 - len * (1 - q), w = th * Math.pow(q, 1.4) * (q > 0.84 ? Math.sqrt((1 - q) / 0.16) : 1), d = rr * (0.82 + 0.2 * q + 0.12 * p) + (i <= n ? w * 0.5 : -w * 0.5), X = x + Math.cos(a) * d * 0.92, Y = cy + Math.sin(a) * d; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
      ctx.closePath();
    } };
    ctx.lineJoin = 'round'; ctx.globalAlpha = ga * (1 - tail * 0.5);
    blade(1); ctx.strokeStyle = INK; ctx.lineWidth = 3.4 * u; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); blade(0.42); ctx.fillStyle = WHITE; ctx.fill();
    const f = eOut(p), z = 1 - eIn2(p); ctx.beginPath();
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + sd + 0.6 * rnd(sd | 0, i), c = Math.cos(a), v = Math.sin(a), d0 = rr * lerp(0.7, 1.35 + 0.3 * rnd(sd + 3 | 0, i), f), L = rr * 0.34 * z, w = 2.6 * u * z; if (w < 0.3 * u) continue; ctx.moveTo(x + c * d0, cy + v * d0); ctx.lineTo(x + c * (d0 + L * 0.6) - v * w, cy + v * (d0 + L * 0.6) + c * w); ctx.lineTo(x + c * (d0 + L), cy + v * (d0 + L)); ctx.lineTo(x + c * (d0 + L * 0.6) + v * w, cy + v * (d0 + L * 0.6) - c * w); ctx.closePath(); }
    ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * u; ctx.stroke(); ctx.fillStyle = '#BFE3FF'; ctx.fill();
    ctx.globalAlpha = ga;
    parts(ctx, x, y - R * 0.5, p, sd, Q_PERF, R / 60);
  };
  FX.perfect_dodge = FX.perfect;
  // dash_trail: the dust streak at the runner's feet (the afterimages are core's). s.angle: the dash direction.
  FX.dash_trail = function (ctx, x, y, s, p, sd) {
    const L = num(s.r, 60) * num(s.scale, 1), a = angU(s.angle), c = Math.cos(a), sn = Math.sin(a), ga = ctx.globalAlpha;
    const sp = puffS('#C8A47A');
    // puffs left behind along the path, oldest (farthest back) fading first
    for (let i = 0; i < 4; i++) {
      const u = i / 3, q = clamp01(p * 1.2 - u * 0.2);
      if (q >= 1) continue;
      const d = L * (0.15 + 0.85 * u), r = L * (0.16 + 0.07 * i) * (0.6 + 0.6 * eOut(q));
      ctx.globalAlpha = ga * Math.sqrt(1 - q) * (0.85 - u * 0.3);
      blit(ctx, sp, x - c * d + (rnd(sd, i) - 0.5) * 6, y - sn * d - q * 6 + (rnd(sd, i + 3) - 0.5) * 4, r);
    }
    // two ink speed lines
    ctx.globalAlpha = ga * (1 - p) * 0.8; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -1; i <= 1; i += 2) {
      const ox = -sn * i * 7, oy = c * i * 7;
      ctx.moveTo(x - c * L * 0.25 + ox, y - sn * L * 0.25 + oy); ctx.lineTo(x - c * L * (0.25 + 0.6 * (1 - p)) + ox, y - sn * L * (0.25 + 0.6 * (1 - p)) + oy);
    }
    ctx.stroke();
    ctx.globalAlpha = ga;
  };
  // clash_cue: a thin gold ring around a point (the boss's weapon point) that pulses once over its 0.25 s (follow)
  FX.clash_cue = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 28) * num(s.scale, 1), ga = ctx.globalAlpha;
    const r = R * (1.45 - 0.45 * eOut3(clamp01(p / 0.6))) * (p > 0.6 ? 1 + 0.12 * (p - 0.6) / 0.4 : 1);
    const a = p < 0.12 ? 0.4 + 0.6 * p / 0.12 : (p > 0.7 ? (1 - p) / 0.3 : 1);
    ctx.globalAlpha = ga * a;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.lineWidth = 4.6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 2.4; ctx.strokeStyle = '#FFC83D'; ctx.stroke();
    // a glint riding the ring
    const ag = -PI / 2 + p * PI * 1.4;
    ctx.fillStyle = WHITE; ctx.beginPath(); pStar(ctx, x + Math.cos(ag) * r, y + Math.sin(ag) * r, 6 * (1 - 0.4 * p), 1.4, 0); ctx.fill();
    ctx.globalAlpha = ga;
  };

  // ---------------------------------------------------------------- the urn (DUEL §4.7): an amphora in the rarity colour
  // Unit box: the urn stands in a 1 x 1 box centred on (0, 0), y down, lip at -0.48, foot at +0.48.
  const URN_TOP = -0.48, URN_FOOT = 0.48;
  // right-hand profile [half width, y], lip to foot; the body between the neck and the stem is smoothed
  const URN_PROFILE = [[0.17, -0.48], [0.17, -0.45], [0.115, -0.43], [0.1, -0.38], [0.105, -0.31], [0.2, -0.235], [0.285, -0.13],
    [0.31, -0.02], [0.29, 0.1], [0.23, 0.21], [0.15, 0.3], [0.098, 0.36], [0.1, 0.4], [0.16, 0.43], [0.165, 0.48]];
  let URN_POLY = null;
  function urnPoly() {
    if (URN_POLY) return URN_POLY;
    const P = URN_PROFILE, right = [];
    const s0 = 3, s1 = 11;   // smoothed span: neck (index 3) to the stem (index 11)
    for (let i = 0; i < P.length; i++) {
      right.push([P[i][0], P[i][1]]);
      if (i >= s0 && i < s1) {
        const p0 = P[i - 1], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
        for (let j = 1; j < 8; j++) {
          const t = j / 8, t2 = t * t, t3 = t2 * t;
          const cr = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
          right.push([cr(p0[0], p1[0], p2[0], p3[0]), cr(p0[1], p1[1], p2[1], p3[1])]);
        }
      }
    }
    const out = [];
    for (let i = 0; i < right.length; i++) out.push([right[i][0], right[i][1]]);
    for (let i = right.length - 1; i >= 0; i--) out.push([-right[i][0], right[i][1]]);
    URN_POLY = out;
    return out;
  }
  function urnTrace(g, cx, cy, size) {
    const P = urnPoly();
    g.moveTo(cx + P[0][0] * size, cy + P[0][1] * size);
    for (let i = 1; i < P.length; i++) g.lineTo(cx + P[i][0] * size, cy + P[i][1] * size);
    g.closePath();
  }
  // the black-figure bands (shoulder meander, base dots), in unit coords; drawn clipped to the body
  function urnBands(g, col) {
    g.fillStyle = '#1A1418';
    g.fillRect(-0.4, -0.215, 0.8, 0.105);
    g.fillRect(-0.4, 0.175, 0.8, 0.05);
    // a running Greek key in the rarity colour
    g.strokeStyle = col; g.lineWidth = 0.014; g.lineJoin = 'miter'; g.lineCap = 'butt';
    g.beginPath();
    const yb = -0.13, yt = -0.195, cw = 0.065;
    for (let x = -0.36; x < 0.36; x += cw) {
      g.moveTo(x, yb); g.lineTo(x, yt); g.lineTo(x + cw * 0.72, yt); g.lineTo(x + cw * 0.72, yb + 0.0 - 0.025);
      g.lineTo(x + cw * 0.3, yb - 0.025); g.lineTo(x + cw * 0.3, yt + 0.025);
      g.moveTo(x, yb); g.lineTo(x + cw, yb);
    }
    g.stroke();
    g.fillStyle = col;
    for (let x = -0.3; x <= 0.3; x += 0.05) { g.beginPath(); g.arc(x, 0.2, 0.011, 0, TAU); g.fill(); }
    // a thin band of the rarity colour under the lip and over the foot
    g.fillRect(-0.4, -0.43, 0.8, 0.012);
  }
  function urnHandles(g, col, dark) {
    for (let sd = -1; sd <= 1; sd += 2) {
      g.beginPath(); g.moveTo(sd * 0.1, -0.36); g.bezierCurveTo(sd * 0.3, -0.42, sd * 0.33, -0.3, sd * 0.235, -0.215);
      g.lineCap = 'round'; g.strokeStyle = inkCol; g.lineWidth = 0.062; g.stroke();
      g.strokeStyle = dark; g.lineWidth = 0.034; g.stroke();
      g.strokeStyle = col; g.lineWidth = 0.014; g.stroke();
    }
  }
  function paintUrn(g, rarity) {
    const col = rarityCol(rarity), dark = hexShade(col, -0.32), lite = hexShade(col, 0.55);
    const band = rarity === 'common' ? '#C9862B' : hexShade(col, 0.25);
    urnHandles(g, col, dark);
    g.beginPath(); urnTrace(g, 0, 0, 1); g.fillStyle = col; g.fill();
    g.save(); g.beginPath(); urnTrace(g, 0, 0, 1); g.clip();
    // cel shadow on the right, a hard wavy edge (no gradient)
    g.fillStyle = dark;
    g.beginPath(); g.moveTo(0.07, -0.6); g.quadraticCurveTo(0.01, 0, 0.09, 0.6); g.lineTo(0.6, 0.6); g.lineTo(0.6, -0.6); g.closePath(); g.fill();
    urnBands(g, band);
    // highlight streak on the upper left of the belly
    g.globalAlpha = 0.6; g.fillStyle = WHITE;
    g.beginPath(); pE(g, -0.17, -0.04, 0.035, 0.1, 0.18); g.fill();
    g.beginPath(); pE(g, -0.15, 0.1, 0.018, 0.035, 0.18); g.fill();
    g.globalAlpha = 1;
    // lip and foot rims
    g.fillStyle = lite; g.fillRect(-0.4, -0.48, 0.8, 0.012);
    g.fillStyle = dark; g.fillRect(-0.4, 0.465, 0.8, 0.015);
    g.restore();
    g.beginPath(); urnTrace(g, 0, 0, 1); g.lineJoin = 'round'; g.lineWidth = 0.024; g.strokeStyle = inkCol; g.stroke();
    // rim lines
    g.lineWidth = 0.012; g.beginPath(); g.moveTo(-0.17, -0.45); g.lineTo(0.17, -0.45); g.moveTo(-0.1, 0.4); g.lineTo(0.1, 0.4); g.stroke();
  }
  // body sprites per rarity and pixel size (built once, then rotated and blitted)
  const URN_CACHE = new Map();
  const URN_PAD = 0.1;
  function urnSprite(rarity, px) {
    const key = rarity + '|' + px;
    let e = URN_CACHE.get(key);
    if (e !== undefined) return e;
    e = null;
    const W = Math.ceil(px * (1 + URN_PAD * 2)), c = mk(W, W);
    if (c) {
      const g = c.getContext('2d');
      g.translate(W / 2, W / 2); g.scale(px, px); g.lineJoin = 'round';
      try { paintUrn(g, rarity); } catch (err) { warnOnce('urn ' + rarity, err); }
      e = { c: c, W: W, px: px };
    }
    if (URN_CACHE.size > 24) { for (const v of URN_CACHE.values()) if (v) freeCv(v.c); URN_CACHE.clear(); }
    URN_CACHE.set(key, e);
    return e;
  }
  // baked rays and glows per colour (DUEL §4.7: baked once, never per frame)
  const RAYS = new Map();
  function raysSprite(col) {
    let e = RAYS.get(col);
    if (e !== undefined) return e;
    e = null;
    const S = 256, c = mk(S, S);
    if (c) {
      const g = c.getContext('2d'), h = S / 2;
      const gr = g.createRadialGradient(h, h, 0, h, h, h);
      gr.addColorStop(0, rgba(col, 0.95)); gr.addColorStop(0.55, rgba(col, 0.55)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr;
      g.beginPath();
      for (let i = 0; i < 14; i++) {
        const a = i * TAU / 14, w = 0.11;
        g.moveTo(h, h); g.lineTo(h + Math.cos(a - w) * h, h + Math.sin(a - w) * h); g.lineTo(h + Math.cos(a + w) * h, h + Math.sin(a + w) * h); g.closePath();
      }
      g.fill();
      e = { c: c, w: 2, h: 2, ax: 1, ay: 1 };
    }
    if (RAYS.size > 12) RAYS.clear();
    RAYS.set(col, e);
    return e;
  }
  // crack polylines on the urn body, unit coords, three stages, seeded
  function urnCracks(seed) {
    const r = (i) => rnd(seed + 577, i);
    const main = [[0.02, -0.3]];
    for (let i = 1; i <= 6; i++) main.push([0.02 + (i & 1 ? 1 : -1) * (0.03 + 0.04 * r(i)), -0.3 + i * 0.09]);
    const br = (p, dx, dy, n, s0) => { const o = [[p[0], p[1]]]; let px = p[0], py = p[1]; for (let i = 0; i < n; i++) { px += dx * (0.8 + 0.4 * r(s0 + i)); py += dy * (0.8 + 0.4 * r(s0 + i + 7)) + (i & 1 ? 0.02 : -0.02); o.push([px, py]); } return o; };
    return [
      [main],
      [br(main[2], -0.08, 0.02, 3, 20), br(main[3], 0.08, 0.03, 3, 30)],
      [br(main[1], 0.07, -0.03, 2, 40), br(main[5], -0.07, 0.04, 2, 50), br(main[4], 0.06, 0.06, 2, 60), br(main[2], -0.06, -0.05, 2, 70)],
    ];
  }
  const URN_CRACKS = new Map();
  /** G.ART.drawUrn(ctx, x, y, size, o): the urn in a size x size box centred on (x, y).
   *  o: {wobble: rad (about the foot), crack: 0..1 (3 stages), rarity, glow: 0..1 (baked aura), rays: 0..1 (baked
   *  14 rays behind), raysRot: rad, seed}. */
  function drawUrn(ctx, x, y, size, o) {
    if (!ctx) return;
    if (!inited) initFx();
    o = o || EMPTY; x = num(x, 0); y = num(y, 0); size = num(size, 100);
    if (size <= 0) return;
    const rar = rarityKey(o.rarity), col = rarityCol(rar);
    ctx.save();
    try {
      const glow = clamp01(num(o.glow, 0)), rays = clamp01(num(o.rays, 0));
      if (rays > 0) {
        const rs = raysSprite(col);
        if (rs) { ctx.globalAlpha *= rays; blitR(ctx, rs, x, y, num(o.raysRot, 0), size * 0.95, size * 0.95); ctx.globalAlpha /= rays; }
      }
      if (glow > 0) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * glow * 0.85; blit(ctx, blobS(col), x, y, size * 0.62); ctx.globalAlpha = ga; }
      const wob = num(o.wobble, 0);
      ctx.translate(x, y + URN_FOOT * size); if (wob) ctx.rotate(wob); ctx.translate(0, -URN_FOOT * size);
      let sc = 1;
      if (typeof ctx.getTransform === 'function') { const m = ctx.getTransform(); sc = Math.hypot(m.a, m.b) || 1; }
      const px = clamp(Math.ceil(size * sc / 8) * 8, 16, 1024);
      const us = urnSprite(rar, px);
      if (us) { const w = us.W / px * size; ctx.drawImage(us.c, -w / 2, -w / 2, w, w); }
      else { ctx.scale(size, size); paintUrn(ctx, rar); ctx.scale(1 / size, 1 / size); }
      const crack = clamp01(num(o.crack, 0));
      if (crack >= 0.01) {
        const sd = num(o.seed, 1) | 0;
        let C = URN_CRACKS.get(sd);
        if (!C) { C = urnCracks(sd); if (URN_CRACKS.size > 16) URN_CRACKS.clear(); URN_CRACKS.set(sd, C); }
        const lines = crack >= 0.67 ? C[0].concat(C[1], C[2]) : (crack >= 0.34 ? C[0].concat(C[1]) : C[0]);
        ctx.save(); ctx.beginPath(); urnTrace(ctx, 0, 0, size); ctx.clip();
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.strokeStyle = INK; ctx.lineWidth = Math.max(1, size * 0.02); strokePolys(ctx, lines, 0, 0, size);
        ctx.strokeStyle = crack >= 0.67 ? WHITE : hexShade(col, 0.6); ctx.lineWidth = Math.max(0.6, size * 0.007);
        strokePolys(ctx, crack >= 0.67 ? lines : C[0], 0, 0, size);
        ctx.restore();
      }
    } catch (e) { warnOnce('drawUrn', e); }
    ctx.restore();
  }
  /** G.ART.urnBodyPath(ctx, cx, cy, size): adds the urn body's outline (no handles) to the current path; the shards
   *  of urnShards tile exactly this shape. */
  function urnBodyPath(ctx, cx, cy, size) { if (ctx) urnTrace(ctx, num(cx, 0), num(cy, 0), num(size, 100)); }
  // 12 shards tiling the urn body: a Voronoi split around 12 seeded points (deterministic), like heartShards
  const USHARDS = new Map();
  const N_USHARDS = 12;
  function urnShards(seed) {
    seed = num(seed, 1) | 0;
    const hit = USHARDS.get(seed);
    if (hit) return hit.map((s) => ({ pts: s.pts.map((p) => [p[0], p[1]]), cx: s.cx, cy: s.cy }));
    const H = urnPoly(), seeds = [];
    let minD = 0.16, tries = 0;
    while (seeds.length < N_USHARDS && tries < 4000) {
      const x = -0.3 + 0.6 * rnd(seed, tries * 2 + 1), y = -0.46 + 0.92 * rnd(seed, tries * 2 + 2);
      tries++;
      if (tries % 300 === 0) minD *= 0.85;
      if (!inPoly(H, x, y)) continue;
      let ok = true;
      for (const s of seeds) if (Math.hypot(s[0] - x, s[1] - y) < minD) { ok = false; break; }
      if (ok) seeds.push([x, y]);
    }
    while (seeds.length < N_USHARDS) seeds.push([0, (seeds.length - 6) * 0.05]);
    const out = [];
    for (let i = 0; i < seeds.length; i++) {
      let P = H;
      const a = seeds[i];
      for (let j = 0; j < seeds.length && P.length; j++) {
        if (j === i) continue;
        const b = seeds[j];
        P = clipHalf(P, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, b[0] - a[0], b[1] - a[1]);
      }
      const Q = [];
      for (const p of P) { const l = Q[Q.length - 1]; if (!l || Math.abs(l[0] - p[0]) > 1e-6 || Math.abs(l[1] - p[1]) > 1e-6) Q.push(p); }
      if (Q.length < 3) { Q.length = 0; Q.push([a[0], a[1]], [a[0] + 1e-4, a[1]], [a[0], a[1] + 1e-4]); }
      const c = polyCentroid(Q);
      out.push({ pts: Q, cx: c[0], cy: c[1] });
    }
    if (USHARDS.size > 16) USHARDS.clear();
    USHARDS.set(seed, out);
    return out.map((s) => ({ pts: s.pts.map((p) => [p[0], p[1]]), cx: s.cx, cy: s.cy }));
  }
  /** G.ART.drawUrnShard(ctx, shard, x, y, size, rot, alpha, rarity): one urnShards piece, its centroid at (x, y);
   *  size = the urn's box side. Drawn at (C.x + shard.cx·size, C.y + shard.cy·size) it starts exactly in place. */
  function drawUrnShard(ctx, shard, x, y, size, rot, alpha, rarity) {
    if (!ctx || !shard || !Array.isArray(shard.pts) || shard.pts.length < 3) return;
    size = num(size, 100); alpha = clamp01(num(alpha, 1));
    if (size <= 0 || alpha <= 0) return;
    const rar = rarityKey(rarity), col = rarityCol(rar);
    ctx.save();
    try {
      const scx = num(shard.cx, 0), scy = num(shard.cy, 0);
      ctx.globalAlpha *= alpha;
      ctx.translate(num(x, 0), num(y, 0)); ctx.rotate(num(rot, 0)); ctx.scale(size, size); ctx.translate(-scx, -scy);
      const path = () => { ctx.beginPath(); const P = shard.pts; ctx.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]); ctx.closePath(); };
      path(); ctx.fillStyle = col; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.fillStyle = hexShade(col, -0.32); ctx.fillRect(0.07, -1, 2, 2);
      urnBands(ctx, rar === 'common' ? '#C9862B' : hexShade(col, 0.25));
      ctx.restore();
      path(); ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(0.012, 1.6 / size); ctx.strokeStyle = INK; ctx.stroke();
    } catch (e) { warnOnce('drawUrnShard', e); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- spindle and thread (DUEL §4.7)
  function paintSpindle(g, x, y, size, spin) {
    const u = size, ink = inkCol, lw = Math.max(1, u * 0.018);
    const sx = (v) => x + v * u, sy = (v) => y + v * u;
    g.lineCap = 'round'; g.lineJoin = 'round';
    // shaft
    g.beginPath(); g.moveTo(sx(0), sy(-0.46)); g.lineTo(sx(0), sy(0.47));
    g.strokeStyle = ink; g.lineWidth = u * 0.06 + lw * 2; g.stroke();
    g.strokeStyle = '#B07A3A'; g.lineWidth = u * 0.06; g.stroke();
    // hook at the top
    g.beginPath(); g.arc(sx(0.035), sy(-0.46), u * 0.035, PI, PI * 2.2); g.strokeStyle = ink; g.lineWidth = lw * 2.2; g.stroke();
    // the cop of golden thread wound on the shaft
    const cop = (q) => { q.moveTo(sx(0), sy(-0.34)); q.bezierCurveTo(sx(0.2), sy(-0.26), sx(0.19), sy(0.06), sx(0), sy(0.12)); q.bezierCurveTo(sx(-0.19), sy(0.06), sx(-0.2), sy(-0.26), sx(0), sy(-0.34)); q.closePath(); };
    form(g, cop, '#FFC83D', '#C9862B', '#FFF3B0', lw * 1.6, u * 0.03, u * 0.012);
    g.save(); g.beginPath(); cop(g); g.clip();
    g.strokeStyle = '#C9862B'; g.lineWidth = lw * 0.9; g.beginPath();
    const ph = ((spin % TAU) + TAU) % TAU / TAU;
    for (let i = 0; i < 7; i++) {
      const yy = -0.32 + (i + ph) * 0.065;
      g.moveTo(sx(-0.22), sy(yy + 0.04)); g.lineTo(sx(0.22), sy(yy - 0.04));
    }
    g.stroke(); g.restore();
    // the whorl: a clay disc seen at an angle, its marks turning with spin
    const wy = 0.27;
    form(g, (q) => pE(q, sx(0), sy(wy), u * 0.2, u * 0.065, 0), '#C2622D', '#7A3A18', '#E8A070', lw * 1.6, u * 0.02, u * 0.008);
    g.fillStyle = '#1A1418';
    for (let i = 0; i < 4; i++) {
      const a = spin + i * PI / 2, front = Math.sin(a);
      if (front < -0.1) continue;
      g.beginPath(); pE(g, sx(Math.cos(a) * 0.15), sy(wy + front * 0.03), u * 0.018 * (0.6 + 0.4 * front), u * 0.012, 0); g.fill();
    }
  }
  /** G.ART.drawSpindle(ctx, x, y, size, spin): a drop spindle standing in a size-tall box centred on (x, y); spin: rad. */
  function drawSpindle(ctx, x, y, size, spin) {
    if (!ctx) return;
    size = num(size, 100);
    if (size <= 0) return;
    ctx.save();
    try { paintSpindle(ctx, num(x, 0), num(y, 0), size, num(spin, 0)); } catch (e) { warnOnce('drawSpindle', e); }
    ctx.restore();
  }
  const THREAD_PTS = new Float32Array(40);
  /** G.ART.drawThread(ctx, x0, y0, x1, y1, rarity, t): a living thread in the rarity colour from (x0, y0) to (x1, y1),
   *  wiggling with t (seconds); epic and legendary threads carry sparkles. Widths are in the context's units. */
  function drawThread(ctx, x0, y0, x1, y1, rarity, t) {
    if (!ctx) return;
    if (!inited) initFx();
    x0 = num(x0, 0); y0 = num(y0, 0); x1 = num(x1, 0); y1 = num(y1, 0); t = num(t, 0);
    const rar = rarityKey(rarity), col = rarityCol(rar);
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
    if (L < 0.5) return;
    ctx.save();
    try {
      const nx = -dy / L, ny = dx / L, A = Math.min(7, L * 0.04), n = 18;
      for (let i = 0; i <= n; i++) {
        const u = i / n, w = A * Math.sin(PI * u) * Math.sin(t * 9 + u * 9);
        THREAD_PTS[i * 2] = x0 + dx * u + nx * w; THREAD_PTS[i * 2 + 1] = y0 + dy * u + ny * w;
      }
      ctx.beginPath(); ctx.moveTo(THREAD_PTS[0], THREAD_PTS[1]);
      for (let i = 1; i <= n; i++) ctx.lineTo(THREAD_PTS[i * 2], THREAD_PTS[i * 2 + 1]);
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
      ctx.strokeStyle = col; ctx.lineWidth = 2.8; ctx.stroke();
      ctx.globalAlpha *= 0.7; ctx.strokeStyle = WHITE; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha /= 0.7;
      if (rar === 'epic' || rar === 'legendary') {
        const sp = spr(rar === 'legendary' ? 'spk_gold' : 'spk_purple', false, 0);
        for (let i = 0; i < 3; i++) {
          const u = (t * 0.7 + i / 3) % 1, j = Math.min(n - 1, Math.floor(u * n)), f = u * n - j;
          blit(ctx, sp, lerp(THREAD_PTS[j * 2], THREAD_PTS[j * 2 + 2], f), lerp(THREAD_PTS[j * 2 + 1], THREAD_PTS[j * 2 + 3], f), 1);
        }
      }
    } catch (e) { warnOnce('drawThread', e); }
    ctx.restore();
  }

  // ---------------------------------------------------------------- gacha icons (drawIcon 'variant', 'charm', ui ids)
  function tintedWeapon(g, V, w, cx, cy, k) {
    const main = V.tint.main;
    // the base weapon's emblem, recoloured with the relic's tint (painted on a scratch canvas, 'color' blend)
    const cv = g.canvas, off = cv && HAS_DOM ? mk(cv.width, cv.height) : null, msk = off ? mk(cv.width, cv.height) : null;
    if (off && msk && typeof g.getTransform === 'function') {
      const og = off.getContext('2d');
      og.setTransform(g.getTransform()); og.lineJoin = 'round'; og.lineCap = 'round';
      emblem(og, w[0], cx - (w[5] || 0) * 0.9, cy + (w[5] || 0) * 0.9, w[3] * k, w[1], w[2], false);
      msk.getContext('2d').drawImage(off, 0, 0);
      og.setTransform(1, 0, 0, 1, 0, 0);
      og.globalCompositeOperation = 'color'; og.fillStyle = main; og.fillRect(0, 0, off.width, off.height);
      og.globalCompositeOperation = 'destination-in'; og.drawImage(msk, 0, 0);
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(off, 0, 0); g.restore();
    } else emblem(g, w[0], cx, cy, w[3] * k, w[1], w[2], false);
  }
  function paintVariantIcon(g, id) {
    const V = variantDef(id);
    if (!V) { discBack(g, '#5A4E44', 44); star5(g, 50, 52, 24, '#FFD54A'); return; }
    const rc = rarityCol(V.rarity), main = V.tint.main;
    discBack(g, hexShade(main, -0.55), 46);
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.arc(50, 50, 45, 0, TAU); g.stroke();
    g.strokeStyle = rc; g.lineWidth = 3.4; g.stroke();
    const w = WI[V.weapon];
    if (w) {
      tintedWeapon(g, V, w, 50, 48, 0.84);
    }
    // the relic's decal on a roundel in the rarity colour
    F3(g, (q) => pC(q, 73, 73, 17), rc, 2.8, 2, 1);
    g.fillStyle = hexShade(main, -0.6); g.beginPath(); g.arc(73, 73, 12.5, 0, TAU); g.fill();
    g.save(); g.translate(73, 73); g.scale(2.1, 2.1); paintDecal(g, V.decal, main, V.tint.glow, 1.1); g.restore();
  }
  function charmDef(id) {
    const C = G.DATA && (G.DATA.CHARMS || (G.DATA.GACHA && G.DATA.GACHA.charms));
    if (!C) return null;
    if (C[id]) return C[id];
    for (const k in C) if (C[k] && (C[k].blessing === id || C[k].item === id)) return C[k];
    return null;
  }
  function paintCharmIcon(g, id) {
    const bid = typeof id === 'string' && id.indexOf('c:') === 0 ? id.slice(2) : id;
    const C = charmDef(bid), b = BLESS[bid] || (C && BLESS[C.blessing]);
    let col = (C && typeof C.color === 'string' && C.color[0] === '#') ? C.color : (b ? b[0] : '#7A5A3A');
    // a votive tablet: a stone stele with a pediment, the god's colour panel and symbol
    const stele = (q) => { q.moveTo(16, 30); q.lineTo(50, 7); q.lineTo(84, 30); q.lineTo(84, 92); q.lineTo(16, 92); q.closePath(); };
    F3(g, stele, '#E8DEC4', 3.4, 5, 2);
    F3(g, (q) => { q.moveTo(26, 30); q.lineTo(50, 15); q.lineTo(74, 30); q.closePath(); }, col, 2.4, 1.6, 0.8);
    F3(g, (q) => pR(q, 24, 36, 52, 48, 5), col, 2.8, 3, 1.2);
    if (b) { g.save(); g.translate(50, 60); g.scale(0.5, 0.5); g.translate(-50, -50); b[1](g); g.restore(); }
    else star5(g, 50, 60, 16, '#FFD54A');
    // acroteria and an offering flame on the pediment
    g.fillStyle = '#FFC83D'; g.strokeStyle = INK; g.lineWidth = 2;
    for (const px of [16, 84]) { g.beginPath(); g.arc(px, 30, 4, 0, TAU); g.fill(); g.stroke(); }
    g.save(); g.translate(50, 9); g.scale(0.9, 0.9); E_flame(g, PF.fire, 1); g.restore();
  }
  function gSpindleIcon(g) { paintSpindle(g, 50, 52, 88, 0.6); }
  function gFleece(g) {
    const C = [[34, 50, 15], [50, 40, 17], [66, 50, 15], [42, 62, 14], [58, 63, 14], [26, 60, 10], [74, 60, 10]];
    F3(g, (q) => { for (const c of C) pC(q, c[0], c[1], c[2]); }, '#FFC83D', 3, 4, 1.6);
    F3(g, (q) => { for (const c of C) pC(q, c[0], c[1], c[2] - 1); }, '#FFC83D', 0, 3, 1.4);
    g.strokeStyle = '#B8860B'; g.lineWidth = 2.2; g.beginPath();
    for (const c of C) { g.moveTo(c[0] + c[2] * 0.45, c[1]); g.arc(c[0], c[1], c[2] * 0.45, 0, PI * 1.5); }
    g.stroke();
    g.fillStyle = WHITE; g.beginPath(); pStar(g, 30, 30, 7, 1.6, 0); pStar(g, 76, 34, 5, 1.2, 0); g.fill();
  }
  function gFavour(g) {
    star5(g, 50, 54, 34, '#FFC83D');
    g.fillStyle = WHITE; g.strokeStyle = INK; g.lineWidth = 2;
    for (const s of [[18, 22, 8], [82, 24, 7], [84, 76, 6]]) { g.beginPath(); pStar(g, s[0], s[1], s[2], s[2] * 0.25, 0); g.fill(); g.stroke(); }
  }
  function gLoom(g) {
    // a warp-weighted loom: two uprights, a cloth beam, warp threads with clay weights, a golden weft band
    F3(g, (q) => { pR(q, 14, 10, 9, 84, 3); pR(q, 77, 10, 9, 84, 3); }, '#8A5A2E', 2.8, 2, 0.8);
    F3(g, (q) => pR(q, 8, 14, 84, 10, 4), '#A87449', 2.8, 2, 0.8);
    g.strokeStyle = '#F2E6C8'; g.lineWidth = 2;
    g.beginPath(); for (let i = 0; i < 8; i++) { const x = 28 + i * 6.3; g.moveTo(x, 24); g.lineTo(x, 74); } g.stroke();
    F3(g, (q) => pR(q, 25, 36, 50, 16, 2), '#FFC83D', 2.4, 1.6, 0.8);
    g.strokeStyle = '#C9862B'; g.lineWidth = 1.4; g.beginPath(); for (let i = 0; i < 3; i++) { g.moveTo(27, 40 + i * 4.4); g.lineTo(73, 40 + i * 4.4); } g.stroke();
    for (let i = 0; i < 8; i++) F3(g, (q) => pC(q, 28 + i * 6.3, 78 + (i & 1) * 3, 3.6), '#C2622D', 1.6, 1, 0.5);
  }
  function gWingedSandal(g) { gSandal(g, '#B07A3A', '#FFF4D6'); }

  // ================================================================ GODS.md (G5): the 11 gacha-only runners and the fox
  // Projectiles, effects, allies and icons for the Olympians' weapons and ultimates, the Teumessian Fox's glow trail
  // and the heart sparkle of the heart fly-up. Flat fills and cached sprites only (no per-frame gradients or filters).
  const ZP = {
    bolt: pal(['#FFF27A', '#C8A02A', '#FFFFFF'], ['#9FE0FF', '#3A86C8', '#FFFFFF'], null, { ink: '#1A2A5A', glow: '#9FE0FF' }),
    trident: pal(K.gold, ['#2E9C8F', '#16605A', '#7FD8C8'], null, { glow: '#BFF6EE' }),
    soul: pal(['#AFC0CF', '#5E6E80', '#EEF4FA'], null, null, { glow: '#FF8A3D', core: '#FF8A3D' }),
    owl: pal(K.silver, K.shaft, ['#D8D2B8', '#9A9478', '#FFFFFF']),
    sun: pal(K.gold, ['#F2C14E', '#B8860B', '#FFF4D6'], ['#FF8A2A', '#C8501A', '#FFE0A0']),
    silver: pal(K.silver, ['#C9D6E8', '#7A8AA8', '#FFFFFF'], ['#3B3F8C', '#22245A', '#8A8ED8']),
    plague: pal(['#9ACD4A', '#4E7A1E', '#E0F5A0'], ['#6A5A3A', '#3A2E1E', '#A08A60'], ['#6A3E8C', '#3A1E50', '#A87AC8']),
    cadu: pal(K.gold, K.white, ['#6BCB3A', '#2E7A1E', '#C8F59A'], { glow: '#FFF4D6' }),
    harpe: pal(K.silver, K.wood, K.gold),
    spit: pal(['#9CE05A', '#3E8C4A', '#E8FFC8'], null, null, { glow: '#C9F27A' }),
    bronze: pal(K.bronze, ['#9E2A2A', '#5E1414', '#D8604A'], K.gold),
    aegis: pal(['#C9A24A', '#7A5A1E', '#F2DC8A'], ['#8DBF7A', '#3E6A30', '#C9F27A'], K.silver),
    mirror: pal(['#DDE6EE', '#8A9AA8', '#FFFFFF'], ['#B23A2E', '#6E1A12', '#E07A5A'], K.gold),
    gaze: pal(['#F2E25A', '#B89A1A', '#FFF8C0'], ['#8DBF7A', '#3E6A30', '#C9F27A'], null, { ink: '#1A2A10' }),
    wave: pal(['#2E9CD8', '#1F4E8C', '#9FE0FF'], K.white, null),
    hound: pal(['#3A2E36', '#1A1218', '#6A5A64'], ['#B8361E', '#6E1A0A', '#FF8A3D'], null, { ink: '#0C0A10' }),
    myrm: pal(K.bronze, ['#2C5DA8', '#1A3A6E', '#6A94D8'], K.gold),
    cattle: pal(['#F2EEE6', '#B8AC98', '#FFFFFF'], ['#8A5A3A', '#5A3A22', '#B07A52'], K.gold, { ink: '#5A3A22' }),
    hind: pal(K.gold, ['#E0A040', '#8A5A1E', '#FFF3B0'], K.ivory, { ink: '#7A5A1E' }),
    owlBird: pal(['#C9B89A', '#7A6A52', '#F2E8D0'], K.ivory, K.gold, { ink: '#2A2018' }),
    moon: pal(K.silver, ['#C9D6E8', '#7A8AA8', '#FFFFFF'], null, { glow: '#E8EEF5' }),
  };
  function Z_bolt(g, P, f) {
    if (f) g.scale(1, -1);
    const path = (q) => { q.moveTo(-19, -2); q.lineTo(-4, -6.4); q.lineTo(-5, -1.6); q.lineTo(8, -5.4); q.lineTo(6.2, -0.6); q.lineTo(20, 0); q.lineTo(4, 4.8); q.lineTo(5.6, 0.6); q.lineTo(-7, 4.8); q.lineTo(-6, 0.8); q.closePath(); };
    form(g, path, P.a, P.aD, P.aL, iw(1.2), 1.4, 0.8);
    g.strokeStyle = WHITE; g.lineWidth = 1; g.beginPath(); g.moveTo(-15, -1.8); g.lineTo(-4.6, -4); g.lineTo(-4.6, -1); g.lineTo(6.6, -3.2); g.lineTo(6, 0.2); g.lineTo(15, 0.2); g.stroke();
  }
  function Z_trident(g, P) {
    form(g, (q) => pR(q, -32, -1.3, 46, 2.6, 1.2), P.b, P.bD, P.bL, iw(1), 1, 0.5);
    form(g, (q) => { q.moveTo(12, -8); q.quadraticCurveTo(15, 0, 12, 8); q.lineTo(15, 8); q.quadraticCurveTo(18, 0, 15, -8); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 1, 0.5);
    const prong = (y, L) => form(g, (q) => { q.moveTo(14, y - 1.2); q.lineTo(L - 4, y - 1.2); q.lineTo(L - 4, y - 3.2); q.lineTo(L, y); q.lineTo(L - 4, y + 3.2 * (y === 0 ? 1 : 0.2)); q.lineTo(L - 4, y + 1.2); q.lineTo(14, y + 1.2); q.closePath(); }, P.a, P.aD, P.aL, iw(0.9), 0.8, 0.5);
    prong(-7, 25); prong(7, 25); prong(0, 30);
    form(g, (q) => pC(q, -32, 0, 2.2), P.a, P.aD, P.aL, iw(0.8), 0.6, 0.3);
  }
  function Z_caduceus(g, P, f) {
    const fl = f ? 1.6 : -1.2;
    const wing = (sy) => form(g, (q) => { q.moveTo(-1, 0); q.bezierCurveTo(-6, sy * (6 + fl), -14, sy * (8 + fl), -15, sy * (3 + fl * 0.5)); q.lineTo(-11, sy * 2.6); q.lineTo(-12.5, sy * 0.8); q.closePath(); }, P.b, P.bD, P.bL, iw(0.9), 1, 0.5);
    wing(-1); wing(1);
    form(g, (q) => pC(q, 1, 0, 5), P.a, P.aD, P.aL, iw(1.1), 1.6, 0.8);
    g.strokeStyle = P.c; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-3, -3); g.quadraticCurveTo(1, 1, 5, -3); g.moveTo(-3, 3); g.quadraticCurveTo(1, -1, 5, 3); g.stroke();
    g.fillStyle = WHITE; g.beginPath(); g.arc(-0.4, -1.6, 1.3, 0, TAU); g.fill();
  }
  function Z_harpe(g, P) {
    form(g, (q) => { q.moveTo(-3, 7); q.bezierCurveTo(-15, 3, -12, -13, 4, -12.5); q.bezierCurveTo(-5, -8.5, -6.5, 1, 1.4, 5); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), 1.6, 0.8);
    form(g, (q) => { q.moveTo(-3.6, 5); q.lineTo(1.6, 4); q.lineTo(6, 12.5); q.lineTo(3.4, 13.8); q.closePath(); }, P.b, P.bD, P.bL, iw(1), 0.8, 0.4);
    form(g, (q) => pR(q, -4.2, 3.6, 7, 2.4, 1), P.c, P.cD, P.cL, iw(0.8), 0.5, 0.3);
  }
  function Z_spit(g, P) {
    streak(g, -16, -3, 4, '#C9F27A', 0.5);
    form(g, (q) => { q.moveTo(6, 0); q.bezierCurveTo(6, -4.4, 0, -5, -3, -3); q.quadraticCurveTo(-9, 0, -3, 3); q.bezierCurveTo(0, 5, 6, 4.4, 6, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 1.4, 0.7);
    g.fillStyle = WHITE; g.beginPath(); g.arc(2.4, -1.6, 1.2, 0, TAU); g.fill();
  }
  function Z_bident(g, P) {
    form(g, (q) => pR(q, -30, -1.3, 42, 2.6, 1.2), P.b, P.bD, P.bL, iw(1), 1, 0.5);
    form(g, (q) => { q.moveTo(10, -6.5); q.lineTo(14, -6.5); q.lineTo(14, 6.5); q.lineTo(10, 6.5); q.closePath(); }, P.a, P.aD, P.aL, iw(0.9), 0.8, 0.4);
    for (const y of [-5, 5]) form(g, (q) => { q.moveTo(13, y - 1.3); q.lineTo(24, y - 1.3); q.lineTo(28, y); q.lineTo(24, y + 1.3); q.lineTo(13, y + 1.3); q.closePath(); }, P.a, P.aD, P.aL, iw(0.9), 0.8, 0.4);
  }
  function Z_sword(g, P) {
    form(g, (q) => { q.moveTo(-6, -2); q.lineTo(20, -2.2); q.lineTo(26, 0); q.lineTo(20, 2.2); q.lineTo(-6, 2); q.closePath(); }, '#E6EEF5', '#9AA6B4', WHITE, iw(1), 1.2, 0.6);
    form(g, (q) => pR(q, -8, -6.5, 3, 13, 1), P.c, P.cD, P.cL, iw(0.9), 0.6, 0.3);
    form(g, (q) => pR(q, -17, -1.8, 10, 3.6, 1.4), P.b, P.bD, P.bL, iw(0.9), 0.6, 0.3);
    form(g, (q) => pC(q, -18, 0, 2.6), P.c, P.cD, P.cL, iw(0.8), 0.5, 0.3);
  }
  function Z_aegis(g, P) {
    form(g, (q) => pC(q, 0, 0, 15), P.a, P.aD, P.aL, iw(1.3), 3, 1.2);
    form(g, (q) => pC(q, 0, 0, 7.5), P.b, P.bD, P.bL, iw(1), 1.2, 0.6);
    g.fillStyle = inkCol; g.beginPath(); g.arc(-2.6, -1.4, 1.2, 0, TAU); g.arc(2.6, -1.4, 1.2, 0, TAU); g.fill();
    g.strokeStyle = P.bD; g.lineWidth = 1.2; g.beginPath();
    for (let i = 0; i < 4; i++) { const a = -PI / 4 + i * PI / 2; const c = Math.cos(a), s = Math.sin(a); g.moveTo(c * 7.8, s * 7.8); g.quadraticCurveTo(c * 10 - s * 2, s * 10 + c * 2, c * 12, s * 12); }
    g.stroke();
  }
  function Z_mirror(g, P) {
    form(g, (q) => pC(q, 0, 0, 14), P.c, P.cD, P.cL, iw(1.3), 2, 1);
    form(g, (q) => pC(q, 0, 0, 11), P.a, P.aD, P.aL, iw(0.9), 2.4, 1.4);
    g.strokeStyle = WHITE; g.lineWidth = 2; g.beginPath(); g.moveTo(-6, -2); g.lineTo(-2, -6); g.moveTo(-5, 3); g.lineTo(3, -5); g.stroke();
  }
  function Z_gaze(g, P) {
    form(g, (q) => { q.moveTo(-15, 0); q.quadraticCurveTo(0, -12, 15, 0); q.quadraticCurveTo(0, 12, -15, 0); q.closePath(); }, '#F5F0DC', '#B3A78A', WHITE, iw(1.2), 1.4, 0.6);
    form(g, (q) => pC(q, 0, 0, 6.5), P.a, P.aD, P.aL, iw(1), 1, 0.5);
    g.fillStyle = inkCol; g.beginPath(); pE(g, 0, 0, 1.3, 5, 0); g.fill();
    g.strokeStyle = P.b; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-15, -6); g.quadraticCurveTo(-8, -13, -1, -12); g.moveTo(15, -6); g.quadraticCurveTo(8, -13, 1, -12); g.stroke();
  }
  function Z_waveIc(g, P) {
    form(g, (q) => { q.moveTo(-18, 10); q.bezierCurveTo(-16, -6, -2, -14, 10, -10); q.bezierCurveTo(18, -7, 16, 3, 8, 3); q.bezierCurveTo(2, 3, 2, -4, 7, -4); q.bezierCurveTo(-4, -6, -8, 4, -6, 10); q.closePath(); }, P.a, P.aD, P.aL, iw(1.2), 2, 1);
    g.fillStyle = WHITE; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(-12 + i * 6, 10 + (i & 1), 2, 0, TAU); g.fill(); }
  }
  function Z_hound(g, P, f) {
    const ph = ((f || 0) / 4) * TAU, by = -14;
    const leg = (x, phs, far) => { const s = Math.sin(ph + phs); limb(g, [x, by + 3, x + s * 5, by + 9, x + s * 7, 0], 2.6, far ? P.aD : P.a, null); };
    leg(-9, PI + 0.6, true); leg(9, 0.6, true);
    form(g, (q) => { q.moveTo(-12, by - 2); q.quadraticCurveTo(-20, by - 8, -24, by - 4 + Math.sin(ph) * 2); q.quadraticCurveTo(-19, by - 3, -12, by + 2); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 1, 0.4);
    form(g, (q) => pE(q, 0, by, 13, 6, 0), P.a, P.aD, P.aL, iw(1.3), 3, 1);
    form(g, (q) => { q.moveTo(9, by - 3); q.quadraticCurveTo(13, by - 12, 19, by - 10); q.lineTo(25, by - 7); q.quadraticCurveTo(25, by - 3, 20, by - 3); q.quadraticCurveTo(15, by + 1, 10, by + 3); q.closePath(); }, P.a, P.aD, P.aL, iw(1.2), 2, 0.8);
    form(g, (q) => pP(q, [15, by - 10, 15.5, by - 17, 19, by - 11]), P.a, P.aD, P.aL, iw(0.9), 0.6, 0.3);
    g.fillStyle = P.bL; g.beginPath(); g.arc(19.5, by - 8, 1.4, 0, TAU); g.fill();
    g.strokeStyle = P.b; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-6, by - 5); g.lineTo(-2, by - 8); g.lineTo(2, by - 5); g.lineTo(6, by - 8); g.stroke();
    leg(-7, PI, false); leg(11, 0, false);
  }
  function Z_owlBird(g, P, f) {
    const w = f > 1 || f % 1 || f < 0 ? f : f ? 0.4 : -0.6;   // ANIM P2: any beat of the wings (four of them in defineShotSprites)
    for (const sy of [-1, 1]) form(g, (q) => { q.moveTo(0, sy * 2); q.quadraticCurveTo(-6, sy * (10 + w * 4), -13, sy * (7 + w * 6)); q.quadraticCurveTo(-7, sy * 3, -2, sy * 0.5); q.closePath(); }, P.a, P.aD, P.aL, iw(0.9), 1, 0.4);
    form(g, (q) => pE(q, 0, 0, 7, 5.5, 0), P.a, P.aD, P.aL, iw(1.1), 1.6, 0.6);
    g.fillStyle = P.b; g.beginPath(); g.arc(3, -2.2, 2.4, 0, TAU); g.arc(3, 2.2, 2.4, 0, TAU); g.fill();
    g.fillStyle = inkCol; g.beginPath(); g.arc(3.6, -2.2, 1.1, 0, TAU); g.arc(3.6, 2.2, 1.1, 0, TAU); g.fill();
    g.fillStyle = P.c; g.beginPath(); pP(g, [6, -0.8, 8.6, 0, 6, 0.8]); g.fill();
  }
  function Z_hind(g, P, f) {
    E_quad(g, P, f, false, false);
    const by = -27;
    g.lineCap = 'round';
    for (const d of [0, 1]) {
      g.beginPath(); g.moveTo(22 - d * 2, by - 20); g.lineTo(19 - d * 4, by - 29); g.moveTo(20.5 - d * 3, by - 24.5); g.lineTo(16 - d * 3, by - 26.5); g.moveTo(19.6 - d * 4, by - 27.6); g.lineTo(23 - d * 4, by - 32);
      g.strokeStyle = inkCol; g.lineWidth = iw(3); g.stroke(); g.strokeStyle = P.c; g.lineWidth = 1.5; g.stroke();
    }
  }
  function defineGodSprites() {
    def('bolt', 46, 18, 23, 9, 2, Z_bolt, ZP.bolt, { halo: '#9FE0FF', hr: 22, hry: 9, ha: 0.55, fit: 40 });
    def('trident', 70, 24, 38, 12, 1, Z_trident, ZP.trident, { halo: '#BFF6EE', hr: 30, hry: 9, ha: 0.35, fit: 62 });
    def('soul', 32, 20, 20, 10, 2, E_wisp, ZP.soul, { halo: '#FF8A3D', hr: 10, ha: 0.45, fit: 24 });
    def('owlspear', 60, 12, 34, 6, 1, (g, P) => E_spear(g, P, 42, 11, 3.2), ZP.owl, { halo: '#E8EEF5', hr: 26, hry: 6, ha: 0.35, fit: 50 });
    def('sunarrow', 54, 14, 33, 7, 1, (g, P) => E_arrow(g, P, 30), ZP.sun, { halo: '#FFD54A', hr: 20, hry: 7, ha: 0.5, fit: 32 });
    def('silverarrow', 54, 14, 33, 7, 1, (g, P) => E_arrow(g, P, 30), ZP.silver, { halo: '#E8EEF5', hr: 18, hry: 6, ha: 0.45, fit: 32 });
    def('plaguearrow', 54, 14, 33, 7, 1, (g, P) => E_arrow(g, P, 30), ZP.plague, { halo: '#C9F27A', hr: 18, hry: 6, ha: 0.4, fit: 32 });
    def('caduceus', 34, 26, 18, 13, 2, Z_caduceus, ZP.cadu, { halo: '#FFF4D6', hr: 13, ha: 0.5, fit: 28 });
    def('harpe', 30, 30, 15, 15, 1, Z_harpe, ZP.harpe, { halo: '#E8EEF5', hr: 14, ha: 0.35, fit: 28 });
    def('spit', 30, 14, 18, 7, 1, Z_spit, ZP.spit, { halo: '#C9F27A', hr: 9, ha: 0.45, fit: 18 });
    def('bident', 64, 18, 34, 9, 1, Z_bident, pal(['#4A4656', '#2A2433', '#8A8498'], K.shaft), { halo: '#FF8A3D', hr: 26, hry: 8, ha: 0.3, fit: 58 });
    def('zsword', 50, 16, 24, 8, 1, Z_sword, ZP.bronze, { fit: 46 });
    def('aegis', 34, 34, 17, 17, 1, Z_aegis, ZP.aegis, { fit: 32 });
    def('zmirror', 32, 32, 16, 16, 1, Z_mirror, ZP.mirror, { halo: '#FFFFFF', hr: 15, ha: 0.4, fit: 30 });
    def('zgaze', 34, 28, 17, 15, 1, Z_gaze, ZP.gaze, { fit: 32 });
    def('zwave', 40, 28, 20, 14, 1, Z_waveIc, ZP.wave, { fit: 38 });
    def('hound', 54, 30, 26, 28, 4, Z_hound, ZP.hound, { noHalo: true, fit: 48 });
    def('hound_b', 34, 46, 17, 43, 4, PB_houndBack, ZP.hound, { noHalo: true });   // BOSSES2 PB: seen from behind
    for (const q of [['bull', PL.spiritP], ['cattle', ZP.cattle], ['hind', ZP.hind], ['rider', PL.spiritP]]) def(q[0] + '_b', 64, 92, 32, 88, 4, (g, P, f) => PB_quadBack(g, P, f, q[0]), q[1], { noHalo: true });
    def('zowl', 30, 26, 15, 13, 2, Z_owlBird, ZP.owlBird, { halo: '#FFF4D6', hr: 12, ha: 0.4, fit: 26 });
    def('cattle', 84, 56, 38, 52, 4, (g, P, f) => E_quad(g, P, f, true, false), ZP.cattle, { noHalo: true, fit: 70 });
    def('hind', 80, 72, 36, 66, 4, Z_hind, ZP.hind, { noHalo: true, fit: 64 });
    def('myrm', 46, 52, 17, 48, 6, (g, P, f) => E_warrior(g, P, f, f < 4 ? 0 : (f === 4 ? 1 : 2), true), ZP.myrm, { fit: 46 });
    def('myrm_f', 40, 60, 20, 56, 5, (g, P, f) => E_warriorFB(g, P, f, false, true), ZP.myrm);
    def('myrm_b', 40, 60, 20, 56, 5, (g, P, f) => E_warriorFB(g, P, f, true, true), ZP.myrm);
    def('hspark', 14, 14, 7, 7, 1, sparkle('#FF3B5C', '#FFE0E8'), HOST, { noHalo: true });
  }

  // ---- shared vector helpers (flat fills; strokes with an ink under-pass)
  const ZZ = new Float32Array(64);
  function zigPts(x0, y0, x1, y1, sd, amp, n) {
    const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    n = Math.min(31, Math.max(2, n || Math.round(L / 16)));
    for (let i = 0; i <= n; i++) {
      const f = i / n, off = (i === 0 || i === n) ? 0 : (rnd(sd, i) - 0.5) * amp * 2;
      ZZ[i * 2] = x0 + dx * f + nx * off; ZZ[i * 2 + 1] = y0 + dy * f + ny * off;
    }
    return n;
  }
  function zigStroke(ctx, n, col, w, al) {
    const ga = ctx.globalAlpha;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(ZZ[0], ZZ[1]); for (let i = 1; i <= n; i++) ctx.lineTo(ZZ[i * 2], ZZ[i * 2 + 1]);
    ctx.globalAlpha = ga * al * 0.45; ctx.strokeStyle = INK; ctx.lineWidth = w + 4; ctx.stroke();
    ctx.globalAlpha = ga * al; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke();
    ctx.strokeStyle = WHITE; ctx.lineWidth = Math.max(1, w * 0.35); ctx.stroke();
    ctx.globalAlpha = ga;
  }
  // a lightning bolt between two points, flickering ~30 times a second; branch = short forks
  function boltLine(ctx, x0, y0, x1, y1, sd, amp, w, col, al, branch) {
    if (al <= 0) return;
    const fl = (Math.floor(NOW * 30) & 3) * 17;
    const n = zigPts(x0, y0, x1, y1, sd + fl, amp, 0);
    zigStroke(ctx, n, col, w, al);
    if (branch) {
      const bx = [], by = [];
      for (let b = 0; b < branch; b++) { const i = 1 + ((rnd(sd + fl, 40 + b) * (n - 1)) | 0); bx.push(ZZ[i * 2]); by.push(ZZ[i * 2 + 1]); }
      for (let b = 0; b < branch; b++) {
        const a = Math.atan2(y1 - y0, x1 - x0) + (rnd(sd + fl, 50 + b) - 0.5) * 2.2, L = 18 + 26 * rnd(sd, 60 + b);
        const m = zigPts(bx[b], by[b], bx[b] + Math.cos(a) * L, by[b] + Math.sin(a) * L, sd + fl + 90 + b, amp * 0.4, 3);
        zigStroke(ctx, m, col, w * 0.55, al * 0.85);
      }
    }
  }
  function jagRing(ctx, x, y, R, jag, n, fill, edge, light, al, sd) {
    if (R <= 1 || al <= 0) return;
    if (LENS.k > 0 && R * LENS.k > (FLAT > 0 ? 32 : 40)) { ringWedges(ctx, x, y, R, 5 / LENS.k, edge, al, sd * 0.7); if (light && FLAT > 0) ringWedges(ctx, x, y, R * 0.88, 2 / LENS.k, light, al * 0.9, sd * 0.7 + 2); return; }   // ANIM P2, L1
    const ga = ctx.globalAlpha;
    ctx.beginPath();
    for (let k = 0; k <= n; k++) {
      const a = k * TAU / n, rr = R + (k & 1 ? jag : -jag * 0.3) * (sd ? 0.6 + 0.8 * rnd(sd, k % n) : 1);
      const q = onRoad(x + Math.cos(a) * rr, y + Math.sin(a) * rr); if (k === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]);
    }
    ctx.closePath();
    if (fill && R < 150) { ctx.globalAlpha = ga * al * 0.18; ctx.fillStyle = fill; ctx.fill(); }   // big rings: strokes only (fill rate)
    ctx.globalAlpha = ga * al * 0.5; ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
    ctx.globalAlpha = ga * al * 0.95; ctx.lineWidth = 3.4; ctx.strokeStyle = edge; ctx.stroke();
    if (light) { ctx.lineWidth = 1.2; ctx.strokeStyle = light; ctx.beginPath(); arcP(ctx, x, y, Math.max(1, R - 4), PI * 1.05, PI * 1.65); ctx.stroke(); }
    ctx.globalAlpha = ga;
  }
  // a sweeping crescent (melee cones): the blade's arc from ang - spread/2 grows across the cone as p runs 0 -> 1
  function sweepArc(ctx, x, y, ang, spread, len, p, fill, edge, inner) {
    if (len <= 2) return;
    const h = spread / 2, sw = eOut3(clamp01(p * 1.7)), a0 = ang - h, a1 = a0 + Math.max(0.05, spread * sw);
    const al = p < 0.55 ? 1 : clamp01((1 - p) / 0.45), th = len * (inner || 0.3), n = 14;
    const ga = ctx.globalAlpha;
    // a crescent: the outer edge on the full reach, the inner edge bulging in, both ends tapered to a point
    ctx.beginPath();
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); }
    for (let i = n; i >= 0; i--) { const f = i / n, a = a0 + (a1 - a0) * f, r = len - th * Math.sin(PI * (0.15 + 0.85 * f)); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    ctx.closePath();
    ctx.globalAlpha = ga * al * 0.85; ctx.fillStyle = fill; ctx.fill();
    ctx.globalAlpha = ga * al * 0.7; ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.globalAlpha = ga * al; ctx.strokeStyle = edge; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, len - 2, a0 + (a1 - a0) * 0.2, a1); ctx.stroke();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(x, y, len - 2, a0 + (a1 - a0) * 0.6, a1); ctx.stroke();
    ctx.globalAlpha = ga;
  }
  function coneFan(ctx, x, y, ang, spread, len, al, fill, edge, T) {
    if (len <= 2 || al <= 0) return;
    const h = spread / 2, ga = ctx.globalAlpha;
    ctx.beginPath(); ctx.moveTo(x, y); arcP(ctx, x, y, len, ang - h, ang + h, true); ctx.closePath();
    ctx.globalAlpha = ga * al * 0.24; ctx.fillStyle = fill; ctx.fill();
    ctx.globalAlpha = ga * al * 0.85; if (LENS.k > 0 && len * LENS.k > 96) coneEdge(ctx, x, y, len, ang, h, edge, 2); else { ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke(); }   // ANIM P2, L1
    for (let i = 0; i < 3; i++) {
      const ph = (T * 1.2 + i / 3) % 1, rr = len * ph;
      if (rr < 4) continue;
      ctx.globalAlpha = ga * al * (1 - ph) * 0.9; ctx.lineWidth = 3 - i * 0.6;
      ctx.beginPath(); arcP(ctx, x, y, rr, ang - h * 0.9, ang + h * 0.9); ctx.stroke();
    }
    ctx.globalAlpha = ga;
  }
  function progOf(s) {
    if (typeof s.t01 === 'number') return clamp01(s.t01);
    if (typeof s.prog === 'number') return clamp01(s.prog);
    const li = lifeInfo(s); return li.p >= 0 ? li.p : -1;
  }
  function phaseOf(s, sub) { return sub || (typeof s.phase === 'string' ? s.phase : ''); }
  function zoneish(ph) { return zoneSub(ph) || ph === 'trail' || ph === 'water' || ph === 'flood' || ph === 'cloud'; }
  function burstish(ph) { return burstSub(ph) || ph === 'flash' || ph === 'strike' || ph === 'arc' || ph === 'pulse' || ph === 'end'; }

  // ---- heart sparkle (UI fly-up and the fox): t 0..1 over the sparkle's life; drawn at (x, y) in the caller's units
  function heartSparkle(ctx, x, y, t, size) {
    if (!ctx) return;
    if (!inited) initFx();
    t = clamp01(num(t, 0)); x = num(x, 0); y = num(y, 0);
    const k = num(size, 1) * (t < 0.2 ? eOut(t / 0.2) * 1.15 : 1.15 - 0.55 * (t - 0.2) / 0.8);
    const al = t < 0.6 ? 1 : (1 - t) / 0.4;
    if (al <= 0 || k <= 0) return;
    ctx.save();
    try {
      ctx.globalAlpha *= al;
      ctx.translate(x, y); ctx.rotate(t * 2.2);
      ctx.fillStyle = '#FFB3C1'; ctx.beginPath(); pStar(ctx, 0, 0, 7 * k, 1.8 * k, -PI / 2); ctx.fill();
      ctx.fillStyle = '#FF3B5C'; ctx.beginPath(); pStar(ctx, 0, 0, 5 * k, 1.3 * k, -PI / 2); ctx.fill();
      ctx.fillStyle = WHITE; ctx.beginPath(); ctx.arc(0, 0, 1.5 * k, 0, TAU); ctx.fill();
    } catch (e) { warnOnce('heartSparkle', e); }
    ctx.restore();
  }

  // ---- effects (drawEffect kinds); FX[kind](ctx, x, y, s, p, seed)
  FX.lightning_strike = function (ctx, x, y, s, p, sd) {
    const H = num(s.h, num(s.height, 240)), R = num(s.r, 70), al = p < 0.45 ? 1 : clamp01((0.75 - p) / 0.3);
    const ox = x + (rnd(sd, 3) - 0.5) * 60;
    if (p < 0.1) flashDisc(ctx, x, y - H * 0.4, H * 0.35, (1 - p / 0.1) * 0.35, '#CFEFFF');
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.3 * (1 - p); ctx.fillStyle = INK; ctx.beginPath(); pE(ctx, x, y, R * 0.55, R * 0.22, 0); ctx.fill(); ctx.globalAlpha = ga;
    boltLine(ctx, ox, y - H, x, y, sd, 20, 5, s.color || '#9FE0FF', al, 2);
    FX_BURST(ctx, x, y, R, p, 'shock', sd, null);
  };
  FX.sky_strike = FX.lightning_strike; FX.thunder = FX.lightning_strike; FX.zeus_strike = FX.lightning_strike;
  FX.chain_lightning = function (ctx, x, y, s, p, sd) {
    const pts = Array.isArray(s.points) ? s.points : (Array.isArray(s.targets) ? s.targets : null);
    const al = 1 - p * p;
    if (pts && pts.length) {
      let px = x, py = y;
      for (let i = 0; i < pts.length && i < 12; i++) {
        const qx = num(ptX(pts[i]), px), qy = num(ptY(pts[i]), py);
        boltLine(ctx, px, py, qx, qy, sd + i * 13, 12, 3.4, s.color || '#9FE0FF', al * (1 - i * 0.06), 0);
        flashDisc(ctx, qx, qy, 16, (1 - p) * 0.8, '#CFEFFF');
        px = qx; py = qy;
      }
      return;
    }
    const x2 = num(s.x2, x + 120), y2 = num(s.y2, y);
    boltLine(ctx, x, y, x2, y2, sd, 12, 3.4, s.color || '#9FE0FF', al, 1);
    flashDisc(ctx, x2, y2, 16, (1 - p) * 0.8, '#CFEFFF');
  };
  FX.chain = FX.chain_lightning; FX.arc_lightning = FX.chain_lightning; FX.bolt_arc = FX.chain_lightning; FX.zap = FX.chain_lightning;
  FX.storm_tint = function (ctx, x, y, s, p) {
    // the Wrath of Olympus sky: a flat blue-grey wash over the given box (core passes w/h, default the whole view)
    const w = num(s.w, viewW() * 1.6), h = num(s.h, viewH() * 1.6);
    const al = (p < 0.1 ? p / 0.1 : (p > 0.85 ? (1 - p) / 0.15 : 1)) * num(s.a, 0.22);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al; ctx.fillStyle = '#1A2A4A'; ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.globalAlpha = ga;
  };
  FX.storm = FX.storm_tint;
  FX.wrath_of_olympus = function (ctx, x, y, s, p, sd) {
    if (s.strike === true || s.r !== undefined) { FX.lightning_strike(ctx, x, y, s, p, sd); return; }
    jagRing(ctx, x, y, 120 * eOut3(p), 10, 24, '#9FE0FF', '#4FC3FF', WHITE, 1 - p, 0);
    boltLine(ctx, x - 30, y - 200, x, y - 20, sd, 16, 4, '#9FE0FF', 1 - p, 1);
  };
  FX.quake_ring = function (ctx, x, y, s, p, sd) {
    // FIX round: the ring and its cracks lie on the ground (squashed to the road plane), so no crack runs up over the sky
    ctx.save(); ctx.translate(x, y); ctx.scale(1, 0.36);
    // only the near part of the ring and a short way behind the runner: its far side would cross the horizon
    const Rc = num(s.r, 360) * 1.3;
    ctx.beginPath(); ctx.rect(-Rc * 2, -Rc * 0.22, Rc * 4, Rc * 3); ctx.clip();
    try { quakeFlat(ctx, 0, 0, s, p, sd); } finally { ctx.restore(); }
  };
  function quakeFlat(ctx, x, y, s, p, sd) {
    const R = num(s.r, 360) * eOut3(p), al = p < 0.7 ? 1 : (1 - p) / 0.3;
    jagRing(ctx, x, y, R, 9, 40, '#C8945A', '#8A5A1E', '#F2C46D', al, sd);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al * 0.8; ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i * TAU / 9 + rnd(sd, i) * 0.5, r0 = R * 0.55, r1 = R * 0.92;
      let q = onRoad(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.moveTo(q[0], q[1]);
      q = onRoad(x + Math.cos(a + 0.08) * (r0 + r1) / 2, y + Math.sin(a + 0.08) * (r0 + r1) / 2); ctx.lineTo(q[0], q[1]);
      q = onRoad(x + Math.cos(a - 0.04) * r1, y + Math.sin(a - 0.04) * r1); ctx.lineTo(q[0], q[1]);
    }
    ctx.stroke(); ctx.globalAlpha = ga;
    if (p < 0.6) puffs(ctx, x, y, p / 0.6, sd, 3, '#C8945A', 36, 18, 0.5);
  }
  FX.quake = FX.quake_ring; FX.earthquake = FX.quake_ring;
  // FIX round: with s.q (core's projected road quad: near-left, far-left, far-right, near-right) the flood is a translucent sheet
  // of water lying on the road in perspective, with a white-foamed rolling crest at its far edge and wave strokes across it
  function floodQuad(ctx, q, al, T) {
    const L = (i, f) => [q[0] + (q[2] - q[0]) * f, q[1] + (q[3] - q[1]) * f, q[6] + (q[4] - q[6]) * f, q[7] + (q[5] - q[7]) * f][i];
    const ga = ctx.globalAlpha;
    ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[2], q[3]); ctx.lineTo(q[4], q[5]); ctx.lineTo(q[6], q[7]); ctx.closePath();
    ctx.globalAlpha = ga * al * 0.55; ctx.fillStyle = '#1E88E5'; ctx.fill();
    ctx.globalAlpha = ga * al * 0.5; ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    // wave strokes across the road at 5 depths, drifting toward the camera
    ctx.lineCap = 'round';
    for (let r = 0; r < 5; r++) {
      const f = ((r / 5 + 0.2 - (T * 0.25) % 0.2) % 1 + 1) % 1;
      const ax = L(0, f), ay = L(1, f), bx = L(2, f), by = L(3, f);
      ctx.globalAlpha = ga * al * 0.75; ctx.strokeStyle = '#CFF3FF'; ctx.lineWidth = 2.4;
      ctx.beginPath();
      for (let i = 0; i <= 10; i++) { const u = i / 10, px = ax + (bx - ax) * u, py = ay + (by - ay) * u + Math.sin(T * 4 + i * 1.3 + r) * 3; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
      ctx.stroke();
    }
    // the crest at the far edge: a thick white foam line with bumps
    ctx.globalAlpha = ga * al; ctx.strokeStyle = WHITE; ctx.lineWidth = 4;
    ctx.beginPath();
    for (let i = 0; i <= 14; i++) { const u = i / 14, px = q[2] + (q[4] - q[2]) * u, py = q[3] + (q[5] - q[3]) * u - Math.abs(Math.sin(T * 5 + i * 1.1)) * 6; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.globalAlpha = ga;
  }
  FX.flood = function (ctx, x, y, s, p) {
    // Earthshaker's flood: one flat translucent band over the road with a moving crest (GODS §7: not particles)
    const w = num(s.w, num(s.width, viewW() * 1.4)), h = num(s.h, num(s.height, roadBottom() - roadTop() + 30));
    const al = (p < 0.08 ? p / 0.08 : (p > 0.85 ? (1 - p) / 0.15 : 1)) * num(s.a, 1);
    if (al <= 0) return;
    if (Array.isArray(s.q) && s.q.length === 8 && s.q.every((v) => isFinite(v))) { floodQuad(ctx, s.q, al, NOW); return; }
    const x0 = x - w / 2, y0 = y - h / 2, T = NOW, ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al * 0.3; ctx.fillStyle = '#2E7FD0'; ctx.fillRect(x0, y0, w, h);
    ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = '#9FE0FF'; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) { const px = x0 + i * w / 24, py = y0 + Math.sin(T * 3 + i * 0.9) * 4; if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    ctx.stroke();
    ctx.globalAlpha = ga * al * 0.55; ctx.strokeStyle = WHITE; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let r = 0; r < 3; r++) {
      const yy = y0 + h * (0.3 + r * 0.25);
      for (let i = 0; i < 6; i++) { const px = x0 + (((T * 60 * (r & 1 ? -1 : 1) + i * w / 6 + r * 40) % w) + w) % w; ctx.moveTo(px, yy); ctx.quadraticCurveTo(px + 9, yy - 4, px + 18, yy); }
    }
    ctx.stroke();
    ctx.globalAlpha = ga;
  };
  FX.water = FX.flood;
  FX.earthshaker_flood = function (ctx, x, y, s, p, sd) { if (s.flood === true || s.w !== undefined) FX.flood(ctx, x, y, s, p); else FX.quake_ring(ctx, x, y, s, p, sd); };
  FX.earthshaker = FX.earthshaker_flood;
  function waveAt(ctx, x, y, W, dir, al, T) {
    if (al <= 0 || W <= 2) return;
    const ga = ctx.globalAlpha, h = W / 2, d = dir < 0 ? -1 : 1;
    // FIX round: a tapered swell (full height at the front, thinning back to a point), not a box
    const body = (q, k) => { q.moveTo(x - d * 90 * k, y); q.quadraticCurveTo(x - d * 40 * k, y - h * 1.02, x - d * 8, y - h); q.bezierCurveTo(x + d * 20 * k, y - h * 0.5, x + d * 22 * k, y + h * 0.5, x - d * 8, y + h); q.quadraticCurveTo(x - d * 40 * k, y + h * 1.02, x - d * 90 * k, y); q.closePath(); };
    ctx.beginPath(); body(ctx, 1);
    ctx.globalAlpha = ga * al * 0.6; ctx.fillStyle = '#2E9CD8'; ctx.fill();
    ctx.globalAlpha = ga * al * 0.6; ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); body(ctx, 0.55);
    ctx.globalAlpha = ga * al * 0.55; ctx.fillStyle = '#9FE0FF'; ctx.fill();
    ctx.globalAlpha = ga * al; ctx.fillStyle = WHITE;
    const n = Math.max(4, Math.round(W / 16));
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const f = i / n, yy = y - h + f * W, bx = x + d * (Math.sin(f * PI) * 14 - 6) + Math.sin(T * 9 + i) * 2;
      pC(ctx, bx, yy, 2.6 + 1.4 * Math.abs(Math.sin(T * 5 + i * 1.7)));
    }
    ctx.fill();
    // FIX round: a curled crest along the leading edge (three rolling curls with foam), so it reads as a breaking wave
    const curls = Math.max(2, Math.min(4, Math.round(W / 50)));
    for (let c = 0; c < curls; c++) {
      const cy = y - h + (c + 0.5) * W / curls, cr = Math.min(16, W / curls * 0.42), cx = x + d * (6 + Math.sin(T * 6 + c) * 2);
      ctx.globalAlpha = ga * al * 0.85; ctx.fillStyle = '#2E9CD8'; ctx.strokeStyle = INK; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(cx - d * cr, cy + cr * 0.9);
      ctx.quadraticCurveTo(cx - d * cr * 0.2, cy - cr * 1.3, cx + d * cr, cy - cr * 0.3);
      ctx.quadraticCurveTo(cx + d * cr * 0.9, cy + cr * 0.4, cx + d * cr * 0.25, cy + cr * 0.1);
      ctx.quadraticCurveTo(cx + d * cr * 0.4, cy - cr * 0.35, cx - d * cr * 0.1, cy - cr * 0.2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = ga * al; ctx.fillStyle = WHITE;
      ctx.beginPath(); pC(ctx, cx + d * cr * 0.7, cy - cr * 0.55, 3.2); pC(ctx, cx + d * cr * 1.05, cy - cr * 0.1, 2.4); pC(ctx, cx + d * cr * 0.2, cy - cr * 0.95, 2.6); ctx.fill();
    }
    ctx.globalAlpha = ga;
  }
  FX.wave_sweep = function (ctx, x, y, s, p) { waveAt(ctx, x, y, num(s.width, num(s.w, 140)), num(s.dir, 1), p > 0.85 ? (1 - p) / 0.15 : 1, NOW); };
  FX.tidal_wave = FX.wave_sweep; FX.wave_crash = FX.wave_sweep;
  FX.rift = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 140) * eOut3(clamp01(p * 6)), al = p > 0.85 ? (1 - p) / 0.15 : 1, T = NOW;
    if (R <= 2 || al <= 0) return;
    const ga = ctx.globalAlpha, ry = R * 0.5;
    ctx.globalAlpha = ga * al * 0.85; ctx.fillStyle = '#1C1A22'; ctx.beginPath(); pE(ctx, x, y, R, ry, 0); ctx.fill();
    ctx.globalAlpha = ga * al; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 3; ctx.strokeStyle = '#FF8A3D'; ctx.stroke();
    ctx.strokeStyle = '#5A4A6A'; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a0 = T * 2.2 + i * PI / 2;
      for (let k = 0; k <= 10; k++) { const f = k / 10, a = a0 + f * 2.4, rr = R * (0.9 - f * 0.8); const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr * 0.5; if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); }
    }
    ctx.stroke();
    ctx.fillStyle = '#FF8A3D';
    for (let i = 0; i < 8; i++) {
      const ph = (T * 0.8 + rnd(sd, i)) % 1, a = rnd(sd, i + 9) * TAU;
      ctx.globalAlpha = ga * al * (1 - ph);
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * R * 0.85, y + Math.sin(a) * ry * 0.85 - ph * 40, 2.2, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = ga;
  };
  FX.gates_of_hades = FX.rift; FX.underworld_rift = FX.rift;
  FX.owl_ward = function (ctx, x, y, s, p) {
    const R = num(s.r, 260) * eOut3(clamp01(p * 8)), al = p > 0.88 ? (1 - p) / 0.12 : 1, T = NOW;
    if (R <= 2 || al <= 0) return;
    const ga = ctx.globalAlpha;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU);
    ctx.globalAlpha = ga * al * 0.45; ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
    ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = '#E8E4D0'; ctx.lineWidth = 3; ctx.setLineDash(DASH_RING); ctx.lineDashOffset = -T * 20; ctx.stroke(); ctx.setLineDash(NOD);
    ctx.strokeStyle = '#C9A24A'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(x, y, Math.max(1, R - 6), 0, TAU); ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + T * 0.4, px = x + Math.cos(a) * R, py = y + Math.sin(a) * R;
      ctx.fillStyle = '#E8E4D0'; ctx.beginPath(); ctx.arc(px - 3.4, py, 3.4, 0, TAU); ctx.arc(px + 3.4, py, 3.4, 0, TAU); ctx.fill();
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(px - 3.4, py, 1.4, 0, TAU); ctx.arc(px + 3.4, py, 1.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = ga;
  };
  FX.owl_strategy = FX.owl_ward; FX.ward_owl = FX.owl_ward;
  FX.owl_dive = function (ctx, x, y, s, p) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p); blitR(ctx, spr('zowl', false, ((NOW * 8) | 0) & 1), x, y - (1 - p) * 60, PI / 2 * (1 - p), 1.2, 1.2); ctx.globalAlpha = ga; };
  FX.sun_flare = function (ctx, x, y, s, p) {
    const R = num(s.r, 460), e = eOut3(clamp01(p * 3)), al = p < 0.5 ? 1 : (1 - p) / 0.5, T = NOW;
    if (p < 0.25) flashDisc(ctx, x, y, R * 0.5, (1 - p / 0.25) * 0.5, '#FFF4D6');
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al * 0.38; ctx.fillStyle = '#FFD54A'; ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12 + T * 0.5, w = 0.09, L = R * (0.45 + 0.55 * e) * (i & 1 ? 0.8 : 1);
      ctx.moveTo(x + Math.cos(a - w) * 40, y + Math.sin(a - w) * 40); ctx.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); ctx.lineTo(x + Math.cos(a + w) * 40, y + Math.sin(a + w) * 40); ctx.closePath();
    }
    ctx.fill();
    ctx.globalAlpha = ga * al; F3sun(ctx, x, y, 34 * (0.6 + 0.4 * e));
    ctx.globalAlpha = ga;
  };
  function F3sun(ctx, x, y, r) {
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = '#FFD54A'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
    ctx.fillStyle = '#FFF4D6'; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, TAU); ctx.fill();
  }
  FX.noonday_sun = FX.sun_flare; FX.high_noon = FX.sun_flare; FX.sunburst = FX.sun_flare;
  FX.gaze_cone = function (ctx, x, y, s, p, sd) { gazeCone(ctx, x, y, num(s.angle, 0), sprU(s.spread, PI / 3), num(s.len, num(s.range, num(s.r, 300))), p, sd); };
  function gazeCone(ctx, x, y, ang, spread, len, p, sd) {
    const al = p < 0.15 ? p / 0.15 : (p > 0.7 ? (1 - p) / 0.3 : 1);
    coneFan(ctx, x, y, ang, spread, len * eOut3(clamp01(p * 3)), al, '#8DBF7A', '#C9F27A', NOW);
    const ga = ctx.globalAlpha, sp = spr('p_stone', false, 0), h = spread / 2;
    for (let i = 0; i < 7; i++) {
      const ph = (p * 1.6 + i / 7) % 1, a = ang + h * 0.85 * (rnd(sd, i) * 2 - 1);
      ctx.globalAlpha = ga * al * (1 - ph);
      blit(ctx, sp, x + Math.cos(a) * len * ph, y + Math.sin(a) * len * ph, 1.2);
    }
    ctx.globalAlpha = ga * al; blit(ctx, spr('zgaze', false, 0), x, y, 0.9);
    ctx.globalAlpha = ga;
  }
  FX.stone_gaze = FX.gaze_cone; FX.gorgons_gaze = FX.gaze_cone; FX.gorgon_gaze = FX.gaze_cone;
  /** ANIM REPAIR (effects): sound on the road: k waves of four slivers each that tremble while they run out, thin out and are gone at r = R. They end at the edges of the road and before the camera. */
  function soundArcs(ctx, x, y, R, p, cols, amp) {
    const u = 1 / (LENS.k > 0 ? LENS.k : 1.6), yl = LENS.y1 > LENS.y0; ctx.lineJoin = 'round';
    for (let k = 0; k < cols.length; k++) {
      const v = clamp01((p - 0.11 * k) / 0.7); if (v <= 0 || v >= 1) continue; const r = R * (0.12 + 0.88 * eOut(v)), a0 = k * 0.7, w = 3.6 * u * Math.sin(v * PI); let any = 0; ctx.beginPath();
      for (let i = 0; i < 4; i++) { let A = [], B = []; const m = 14, put = () => { if (A.length > 2) { A.concat(B).forEach((q, j) => { if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath(); any = 1; } A = []; B = []; };
        for (let j = 0; j <= m; j++) { const f = j / m, a = a0 + (i + 0.12 + 0.76 * f) * TAU / 4, rr = r + amp * Math.sin(f * PI * 5 + p * 22) * Math.sin(f * PI) * (1 - v), c = Math.cos(a), d = Math.sin(a), nf = nearAt(x + c * rr, y + d * rr); if (nf < 0.3 || (yl && !inRoad(y + d * rr))) { put(); continue; } const t = (w * Math.sin(f * PI) + 0.4 * u) * Math.min(1, nf * 1.4); let q = onRoad(x + c * (rr + t), y + d * (rr + t)); A.push([q[0], q[1]]); q = onRoad(x + c * (rr - t), y + d * (rr - t)); B.unshift([q[0], q[1]]); } put(); }
      if (any) { ctx.strokeStyle = INK; ctx.lineWidth = 2 * u; ctx.stroke(); ctx.fillStyle = cols[k]; ctx.fill(); }
    }
  }
  FX.shriek = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 420); if (FLAT > 0) { soundArcs(ctx, x, y, R, p, ['#C9F27A', '#8DBF7A', '#EFFFD0'], 11); return; }
    for (let i = 0; i < 3; i++) {
      const q = clamp01(p * 1.3 - i * 0.15);
      if (q <= 0 || q >= 1) continue;
      jagRing(ctx, x, y, R * eOut3(q), 8, 36, i ? null : '#8DBF7A', i & 1 ? '#3E8C4A' : '#8DBF7A', '#C9F27A', 1 - q, sd + i);
    }
  };
  FX.gorgon_shriek = FX.shriek; FX.gorgons_shriek = FX.shriek;
  FX.war_roar = function (ctx, x, y, s, p, sd) {
    jagRing(ctx, x, y, num(s.r, 200) * eOut3(p), 11, 30, '#E0302A', '#9E2A2A', '#FFB08A', 1 - p, sd);
    if (p < 0.3) flashDisc(ctx, x, y, 60, (1 - p / 0.3) * 0.5, '#FFB08A');
  };
  FX.bloodlust = FX.war_roar; FX.ares_roar = FX.war_roar;
  FX.blood_aura = function (ctx, x, y, s, p) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (0.35 + 0.15 * Math.sin(NOW * 10)) * (p > 0.9 ? (1 - p) / 0.1 : 1); blit(ctx, blobS('#E0302A'), x, y - 20, num(s.r, 46)); ctx.globalAlpha = ga; };
  FX.achilles_shock = function (ctx, x, y, s, p, sd) {
    A_ring(ctx, x, y, num(s.r, 220) * eOut3(p), 1 - p, NOW, 4);
    if (p < 0.25) flashDisc(ctx, x, y, 50, (1 - p / 0.25) * 0.6, '#FFF4D6');
  };
  FX.wrath_of_achilles = FX.achilles_shock; FX.heel_shock = FX.achilles_shock;
  FX.styx_aura = function (ctx, x, y, s, p) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.4 * (p > 0.9 ? (1 - p) / 0.1 : 1); ringStroke(ctx, x, y - 20, num(s.r, 40) + Math.sin(NOW * 8) * 2, 3, '#7FD8C8', 1); ctx.globalAlpha = ga; };
  FX.winged_sprint = function (ctx, x, y, s, p, sd) {
    const ga = ctx.globalAlpha, al = 1 - p;
    ctx.globalAlpha = ga * al * 0.8; ctx.strokeStyle = WHITE; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const yy = y - 40 + i * 12 + (rnd(sd, i) - 0.5) * 6, L = 30 + 40 * rnd(sd, i + 5); ctx.moveTo(x - 20, yy); ctx.lineTo(x - 20 - L * (0.5 + p), yy); }
    ctx.stroke();
    ctx.globalAlpha = ga * al; const sp = spr('feather_w', false, 0) || spr('spk_white', false, 0);
    for (let i = 0; i < 4; i++) blitR(ctx, sp, x - 10 - p * 80 * (1 + rnd(sd, i)), y - 30 + rnd(sd, i + 3) * 40 + p * 20, p * 6 + i, 1.2, 1.2);
    ctx.globalAlpha = ga;
  };
  FX.hermes_wings = FX.winged_sprint; FX.sprint = FX.winged_sprint;
  FX.moonfall = function (ctx, x, y, s, p, sd) {
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p); ctx.fillStyle = '#E8EEF5'; ctx.strokeStyle = INK; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(x, y - 120, 26, -PI / 2, PI / 2); ctx.bezierCurveTo(x - 14, y - 102, x - 14, y - 138, x, y - 146); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = ga;
    FX_BURST(ctx, x, y, num(s.r, 40), p, 'frost', sd, null, 'magic');
  };
  FX.moon_arrow = FX.moonfall;
  FX.mirror = function (ctx, x, y, s, p) {
    const R = num(s.r, 58), T = NOW, al = p > 0.9 ? (1 - p) / 0.1 : (p < 0.08 ? p / 0.08 : 1);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * al * 0.14; ctx.fillStyle = '#DDE6EE'; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * al * 0.5; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke();
    ctx.globalAlpha = ga * al; ctx.strokeStyle = '#DDE6EE'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = WHITE; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, R - 2, T * 3, T * 3 + 0.8); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, R - 2, T * 3 + PI, T * 3 + PI + 0.5); ctx.stroke();
    ctx.globalAlpha = ga;
  };
  FX.mirror_shield = FX.mirror; FX.reflect = FX.mirror;
  FX.mirror_flash = function (ctx, x, y, s, p, sd) { FX_BURST(ctx, x, y, num(s.r, 110), p, 'frost', sd, '#DDE6EE'); };
  FX.aegis_bash = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 120) * eOut3(p);
    jagRing(ctx, x, y, R, 0, 40, '#C9A24A', '#C9A24A', '#F2DC8A', 1 - p, 0);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p); blit(ctx, spr('aegis', false, 0), x, y - 10, 1 + 0.3 * p); ctx.globalAlpha = ga;
  };
  FX.plague = function (ctx, x, y, s, p, sd) { fxAge(s, p); A_puffCloud(ctx, s, x, y, num(s.r, 80), 1, NOW + (sd % 13), 0); };   // ANIM P2, V3
  FX.plague_cloud = FX.plague;
  FX.soul_reap = function (ctx, x, y, s, p) { soul(ctx, x, y, p, 1); };
  FX.shade_bite = function (ctx, x, y, s, p, sd) { soul(ctx, x, y, p, 0.8); FX.bite ? FX.bite(ctx, x, y, s, p, sd) : null; };
  FX.thrust = function (ctx, x, y, s, p) {
    const ang = num(s.angle, 0), L = num(s.len, num(s.length, 200)), W = num(s.width, 40) * (p > 0.55 ? 1 - 0.85 * (p - 0.55) / 0.45 : 1);   // ANIM P2, A4: it closes to a line at its end
    PJ_thrust(ctx, x + Math.cos(ang) * L / 2, y + Math.sin(ang) * L / 2, ang, L, W, p);
  };
  FX.spear_thrust = function (ctx, x, y, s, p) { if (s.hostile !== true) FX.thrust(ctx, x, y, s, p); }; FX.pelian_spear = FX.thrust;   // ANIM REPAIR (effects): the lunge of Ares is drawn by drawLordStrike
  FX.cattle = function (ctx, x, y, s, p) { PJ.stolen_cattle(ctx, x, y, num(s.angle, 0), s, '', false); };
  FX.hind = function (ctx, x, y, s, p) { PJ.hind_of_ceryneia(ctx, x, y, num(s.angle, 0), s, '', false); };
  FX.myrmidon = function (ctx, x, y, s) { drawAllyImpl(ctx, 'myrmidon', x, y, s); };
  FX.hound = function (ctx, x, y, s) { drawAllyImpl(ctx, 'hound', x, y, s); };
  FX.petrify_burst = function (ctx, x, y, s, p, sd) { parts(ctx, x, y, p, sd, withSpr(Q_SPARK, 'p_stone'), 1.4); puffs(ctx, x, y, p, sd, 3, '#8E877C', num(s.r, 20), 10, 0.6); };
  FX.shatter = FX.petrify_burst; FX.stone_shatter = FX.petrify_burst;
  // the Teumessian Fox: its glowing trail, the pulsing heart glow, the catch burst and the escape dust
  FX.fox_trail = function (ctx, x, y, s, p, sd) {
    const L = num(s.len, 90), ang = num(s.angle, PI), T = NOW, ga = ctx.globalAlpha;
    for (let i = 0; i < 6; i++) {
      const f = (i + ((T * 6) % 1)) / 6, px = x + Math.cos(ang) * L * f, py = y + Math.sin(ang) * L * f + Math.sin(T * 9 + i) * 3;
      ctx.globalAlpha = ga * (1 - f) * 0.5; blit(ctx, glowS('#FFB3C1'), px, py, 16 * (1 - f * 0.6));
    }
    ctx.globalAlpha = ga;
    for (let i = 0; i < 3; i++) { const t = ((T / 0.45) + i / 3) % 1; heartSparkle(ctx, x + Math.cos(ang) * L * t * 0.8 + (rnd(sd, i + ((T / 0.45) | 0)) - 0.5) * 20, y + Math.sin(ang) * L * t * 0.8 - 10 - t * 16, t, 0.9); }
  };
  FX.heart_trail = FX.fox_trail; FX.heart_runner_trail = FX.fox_trail;
  FX.heart_glow = function (ctx, x, y, s) {
    const k = 1 + 0.12 * (0.5 + 0.5 * Math.sin(NOW * 4 * PI)), ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * 0.5; blit(ctx, glowS('#FFB3C1'), x, y, num(s.r, 26) * k);
    ctx.globalAlpha = ga * 0.35; blit(ctx, glowS('#FF3B5C'), x, y, num(s.r, 26) * 0.6 * k);
    ctx.globalAlpha = ga;
  };
  FX.fox_glow = FX.heart_glow;
  const Q_HEARTS = { n: 10, spr: 'heart', host: false, v0: 90, v1: 110, ang: -PI / 2, spread: PI * 1.6, grav: 160, dur: 0.8, k0: 1.1, k1: 0.8, spin: 2, fadeAt: 0.5 };
  FX.heart_caught = function (ctx, x, y, s, p, sd) {
    if (p < 0.25) flashDisc(ctx, x, y, 70, (1 - p / 0.25) * 0.7, '#FFE0E8');
    ringStroke(ctx, x, y, 80 * eOut3(p), 5 * (1 - p) + 1, '#FFD54A', 1 - p);
    ringStroke(ctx, x, y, 55 * eOut3(p), 3 * (1 - p) + 1, '#FF3B5C', 1 - p);
    parts(ctx, x, y, p, sd, Q_HEARTS, 1);
    for (let i = 0; i < 5; i++) { const a = rnd(sd, i) * TAU, d = 30 + 40 * p; heartSparkle(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.7, clamp01(p * 1.2 - i * 0.04), 1.2); }
  };
  FX.heart_gained = FX.heart_caught; FX.fox_caught = FX.heart_caught; FX.heart_regain = FX.heart_caught;
  FX.fox_escape = function (ctx, x, y, s, p, sd) {
    puffs(ctx, x, y, p, sd, 4, '#C8945A', num(s.r, 22), 10, 0.7);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p) * 0.8; ctx.strokeStyle = '#E8772E'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.beginPath();
    for (let i = 0; i < 3; i++) { const yy = y - 18 + i * 10; ctx.moveTo(x - 10 - p * 30, yy); ctx.lineTo(x - 40 - p * 70, yy); }
    ctx.stroke(); ctx.globalAlpha = ga;
  };
  FX.heart_sparkle = function (ctx, x, y, s, p) { heartSparkle(ctx, x, y, p, num(s.scale, 1)); };

  // ---- projectiles (drawProjectile kinds; also drawEffect via pjAsEffect for weapon/ability ids)
  const BOLT = missile('bolt', { fps: 18 }), BOLT_BIG = missile('bolt', { fps: 18, k: 1.35 });
  function PJ_thrust(ctx, x, y, ang, L, W, p) {
    const c = Math.cos(ang), sn = Math.sin(ang), x0 = x - c * L / 2, y0 = y - sn * L / 2;
    const reach = eOut3(clamp01(p * 3)), al = p < 0.6 ? 1 : (1 - p) / 0.4, ga = ctx.globalAlpha;
    if (al <= 0) return;
    const tx = x0 + c * L * reach, ty = y0 + sn * L * reach, px = -sn * W * 0.3, py = c * W * 0.3;
    ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(tx, ty); ctx.lineTo(x0 - px, y0 - py); ctx.closePath();
    ctx.globalAlpha = ga * al * 0.55; ctx.fillStyle = '#FFF4D6'; ctx.fill();
    ctx.globalAlpha = ga * al * 0.8; ctx.strokeStyle = WHITE; ctx.lineWidth = 1.4; ctx.beginPath();
    for (let i = -1; i <= 1; i++) { ctx.moveTo(x0 + px * i * 1.4, y0 + py * i * 1.4); ctx.lineTo(x0 + px * i * 1.4 + c * L * reach * 0.7, y0 + py * i * 1.4 + sn * L * reach * 0.7); }
    ctx.stroke();
    ctx.globalAlpha = ga * al; blitA(ctx, spr('javelin', false, 0), tx - c * 26, ty - sn * 26, ang, 1, 48);
    ctx.globalAlpha = ga;
  }
  function thunder(ctx, x, y, ang, s, sub, H, big) {
    const ph = phaseOf(s, sub), sd = num(s.uid, 0) * 7, p = progOf(s);
    if (ph === 'arc' || ph === 'chain') { FX.chain_lightning(ctx, x, y, s, p >= 0 ? p : 0.3, sd); return; }
    if (ph === 'strike' || ph === 'sky' || burstish(ph)) { FX.lightning_strike(ctx, x, y, s, p >= 0 ? p : 0.3, sd); return; }
    addGlow(ctx, '#9FE0FF', x, y, (big ? 22 : 16) * num(s.scale, 1), 0.45);
    (big ? BOLT_BIG : BOLT)(ctx, x, y, ang, s, sub, H);
  }
  PJ.thunderbolt_cast = function (ctx, x, y, ang, s, sub, H) { thunder(ctx, x, y, ang, s, sub, H, !!s.evolved); };
  PJ.king_of_the_sky = function (ctx, x, y, ang, s, sub, H) { thunder(ctx, x, y, ang, s, sub, H, true); };
  PJ.chain_lightning = function (ctx, x, y, ang, s, sub, H) {
    const ph = phaseOf(s, sub), p = progOf(s);
    if (s.x2 !== undefined || Array.isArray(s.points) || ph === 'arc' || ph === 'chain' || ph === 'jump') { FX.chain_lightning(ctx, x, y, s, p >= 0 ? p : 0.3, num(s.uid, 0) * 5); return; }
    addGlow(ctx, '#9FE0FF', x, y, 18, 0.55);
    BOLT(ctx, x, y, ang, s, sub, H);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.7;
    boltLine(ctx, x - Math.cos(ang) * 40, y - Math.sin(ang) * 40, x, y, num(s.uid, 0) * 3, 6, 2, '#9FE0FF', 1, 0);
    ctx.globalAlpha = ga;
  };
  const TRIDENT = missile('trident', { k: 1 });
  function trident(ctx, x, y, ang, s, sub, H, ev) {
    const ph = phaseOf(s, sub);
    if (zoneish(ph)) { PJ_waterTrail(ctx, x, y, s); return; }
    if (burstish(ph)) { FX_BURST(ctx, x, y, areaR(s, 40), Math.max(0, progOf(s)), 'frost', 3, '#7FD8C8', 'liquid'); return; }
    if (ev) addGlow(ctx, '#7FD8C8', x, y, 22, 0.4);
    TRIDENT(ctx, x, y, ang, s, sub, H);
  }
  PJ.trident_throw = function (ctx, x, y, ang, s, sub, H) { trident(ctx, x, y, ang, s, sub, H, !!s.evolved); };
  function PJ_waterTrail(ctx, x, y, s) {
    const li = lifeInfo(s), R = areaR(s, 26), ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * li.a * 0.4; ctx.fillStyle = '#2E9CD8'; ctx.beginPath(); pE(ctx, x, y, R * 1.4, R * 0.7, 0); ctx.fill();
    ctx.globalAlpha = ga * li.a * 0.8; ctx.strokeStyle = '#9FE0FF'; ctx.lineWidth = 1.6; ctx.beginPath(); pE(ctx, x, y, R * (0.8 + 0.3 * Math.sin(NOW * 6)), R * 0.4, 0); ctx.stroke();
    ctx.globalAlpha = ga;
  }
  PJ.lord_of_the_deep = function (ctx, x, y, ang, s, sub, H) { trident(ctx, x, y, ang, s, sub, H, true); };
  PJ.tidal_wave = function (ctx, x, y, ang, s) {
    const li = lifeInfo(s), dir = num(s.dir, num(s.vx, 1) < 0 ? -1 : 1);
    waveAt(ctx, x, y, num(s.width, num(s.h, num(s.radius, 70) * 2)), dir, li.a, tOf(s));
  };
  PJ.wave_sweep = PJ.tidal_wave;
  PJ.bident_strike = function (ctx, x, y, ang, s, sub, H) {
    const ph = phaseOf(s, sub);
    if (ph === 'shade' || ph === 'bite' || ph === 'soul') { PJ.soul_reap(ctx, x, y, ang, s, sub, H); return; }
    const p = progOf(s);
    sweepArc(ctx, x, y, num(s.angle, ang), sprU(s.spread, 40 * PI / 180) + 0.25, num(s.len, num(s.range, 150)), p >= 0 ? p : 0.3, '#8A7AA8', '#FF8A3D', 0.32);
    if (p < 0.5) { const ga = ctx.globalAlpha; ctx.globalAlpha = ga * (1 - p * 2); blitA(ctx, spr('bident', false, 0), x + Math.cos(num(s.angle, ang)) * 50, y + Math.sin(num(s.angle, ang)) * 50, num(s.angle, ang), 1, 48); ctx.globalAlpha = ga; }
  };
  PJ.twin_forked_doom = PJ.bident_strike;
  const SOUL = missile('soul', { fps: 10 });
  PJ.soul_reap = function (ctx, x, y, ang, s, sub, H) { addGlow(ctx, '#FF8A3D', x, y, 12, 0.3); SOUL(ctx, x, y, ang, s, sub, H); };
  const OWLSPEAR = missile('owlspear'), OWLSPEAR_BIG = missile('owlspear', { k: 1.25 });
  PJ.owl_spear = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? OWLSPEAR_BIG : OWLSPEAR)(ctx, x, y, ang, s, sub, H); };
  PJ.spear_of_wisdom = OWLSPEAR_BIG;
  PJ.aegis_bash = function (ctx, x, y, ang, s) {
    const li = lifeInfo(s), maxR = num(s.maxR, 0), R = areaR(s, 120);
    const al = li.a * (maxR > 0 ? 1 - 0.7 * clamp01(R / maxR) : 1);
    jagRing(ctx, x, y, R, 0, 40, '#C9A24A', '#C9A24A', '#F2DC8A', al, 0);
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * al; blit(ctx, spr('aegis', false, 0), x, y - 12, 1.1); ctx.globalAlpha = ga;
  };
  PJ.ares_sword = function (ctx, x, y, ang, s) {
    const p = progOf(s);
    sweepArc(ctx, x, y, num(s.angle, ang), sprU(s.spread, 100 * PI / 180), num(s.len, num(s.range, 130)), p >= 0 ? p : 0.3, s.evolved ? '#FF8A6A' : '#F2DCA8', '#E0302A', 0.3);
  };
  PJ.sword_of_war = PJ.ares_sword;
  const SUNARROW = missile('sunarrow'), SUNARROW_BIG = missile('sunarrow', { k: 1.15 });
  PJ.sun_arrows = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? SUNARROW_BIG : SUNARROW)(ctx, x, y, ang, s, sub, H); };
  PJ.sunlord_volley = SUNARROW_BIG;
  const PLAGUE_ARROW = missile('plaguearrow'), VENOM60 = burstH('venom', 60);
  PJ.plague_volley = function (ctx, x, y, ang, s, sub, H) {
    const ph = phaseOf(s, sub);
    if (zoneish(ph)) { A_puffCloud(ctx, s, x, y, areaR(s, 80), 1, animT(s) + salt(s), 0); return; }   // ANIM P2, V3
    if (burstish(ph)) { VENOM60(ctx, x, y, ang, s, ph, H); return; }
    PLAGUE_ARROW(ctx, x, y, num(s.angle, Math.atan2(num(s.vy, 0), num(s.vx, 1))), s, sub, H);
  };
  PJ.pelian_spear = function (ctx, x, y, ang, s, sub) {
    const ph = phaseOf(s, sub), p = progOf(s);
    if (ph === 'ring' || ph === 'shock' || burstish(ph)) { A_ring(ctx, x, y, areaR(s, 80) * (p >= 0 ? eOut3(p) : 1), p >= 0 ? 1 - p : 1, tOf(s), 4); return; }
    PJ_thrust(ctx, x, y, num(s.angle, ang), num(s.len, num(s.length, num(s.w, 200))), num(s.width, num(s.h, 40)), p >= 0 ? p : 0.2);
  };
  PJ.wrath_of_peleus = PJ.pelian_spear;
  PJ.myrmidons = function (ctx, x, y, ang, s) { drawAllyImpl(ctx, 'myrmidon', x, y, s); };
  PJ.phobos_deimos = function (ctx, x, y, ang, s) { drawAllyImpl(ctx, 'hound', x, y, s); };
  const CADU = missile('caduceus', { noRot: false, fps: 14 }), CADU_FAST = missile('caduceus', { fps: 20, k: 1.15 });
  PJ.caduceus_bolt = function (ctx, x, y, ang, s, sub, H) { (s.evolved ? CADU_FAST : CADU)(ctx, x, y, ang, s, sub, H); };
  PJ.herald_of_olympus = CADU_FAST;
  PJ.stolen_cattle = spiritRunner('cattle');
  PJ.cattle = PJ.stolen_cattle;
  PJ.hind_of_ceryneia = spiritRunner('hind');
  PJ.hind = PJ.hind_of_ceryneia;
  const SILVER = missile('silverarrow'), MOON_A = missile('silverarrow', { k: 1.2 });
  PJ.silver_arrows = function (ctx, x, y, ang, s, sub, H) { if (s.evolved) addGlow(ctx, '#E8EEF5', x, y, 12, 0.35); SILVER(ctx, x, y, ang, s, sub, H); };
  PJ.moonlit_hunt = function (ctx, x, y, ang, s, sub, H) { addGlow(ctx, '#E8EEF5', x, y, 14, 0.4); MOON_A(ctx, x, y, ang, s, sub, H); };
  const HARPE = missile('harpe', { spin: 16, rk: 16 }), HARPE_GOLD = missile('harpe', { spin: 18, rk: 14, k: 1.2 });
  PJ.harpe_slash = function (ctx, x, y, ang, s, sub, H) { if (s.evolved) addGlow(ctx, '#FFD54A', x, y, 18, 0.35); (s.evolved ? HARPE_GOLD : HARPE)(ctx, x, y, ang, s, sub, H); };
  PJ.sickle_of_kronos = HARPE_GOLD;
  PJ.mirror_shield = function (ctx, x, y, ang, s, sub) {
    const ph = phaseOf(s, sub), p = progOf(s);
    if (burstish(ph) || ph === 'ring') { FX.mirror_flash(ctx, x, y, s, p >= 0 ? p : 0.3, 5); return; }
    FX.mirror(ctx, x, y, s, p >= 0 ? p : 0.5);
  };
  const SPIT = missile('spit');
  PJ.serpent_spit = function (ctx, x, y, ang, s, sub, H) {
    const ph = phaseOf(s, sub);
    if (zoneish(ph)) { A_puffCloud(ctx, s, x, y, areaR(s, 40), 1, animT(s) + salt(s), 0); return; }   // ANIM P2, V3
    if (burstish(ph)) { VENOM_POP(ctx, x, y, ang, s, ph, H); return; }
    SPIT(ctx, x, y, ang, s, sub, H);
  };
  PJ.gorgons_venom = PJ.serpent_spit;
  PJ.stone_gaze = function (ctx, x, y, ang, s) {
    const p = progOf(s), li = lifeInfo(s);
    const a = num(s.angle, ang), sp = sprU(s.spread, PI / 3), L = num(s.len, num(s.range, 300));
    coneFan(ctx, x, y, a, sp, L, li.a * (p >= 0 && p < 0.15 ? p / 0.15 : 1), '#8DBF7A', '#C9F27A', tOf(s));
    const ga = ctx.globalAlpha; ctx.globalAlpha = ga * li.a; blit(ctx, spr('zgaze', false, 0), x, y, 0.8); ctx.globalAlpha = ga;
  };
  // ultimates, when weapons.js draws them as carriers named by the ability id (sub-kind or s.phase picks the part)
  PJ.wrath_of_olympus = function (ctx, x, y, ang, s, sub) { FX.lightning_strike(ctx, x, y, s, Math.max(0, progOf(s)), num(s.uid, 0) * 11); };
  PJ.lightning_strike = PJ.wrath_of_olympus;
  PJ.earthshaker_flood = function (ctx, x, y, ang, s, sub) {
    const ph = phaseOf(s, sub), p = Math.max(0, progOf(s));
    if (ph === 'flood' || ph === 'water' || zoneish(ph)) { FX.flood(ctx, x, y, s, p); return; }
    const R = num(s.r, num(s.radius, 0)), maxR = num(s.maxR, 360);
    if (R > 0) { jagRing(ctx, x, y, R, 9, 40, '#C8945A', '#8A5A1E', '#F2C46D', lifeInfo(s).a * (1 - 0.6 * clamp01(R / maxR)), 7); return; }
    FX.quake_ring(ctx, x, y, s, p, 7);
  };
  PJ.quake_ring = PJ.earthshaker_flood;
  PJ.flood = function (ctx, x, y, ang, s) { FX.flood(ctx, x, y, s, Math.max(0, progOf(s))); };
  PJ.gates_of_hades = function (ctx, x, y, ang, s) { FX.rift(ctx, x, y, s, Math.max(0.2, progOf(s)), num(s.uid, 0)); };
  PJ.rift = PJ.gates_of_hades;
  const OWL_DIVE = missile('zowl', { fps: 8 });
  PJ.owl_strategy = function (ctx, x, y, ang, s, sub, H) {
    const ph = phaseOf(s, sub);
    if (ph === 'owl' || ph === 'dive' || (s.vx !== undefined && (s.vx !== 0 || s.vy !== 0))) { OWL_DIVE(ctx, x, y, ang, s, sub, H); return; }
    FX.owl_ward(ctx, x, y, s, Math.max(0.2, progOf(s)));
  };
  PJ.owl_ward = PJ.owl_strategy; PJ.owl = OWL_DIVE;
  PJ.bloodlust = function (ctx, x, y, ang, s, sub) { const ph = phaseOf(s, sub); if (ph === 'aura') FX.blood_aura(ctx, x, y, s, Math.max(0, progOf(s))); else FX.war_roar(ctx, x, y, s, Math.max(0, progOf(s)), 3); };
  PJ.noonday_sun = function (ctx, x, y, ang, s) { FX.sun_flare(ctx, x, y, s, Math.max(0, progOf(s))); };
  PJ.sun_flare = PJ.noonday_sun;
  PJ.wrath_of_achilles = function (ctx, x, y, ang, s, sub) { const ph = phaseOf(s, sub); if (ph === 'aura') FX.styx_aura(ctx, x, y, s, Math.max(0, progOf(s))); else FX.achilles_shock(ctx, x, y, s, Math.max(0, progOf(s)), 3); };
  PJ.winged_sprint = function (ctx, x, y, ang, s) { FX.winged_sprint(ctx, x, y, s, Math.max(0, progOf(s)), 5); };
  PJ.moonfall = function (ctx, x, y, ang, s, sub, H) { addGlow(ctx, '#E8EEF5', x, y, 12, 0.45); MOON(ctx, x, y, ang, s, sub, H); };
  PJ.gorgons_gaze = function (ctx, x, y, ang, s) { gazeCone(ctx, x, y, num(s.angle, ang), sprU(s.spread, PI / 2), num(s.len, num(s.range, 600)), Math.max(0.3, progOf(s)), 9); };
  PJ.gaze_cone = PJ.gorgons_gaze;
  PJ.gorgon_shriek = function (ctx, x, y, ang, s) { FX.shriek(ctx, x, y, s, Math.max(0, progOf(s)), 13); };
  PJ.shriek = PJ.gorgon_shriek;
  // the projectile sub-kind names of GODS §8 G5 (in case weapons.js names a shot by its look, not its weapon)
  PJ.bolt = PJ.thunderbolt_cast; PJ.trident = PJ.trident_throw; PJ.soul = PJ.soul_reap; PJ.sun_arrow = PJ.sun_arrows;
  PJ.caduceus = PJ.caduceus_bolt; PJ.silver_arrow = PJ.silver_arrows; PJ.harpe = PJ.harpe_slash; PJ.spit = PJ.serpent_spit;
  PJ.myrmidon = PJ.myrmidons; PJ.hound = PJ.phobos_deimos;
  for (const id of ['phobos_deimos', 'myrmidons', 'myrmidon', 'hound', 'spirit_hound', 'hoplite']) ALLY_KINDS.add(id);
  // allies: Achilles' Myrmidons (bronze and blue hoplites) and Ares' spirit hounds Phobos and Deimos
  ALLY.myrmidons = 11; ALLY.myrmidon = 11; ALLY.hoplite = 11; ALLY.myrmidon_hoplite = 11;
  ALLY.phobos_deimos = 12; ALLY.hound = 12; ALLY.spirit_hound = 12; ALLY.phobos = 12; ALLY.deimos = 12;
  function drawHound(ctx, x, y, s, T) {
    const fb = !!CUR_VIEW, dk = depthK(y) * num(s.scale, 1);
    const dir = allyFacing(s) * (fb ? -1 : 1) < 0 ? -1 : 1;
    if (!CUR_VIEW) shadowEll(ctx, x, y, 12 * dk, 0.25);
    const back = CUR_VIEW === 'back', sp = spr(back ? 'hound_b' : 'hound', false, ((T * 12 + salt(s)) | 0) & 3);   // BOSSES2 PB, rule 12
    if (!sp || !sp.c) return;
    const ga = ctx.globalAlpha;
    ctx.save(); ctx.globalAlpha = ga * 0.88;
    ctx.translate(x, y); ctx.scale(back ? dk * 1.15 : dir * dk, back ? dk * 1.15 : dk);
    ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    ctx.restore();
    if (!back) addGlow(ctx, '#FF8A3D', x + dir * 19 * dk, y - 22 * dk, 7 * dk, 0.5);
    hpBar(ctx, x, y - 34 * dk, s, 20);
  }

  // ---- icons: weapons, evolutions, ultimates, traits, oaths and the relic decals
  const GOD_WI = {
    thunderbolt_cast: ['bolt', -0.9, 0, 84, 'A'], chain_lightning: ['bolt', -0.5, 1, 70, 'B'],
    trident_throw: ['trident', -PI / 4, 0, 98, 'A'], tidal_wave: ['zwave', 0, 0, 70, 'B'],
    bident_strike: ['bident', -PI / 4, 0, 96, 'A'], soul_reap: ['soul', -PI / 4, 0, 66, 'B'],
    owl_spear: ['owlspear', -PI / 4, 0, 96, 'A'], aegis_bash: ['aegis', 0, 0, 66, 'B'],
    ares_sword: ['zsword', -PI / 4, 0, 86, 'A'], phobos_deimos: ['hound', 0, 1, 78, 'B'],
    sun_arrows: ['sunarrow', -PI / 4, 0, 90, 'A'], plague_volley: ['plaguearrow', PI / 4, 0, 86, 'B'],
    pelian_spear: ['javelin', -PI / 4, 0, 98, 'A'], myrmidons: ['myrm', 0, 4, 72, 'B'],
    caduceus_bolt: ['caduceus', -0.3, 0, 66, 'A'], stolen_cattle: ['cattle', 0, 1, 86, 'B'],
    silver_arrows: ['silverarrow', -PI / 4, 0, 90, 'A'], hind_of_ceryneia: ['hind', 0, 1, 84, 'B'],
    harpe_slash: ['harpe', 0, 0, 64, 'A'], mirror_shield: ['zmirror', 0, 0, 66, 'B'],
    serpent_spit: ['spit', -PI / 4, 0, 62, 'A'], stone_gaze: ['zgaze', 0, 0, 70, 'B'],
    king_of_the_sky: ['bolt', -0.9, 1, 88, 'A'], lord_of_the_deep: ['trident', -PI / 4, 0, 100, 'A'], twin_forked_doom: ['bident', -PI / 4, 0, 98, 'A'],
    spear_of_wisdom: ['owlspear', -PI / 4, 0, 98, 'A'], sword_of_war: ['zsword', -PI / 4, 0, 90, 'A'], sunlord_volley: ['sunarrow', -PI / 4, 0, 92, 'A'],
    wrath_of_peleus: ['javelin', -PI / 4, 0, 100, 'A'], herald_of_olympus: ['caduceus', -0.3, 1, 70, 'A'], moonlit_hunt: ['silverarrow', -PI / 4, 0, 92, 'A'],
    sickle_of_kronos: ['harpe', 0.4, 0, 68, 'A'], gorgons_venom: ['spit', -PI / 4, 0, 66, 'A'],
  };
  for (const id in GOD_WI) WI[id] = GOD_WI[id];
  for (const id of ['king_of_the_sky', 'lord_of_the_deep', 'twin_forked_doom', 'spear_of_wisdom', 'sword_of_war', 'sunlord_volley', 'wrath_of_peleus', 'herald_of_olympus', 'moonlit_hunt', 'sickle_of_kronos', 'gorgons_venom']) EVOS.add(id);
  const GOD_BANNER = { zeus: '#2E6FB8', poseidon: '#1F4E8C', hades: '#2C2A33', athena: '#7C8B4A', ares: '#9E2A2A', apollo: '#D99A1A', achilles: '#B98B3E', hermes: '#E07A2A', artemis: '#3B3F8C', perseus: '#B23A2E', medusa: '#3E8C4A' };
  for (const id in GOD_BANNER) {
    let col = GOD_BANNER[id];
    const R = G.DATA && G.DATA.RUNNERS && G.DATA.RUNNERS[id];
    if (R && R.palette && typeof R.palette.banner === 'string' && /^#[0-9a-fA-F]{6}$/.test(R.palette.banner)) col = R.palette.banner;
    BANNER[id] = col;
  }
  const GOD_A = { zeus: 'thunderbolt_cast', poseidon: 'trident_throw', hades: 'bident_strike', athena: 'owl_spear', ares: 'ares_sword', apollo: 'sun_arrows', achilles: 'pelian_spear', hermes: 'caduceus_bolt', artemis: 'silver_arrows', perseus: 'harpe_slash', medusa: 'serpent_spit' };
  for (const id in GOD_A) RUNNER_A[id] = GOD_A[id];
  const ico = (name, sz, rot, fr) => (g) => emblem(g, name, 50, 50, sz, rot || 0, fr || 0, false);
  function gGorgon(g, col) {
    F3(g, (q) => pC(q, 50, 54, 24), col, 3.2, 4, 1.6);
    g.strokeStyle = shade(col, -0.4); g.lineWidth = 5; g.lineCap = 'round'; g.beginPath();
    for (let i = 0; i < 7; i++) { const a = -PI + i * PI / 6, c = Math.cos(a), s = Math.sin(a); g.moveTo(50 + c * 22, 54 + s * 22); g.quadraticCurveTo(50 + c * 32 - s * 6, 54 + s * 32 + c * 6, 50 + c * 40, 54 + s * 38); }
    g.stroke();
    g.fillStyle = '#F2E25A'; g.beginPath(); pE(g, 41, 50, 5, 4, 0); pE(g, 59, 50, 5, 4, 0); g.fill();
    g.fillStyle = INK; g.beginPath(); pE(g, 41, 50, 1.2, 3.6, 0); pE(g, 59, 50, 1.2, 3.6, 0); g.fill();
    g.strokeStyle = INK; g.lineWidth = 2.4; g.beginPath(); g.moveTo(42, 66); g.quadraticCurveTo(50, 62, 58, 66); g.stroke();
  }
  function gShieldHeel(g) {
    emblem(g, 'aegis', 50, 46, 64, 0, 0, false);
    F3(g, (q) => { q.moveTo(30, 80); q.lineTo(70, 80); q.lineTo(66, 92); q.lineTo(34, 92); q.closePath(); }, '#F5F0DC', 2.4, 2, 1);
  }
  const GOD_ABIL = {
    wrath_of_olympus: ['zeus', (g) => { emblem(g, 'bolt', 54, 54, 86, -1.1, 0, false); emblem(g, 'bolt', 34, 34, 44, -1.3, 1, false); }],
    earthshaker_flood: ['poseidon', (g) => { gTrident(g); emblem(g, 'zwave', 50, 76, 60, 0, 0, false); }],
    gates_of_hades: ['hades', (g) => gHelm(g, '#4A4656', null, true)],
    owl_strategy: ['athena', gOwl],
    bloodlust: ['ares', (g) => gHelm(g, '#C9862B', '#E0302A', false)],
    noonday_sun: ['apollo', (g) => gSun(g, '#FFD54A')],
    wrath_of_achilles: ['achilles', gShieldHeel],
    winged_sprint: ['hermes', (g) => gSandal(g, '#B07A3A', '#FFF4D6')],
    moonfall: ['artemis', gMoonArrow],
    gorgons_gaze: ['perseus', (g) => gGorgon(g, '#8DBF7A')],
    gorgon_shriek: ['medusa', (g) => { gGorgon(g, '#8DBF7A'); star5(g, 20, 22, 9, '#C9F27A'); star5(g, 82, 22, 8, '#C9F27A'); }],
  };
  for (const id in GOD_ABIL) ABIL[id] = GOD_ABIL[id];
  const GOD_TRAIT = {
    king_of_gods: ['zeus', (g) => { laurel(g, 50, 56, 32, '#FFD54A', 7); emblem(g, 'bolt', 50, 46, 60, -1.1, 0, false); }],
    tidebound: ['poseidon', ico('zwave', 80)],
    wealth_below: ['hades', gCoinStack],
    owl_eyed: ['athena', gOwl],
    war_lust: ['ares', ico('zsword', 92, -PI / 4)],
    healer_god: ['apollo', gRod],
    near_invulnerable: ['achilles', gShieldHeel],
    fleet_herald: ['hermes', (g) => gSandal(g, '#B07A3A', '#FFF4D6')],
    huntress: ['artemis', gMoonArrow],
    gods_favour: ['perseus', ico('zmirror', 80)],
    stone_skin: ['medusa', (g) => gGorgon(g, '#9A9488')],
  };
  for (const id in GOD_TRAIT) TRAIT[id] = GOD_TRAIT[id];
  // relic decals (GODS §2): bolt, wave, helm, owl, gorgon; same ~5-unit box as the others
  DECAL.bolt = (q) => { q.moveTo(1.6, -5.4); q.lineTo(-3.4, 0.6); q.lineTo(-0.2, 0.6); q.lineTo(-1.8, 5.4); q.lineTo(3.6, -1.2); q.lineTo(0.4, -1.2); q.lineTo(2.6, -5.4); q.closePath(); };
  DECAL.wave = (q) => { q.moveTo(-5, 3.6); q.bezierCurveTo(-5, -1, -2, -4.6, 1.6, -4); q.bezierCurveTo(5, -3.4, 5.2, 0.6, 2.4, 0.8); q.bezierCurveTo(0.4, 1, 0.2, -1.4, 1.8, -1.6); q.bezierCurveTo(-1.4, -2.2, -2.6, 1, -1.8, 3.6); q.closePath(); };
  DECAL.helm = (q) => { q.moveTo(-4.4, 4.6); q.lineTo(-4.6, -0.6); q.bezierCurveTo(-4.4, -4.6, 3.6, -5.6, 4.6, -1); q.lineTo(4.6, 1.6); q.lineTo(1.4, 1.6); q.lineTo(1.2, 4.6); q.closePath(); };
  DECAL.owl = (q) => { pC(q, -2.2, -0.6, 2.4); pC(q, 2.2, -0.6, 2.4); q.moveTo(-1, 2); q.lineTo(1, 2); q.lineTo(0, 4.6); q.closePath(); };
  DECAL.gorgon = (q) => {
    pC(q, 0, 0, 3);
    for (let i = 0; i < 4; i++) { const a = PI / 4 + i * PI / 2, c = Math.cos(a), s = Math.sin(a); q.moveTo(c * 2.6 - s * 0.7, s * 2.6 + c * 0.7); q.lineTo(c * 5.4, s * 5.4); q.lineTo(c * 2.6 + s * 0.7, s * 2.6 - c * 0.7); q.closePath(); }
  };
  ART.heartSparkle = heartSparkle;

  // ---------------------------------------------------------------- init + public API
  let inited = false;
  function initFx() {
    if (inited) return;
    inited = true;
    try { defineSprites(); } catch (e) { warnOnce('initFx', e); }
    try { defineP2Sprites(); } catch (e) { warnOnce('initFx pt2', e); }
    try { defineDuelSprites(); } catch (e) { warnOnce('initFx duel', e); }
    try { defineGodSprites(); } catch (e) { warnOnce('initFx gods', e); }
    try { defineAnimSprites(); } catch (e) { warnOnce('initFx anim', e); }   // ANIM P2
    try { defineShotSprites(); } catch (e) { warnOnce('initFx shots', e); }   // ANIM P2, S1 to S6
    if (!HAS_DOM) return;
    // warm the soft sprites (scale-free); the scale-bucketed sprites build on first use
    try {
      const d0 = clamp((typeof window !== 'undefined' && +window.devicePixelRatio) || 1, 1, 2);
      warmPickups(d0 >= 1.9 ? [1.5, 2, 3] : [1, 1.5, 2]);
      glowS(TEAL); glowS('#FFD54A'); blobS(WHITE); puffS('#8A8478'); puffS('#C8945A');
    } catch (e) { warnOnce('initFx warm', e); }
  }
  // Frees canvas memory between runs (art_world's G.ART.trimCaches calls it at run end and run start): every
  // rotated copy, the sprite buckets of other pixel scales, and the icon caches, releasing their canvases at
  // once (width = height = 0). The current scale's sprites stay; anything else is rebuilt on its next draw.
  function freeCv(c) { if (c && c.width) { c.width = 0; c.height = 0; } }
  function trimFxCaches() {
    dropCutFace(); dropRevealItem();
    for (const k in SPR) {
      const e = SPR[k];
      if (!e) continue;
      for (let i = 0; i < e.length; i++) {
        const b = e[i];
        if (!b) continue;
        dropRot(b, true);
        if (i === RESI) continue;
        for (let h = 0; h < 2; h++) for (let j = 0; j < b[h].length; j++) {
          const sp = b[h][j];
          if (!sp) continue;
          freeCv(sp.c);
          if (sp.tints) for (const tk in sp.tints) if (sp.tints[tk] && sp.tints[tk] !== sp) freeCv(sp.tints[tk].c);
        }
        e[i] = null;
        resUsed[i] = 0;
      }
    }
    rotPx = 0; for (const e of READY.values()) if (e) freeCv(e.c); READY.clear();
    for (const km of ICACHE.values()) for (const im of km.values()) for (const c of im.values()) freeCv(c);
    ICACHE.clear();
    for (const e of ENEMY_IMG.values()) if (e) freeCv(e.c);
    ENEMY_IMG.clear();
    for (const e of URN_CACHE.values()) if (e) freeCv(e.c);
    URN_CACHE.clear();
    for (const e of RAYS.values()) if (e) freeCv(e.c);
    RAYS.clear();
  }
  // ================================================================ PLAYTEST1 §5.2, §6.3: the ultimate cut-in, its scene
  // bursts and the aim reticle. None of them allocates per frame after the first (the face close-up is rendered once per
  // runner and size into one offscreen canvas, kept only while the sequence plays; fonts and label fits are cached).
  function ultCut() { return (G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.cutIn) || EMPTY; }
  function ultSec() { return num(G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.sec, 0.7); }
  // ease-out-back with an overshoot of `os` (0.06 = 6%)
  function eBack(t, os) {
    const c1 = 1.70158 * (os / 0.1), c3 = c1 + 1, u = t - 1;
    return 1 + c3 * u * u * u + c1 * u * u;
  }
  function eIn2(t) { return t * t; }
  const CUT = { key: '', cv: null, nameKey: '', font: '', fontPx: 0, faceKey: '', drawn: 0 };
  function cutFace(o, d, scale) {
    const id = String(o.runnerId || '');
    const px = Math.max(8, Math.round(d * scale));
    const key = id + '@' + px;
    if (CUT.faceKey === key && CUT.cv) return CUT.cv;
    if (!CUT.cv) CUT.cv = mk(px, px);
    if (!CUT.cv) return null;
    if (CUT.cv.width !== px || CUT.cv.height !== px) { CUT.cv.width = px; CUT.cv.height = px; }
    const g = CUT.cv.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, px, px);
    g.setTransform(px / d, 0, 0, px / d, 0, 0);
    try {
      if (typeof o.face === 'function') o.face(g, d, d);
      else if (G.ART && typeof G.ART.drawFaceCloseup === 'function') G.ART.drawFaceCloseup(g, id, d, d, { expr: 'shout' });
      else throw new Error('no face');
    } catch (e) {
      g.setTransform(px / d, 0, 0, px / d, 0, 0);
      g.fillStyle = o.color2 || '#3A2A4A'; g.fillRect(0, 0, d, d);
      g.fillStyle = WHITE; g.font = '900 ' + Math.round(d * 0.5) + 'px "Trebuchet MS", Arial, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((id[0] || '?').toUpperCase(), d / 2, d / 2);
    }
    CUT.faceKey = key;
    return CUT.cv;
  }
  function dropCutFace() { if (CUT.cv) freeCv(CUT.cv); CUT.cv = null; CUT.faceKey = ''; }
  // the band's x offset (CSS px; + = to the right) and its alpha at u (0..1 of the sequence)
  function cutSlide(u, W, C, reduced) {
    const uIn = num(C.in, 0.14), uOut = num(C.out, 0.64), uGone = num(C.gone, 0.86);
    const span = W * 1.45;
    if (reduced) {
      const f = num(C.reducedFadeSec, 0.12) / ultSec();
      return [0, clamp01(Math.min(u / f, (uGone - u) / f))];
    }
    if (u < uIn) return [span * (1 - eBack(clamp01(u / uIn), num(C.overshoot, 0.06))), 1];
    if (u < uOut) return [0, 1];
    return [-span * eIn2(clamp01((u - uOut) / Math.max(0.01, uGone - uOut))), 1];
  }
  /** G.ART.drawUltCutIn(ctx, W, H, u, o): the ultimate's banner in screen space (CSS px; core draws it over the scene, under
   *  the HUD). u = seq t / T. o = {runnerId, name, color, color2, reduced, face(ctx, w, h)}. */
  function drawUltCutIn(ctx, W, H, u, o) {
    if (!ctx || !(W > 0) || !(H > 0)) return;
    o = o || EMPTY;
    u = num(u, 0);
    const C = ultCut();
    const uGone = num(C.gone, 0.86);
    if (u >= uGone || u < 0) { if (u >= uGone) dropCutFace(); return; }
    const reduced = !!o.reduced;
    const sl = cutSlide(u, W, C, reduced);
    if (sl[1] <= 0.003) return;
    const by = C.bandY || [0.2, 0.36];
    const y0 = H * num(by[0], 0.2), y1 = H * num(by[1], 0.36);
    const bh = y1 - y0, yc = (y0 + y1) / 2;
    const tilt = num(C.tiltDeg, -8) * PI / 180;
    const L = W * 1.6 + bh * 2;
    const col = typeof o.color === 'string' ? o.color : '#E8453C';
    const col2 = typeof o.color2 === 'string' ? o.color2 : '#7A1E28';
    const inkW = num(C.inkPx, 4);
    const ga = ctx.globalAlpha;
    ctx.save();
    ctx.globalAlpha = ga * sl[1];
    ctx.translate(W / 2 + sl[0], yc);
    ctx.rotate(tilt);
    // the band, its darker inner stripe and the ink edges
    ctx.fillStyle = col; ctx.fillRect(-L / 2, -bh / 2, L, bh);
    ctx.fillStyle = col2; ctx.fillRect(-L / 2, -bh * 0.2, L, bh * 0.4);
    ctx.fillStyle = INK; ctx.fillRect(-L / 2, -bh / 2 - inkW, L, inkW); ctx.fillRect(-L / 2, bh / 2, L, inkW);
    // speed lines streaming left inside it
    const n = num(C.speedLines, 12);
    const tt = u * ultSec();
    ctx.strokeStyle = WHITE; ctx.lineCap = 'round';
    ctx.globalAlpha = ga * sl[1] * 0.5;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const yy = -bh / 2 + bh * (0.08 + 0.84 * hashi(i * 7919 + 13));
      const len = W * (0.12 + 0.18 * hashi(i * 131 + 7));
      let x = (hashi(i * 31 + 3) * L - tt * W * (1.6 + hashi(i * 17) * 1.2)) % L;
      if (x < 0) x += L;
      x -= L / 2;
      ctx.moveTo(x, yy); ctx.lineTo(x + len, yy);
    }
    ctx.lineWidth = Math.max(1.5, bh * 0.025); ctx.stroke();
    ctx.globalAlpha = ga * sl[1];
    // the face window at the band's left third, popping 0.85 -> 1.05 -> 1.0
    const fp = C.facePop || [0.85, 1.05, 1.0], fu = C.facePopU || [0.05, 0.25];
    let pop = num(fp[2], 1);
    if (!reduced) {
      const q = clamp01((u - num(fu[0], 0.05)) / Math.max(0.01, num(fu[1], 0.25) - num(fu[0], 0.05)));
      pop = q < 0.6 ? lerp(num(fp[0], 0.85), num(fp[1], 1.05), eOut(q / 0.6)) : lerp(num(fp[1], 1.05), num(fp[2], 1), (q - 0.6) / 0.4);
    }
    const d = Math.min(bh * num(C.faceMult, 1.25), W * 0.4);
    const fx = -W * 0.5 + d * 0.56 + 10, fy = 0;
    const m = ctx.getTransform ? ctx.getTransform() : null;
    const scale = m ? Math.hypot(m.a, m.b) : 1;
    const face = cutFace(o, d, scale);
    ctx.save();
    ctx.translate(fx, fy); ctx.rotate(-tilt * 0.5); ctx.scale(pop, pop);
    const r = d / 2, rr = d * 0.22;
    const win = () => {   // a rounded square window ("circle-ish")
      ctx.beginPath();
      ctx.moveTo(-r + rr, -r); ctx.lineTo(r - rr, -r); ctx.quadraticCurveTo(r, -r, r, -r + rr); ctx.lineTo(r, r - rr);
      ctx.quadraticCurveTo(r, r, r - rr, r); ctx.lineTo(-r + rr, r); ctx.quadraticCurveTo(-r, r, -r, r - rr); ctx.lineTo(-r, -r + rr);
      ctx.quadraticCurveTo(-r, -r, -r + rr, -r); ctx.closePath();
    };
    win(); ctx.fillStyle = col2; ctx.fill();
    if (face) { ctx.save(); win(); ctx.clip(); ctx.drawImage(face, -r, -r, d, d); ctx.restore(); }
    win(); ctx.lineWidth = inkW * 1.25; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.restore();
    // the ultimate's name on the right two-thirds, ink-stroked
    const name = String(o.name || '');
    if (name) {
      const fr = C.nameFontPx || [26, 34];
      const left = fx + d * 0.56 + 10, right = W * 0.5 - 12;
      const maxW = Math.max(60, right - left);
      const nk = name + '|' + Math.round(W) + '|' + Math.round(bh);
      if (CUT.nameKey !== nk) {
        let px = clamp(Math.round(bh * 0.36), num(fr[0], 26), num(fr[1], 34));
        const fontOf = (p) => '900 ' + p + 'px "Trebuchet MS", "Arial Rounded MT Bold", Arial, sans-serif';
        ctx.font = fontOf(px);
        try { ctx.letterSpacing = num(C.letterSpacingEm, 0.06) + 'em'; } catch (e) { /* older canvas: no letter spacing */ }
        const w0 = ctx.measureText(name).width;
        if (w0 > maxW) px = Math.max(14, Math.floor(px * maxW / w0));
        CUT.font = fontOf(px); CUT.fontPx = px; CUT.nameKey = nk;
      }
      ctx.font = CUT.font;
      try { ctx.letterSpacing = num(C.letterSpacingEm, 0.06) + 'em'; } catch (e) { /* older canvas */ }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tx = (left + right) / 2, ty = -bh * 0.02;
      ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, CUT.fontPx * 0.22); ctx.strokeStyle = INK;
      ctx.strokeText(name, tx, ty);
      ctx.fillStyle = WHITE; ctx.fillText(name, tx, ty);
      try { ctx.letterSpacing = '0px'; } catch (e) { /* older canvas */ }
    }
    ctx.restore();
    ctx.globalAlpha = ga;
    CUT.drawn++;
  }

  // the scene effects at the runner (world units at the ground point; core scales by k): 14 rays behind the runner growing
  // 0 -> 1 over the wind-up and flashing at release ('ult_burst'), and the release ring r 0 -> 140 u ('ult_release')
  const UB = { cols: new Map() };
  function lightOf(col) { let c = UB.cols.get(col); if (!c) { if (UB.cols.size > 40) UB.cols.clear(); const q = hexRgb(col); c = 'rgb(' + Math.min(255, q[0] + 90) + ',' + Math.min(255, q[1] + 90) + ',' + Math.min(255, q[2] + 90) + ')'; UB.cols.set(col, c); } return c; }
  /** ANIM REPAIR (effects): the ground under a hero who casts an ultimate, by the voice of the ultimate (ULT_ANIM.runners[id].sound): blades of light, a whirl of wind, tongues of fire, notes that
   * hop out on a wave, forked lightning on the road; a roar keeps the burst of dust and stones. Returns false for the last. */
  const UG_FIRE = { circe: 'teal', pandora: 'green', hades: 'fire' };
  function ultGround(ctx, x, y, s, p, sd) {
    const stone = s.who === 'medusa', tag = stone ? 'metal' : s.tag; if (tag === 'roar') return false; if (LENS.near < 0.04) return true; const R = num(s.r, 160), e = eOut3(p), ga = ctx.globalAlpha, u = 1 / (LENS.k > 0 ? LENS.k : 1.6), yl = LENS.y1 > LENS.y0, col = typeof s.col === 'string' ? s.col : '#FFC83D', hi = lightOf(col);
    const P = (r, a) => { const Y = y + Math.sin(a) * r, q = onRoad(x + Math.cos(a) * r, yl ? clamp(Y, LENS.y0, LENS.y1) : Y); return [q[0], q[1], q[2]]; }, ok = (r, a) => inRoad(y + Math.sin(a) * r) && nearAt(x + Math.cos(a) * r, y + Math.sin(a) * r) > 0.25;
    ctx.lineJoin = 'round';
    for (let i = 0; i < 6; i++) { const a = (i + 0.5 * rnd(sd, i)) * TAU / 6, r = R * (0.2 + 0.35 * e), v = clamp01(p * 1.25 + 0.1 * rnd(sd, i + 9)); if (v < 1 && ok(r, a)) { const q = P(r, a); blowPuff(ctx, q[0], q[1], q[2], stone ? 'ash' : 'dust', 11 * u * (v < 0.3 ? 0.5 + v * 1.7 : 1 - 0.8 * (v - 0.3) / 0.7), i * 3 + (NOW * 11 | 0), 7 + 12 * v); } }
    if (tag === 'metal' || tag === 'storm') {
      const n = tag === 'metal' ? 11 : 7, r1 = R * (0.25 + 0.75 * eOut3(clamp01(p / 0.5))), r0 = lerp(R * 0.16, r1, eIn2(clamp01((p - 0.12) / 0.6))); if (r1 - r0 > 3) {
        ctx.beginPath(); for (let i = 0; i < n; i++) {
          const a = (i + 0.35 * rnd(sd, i + 20)) * TAU / n, f = i & 1 ? 0.72 : 1, w = 0.07; if (tag === 'metal') { const q = [P(r0, a), P(lerp(r0, r1 * f, 0.7), a - w), P(r1 * f, a), P(lerp(r0, r1 * f, 0.7), a + w)]; if (r1 * f <= r0) continue; for (let j = 0; j < 4; j++) if (j) ctx.lineTo(q[j][0], q[j][1]); else ctx.moveTo(q[0][0], q[0][1]); ctx.closePath(); continue; }
          const m = 5, c = Math.floor(p * 14), L = [], M = []; for (let j = 0; j <= m; j++) { const r = lerp(r0, r1 * f, j / m), b = a + (j && j < m ? (rnd(sd + c, i * 7 + j) - 0.5) * 0.5 : 0), t = (1 - j / m) * 0.075 + 0.012; L.push(P(r, b - t)); M.unshift(P(r, b + t)); } L.concat(M).forEach((q, j) => { if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath();
        } ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u; ctx.stroke(); ctx.fillStyle = stone ? '#B9B6AA' : s.who === 'poseidon' ? '#4A2E1C' : s.who === 'deianira' ? '#CDB2FF' : tag === 'metal' ? '#FFE9A8' : '#EAF6FF'; ctx.fill(); if (tag === 'storm' && s.who !== 'poseidon') { ctx.strokeStyle = '#7FC4FF'; ctx.lineWidth = 0.9 * u; ctx.stroke(); }
      }
      if (tag === 'metal') for (let i = 0; i < (stone ? 9 : 6); i++) { const a = i * 1.05 + 0.3, r = R * (0.3 + 0.6 * e) * (0.7 + 0.4 * rnd(sd, i)), h = 60 * Math.sin(clamp01(p * 1.15) * PI) * (0.6 + 0.6 * rnd(sd, i + 5)); if (p < 0.87 && ok(r, a)) standAt(ctx, stone ? 'p_stone' : 'spk_gold', 0, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.3 * (1 - p * 0.7), p * 6 + i, h); }
    } else if (tag === 'wind') {
      for (let k = 0; k < 2; k++) { ctx.beginPath(); for (let i = 0; i < 5; i++) { const a0 = i * TAU / 5 + k * 0.5 + e * 2.4, len = (1.15 - 0.35 * k) * Math.sin(clamp01(p * 1.05 + 0.08) * PI), r = R * (0.24 + 0.62 * e) * (k ? 0.72 : 1), th = 9 * u * (k ? 0.7 : 1), A = [], B = []; if (len < 0.08) continue; for (let j = 0; j <= 7; j++) { const f = j / 7, a = a0 - len * f, rr = r * (1 - 0.22 * f), t = th * Math.sin(Math.pow(1 - f, 0.7) * PI * 0.92 + 0.08); A.push(P(rr, a)); B.unshift(P(rr - t * (1 + Math.abs(Math.cos(a))), a)); } A.concat(B).forEach((q, j) => { if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath(); } ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * u; ctx.stroke(); ctx.fillStyle = k ? hi : WHITE; ctx.fill(); }
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + e * 3.4, r = R * (0.2 + 0.7 * e) * (0.75 + 0.35 * rnd(sd, i)); if (p < 0.92 && ok(r, a)) standAt(ctx, s.who === 'hermes' ? 'p_featherW' : 'leafp', 0, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.5 * (1 - 0.6 * p), p * 9 + i, 12 + 70 * p * rnd(sd, i + 3)); }
    } else if (tag === 'string') {
      soundArcs(ctx, x, y, R, p, ['#FFF3C4', hi, '#FFF3C4'], 7);
      for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2, r = R * (0.2 + 0.72 * e) * (0.7 + 0.4 * rnd(sd, i)), h = Math.abs(Math.sin(p * PI * 2.2 + i)) * 26 * (1 - 0.5 * p); if (p < 0.95 && ok(r, a)) standAt(ctx, s.who === 'orpheus' ? 'note' : 'spk_gold', 0, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.3 * (p > 0.7 ? 1 - (p - 0.7) / 0.3 : 1), 0.3 * Math.sin(p * 12 + i), 8 + h); }
    } else {
      const pal = UG_FIRE[s.who] || 'gold', L = []; for (let i = 0; i < 12; i++) L.push([(i + 0.4 * rnd(sd, i)) * TAU / 12, i]); L.sort((a, b) => Math.cos(b[0]) - Math.cos(a[0]));
      for (const q of L) { const i = q[1], r = R * (i & 1 ? 0.34 : 0.62) * (0.45 + 0.55 * e), v = clamp01((p - 0.05 * (i % 3)) / (0.72 + 0.2 * rnd(sd, i))), h = 40 * Math.sin(Math.pow(v, 0.6) * PI) * (0.7 + 0.5 * rnd(sd, i + 4)); if (h > 4 && Math.cos(q[0]) > -0.8 && ok(r, q[0])) flameAt(ctx, x + Math.cos(q[0]) * r, y + Math.sin(q[0]) * r, h * (Math.cos(q[0]) < 0 ? 0.75 : 1), rnd(sd, i + 7), NOW, pal, 1 + (i & 1), i & 1 ? 1 : -1); }
    }
    ctx.globalAlpha = ga; return true;
  }
  /** The light of an ultimate: while he winds up, streaks of it run in to him from all sides; at the release they are flung out again and are gone in 0.2 s, so that what follows is the hero's own. */
  FX.ult_burst = function (ctx, x, y, s, p, sd) {
    if (s.reduced) return;
    {
      const B = (G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.burst) || EMPTY, n = num(B.rays, 14), rel = clamp(num(s.release, 1), 0.2, 1), g = clamp01(p / rel), v = p > rel ? (p - rel) / Math.max(0.05, 1 - rel) / 0.5 : 0; if (v >= 1) return;
      const u = LENS.k > 0 ? 1 / LENS.k : 0.6, R = Math.min(num(s.r, 170), 118 * u), cy = y - num(s.lift, 52), col = typeof s.color === 'string' ? s.color : '#FFC83D', ga = ctx.globalAlpha; ctx.lineJoin = 'round';
      const f0 = v > 0 ? 1 - v : eOut(clamp01(g * 1.4)); ctx.globalAlpha = ga * 0.42 * f0; blit(ctx, blobS(col), x, cy, R * (0.42 + 0.2 * g)); ctx.globalAlpha = ga;
      for (let k = 0; k < 2; k++) {
        ctx.beginPath(); for (let i = k; i < n; i += 2) {
          const a = i * TAU / n + 0.5 * (rnd(sd, i) - 0.5) + sd * 0.01, c = Math.cos(a), d = Math.sin(a) * 0.94; let r0, r1, w;   // r0: the end he pulls at (or that runs first), r1: the tail
          if (v > 0) { r1 = R * (0.3 + 0.85 * eOut(v) * (0.75 + 0.35 * rnd(sd, i + 3))); r0 = lerp(R * 0.3, r1, v * v); w = 7 * u * (1 - 0.6 * v); }
          else { const q = (g * 1.9 + rnd(sd, i + 5)) % 1, z = Math.min(1, g * 5); r0 = R * lerp(1.0, 0.28, q * q); r1 = r0 + R * 0.34 * Math.sin(q * PI) * z + 1; w = 4.4 * u * Math.sin(q * PI) * z; if (g > 0.86) { const h = (g - 0.86) / 0.14; w *= 1 + h; } }
          if (r1 - r0 < 2 || w < 0.3) continue; const e = v > 0 ? 0.72 : 0.25, rm = lerp(r0, r1, e); ctx.moveTo(x + c * r0, cy + d * r0); ctx.lineTo(x + c * rm - d * w, cy + d * rm + c * w); ctx.lineTo(x + c * r1, cy + d * r1); ctx.lineTo(x + c * rm + d * w, cy + d * rm - c * w); ctx.closePath();
        } ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u; ctx.stroke(); ctx.fillStyle = k ? lightOf(col) : WHITE; ctx.fill();
      }
      ctx.globalAlpha = ga; return;
    }
  };
  FX.ult_release = function (ctx, x, y, s, p, sd) {
    const RG = (G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.ring) || EMPTY;
    const col = typeof s.color === 'string' ? s.color : '#FFC83D';
    const r = num(s.r, num(RG.r, 140)) * eOut3(p);
    const a = 1 - p;
    if (a <= 0.003) return;
    const ga = ctx.globalAlpha;
    // ANIM REPAIR (effects): no ring that grows and no white glow over the road: six slivers of his colour run out over the ground, thin out and break up
    ctx.lineJoin = 'round'; const u = LENS.k > 0 ? 1 / LENS.k : 0.6;
    for (let k = 0; k < 2; k++) {
      ctx.beginPath(); for (let i = k; i < 6; i += 2) { const a0 = i * TAU / 6 + 0.3 + p * 0.5, len = 0.62 * (1 - 0.7 * p), th = 11 * u * (1 - p) + 0.3; for (let j = 0; j <= 14; j++) { const f = (j < 8 ? j : 14 - j) / 7, an = a0 + len * f, q = j < 8 ? r : r - th * Math.sin(f * PI) * (1 + 0.6 * Math.abs(Math.cos(an))), X = x + Math.cos(an) * q, Y = y + Math.sin(an) * q * 0.34; if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.closePath(); }
      ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u * (1 - 0.7 * p); if (p < 0.8) ctx.stroke(); ctx.fillStyle = k ? lightOf(col) : col; ctx.fill();
    }
    ctx.globalAlpha = ga;
  };

  /** G.ART.drawAimReticle(ctx, o): the hold-to-aim line and end ring in screen space (CSS px), drawn by core after the ground
   *  pass and before the entities. o = {pts: [[sx, sy] x N] from the runner out, end: {cx, cy, rx, ry}, lock: bool, color, t, alpha}. */
  const AIM = { lock: false, lockT: -1, lastT: 0, dash: [12, 7], none: [], drawn: 0 };
  function drawAimReticle(ctx, o) {
    if (!ctx || !o) return;
    const pts = o.pts;
    const alpha = clamp01(num(o.alpha, 1));
    if (alpha <= 0.003) return;
    const t = num(o.t, 0);
    const lock = !!o.lock;
    if (lock && !AIM.lock) AIM.lockT = t;
    if (t < AIM.lastT - 0.5) AIM.lockT = lock ? t : -1;   // the clock went back (a new run): restart the lock tween
    AIM.lock = lock; AIM.lastT = t;
    const col = lock ? '#FFC83D' : (typeof o.color === 'string' ? o.color : '#FF7A2E');
    const ga = ctx.globalAlpha;
    ctx.save();
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
    // the dashed line: ink edge, white body, orange core; dashes flow outward at 120 px/s; alpha 0.9 -> 0.5 along it
    if (pts && pts.length >= 2) {
      const N = pts.length;
      let total = 0;
      for (let i = 1; i < N; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const flow = (t * 120) % 14;
      ctx.setLineDash(AIM.dash);
      for (let pass = 0; pass < 3; pass++) {
        ctx.strokeStyle = pass === 0 ? INK : pass === 1 ? WHITE : col;
        ctx.lineWidth = pass === 0 ? 9 : pass === 1 ? 6 : 3.2;   // fixer: thicker, reads on a phone
        let acc = 0;
        for (let i = 1; i < N; i++) {
          const ax = pts[i - 1][0], ay = pts[i - 1][1], bx = pts[i][0], by = pts[i][1];
          const len = Math.hypot(bx - ax, by - ay);
          const f = total > 0 ? (acc + len * 0.5) / total : 0;
          ctx.globalAlpha = ga * alpha * (pass === 0 ? 0.9 : 1) * (1 - 0.25 * f);
          ctx.lineDashOffset = -flow + acc;   // continuous dashes across the segments
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
          acc += len;
        }
      }
      ctx.setLineDash(AIM.none);
    }
    // the end ring with 4 ticks; on a lock it is gold and the ticks swing 45 degrees and point inward over 0.1 s
    const e = o.end;
    if (e && e.rx > 0 && e.ry > 0) {
      const k = lock ? clamp01((t - AIM.lockT) / 0.1) : 0;
      const kk = eOut(k);
      const cx = e.cx, cy = e.cy, rx = e.rx, ry = e.ry;
      ctx.globalAlpha = ga * alpha * 0.18; ctx.fillStyle = col;
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.fill();
      for (let pass = 0; pass < 2; pass++) {
        ctx.globalAlpha = ga * alpha * 0.95;
        ctx.strokeStyle = pass ? col : INK; ctx.lineWidth = pass ? 2.6 : 5.2;
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const an = PI / 4 + i * PI / 2 - kk * PI / 4;
          const c = Math.cos(an), sn = Math.sin(an);
          const o1 = lerp(1.05, 0.55, kk), o2 = lerp(1.45, 0.95, kk);
          ctx.moveTo(cx + c * rx * o1, cy + sn * ry * o1); ctx.lineTo(cx + c * rx * o2, cy + sn * ry * o2);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';
      }
    }
    ctx.restore();
    ctx.globalAlpha = ga;
    if (!o.over) AIM.drawn++;   // verify6: the over-the-crowd second pass is not a new reticle draw
  }
  ART.drawUltCutIn = function (ctx, W, H, u, o) {
    if (!ctx) return;
    const ga = ctx.globalAlpha;
    ctx.save();
    try { drawUltCutIn(ctx, W, H, u, o); } catch (e) { warnOnce('drawUltCutIn', e); }
    ctx.restore();
    ctx.globalAlpha = ga;
  };
  ART.drawAimReticle = function (ctx, o) { try { drawAimReticle(ctx, o); } catch (e) { warnOnce('drawAimReticle', e); } };
  ART._pt1FxStats = () => ({ cutInDrawn: CUT.drawn, aimDrawn: AIM.drawn, faceCached: !!CUT.cv, faceKey: CUT.faceKey });
  ART.initFx = initFx;
  ART.trimFxCaches = trimFxCaches;
  ART.drawProjectile = drawProjectile;
  ART.drawEffect = drawEffect;
  /* The marks of a blow lie on the road. An ultimate that covers the whole road (Charon's river, Persephone's meadow and ice) paints them once more on top of itself (X.marksOver, called by its picture after the
   * cover is down), or nobody could see where the boss strikes. marksOver returns how many marks of danger there are; X.marksN() says it again to what is drawn later in the same picture. */
  const MARKS = { L: [], S: [], P: [], t: -1e9, want: -1e9, n: 0 }, msNow = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  ART.drawTelegraph = function (ctx, tg, scr) {
    const n = msNow(); if (tg && n - MARKS.want < 1500) { if (n - MARKS.t > 1000 || MARKS.L.indexOf(tg) >= 0) MARKS.L.length = 0; MARKS.L.push(tg); MARKS.t = n; }
    return drawTelegraph(ctx, tg, scr);
  };
  function marksOver(ctx, only) {   // only: count them and keep their shapes, paint nothing (marksTop paints them where they are needed)
    MARKS.want = msNow(); MARKS.n = 0; MARKS.S.length = 0; MARKS.P.length = 0; const C = G.CAM; if (!C || typeof C.tgShape !== 'function') { MARKS.L.length = 0; return 0; }
    for (const tg of MARKS.L) { if (tg.shape === 'glow' || tg.shape === 'spawn' || tg.hidden) continue; if (tg.safe !== true) MARKS.n++; let scr = null; try { scr = C.tgShape(tg); } catch (e) { scr = null; } if (scr) { if (!only) drawTelegraph(ctx, tg, scr); MARKS.P.push(tg, scr); if (tg.safe !== true) MARKS.S.push(scr); } }
    MARKS.L.length = 0; return MARKS.n;
  }
  /** The marks marksOver found last, over what was drawn since, but only inside B = [x0, y0, x1, y1]: the creature or the ship of an ultimate stays solid, and where it covers the road the warning lies on top of it. */
  function marksTop(ctx, B, alpha, round) {
    const P = MARKS.P; if (!P.length) return; ctx.save(); if (B) { ctx.beginPath(); if (round) ctx.ellipse((B[0] + B[2]) / 2, (B[1] + B[3]) / 2, (B[2] - B[0]) / 2, (B[3] - B[1]) / 2, 0, 0, TAU); else ctx.rect(B[0], B[1], B[2] - B[0], B[3] - B[1]); ctx.clip(); } ctx.globalAlpha *= alpha == null ? 0.85 : alpha; for (let i = 0; i < P.length; i += 2) drawTelegraph(ctx, P[i], P[i + 1]); ctx.restore();
  }
  /** Is the point (px of the page) on one of the marks marksOver painted last? grow: so many px round it count too. */
  function onMark(x, y, grow) {
    const g = grow || 0;
    for (const s of MARKS.S) {
      if (s.type === 'ellipse') { const a = (x - s.cx) / (s.rx + g), b = (y - s.cy) / (s.ry + g * 0.5); if (a * a + b * b < 1) return true; continue; }
      const P = s.pts; if (!P || s.open) continue; let c = false;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y)) { const X0 = P[i][0] + (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]); if (x < X0) c = !c; if (g && Math.abs(x - X0) < g) return true; }
      if (c) return true;
    }
    return false;
  }
  /* ANIM P2: shared points (ANIMATION.md E); the block "ANIM P2" above holds the drawings.
   * drawBreath(ctx, o): one mouth, one stream. o = {mx, my, kM: the mouth and its scale; a, b: [sx, sy, k] the ends of the line it strikes; age, lead, cut (-1 = jaw still
   *   open), vx, L, R: the borders of what hurts, loose, wild 0..1, t, reduced, px}, in the units of ctx.
   * flame(ctx, x, y, h, seed, t, pal, shape, lean): a flame of height h that stands with its foot on (x, y). pal 'fire' | 'gold' | 'mag' | 'teal' | 'green' | 'drakon', shape 0..2, lean in radians.
   * puff(ctx, x, y, r, seed, u, col): one puff of radius r round (x, y); u 0..1 its life, col a colour or a palette name. */
  ART.drawBreath = function (ctx, o) { if (!ctx || !o) return; try { drawBreath(ctx, o); } catch (e) { warnOnce('drawBreath', e); } };
  const pxOf = (ctx) => { try { const m = ctx.getTransform(); return Math.hypot(m.a, m.b) || 1; } catch (e) { return RES; } };   // device pixels a unit of the caller's drawing
  ART._fxStats = fxStats; ART.warmFx = warmFx;
  ART.flame = function (ctx, x, y, h, seed, t, pal, shape, lean) {
    if (!ctx || !(h > 0.6)) return;
    if (!inited) initFx();
    const F0 = FLAT, W0 = WARP; FLAT = 0; WARP = null;
    try { flameAt(ctx, x, y, h, num(seed, 0), num(t, 0), FLN[pal] ? pal : 'fire', clamp(shape | 0, 0, 2), num(seed, 0) * 8 & 1 ? -1 : 1, num(lean, 0), pxOf(ctx)); } catch (e) { warnOnce('flame', e); } finally { FLAT = F0; WARP = W0; }
  };
  ART.puff = function (ctx, x, y, r, seed, u, col) {
    if (!ctx || !(r > 0.2)) return;
    if (!inited) initFx();
    try { puffLive(ctx, x, y, r, num(seed, 0), clamp01(num(u, 0)), col, pxOf(ctx)); } catch (e) { warnOnce('puff', e); }
  };
  ART.drawPickup = drawPickup;
  ART.pickupProbe = pickupProbe;
  // ================================================================ TUTORIAL D.5: the prologue's pictures
  // Zeus's last blow is white-gold: never the red or the blue of a warning, no stripes, waves or chevrons.
  const PROG = { gold: '#FFC83D', pale: '#FFE9A0', white: '#FFFDF0', club: null, spear: null };
  /** The whole road lit from below. a 0..1; s = {t, horizonY, road: [near left, near right, far right, far left], reduced}. CSS px. */
  function drawPrologueGlow(ctx, W, H, a, s) {
    if (!(a > 0)) return; s = s || EMPTY;
    const q = s.road, ga = ctx.globalAlpha, hz = num(s.horizonY, H * 0.4), pu = s.reduced ? 1 : 0.92 + 0.08 * Math.sin(num(s.t, 0) * 21);
    if (!q || q.length < 4) return;
    ctx.save(); ctx.lineJoin = 'round';
    // the light on the ground beside the road
    ctx.globalAlpha = ga * a * 0.3; ctx.fillStyle = '#FFE28C'; ctx.fillRect(-40, hz, W + 80, H - hz + 40);   // one flat colour: a second full-width gradient costs a phone more than it shows
    const g = ctx.createLinearGradient(0, hz, 0, H); g.addColorStop(0, PROG.white); g.addColorStop(0.45, '#FFF3C4'); g.addColorStop(1, '#FFD978');
    ctx.globalAlpha = ga * a * 0.92 * pu; ctx.fillStyle = g;
    ctx.beginPath(); for (let i = 0; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); ctx.fill();
    // both edges burn
    for (const e of [[0, 3], [1, 2]]) {
      const n = q[e[0]], f = q[e[1]]; ctx.globalAlpha = ga * a;
      for (const z of [[PROG.gold, 13], [PROG.white, 5]]) { ctx.fillStyle = z[0]; ctx.beginPath(); ctx.moveTo(n[0] - z[1], n[1]); ctx.lineTo(n[0] + z[1], n[1]); ctx.lineTo(f[0] + z[1] * 0.1, f[1]); ctx.lineTo(f[0] - z[1] * 0.1, f[1]); ctx.closePath(); ctx.fill(); }
    }
    // motes of light lifting off it
    for (let i = 0; i < 16; i++) {
      const r = rnd(31, i), u = s.reduced ? 0.4 : fract(num(s.t, 0) * (0.7 + 0.5 * rnd(32, i)) + r), y0 = lerp(hz + 14, H - 20, rnd(33, i)), k = clamp01((y0 - hz) / Math.max(1, q[0][1] - q[3][1]));
      const x = lerp(lerp(q[3][0], q[0][0], k), lerp(q[2][0], q[1][0], k), rnd(34, i));
      ctx.globalAlpha = ga * a * Math.sin(u * PI); p3Spark(ctx, x, y0 - 70 * u * (0.3 + k), 3 + 6 * k, i & 1 ? PROG.white : PROG.gold);
    }
    ctx.restore();
  }
  /** The bolt itself: origin at the hero's feet, 1 unit = 1 world u there. s = {hit01, reduced}. */
  function drawPrologueStrike(ctx, layer, x, y, t01, s) {
    s = s || EMPTY; if (!inited) initFx();
    const h = num(s.hit01, 0.5), red = !!s.reduced, ga = ctx.globalAlpha, back = layer === 'back';
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round';
    if (t01 < h) {
      // light is drawn in to where he stands
      const p = clamp01((t01 / h - 0.5) / 0.5);
      if (back && p > 0) {
        ctx.globalAlpha = ga * p * 0.8; ctx.fillStyle = PROG.white; ctx.beginPath(); ctx.ellipse(0, 0, 26 + 30 * p, 8 + 9 * p, 0, 0, TAU); ctx.fill();
        if (!red) for (let i = 0; i < 10; i++) { const u = fract(p * 2.2 + i / 10), a = i * 2.4, d = 120 * (1 - u); ctx.globalAlpha = ga * p * Math.sin(u * PI); p3Spark(ctx, Math.cos(a) * d, -40 + Math.sin(a) * d * 0.8, 6, i & 1 ? PROG.white : PROG.gold); }
      }
      ctx.restore(); return;
    }
    const u = clamp01((t01 - h) / Math.max(0.01, 1 - h)), step = red ? 0 : Math.floor(u * 22), al = red ? clamp01(u * 4) : clamp01(1 - Math.pow(u / 0.55, 3));
    if (back && al > 0) {
      const sd = 71 + (step % 3) * 13, x0 = 70 - (step % 3) * 55;
      ctx.globalAlpha = ga * al * 0.5; const g = ctx.createLinearGradient(-110, 0, 110, 0); g.addColorStop(0, 'rgba(255,220,120,0)'); g.addColorStop(0.5, 'rgba(255,246,205,1)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.fillRect(-110, -1000, 220, 1006);
      const k = red ? 1 : 1 - 0.35 * u, side = [];
      const n = 9, P = [];
      for (let i = 0; i <= n; i++) { const f = i / n; P.push(i === n ? 0 : x0 * (1 - f) + (i & 1 ? 1 : -1) * (24 + 34 * rnd(sd, i)), -1000 + 998 * f + (i && i < n ? (i & 1 ? 26 : -18) : 0)); }
      for (const q of [[3, 1], [6, -1], [7, 1]]) side.push([P[q[0] * 2], P[q[0] * 2 + 1], q[1]]);
      ctx.lineJoin = 'miter'; ctx.miterLimit = 3;
      for (const z of [[INK, 48], [PROG.gold, 37], [PROG.pale, 24], ['#FFFFFF', 12]]) {
        ctx.globalAlpha = ga * al; ctx.strokeStyle = z[0]; ctx.fillStyle = z[0];
        ctx.lineWidth = z[1] * k; ctx.beginPath(); ctx.moveTo(P[0], P[1]); for (let i = 1; i <= n; i++) ctx.lineTo(P[i * 2], P[i * 2 + 1]); ctx.stroke();
        ctx.lineWidth = Math.max(1, z[1] * k * 0.36); ctx.beginPath();
        for (const q of side) { ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0] + q[2] * 52, q[1] + 26); ctx.lineTo(q[0] + q[2] * 60, q[1] + 66); ctx.lineTo(q[0] + q[2] * 108, q[1] + 104); }
        ctx.stroke();
      }
      // the star where it lands
      const R = red ? 92 : lerp(60, 128, eOut3(clamp01(u * 3)));
      for (const q of [[INK, 6], [PROG.gold, 0], ['#FFFFFF', -18]]) { ctx.beginPath(); for (let i = 0; i < 22; i++) { const a = i * PI / 11, r = (i & 1 ? R * 0.45 : R * (i % 4 ? 0.8 : 1)) + q[1]; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.4); } ctx.closePath(); ctx.fillStyle = q[0]; ctx.fill(); }
    } else if (!back) {
      if (red) { ctx.restore(); return; }
      const e = eOut3(u), a2 = clamp01(1.25 - u * 1.25);
      for (let i = 0; i < 12; i++) { const a = -PI * (0.06 + 0.88 * rnd(41, i)), d = (70 + 150 * rnd(42, i)) * e; ctx.globalAlpha = ga * a2; p3Spark(ctx, Math.cos(a) * d, Math.sin(a) * d + 90 * u * u, (13 - 8 * u) * (0.6 + 0.6 * rnd(43, i)), i & 1 ? '#FFFFFF' : PROG.gold); }
      ctx.globalAlpha = ga; for (let i = 0; i < 7; i++) { const d = (i - 3) * 30 * (0.5 + e); p3Puff(ctx, d, -4 - 12 * e * rnd(44, i), 20 + 12 * rnd(45, i), a2 * 0.95, i); }
    }
    ctx.restore();
  }
  /** One piece of gear coming loose: 0 the gold club, 1 the javelin, 2 the training star. Centred on x, y; size = its box, CSS px. s.worn: on the hero, a small glow and no sparks. */
  function drawPrologueGear(ctx, i, x, y, size, t01, s) {
    s = s || EMPTY; if (!inited) initFx();
    const ga = ctx.globalAlpha, red = !!s.reduced, a = clamp01(t01 * 8) * clamp01((1 - t01) * 5), k = size / 46, spin = red ? 0 : [2.6, -1.7, 1.4][i] * t01, keep = inkMul;
    if (!(a > 0)) return;
    if (!PROG.club) { PROG.club = pal(['#FFC83D', '#B9791A', '#FFF1A8'], K.gold, null, { band: true }); PROG.spear = pal(['#DDE3EE', '#8C96AC', '#FFFFFF'], K.shaft); }
    ctx.save(); ctx.globalAlpha = ga * a; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (!s.worn || i === 1) addGlow(ctx, PROG.gold, x, y, size * (s.worn ? 0.5 : 0.8), (s.worn ? 0.34 : 0.55) * a);
    if (!red) for (let j = 0; j < 4; j++) { ctx.globalAlpha = ga * a * (1 - j / 4) * 0.9; p3Spark(ctx, x + Math.sin(j * 2.3 + i) * size * 0.22, y + size * (0.42 + 0.26 * j), size * (0.1 - 0.018 * j), j & 1 ? '#FFFFFF' : PROG.gold); }
    ctx.globalAlpha = ga * a; ctx.translate(x, y); ctx.rotate((s.worn && i === 1 ? -0.8 : [-0.9, -1.15, 0][i]) + spin); ctx.scale(k, k);
    inkMul = s.worn && i === 1 ? 0.75 : 1.6;
    try {
      if (i === 0) E_club(ctx, PROG.club);
      else if (i === 1) { ctx.scale(0.92, 1.35); E_spear(ctx, PROG.spear, 50, 14, 5); }
      else for (const q of [[INK, 2.6], ['#E09A1E', 0], [PROG.gold, -1.6], ['#FFF1A8', -9]]) { ctx.beginPath(); for (let j = 0; j < 10; j++) { const b = -PI / 2 + j * PI / 5, r = (j & 1 ? 9 : 20) + q[1] * (j & 1 ? 0.7 : 1); ctx.lineTo(Math.cos(b) * Math.max(1, r), Math.sin(b) * Math.max(1, r)); } ctx.closePath(); ctx.fillStyle = q[0]; ctx.fill(); }
    } finally { inkMul = keep; }
    ctx.restore();
  }

  // ================================================================ BOSSES2 PB: attacks that lie on the road, fly at flyers, or run ahead
  /** A running animal from behind: rump, tail, the hind legs kicking, the neck and horns beyond (rule 12). Feet at y 0. */
  function PB_quadBack(g, P, f, kind) {
    const ph = ((f || 0) / 4) * TAU, ox = kind === 'bull' || kind === 'cattle', bob = Math.abs(Math.sin(ph)) * 2.4, by = -31 - bob, w = ox ? 14 : 11;
    const leg = (x, p, far) => { const k = Math.max(0, Math.sin(ph + p)); limb(g, [x, by + 6, x * 1.12, by + 17 - k * 4, x * 1.04, -1 - k * 9], far ? 4.2 : 5.4, far ? P.aD : P.a, far ? null : P.aL); g.fillStyle = inkCol; g.beginPath(); pE(g, x * 1.04, -0.6 - k * 9, far ? 2.6 : 3.4, 2, 0); g.fill(); };
    leg(-w * 0.42, PI * 0.5, true); leg(w * 0.42, PI * 1.5, true);   // the forelegs, small between the others
    // the neck and the head beyond the back
    if (ox) {
      form(g, (q) => { q.moveTo(-11, by - 4); q.quadraticCurveTo(-12, by - 20, 0, by - 21); q.quadraticCurveTo(12, by - 20, 11, by - 4); q.closePath(); }, P.a, P.aD, P.aL, iw(1.4), 3, 1);
      for (const d of [-1, 1]) {
        limbQ(g, d * 6, by - 25, d * 17, by - 26, d * 19, by - 37, 3, P.c, P.cL);
        form(g, (q) => pE(q, d * 10.5, by - 23, 4.6, 2.3, d * 0.25), P.a, P.aD, P.aL, iw(1), 1, 0.4);
      }
      form(g, (q) => pE(q, 0, by - 25, 7.4, 6, 0), P.a, P.aD, P.aL, iw(1.3), 2, 0.8);
    } else {
      form(g, (q) => { q.moveTo(-6.4, by - 6); q.quadraticCurveTo(-5, by - 22, -4, by - 27); q.lineTo(4, by - 27); q.quadraticCurveTo(5, by - 22, 6.4, by - 6); q.closePath(); }, P.a, P.aD, P.aL, iw(1.3), 2.4, 0.9);
      if (kind === 'hind') for (const d of [-1, 1]) {
        g.lineCap = 'round'; g.beginPath(); g.moveTo(d * 2.4, by - 34); g.quadraticCurveTo(d * 12, by - 40, d * 12.5, by - 53); g.moveTo(d * 8.6, by - 40); g.lineTo(d * 16.5, by - 44); g.moveTo(d * 11.6, by - 46); g.lineTo(d * 6.4, by - 51);
        g.strokeStyle = inkCol; g.lineWidth = iw(4.4); g.stroke(); g.strokeStyle = P.c; g.lineWidth = 2.2; g.stroke();
      }
      for (const d of [-1, 1]) form(g, (q) => { q.moveTo(d * 1.8, by - 32); q.lineTo(d * 6.6, by - (kind === 'hind' ? 36 : 41)); q.lineTo(d * 5, by - 30); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 0.8, 0.4);
      form(g, (q) => pE(q, 0, by - 30, 5, 5.4, 0), P.a, P.aD, P.aL, iw(1.2), 1.6, 0.6);
      if (kind !== 'hind') form(g, (q) => { q.moveTo(-1.8, by - 35); q.lineTo(1.8, by - 35); q.lineTo(2.6, by - 10); q.lineTo(-2.6, by - 10); q.closePath(); }, P.b, P.bD, P.bL, iw(1), 0.8, 0.4);
    }
    leg(-w * 0.72, 0, false); leg(w * 0.72, PI, false);
    // the round rump, two muscles and the tail
    form(g, (q) => { q.moveTo(-w, by + 4); q.bezierCurveTo(-w - 2, by - 10, -w * 0.55, by - 13, 0, by - 13); q.bezierCurveTo(w * 0.55, by - 13, w + 2, by - 10, w, by + 4); q.bezierCurveTo(w * 0.9, by + 12, 2, by + 11, 0, by + 8); q.bezierCurveTo(-2, by + 11, -w * 0.9, by + 12, -w, by + 4); q.closePath(); }, P.a, P.aD, P.aL, iw(1.6), 5, 1.4);
    const tw = Math.sin(ph) * 3;
    if (kind === 'hind') form(g, (q) => { q.moveTo(-3, by - 6); q.quadraticCurveTo(0, by - 13, 3, by - 6); q.quadraticCurveTo(2.6, by + 1, 0, by + 3); q.quadraticCurveTo(-2.6, by + 1, -3, by - 6); q.closePath(); }, P.bL || P.b, P.bD, null, iw(1), 0, 0);
    else if (ox) { limbQ(g, 0, by - 8, tw * 0.4, by + 2, tw, by + 12, 2, P.aD, null); form(g, (q) => pE(q, tw, by + 14, 2.6, 4.2, 0), P.b, P.bD, P.bL, iw(1), 0.8, 0.4); }
    else form(g, (q) => { q.moveTo(-3, by - 9); q.quadraticCurveTo(0, by - 13, 3, by - 9); q.quadraticCurveTo(5 + tw * 0.5, by + 4, 2 + tw, by + 16); q.quadraticCurveTo(tw - 2, by + 13, -4 + tw * 0.5, by + 5); q.closePath(); }, P.b, P.bD, P.bL, iw(1.1), 1.2, 0.5);
    if (kind === 'rider') {
      // a spectral Amazon from behind: legs along the flanks, back, crested helmet, spear held high
      for (const d of [-1, 1]) limb(g, [d * 7, by - 15, d * 12.6, by - 5, d * 12, by + 4], 3.4, P.aD, null);
      g.beginPath(); g.moveTo(16, by - 8); g.lineTo(12, by - 57); g.strokeStyle = inkCol; g.lineWidth = iw(3.8); g.stroke(); g.strokeStyle = P.bL; g.lineWidth = 1.7; g.stroke();
      form(g, (q) => { q.moveTo(8.8, by - 50); q.lineTo(12, by - 57.4); q.lineTo(15.4, by - 50.6); q.closePath(); }, P.c, P.cD, P.cL, iw(1), 0.8, 0.4);
      form(g, (q) => { q.moveTo(-7.4, by - 11); q.lineTo(7.4, by - 11); q.lineTo(8.6, by - 29); q.lineTo(-8.6, by - 29); q.closePath(); }, P.a, P.aD, P.aL, iw(1.4), 3, 1);
      limb(g, [8, by - 27, 14, by - 24, 13.6, by - 33], 3.4, P.a, null);
      form(g, (q) => pC(q, 0, by - 36, 7), P.a, P.aD, P.aL, iw(1.4), 2, 0.8);
      form(g, (q) => { q.moveTo(-2.4, by - 46); q.quadraticCurveTo(0, by - 48.5, 2.4, by - 46); q.lineTo(3 + tw * 0.4, by - 25); q.lineTo(-3 + tw * 0.4, by - 25); q.closePath(); }, P.c, P.cD, P.cL, iw(1.2), 1, 0.5);
    }
  }
  function PB_houndBack(g, P, f) {
    const ph = ((f || 0) / 4) * TAU, by = -15 - Math.abs(Math.sin(ph)) * 1.6;
    const leg = (x, p, far) => { const k = Math.max(0, Math.sin(ph + p)); limb(g, [x, by + 4, x * 1.1, by + 10 - k * 3, x, -1 - k * 6], far ? 2.4 : 3, far ? P.aD : P.a, null); };
    leg(-2.6, PI * 0.5, true); leg(2.6, PI * 1.5, true);
    for (const d of [-1, 1]) form(g, (q) => pP(q, [d * 1.4, by - 15, d * 6.4, by - 25, d * 7, by - 13]), P.a, P.aD, P.aL, iw(1), 0.8, 0.4);
    form(g, (q) => pE(q, 0, by - 12, 7, 6, 0), P.a, P.aD, P.aL, iw(1.3), 1.8, 0.7);
    leg(-5, 0, false); leg(5, PI, false);
    form(g, (q) => { q.moveTo(-8, by + 3); q.quadraticCurveTo(-9, by - 9, 0, by - 9); q.quadraticCurveTo(9, by - 9, 8, by + 3); q.quadraticCurveTo(4, by + 8, 0, by + 5); q.quadraticCurveTo(-4, by + 8, -8, by + 3); q.closePath(); }, P.a, P.aD, P.aL, iw(1.4), 3, 1);
    // the burning ridge down its back, and the tail
    g.strokeStyle = P.b; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(-3, by - 7); g.lineTo(0, by - 11); g.lineTo(3, by - 7); g.moveTo(-3, by - 2); g.lineTo(0, by - 6); g.lineTo(3, by - 2); g.stroke();
    const tw = Math.sin(ph) * 4; limbQ(g, 0, by - 4, 3 + tw, by - 8, 5 + tw, by - 17, 2.4, P.a, P.aL);
    form(g, (q) => pC(q, 5 + tw, by - 18, 2.4), P.bL || P.b, P.bD, null, iw(1), 0, 0);
  }
  // the runners and the wave seen from behind: spiritBack and seaWave (ANIM P2, S5)
  const waveKind = (old) => function (ctx, x, y, ang, s, sub, H) { if (CUR_VIEW === 'back' && !H) seaWave(ctx, x, y, num(s.width, num(s.radius, 70) * 2), lifeInfo(s).a, tOf(s), s); else old(ctx, x, y, ang, s, sub, H); };
  PJ.tidal_wave = PJ.wave_sweep = waveKind(PJ.tidal_wave);

  // ---- Ariadne: the thread from her hand to every tied foe (s.lp = the points in this item's own units, s.u1 = one CSS px)
  function PB_thread(ctx, s, T, al) {
    const L = s.lp, u = num(s.u1, 1), n = L ? L.length : 0;
    if (n < 2) return;
    const ga = ctx.globalAlpha, bead = num(s.pulseT, 9) / 0.25, sway = (i) => (Math.sin(T * 6.5 + i * 2.1) * 3.6 + (bead < 1 && !s.reduced ? Math.sin(bead * 15 + i * 1.7) * 8 * (1 - bead) : 0)) * u, path = () => {   /* a pull on it makes it ring like a string */
      ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
      // the first stretch swings out to her right before it goes up the road, so it is seen beside her, not only behind her back
      { const a = L[0], b = L[1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), o = clamp(d * 0.35, 10 * u, 34 * u) * (bead < 1 ? 0.8 : 1); ctx.bezierCurveTo(a[0] + o, a[1] - d * 0.3, b[0] + o * 0.8, b[1] + d * 0.25 + sway(0), b[0], b[1]); }
      for (let i = 2; i < n; i++) { const a = L[i - 1], b = L[i], sag = Math.min(16 * u, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.14) * (bead < 1 ? 0.25 : 1); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag + sway(i), b[0], b[1]); }
    };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    path(); ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 7 * u; ctx.stroke();
    ctx.globalAlpha = ga * al; ctx.strokeStyle = '#E3303A'; ctx.lineWidth = 4 * u; ctx.stroke();
    ctx.strokeStyle = '#FFD66B'; ctx.lineWidth = 2 * u; ctx.setLineDash([3 * u, 11 * u]); ctx.lineDashOffset = -T * 90 * u; ctx.stroke(); ctx.setLineDash(NOD);   // gold flecks, always away from her
    if (bead < 1) {
      let len = 0; const sg = [];
      for (let i = 1; i < n; i++) { const d = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); sg.push(d); len += d; }
      let at = len * bead, i = 0; while (i < sg.length - 1 && at > sg[i]) { at -= sg[i]; i++; }
      const f = sg[i] > 0 ? Math.min(1, at / sg[i]) : 1, bx = lerp(L[i][0], L[i + 1][0], f) + (i ? 0 : clamp(sg[0] * 0.35, 10 * u, 34 * u) * 0.8 * 2.7 * f * (1 - f)), byy = lerp(L[i][1], L[i + 1][1], f);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(bx, byy, 7.5 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFC83D'; ctx.beginPath(); ctx.arc(bx, byy, 5.8 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = WHITE; ctx.beginPath(); ctx.arc(bx, byy, 3 * u, 0, TAU); ctx.fill();
    }
    for (let i = 1; i < n; i++) PB_bow(ctx, L[i][0], L[i][1], 9 * u * (bead < 1.6 ? 1.35 - 0.22 * bead : 1), Math.sin(T * 6 + i) * 0.12);
    ctx.globalAlpha = ga;
  }
  /** A red bow knot, r = half its width. */
  function PB_bow(ctx, x, y, r, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0); ctx.scale(r / 9, r / 9); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    const shape = () => { ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(0, 0); ctx.quadraticCurveTo(d * 4, -8, d * 9, -5.4); ctx.quadraticCurveTo(d * 11, 0.6, d * 7, 2.6); ctx.quadraticCurveTo(d * 3, 2.4, 0, 0); } };
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-4.6, 9); ctx.moveTo(0, 0); ctx.lineTo(4.6, 9); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#E3303A'; ctx.lineWidth = 2.6; ctx.stroke();
    shape(); ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke(); ctx.fillStyle = '#E3303A'; ctx.fill();
    ctx.fillStyle = '#FFD66B'; ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, TAU); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
    ctx.restore();
  }
  /** Labyrinth Unwound: a net dropped flat on the road, drawn in from 120% to its size, tightening on every tick. */
  function PB_net(ctx, x, y, S, s, al, T) {
    const age = num(s.age, 9), pull = num(s.pulseT, 9), k = (1.2 - 0.2 * eOut(clamp01(age / 0.25))) * (1 - 0.05 * clamp01(1 - pull / 0.25)), h = S / 2 * k, ga = ctx.globalAlpha, n = 4, st = h * 2 / n;
    const bend = (v) => -v * 0.1 * (1 - Math.abs(v) / h * 0.4);   // the sides are pulled in: a net under strain, not a box
    ctx.save(); ctx.translate(x, y); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const rim = () => { ctx.beginPath(); ctx.moveTo(-h, -h); ctx.quadraticCurveTo(0, -h * 0.84, h, -h); ctx.quadraticCurveTo(h * 0.84, 0, h, h); ctx.quadraticCurveTo(0, h * 0.84, -h, h); ctx.quadraticCurveTo(-h * 0.84, 0, -h, -h); ctx.closePath(); };
    rim(); ctx.globalAlpha = ga * al * 0.2; ctx.fillStyle = '#7A0E1A'; ctx.fill();
    ctx.save(); rim(); ctx.clip();
    const lines = () => { ctx.beginPath(); for (let i = -n; i <= n; i++) { const o = i * st; ctx.moveTo(-h + o, -h); ctx.quadraticCurveTo(o + bend(o), 0, h + o, h); ctx.moveTo(h + o, -h); ctx.quadraticCurveTo(o + bend(o), 0, -h + o, h); } };
    lines(); ctx.globalAlpha = ga * al * 0.7; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.globalAlpha = ga * al; ctx.strokeStyle = '#E3303A'; ctx.lineWidth = 2.6; ctx.stroke();
    ctx.restore();
    rim(); ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke(); ctx.globalAlpha = ga * al; ctx.strokeStyle = '#E3303A'; ctx.lineWidth = 5.4; ctx.stroke();
    ctx.strokeStyle = '#FFD66B'; ctx.lineWidth = 1.8; ctx.setLineDash([5, 12]); ctx.lineDashOffset = -T * 40; ctx.stroke(); ctx.setLineDash(NOD);
    for (const q of [[-h, -h], [h, -h], [h, h], [-h, h]]) { ctx.save(); ctx.translate(q[0], q[1]); if (FLAT > 0) { ctx.rotate(PI / 2); ctx.scale(1, 1 / FLAT); } PB_bow(ctx, 0, 0, pull < 0.25 ? 14 : 11.5, 0); ctx.restore(); }
    ctx.restore(); ctx.globalAlpha = ga;
  }
  {
    const old = PJ.red_thread, oldL = PJ.labyrinth_unwound, sq = (sub) => sub === 'square' || sub === 'box' || sub === 'cage' || sub === 'maze';
    const draw = (o) => function (ctx, x, y, ang, s, sub, H) {
      if (H) { o(ctx, x, y, ang, s, sub, H); return; }
      if (sq(sub)) { PB_net(ctx, x, y, num(s.size, num(s.r, 0) > 0 ? s.r * 2 : 160), s, lifeInfo(s).a, tOf(s)); return; }
      if (Array.isArray(s.lp)) { PB_thread(ctx, s, tOf(s), lifeInfo(s).a); return; }
      o(ctx, x, y, ang, s, sub, H);
    };
    PJ.red_thread = draw(old); PJ.labyrinth_unwound = draw(oldL);
  }

  // ---- Orpheus: three gold staff lines with notes riding them, up the road or hung in the air (s.lp)
  // The points are worked out once and the three lines share their strokes: nine wide strokes a wave cost three times the old ring.
  /** The sprite tilted and at that many canvas pixels per unit, kept ready (tilt in 48ths of a turn, size in steps of 5%): drawn pixel for pixel, at half
   *  the price of scaling it every time. Only for things that are drawn often. */
  const READY = new Map();
  function readyOf(id, sp, rot, px) {
    const b = Math.round(rot * 48 / TAU), z = Math.round(Math.log(Math.max(0.05, px)) / 0.05), key = id + '|' + b + '|' + z;
    let r = READY.get(key);
    if (r === undefined) {
      const q = rotOf(sp, rot, 48), S = Math.exp(z * 0.05); r = null;
      if (q && q.c && READY.size < 400) {
        const c = mk(Math.max(1, Math.ceil(q.w * S)), Math.max(1, Math.ceil(q.h * S)));
        if (c) { const g = c.getContext('2d'); g.imageSmoothingQuality = 'medium'; g.drawImage(q.c, 0, 0, q.w * S, q.h * S); r = { c, ax: q.ax * S, ay: q.ay * S }; }
      }
      READY.set(key, r);
    }
    return r;
  }
  const WAVE_N = 9, WAVE = new Float64Array(WAVE_N * 3 * 2), WAVE_COS = new Float64Array(WAVE_N), WAVE_SIN = new Float64Array(WAVE_N);
  function PB_wave(ctx, s, T, al, gods) {
    const ga = ctx.globalAlpha, lp = Array.isArray(s.lp) ? s.lp : null, half = num(s.half, 0.87), R = num(s.r, 100), N = WAVE_N, u = lp ? num(s.u1, 1) : 1, A = num(s.aimA, 0), Q = WAVE;
    if (lp && lp.length < N * 3) return;
    if (!lp) for (let i = 0; i < N; i++) { const a = A + (i / (N - 1) - 0.5) * 2 * half; WAVE_COS[i] = Math.cos(a); WAVE_SIN[i] = Math.sin(a); }
    for (let j = 0, k = 0; j < 3; j++) {
      const rr = Math.max(4, R - j * 13);
      for (let i = 0; i < N; i++, k += 2) { const q = lp ? lp[j * N + i] : onRoad(WAVE_COS[i] * rr, WAVE_SIN[i] * rr); Q[k] = q[0]; Q[k + 1] = q[1]; }
    }
    ctx.lineCap = 'round'; ctx.lineJoin = 'bevel';
    // a soft band of gold under the lines, so the whole wave reads as one thing
    ctx.beginPath(); ctx.moveTo(Q[0], Q[1]); for (let i = 1; i < N; i++) ctx.lineTo(Q[i * 2], Q[i * 2 + 1]); for (let i = N - 1; i >= 0; i--) { const k = (N * 2 + i) * 2; ctx.lineTo(Q[k], Q[k + 1]); } ctx.closePath();
    ctx.globalAlpha = ga * al * 0.28; ctx.fillStyle = '#FFE08A'; ctx.fill();
    ctx.beginPath(); for (let j = 0, k = 0; j < 3; j++) for (let i = 0; i < N; i++, k += 2) if (i) ctx.lineTo(Q[k], Q[k + 1]); else ctx.moveTo(Q[k], Q[k + 1]);
    ctx.globalAlpha = ga * al * 0.75; ctx.strokeStyle = INK; ctx.lineWidth = (lp ? 7 : 6.4) * u; ctx.stroke();
    ctx.globalAlpha = ga * al; ctx.strokeStyle = '#FFE486'; ctx.lineWidth = (lp ? 4 : 3.8) * u; ctx.stroke();
    const n = gods ? 6 : 5, sp = spr('note', false, 0), k = lp ? 1.3 * u : 1.05, M = ctx.getTransform ? ctx.getTransform() : null, up = M ? (lp ? Math.hypot(M.a, M.b) : Math.hypot(M.c, M.d)) : 0;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n * (N - 1), i0 = Math.min(N - 2, f | 0), t = f - i0, j = i % 3, m = (j * N + i0) * 2, x = lerp(Q[m], Q[m + 2], t), y = lerp(Q[m + 1], Q[m + 3], t), hop = Math.abs(Math.sin(T * 7 + i * 1.3)) * 6;
      const tilt = Math.sin(T * 6 + i) * 0.2, rr = Math.max(4, R - j * 13), far = lp ? 1 : onRoad(lerp(WAVE_COS[i0], WAVE_COS[i0 + 1], t) * rr, lerp(WAVE_SIN[i0], WAVE_SIN[i0 + 1], t) * rr)[2];
      const r = up > 0 ? readyOf('note', sp, tilt, up * k * far) : null;
      if (r) {
        const lift = lp ? (9 + hop) * u * up : (9 + hop * 0.6) * far * up;
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(r.c, Math.round(M.a * x + M.c * y + M.e - r.ax), Math.round(M.b * x + M.d * y + M.f - lift - r.ay)); ctx.setTransform(M);
      } else if (lp) blitR(ctx, sp, x, y - (9 + hop) * u, tilt, k, k);
      else { stand(ctx, sp, lerp(WAVE_COS[i0], WAVE_COS[i0 + 1], t) * rr, lerp(WAVE_SIN[i0], WAVE_SIN[i0 + 1], t) * rr, k, tilt, 9 + hop * 0.6); }
      if (gods && (i & 1)) { ctx.fillStyle = '#FFF6D0'; ctx.beginPath(); ctx.arc(x, y, 3 * u, 0, TAU); ctx.fill(); }
    }
    ctx.globalAlpha = ga;
  }
  for (const id of ['lyre_pulse', 'lyre_of_the_gods']) {
    const old = PJ[id];
    PJ[id] = function (ctx, x, y, ang, s, sub, H) {
      if (H || !s.forward) { old(ctx, x, y, ang, s, sub, H); return; }
      const maxR = num(s.maxR, 240), u = clamp01(num(s.r, 0) / maxR);
      if (u < 0.04) return;
      PB_wave(ctx, s, tOf(s), lifeInfo(s).a * (1 - 0.55 * u * u), !!s.evolved || id === 'lyre_of_the_gods');
    };
  }
  FX.still_note = function (ctx, x, y, s, p) {
    // Song of Stillness: one small note resting above each stilled enemy
    const R = num(s.r, 16), ga = ctx.globalAlpha, al = p < 0.08 ? p / 0.08 : p > 0.9 ? (1 - p) / 0.1 : 1;
    ctx.globalAlpha = ga * al; blitR(ctx, spr('note', false, 0), x, y - R * 2.5 - 6 + Math.sin(NOW * 2.4) * 2, Math.sin(NOW * 1.8) * 0.16, 1.25, 1.25);
    ctx.globalAlpha = ga;
  };

  // ---- Medea: the brew on the road
  function PB_brew(ctx, x, y, R, al, T, sd) {
    if (R <= 0 || al <= 0) return;
    const ga = ctx.globalAlpha, n = 16;
    const edge = (k) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = (i % n) * TAU / n, rr = R * k * (0.94 + 0.05 * Math.sin(a * 3 + sd) + 0.03 * Math.sin(T * 1.8 + i * 1.9)); if (!i) ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else { const b = a - PI / n, r2 = R * k * (0.98 + 0.05 * Math.sin(b * 3 + sd)); ctx.quadraticCurveTo(x + Math.cos(b) * r2, y + Math.sin(b) * r2, x + Math.cos(a) * rr, y + Math.sin(a) * rr); } } ctx.closePath(); };
    ctx.lineJoin = 'round';
    edge(1); ctx.globalAlpha = ga * al * 0.62; ctx.fillStyle = '#3E9E2E'; ctx.fill(); ctx.globalAlpha = ga * al * 0.85; if (LENS.k > 0 && R * LENS.k > 48) { ctx.setLineDash([R * 0.34, R * 0.5, R * 0.66, R * 0.84]); ctx.lineDashOffset = -T * 5; }   /* ANIM P2, L1: ink only here and there */ ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#8CF06A'; ctx.stroke(); ctx.setLineDash(NOD);
    edge(0.72); ctx.globalAlpha = ga * al * 0.55; ctx.fillStyle = '#6BD84A'; ctx.fill();
    // a slow swirl
    ctx.globalAlpha = ga * al * 0.6; ctx.strokeStyle = '#D2FFB8'; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let k = 0; k < 3; k++) { const a = T * 0.9 + k * TAU / 3; ctx.moveTo(x + Math.cos(a) * R * 0.5, y + Math.sin(a) * R * 0.5); ctx.arc(x, y, R * 0.5, a, a + 1); }
    ctx.stroke();
    // slow bubbles: each swells, then bursts in a ring
    for (let i = 0; i < 6; i++) {
      const c = T * 0.55 + i * 0.37, u = c % 1, j = Math.floor(c), a = rnd(sd | 0, i + j * 7) * TAU, d = R * 0.7 * Math.sqrt(rnd(sd | 0, i + j * 13)), bx = x + Math.cos(a) * d, bz = y + Math.sin(a) * d, r = R * (0.05 + 0.1 * Math.min(1, u / 0.75));
      if (u < 0.78) { ctx.globalAlpha = ga * al * 0.95; ctx.fillStyle = '#A8F58A'; ctx.strokeStyle = '#1F5A18'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, bz, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#F2FFE8'; ctx.beginPath(); ctx.arc(bx + r * 0.3, bz - r * 0.3, r * 0.3, 0, TAU); ctx.fill(); }
      else { ctx.globalAlpha = ga * al * (1 - u) * 4; ctx.strokeStyle = '#D2FFB8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(bx, bz, r * (1 + (u - 0.78) * 4), 0, TAU); ctx.stroke(); }
      const v = (T * 0.5 + i * 0.29) % 1; ctx.globalAlpha = ga * al * 0.75 * (1 - v) * Math.min(1, v * 6); stand(ctx, spr('bub_green', false, 0), x + Math.cos(i * 2.4) * R * 0.6, y + Math.sin(i * 2.4) * R * 0.6, 0.9 + 0.5 * v, 0, v * 26);
    }
    ctx.globalAlpha = ga;
  }
  {
    const pot = PJ.cauldron_splash;
    PJ.cauldron_splash = function (ctx, x, y, ang, s, sub, H) {
      if (sub === 'pool' && !H) { const a = num(s.age, 1); PB_brew(ctx, x, y, areaR(s, 80) * (0.4 + 0.6 * eOut(clamp01(a / 0.2))), lifeInfo(s).a * clamp01((num(s.dur, 3) - a) / 0.35 + 0.001), tOf(s), salt(s) + 1); return; }
      pot(ctx, x, y, ang, s, sub, H);
    };
  }

  // ---- blades: on the road a cut that lies flat and starts at the hand; at a flyer a slash or a stab of light
  const BLADE = { ares: ['#FFE0B0', '#E0302A'], hades: ['#B8A8E0', '#FF8A3D'], achilles: ['#FFF4D6', '#FFC83D'] };
  const bladeOf = (s) => { const id = String(s.source || s.kind || ''); return /bident|twin_f|hades/.test(id) ? BLADE.hades : /pelian|peleus|achil/.test(id) ? BLADE.achilles : BLADE.ares; };
  {
    const old = FX.slash;
    FX.cleave = function (ctx, x, y, s, p, sd) {
      if (!FLAT) { old(ctx, x, y, s, p, sd); return; }
      // ANIM REPAIR (effects): the sword is in his hand (the live arm). On the road only its cut: a narrow crescent at the reach of the blow, a hair at its tail, that runs from one side to the other and closes; dust where it has passed
      const h = sprU(s.spread, 1.75), L = num(s.r, 130), T = p * num(s.life, 0.22), hd = eOut(clamp01(p / 0.5)), tl = eIn2(clamp01((p - 0.22) / 0.72)), a0 = num(s.angle, 0) - h / 2, u1 = 1 / (LENS.k > 0 ? LENS.k : 1.6), n = 12;
      const band = (w) => { ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + h * lerp(tl, hd, i / n), q = onRoad(x + Math.cos(a) * L, y + Math.sin(a) * L); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } for (let i = n; i >= 0; i--) { const f = i / n, a = a0 + h * lerp(tl, hd, f), r = L - L * w * Math.pow(f, 1.2) * (f > 0.88 ? Math.sqrt(Math.max(0, (1 - f) / 0.12)) : 1), q = onRoad(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(q[0], q[1]); } ctx.closePath(); };
      if (hd - tl > 0.03) { ctx.lineJoin = 'round'; band(0.24); ctx.strokeStyle = INK; ctx.lineWidth = 2.6 * u1; ctx.stroke(); ctx.fillStyle = BLADE.ares[1]; ctx.fill(); band(0.12); ctx.fillStyle = '#FFF1DA'; ctx.fill(); }
      for (let i = 0; i < 4; i++) { const f = (i + 0.6) / 4, u = (T - 0.11 * f * f) / 0.15, a = a0 + h * f, r = L * (0.93 + 0.12 * clamp01(u)); if (u <= 0 || u >= 1) continue; const q = onRoad(x + Math.cos(a) * r, y + Math.sin(a) * r); blowPuff(ctx, q[0], q[1], q[2], 'dust', (6 + 2.5 * rnd(sd, i)) * (u < 0.35 ? 0.45 + 0.55 * u / 0.35 : 1 - 0.8 * (u - 0.35) / 0.65), i * 3 + (T * 14 | 0), 4 + 9 * u); }
    };
  }
  PJ.light_slash = function (ctx, x, y, ang, s) {
    // a crescent of light, its round side forward
    const c = bladeOf(s), k = num(s.scale, 1), ga = ctx.globalAlpha, T = tOf(s);
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(k, k); ctx.lineJoin = 'round';
    const moon = (r, t) => { ctx.beginPath(); ctx.arc(-r * 0.7, 0, r, -1.05, 1.05); ctx.quadraticCurveTo(-r * 0.7 + r * (1 - t), 0, -r * 0.7 + r * Math.cos(1.05), -r * Math.sin(1.05)); ctx.closePath(); };
    ctx.globalAlpha = ga * 0.4; ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(-44 - 6 * Math.sin(T * 30), 0); ctx.lineTo(4, -20); ctx.lineTo(4, 20); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = ga; moon(28, 0.5); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.fillStyle = c[1]; ctx.fill(); moon(25, 0.34); ctx.fillStyle = c[0]; ctx.fill(); moon(23, 0.16); ctx.fillStyle = WHITE; ctx.fill();
    ctx.restore(); ctx.globalAlpha = ga;
  };
  PJ.light_stab = function (ctx, x, y, ang, s) {
    // the point of a spear as a ray of light (two of them for Hades)
    const c = bladeOf(s), k = num(s.scale, 1), ga = ctx.globalAlpha, two = c === BLADE.hades;
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(k, k); ctx.lineJoin = 'round';
    for (const d of two ? [-1, 1] : [0]) {
      const q = d * 8; ctx.beginPath(); ctx.moveTo(26, q * 0.8); ctx.lineTo(4, q - 7); ctx.lineTo(-46, q * 0.3); ctx.lineTo(4, q + 7); ctx.closePath();
      ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = c[1]; ctx.fill();
      ctx.beginPath(); ctx.moveTo(23, q * 0.8); ctx.lineTo(4, q - 3.4); ctx.lineTo(-26, q * 0.4); ctx.lineTo(4, q + 3.4); ctx.closePath(); ctx.fillStyle = c[0]; ctx.fill();
    }
    ctx.restore(); ctx.globalAlpha = ga;
  };

  /* Achilles and Hades: a stab seen from behind the hero, in the road's own perspective. s.lp (core turns weapons.js stabPts into these units):
   * 0 the hand, 1 the point, 2 and 3 the two edges of the light at the point, 4 the butt behind the hand, 5 the shoulder. */
  const STAB_LOOK = {
    achilles: { skin: '#D9A066', cuff: '#C9862B', wood: '#8A5A2A', light: '#FFC83D', core: '#FFF4D6', head: '#FFE9A8', edge: '#C9862B' },
    hades: { skin: '#AFC0CF', cuff: '#2C2A33', wood: '#4A3E52', light: '#8E6BE8', core: '#E6DCFF', head: '#D9CCFF', edge: '#FF8A3D' },
  };
  function PB_stab(ctx, s, two) {
    const L = s.lp, C = two ? STAB_LOOK.hades : STAB_LOOK.achilles, H = L[0], P = L[1], hw = Math.max(1, num(s.hw, 14)), p = clamp01(progOf(s)), ga = ctx.globalAlpha;
    const kT = clamp(Math.hypot(L[3][0] - L[2][0], L[3][1] - L[2][1]) / (hw * 2), 0.15, 1.2);   // how small things are at the point against the hand
    const al = p < 0.75 ? 1 : (1 - p) / 0.25, go = eOut3(clamp01(p * 3.4)) * (1 - 0.14 * clamp01((p - 0.6) / 0.4)), f = go * kT / ((1 - go) + go * kT);
    const dx = P[0] - H[0], dy = P[1] - H[1], full = Math.hypot(dx, dy), a = Math.atan2(dy, dx), len = full * f, bt = Math.min(20, Math.hypot(L[4][0] - H[0], L[4][1] - H[1]));
    if (!(len > 4)) return;
    const kt = 1 + (kT - 1) * f, tint = TINT && TINT.main, light = tint || C.light, wl = hw * 1.15 * kt;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // ANIM REPAIR (effects): the hero runs and has a live arm (art_chars.js stabShaft): the one spear is in it and goes to this point; here only the light at its head and the blow
    const SP = G.ART && G.ART.stabPoint, shade = s.cRef && s.cRef.world && s.cRef.world.isShade;
    if (SP && !shade && Math.abs(num(s.now, NOW) - SP.run) < 0.09 && ctx.getTransform) {
      const m = ctx.getTransform(); SP.x = m.a * P[0] + m.c * P[1] + m.e; SP.y = m.b * P[0] + m.d * P[1] + m.f; SP.k = kT; SP.at = num(s.now, NOW);

      const v = clamp01((p - 0.16) / 0.42); if (v > 0 && v < 1) { const kk = Math.max(0.55, kT); ctx.beginPath(); for (let i = 0; i < 6; i++) { const b = a + (i - 2.5) * 0.95 + 0.2, c = Math.cos(b), n = Math.sin(b), r0 = (3 + 13 * eOut(v)) * kk, l = (15 * (1 - v) + 2) * kk * (i & 1 ? 0.7 : 1), z = 2.3 * kk * (1 - v); ctx.moveTo(P[0] + c * r0, P[1] + n * r0); ctx.lineTo(P[0] + c * (r0 + l * 0.35) - n * z, P[1] + n * (r0 + l * 0.35) + c * z); ctx.lineTo(P[0] + c * (r0 + l), P[1] + n * (r0 + l)); ctx.lineTo(P[0] + c * (r0 + l * 0.35) + n * z, P[1] + n * (r0 + l * 0.35) - c * z); ctx.closePath(); } ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = C.core; ctx.fill(); }
      return;
    }
    // the arm that drives it
    ctx.globalAlpha = ga * al;
    ctx.beginPath(); ctx.moveTo(L[5][0], L[5][1]); ctx.lineTo(H[0], H[1]); ctx.strokeStyle = INK; ctx.lineWidth = 12; ctx.stroke(); ctx.strokeStyle = C.skin; ctx.lineWidth = 7.6; ctx.stroke();
    ctx.translate(H[0], H[1]); ctx.rotate(a);
    // the light of the thrust: a slim streak along the shaft, widest a little behind the head, and two speed lines beside it
    const beam = (k) => { ctx.beginPath(); ctx.moveTo(6, 0); ctx.quadraticCurveTo(len * 0.5, -wl * k, len * 0.86, -wl * k * 0.8); ctx.lineTo(len * 0.8, 0); ctx.lineTo(len * 0.86, wl * k * 0.8); ctx.quadraticCurveTo(len * 0.5, wl * k, 6, 0); ctx.closePath(); };
    ctx.globalAlpha = ga * al * 0.6; beam(0.72); ctx.fillStyle = light; ctx.fill();
    ctx.globalAlpha = ga * al * 0.75; beam(0.4); ctx.fillStyle = C.core; ctx.fill();
    ctx.globalAlpha = ga * al;
    if (two) {
      // the bident: a dark shaft, and a fork of two long points that fills the front third
      const fl = Math.min(len * 0.44, 34 * kt + 5), x0 = len - fl, g = Math.max(5.5, 10 * kt), w0 = 5, w1 = Math.max(2.8, 4 * kt);
      const shaft = (e) => { ctx.beginPath(); ctx.moveTo(-bt, -w0 / 2 - e); ctx.lineTo(x0, -w1 / 2 - e); ctx.lineTo(x0, w1 / 2 + e); ctx.lineTo(-bt, w0 / 2 + e); ctx.closePath(); };
      shaft(2); ctx.fillStyle = INK; ctx.fill(); shaft(0); ctx.fillStyle = C.wood; ctx.fill();
      const fork = () => { ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(x0 - 1, 0); ctx.quadraticCurveTo(x0 + fl * 0.02, d * g * 1.15, x0 + fl * 0.34, d * g); ctx.lineTo(len - 4 * kt, d * g); } };
      fork(); ctx.strokeStyle = INK; ctx.lineWidth = w1 + 4.6; ctx.stroke(); ctx.strokeStyle = C.head; ctx.lineWidth = w1 + 0.6; ctx.stroke();
      for (const d of [-1, 1]) {
        const y = d * g, b = 3.4 * kt + 1.6, x1 = len - 9 * kt;
        ctx.beginPath(); ctx.moveTo(len + 6 * kt, y); ctx.lineTo(x1, y - b); ctx.lineTo(x1, y + b); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.fillStyle = tint || C.edge; ctx.fill();
      }
      ctx.beginPath(); ctx.moveTo(x0 - 3, -g * 0.34); ctx.lineTo(x0 - 3, g * 0.34); ctx.strokeStyle = INK; ctx.lineWidth = 6.4; ctx.stroke(); ctx.strokeStyle = tint || C.edge; ctx.lineWidth = 3; ctx.stroke();
    } else {
      // the ash spear: a wooden shaft and a broad bronze leaf
      const hl = Math.min(len * 0.36, 27 * kt + 6), x0 = len - hl, hb = Math.max(4.5, 8 * kt), w0 = 5, w1 = Math.max(2.8, 4.4 * kt);
      const shaft = (e) => { ctx.beginPath(); ctx.moveTo(-bt, -w0 / 2 - e); ctx.lineTo(x0 + 3, -w1 / 2 - e); ctx.lineTo(x0 + 3, w1 / 2 + e); ctx.lineTo(-bt, w0 / 2 + e); ctx.closePath(); };
      shaft(2); ctx.fillStyle = INK; ctx.fill(); shaft(0); ctx.fillStyle = C.wood; ctx.fill();
      ctx.beginPath(); ctx.moveTo(len + 5 * kt, 0); ctx.quadraticCurveTo(x0 + hl * 0.5, -hb * 1.25, x0 + hl * 0.16, -hb * 0.8); ctx.lineTo(x0, -w1 * 0.6); ctx.lineTo(x0, w1 * 0.6); ctx.lineTo(x0 + hl * 0.16, hb * 0.8); ctx.quadraticCurveTo(x0 + hl * 0.5, hb * 1.25, len + 5 * kt, 0); ctx.closePath();
      ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke(); ctx.fillStyle = tint || C.head; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x0 + 2, 0); ctx.lineTo(len - 3 * kt, 0); ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1.6, 2.4 * kt); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, -w1 * 0.9); ctx.lineTo(x0, w1 * 0.9); ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = C.edge; ctx.lineWidth = 3; ctx.stroke();
    }
    // the fist on the shaft
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = C.skin; ctx.fill(); ctx.beginPath(); ctx.moveTo(-6, -4.4); ctx.lineTo(-6, 4.4); ctx.strokeStyle = C.cuff; ctx.lineWidth = 3.4; ctx.stroke();
    // the blow at the point: four short rays, while it is all the way out
    const q = clamp01((p - 0.2) / 0.3);
    if (q > 0 && q < 1) {
      ctx.translate(len + 2 * kt, 0); ctx.globalAlpha = ga * al * (1 - q); const r = (8 + 14 * eOut3(q)) * Math.max(0.6, kt);
      ctx.beginPath(); for (let i = 0; i < 5; i++) { const b = -1.2 + i * 0.6; ctx.moveTo(Math.cos(b) * r * 0.5, Math.sin(b) * r * 0.5); ctx.lineTo(Math.cos(b) * r * 1.25, Math.sin(b) * r * 1.25); }
      ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#FFF6D0'; ctx.lineWidth = 2.6; ctx.stroke();
    }
    ctx.globalAlpha = ga;
  }
  for (const [ids, two] of [[['pelian_spear', 'wrath_of_peleus'], false], [['bident_strike', 'twin_forked_doom'], true]]) {
    for (const id of ids) {
      const old = PJ[id];
      PJ[id] = function (ctx, x, y, ang, s, sub, H) {
        if (!H && phaseOf(s, sub) === 'thrust' && Array.isArray(s.lp) && s.lp.length >= 6) { PB_stab(ctx, s, two); return; }
        old(ctx, x, y, ang, s, sub, H);
      };
    }
  }
  // ---- things that were drawn upright and now lie on the road
  {
    const old = PJ.aegis_bash;
    PJ.aegis_bash = function (ctx, x, y, ang, s, sub, H) {
      if (!FLAT) { old(ctx, x, y, ang, s, sub, H); return; }
      const li = lifeInfo(s), maxR = num(s.maxR, 0), R = areaR(s, 120), al = li.a * (maxR > 0 ? 1 - 0.7 * clamp01(R / maxR) : 1), ga = ctx.globalAlpha;
      if (LENS.k > 0 && R * LENS.k > 20) { aegisWave(ctx, x, y, R, maxR > 0 && R >= maxR - 0.5 ? 1 - clamp01(num(s.life, 0) / 0.3) : 0, salt(s) * 9 | 0); return; }   // ANIM REPAIR (effects)
      jagRing(ctx, x, y, R, 0, 40, '#C9A24A', '#C9A24A', '#F2DC8A', al, 0);
      ctx.globalAlpha = ga * al; for (let i = 0; i < 6; i++) { const a = i * TAU / 6, q = onRoad(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.fillStyle = '#F2DC8A'; ctx.beginPath(); pC(ctx, q[0], q[1], 5 * q[2]); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.globalAlpha = ga;
    };
    const oldQ = FX.quake_ring;
    FX.quake_ring = function (ctx, x, y, s, p, sd) { if (FLAT) quakeFlat(ctx, x, y, s, p, sd); else oldQ(ctx, x, y, s, p, sd); };
    const oldW = FX.owl_ward;
    FX.owl_ward = function (ctx, x, y, s, p, sd) {
      if (!FLAT) { oldW(ctx, x, y, s, p, sd); return; }
      // Owl's Counsel: a flat ring with six owl eyes standing on it
      const R = num(s.r, 260) * eOut3(clamp01(p * 8)), al = p > 0.88 ? (1 - p) / 0.12 : 1, T = NOW, ga = ctx.globalAlpha;
      if (R <= 2 || al <= 0) return;
      ctx.beginPath(); arcP(ctx, x, y, R, 0, TAU); ctx.globalAlpha = ga * al * 0.55; ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.stroke();
      ctx.globalAlpha = ga * al; ctx.strokeStyle = '#E8E4D0'; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#C9A24A'; ctx.lineWidth = 2; ctx.beginPath(); arcP(ctx, x, y, Math.max(1, R - 8), 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + T * 0.4, bl = (T * 0.5 + i * 0.37) % 3 < 0.12 ? 0.15 : 1;
        const q = onRoad(x + Math.cos(a) * R, y + Math.sin(a) * R), e = 1.25 * q[2];
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(PI / 2); ctx.scale(e, e / FLAT); ctx.translate(0, -12);
        for (const d of [-1, 1]) { ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(d * 8, 0, 9, 0, TAU); ctx.fill(); ctx.fillStyle = '#FFE9A0'; ctx.beginPath(); ctx.ellipse(d * 8, 0, 7, 7 * bl, 0, 0, TAU); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.ellipse(d * 8, 0, 3.2, 3.2 * bl, 0, 0, TAU); ctx.fill(); }
        ctx.fillStyle = '#C9862B'; ctx.beginPath(); ctx.moveTo(-3, 3); ctx.lineTo(3, 3); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.4; ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = ga;
    };
    FX.owl_ward_dive = function (ctx, x, y, s, p) {
      const L = s.lp, ga = ctx.globalAlpha, u = num(s.u1, 1);
      if (!Array.isArray(L) || L.length < 2) { FX.owl_dive(ctx, x, y, s, p); return; }
      const f = p * p, bx = lerp(L[0][0], L[1][0], f), bz = lerp(L[0][1], L[1][1], f);
      ctx.globalAlpha = ga * (p > 0.85 ? (1 - p) / 0.15 : 1); blitR(ctx, spr('zowl', false, ((NOW * 14) | 0) & 3), bx, bz, Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0]), 1.7 * u, 1.7 * u); ctx.globalAlpha = ga;
    };
    const oldR = FX.rift;
    FX.rift = FX.gates_of_hades = FX.underworld_rift = function (ctx, x, y, s, p, sd) {
      if (!FLAT) { oldR(ctx, x, y, s, p, sd); return; }
      const R = num(s.r, 140) * eOut3(clamp01(p * 6)), al = p > 0.85 ? (1 - p) / 0.15 : 1, T = NOW, ga = ctx.globalAlpha;
      if (R <= 2 || al <= 0) return;
      jagRing(ctx, x, y, R, 7, 26, null, '#FF8A3D', null, al, sd);
      ctx.beginPath(); arcP(ctx, x, y, R * 0.96, 0, TAU); ctx.globalAlpha = ga * al * 0.92; ctx.fillStyle = '#1C1A22'; ctx.fill();
      ctx.globalAlpha = ga * al; ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) { ctx.strokeStyle = i & 1 ? '#FF8A3D' : '#6A5A8A'; ctx.lineWidth = i & 1 ? 2.4 : 4; ctx.beginPath(); for (let k = 0; k <= 10; k++) { const q = k / 10, a = T * 2.2 + i * PI / 2 + q * 2.4, rr = R * (0.9 - q * 0.8), z = onRoad(x + Math.cos(a) * rr, y + Math.sin(a) * rr); if (!k) ctx.moveTo(z[0], z[1]); else ctx.lineTo(z[0], z[1]); } ctx.stroke(); }
      for (let i = 0; i < 7; i++) { const v = (T * 0.8 + rnd(sd, i)) % 1, a = rnd(sd, i + 9) * TAU; ctx.globalAlpha = ga * al * (1 - v); flameAt(ctx, x + Math.cos(a) * R * 0.85, y + Math.sin(a) * R * 0.85, 22 * Math.sin(Math.min(1, v * 1.2) * PI) + 1, rnd(sd, i + 3), T, 'fire', i % 3); }   // ANIM P2, F3
      ctx.globalAlpha = ga;
    };
    const oldS = FX.song_of_stillness;
    FX.song_of_stillness = function (ctx, x, y, s, p, sd) { if (FLAT) A_ring(ctx, x, y, num(s.r, 330) * eOut3(p), 1 - p, NOW, 2); else oldS(ctx, x, y, s, p, sd); };
    const oldF = FX.mirror_flash;
    FX.mirror_flash = function (ctx, x, y, s, p, sd) {
      if (!FLAT) { oldF(ctx, x, y, s, p, sd); return; }
      jagRing(ctx, x, y, num(s.r, 110) * eOut3(p), 8, 28, '#DDE6EE', '#DDE6EE', WHITE, 1 - p, sd);
    };
  }
  // Perseus' Mirror Shield: a great polished shield before him for as long as shots are turned back (s.lp = its middle, then its rim); it blinks before it goes
  {
    const old = FX.mirror_shield;
    FX.mirror_shield = function (ctx, x, y, s, p, sd) {
      const L = s.lp;
      if (!Array.isArray(L) || L.length < 2) { old(ctx, x, y, s, p, sd); return; }
      const T = NOW, ga = ctx.globalAlpha, life = num(s.life, 2), t = p * life, left = life - t, cx = L[0][0], cy = L[0][1], q = clamp01(t / 0.16);
      const R = Math.max(8, Math.abs(L[1][0] - L[0][0])) * (q < 1 ? eOut3(q) * (1 + 0.12 * Math.sin(q * PI)) : 1 + 0.012 * Math.sin(T * 7)), al = left < 0.5 && ((left * 10) | 0) % 2 ? 0.45 : Math.min(1, left / 0.08);
      if (R < 3 || al <= 0) return;
      // ANIM REPAIR (effects): it is a thing of metal, not a ring on the glass: it turns up out of his hand edge first, swings a little to both sides (its thick rim shows), and at its end it turns its edge to us, drops to his arm and is gone
      const out = clamp01(left / 0.2), ph = q < 1 ? 1.45 * (1 - eOut(q)) : (s.reduced ? 0.12 : 0.44) * Math.sin(t * 2.7 + 0.4) * Math.min(1, out * 1.5) + 1.48 * (1 - out) * (1 - out), edge = Math.max(0.07, Math.cos(ph)), th = Math.sin(ph) * R * 0.16;
      ctx.save(); ctx.translate(cx, cy + R * 0.5 * (1 - out) * (1 - out)); if (out < 1) ctx.scale(1 - 0.55 * (1 - out), 1 - 0.55 * (1 - out));
      if (Math.abs(th) > 1) { ctx.globalAlpha = ga * al; ctx.beginPath(); ctx.ellipse(th, 0, R * edge, R, 0, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = Math.max(3, R * 0.13) + 5; ctx.stroke(); ctx.strokeStyle = '#8A5A1E'; ctx.lineWidth = Math.max(3, R * 0.13); ctx.stroke(); }   // the side of the rim
      ctx.scale(edge, 1); ctx.translate(-cx, -cy);
      ctx.globalAlpha = ga * al * 0.34; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = '#C6D8E8'; ctx.fill();
      // light that slides over the metal
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, TAU); ctx.clip(); ctx.fillStyle = WHITE;
      const v = ((t * 0.75) % 1) * 3.4 - 1.7;
      for (const [o, w, a] of [[0, 0.24, 0.45], [0.4, 0.1, 0.4], [-1.5, 0.18, 0.3]]) {
        const m = cx + (v + o) * R, h = R * 1.05; ctx.globalAlpha = ga * al * a;
        ctx.beginPath(); ctx.moveTo(m - w * R + h * 0.5, cy - h); ctx.lineTo(m + w * R + h * 0.5, cy - h); ctx.lineTo(m + w * R - h * 0.5, cy + h); ctx.lineTo(m - w * R - h * 0.5, cy + h); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // the rim: ink, bronze, a bright inner edge, rivets
      const rw = Math.max(3, R * 0.13); ctx.globalAlpha = ga * al;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.strokeStyle = INK; ctx.lineWidth = rw + 5; ctx.stroke(); ctx.strokeStyle = '#E3B04A'; ctx.lineWidth = rw; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R + rw * 0.18, PI * 1.05, PI * 1.62); ctx.strokeStyle = '#FFF1BF'; ctx.lineWidth = rw * 0.34; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, R - rw * 0.72, 0, TAU); ctx.strokeStyle = WHITE; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#7A4E1C'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + 0.31, px = cx + Math.cos(a) * R, py = cy + Math.sin(a) * R; ctx.moveTo(px + rw * 0.2, py); ctx.arc(px, py, rw * 0.2, 0, TAU); } ctx.fill();
      // one star of light on the rim
      const gt = (t * 1.35) % 1, g = gt < 0.4 ? Math.sin(gt / 0.4 * PI) : 0, sa = -2.2 + 2.3 * gt + (Math.floor(t * 1.35) & 1) * 0.5, sx = cx + R * Math.cos(sa), sy = cy + R * Math.sin(sa), sr = 20 * g;   // a glint runs along the rim, flares, and is gone until the next one
      if (sr > 1) ctx.beginPath(); if (sr > 1) for (let i = 0; i < 8; i++) { const a = i * PI / 4, rr = i & 1 ? sr * 0.24 : sr; ctx[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rr / edge, sy + Math.sin(a) * rr); } if (sr > 1) { ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = WHITE; ctx.fill(); }
      ctx.restore(); ctx.globalAlpha = ga;
    };
  }
  // the gaze: flat up the road from her eyes, or lifted to the flyers (s.lp = the eyes, then the far rim)
  {
    const look = function (ctx, x, y, s, p, sd) {
      const al = p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1, ga = ctx.globalAlpha, L = s.lp, T = NOW;
      if (FLAT) {
        /* ANIM REPAIR (effects): the look goes out from her eyes and turns the road to stone as far as it reaches: a sheet of light from her head down to the front, five hard rays in it, grey cracked
         * ground behind the front, dust and chips where it runs; then the light is drawn out of it and the grey crumbles from her feet to its far edge. */
        const a = num(s.angle, 0), sp = sprU(s.spread, PI / 3), len = num(s.len, num(s.range, num(s.r, 300))), u1 = 1 / (LENS.k > 0 ? LENS.k : 1.6), hd = eOut3(clamp01(p / 0.34)), tl = eIn2(clamp01((p - 0.4) / 0.56)), n = 10, yl = LENS.y1 > LENS.y0;
        const P = (r, b) => { const q = onRoad(x + Math.cos(b) * r, yl ? clamp(y + Math.sin(b) * r, LENS.y0, LENS.y1) : y + Math.sin(b) * r); return [q[0], q[1], q[2]]; }, pl = (L) => { ctx.beginPath(); for (let i = 0; i < L.length; i++) if (i) ctx.lineTo(L[i][0], L[i][1]); else ctx.moveTo(L[0][0], L[0][1]); ctx.closePath(); };
        const R = len * hd, r0 = len * tl, far = [], near = []; for (let i = 0; i <= n; i++) { const b = a + sp * (i / n - 0.5); far.push(P(R * (0.97 + 0.03 * Math.sin(i * 2.6 + sd)), b)); near.unshift(P(Math.max(1, Math.min(r0 * (0.92 + 0.16 * rnd(sd, i)), R)), b)); }
        ctx.lineJoin = 'round'; if (r0 < R) {
          pl(far.concat(near)); ctx.globalAlpha = ga * 0.78; ctx.fillStyle = '#B4B1A4'; ctx.fill();
          ctx.beginPath(); for (let i = 0; i < 7; i++) { const b = a + sp * ((i + 0.5) / 7 - 0.5) * 0.94, z = Math.max(r0, R * (0.2 + 0.2 * rnd(sd, i))), w = 0.016; if (z > R * 0.9) continue; const m = lerp(z, R, 0.35 + 0.3 * rnd(sd + 5, i)), k = 0.16 * (rnd(sd + 3, i) - 0.5), q = [P(z, b), P(m, b + k - w), P(lerp(m, R, 0.55), b - k * 0.6), P(R * 0.96, b + k * 0.3), P(lerp(m, R, 0.5), b - k * 0.6 + w), P(m, b + k + w)]; ctx.moveTo(q[0][0], q[0][1]); for (let j = 1; j < 6; j++) ctx.lineTo(q[j][0], q[j][1]); ctx.closePath(); } ctx.globalAlpha = ga * 0.85; ctx.fillStyle = '#5B5852'; ctx.fill();
        }
        // the light: from her eyes (74 up) to the front; after 0.4 it is pulled out after its own front
        const eq = P(1, a), E = [eq[0] + 46 * eq[2] / FLAT, eq[1]], lt = clamp01((p - 0.3) / 0.22), F = (i, f) => { const q = far[i]; return [lerp(E[0], q[0], f), lerp(E[1], q[1], f)]; };
        if (lt < 1) {
          const S0 = [], S1 = []; for (let i = 0; i <= n; i++) { S1.push(F(i, 1)); S0.unshift(F(i, lt)); } pl(S1.concat(S0)); ctx.globalAlpha = ga * (1 - lt) * 0.8; ctx.fillStyle = '#DDF58A'; ctx.fill();
          ctx.beginPath(); for (let i = 0; i < 5; i++) { const c = 1 + i * 2, w = 0.5 + 0.22 * Math.sin(T * 31 + i * 2), q0 = P(Math.max(6, R * lt), a + sp * (c / n - 0.5)), A1 = far[c - 1], A2 = far[c + 1], m = far[c]; ctx.moveTo(q0[0], q0[1]); ctx.lineTo(lerp(m[0], A1[0], w), lerp(m[1], A1[1], w)); ctx.lineTo(lerp(m[0], A2[0], w), lerp(m[1], A2[1], w)); ctx.closePath(); }
          ctx.globalAlpha = ga * Math.min(1, 1.5 * (1 - lt)); ctx.lineJoin = 'round'; ctx.strokeStyle = '#4E7A18'; ctx.lineWidth = 1.6 * u1; ctx.stroke(); ctx.fillStyle = '#FBFFD8'; ctx.fill();
          // her eyes themselves: short hard rays round her head (we stand behind her)
          const hl = Math.sin(clamp01(p / 0.5) * PI), hr = 24 * eq[2]; if (hl > 0.05) { ctx.beginPath(); for (let i = 0; i < 9; i++) { const b = (i - 4) * 0.33 + 0.05 * Math.sin(T * 23 + i), r1 = hr * (1.25 + (i & 1 ? 0.35 : 0.75) * hl), k = 0.1, sx = (r, g) => [E[0] + Math.cos(g) * r / FLAT, E[1] + Math.sin(g) * r], h0 = sx(hr * 0.8, b - k), h1 = sx(r1, b), h2 = sx(hr * 0.8, b + k); ctx.moveTo(h0[0], h0[1]); ctx.lineTo(h1[0], h1[1]); ctx.lineTo(h2[0], h2[1]); ctx.closePath(); } ctx.globalAlpha = ga; ctx.stroke(); ctx.fill(); }
        }
        for (let i = 0; i < 9; i++) {   // chips and dust: at the front while it runs, then all over the grey as it breaks
          const b = a + sp * ((i + 0.5) / 9 - 0.5) * 0.96, f = 0.35 + 0.65 * rnd(sd + 7, i), t0 = i & 1 ? 0.34 * f * f : 0.4 + 0.42 * f, v = (p - t0) / 0.34; if (v <= 0 || v >= 1) continue; const Y = y + Math.sin(b) * len * f; if (!inRoad(Y)) continue; const q = P(len * f, b);
          if (i % 3 === 2) standAt(ctx, 'p_stone', 0, x + Math.cos(b) * len * f, Y, 1.1, v * (i & 2 ? 5 : -5), 46 * v * (1 - v)); else blowPuff(ctx, q[0], q[1], q[2], 'ash', 9 * (v < 0.3 ? 0.4 + 2 * v : 1 - 0.85 * (v - 0.3) / 0.7), i * 3 + (T * 13 | 0), 4 + 12 * v);
        }
        void al; ctx.globalAlpha = ga; return;
      }
      if (!Array.isArray(L) || L.length < 4) { gazeCone(ctx, x, y, num(s.angle, 0), sprU(s.spread, PI / 3), num(s.len, num(s.range, num(s.r, 300))), p, sd); return; }
      const u1 = num(s.u1, 1), g = eOut3(clamp01(p * 3)), at = (i, f) => [lerp(L[0][0], L[i][0], f), lerp(L[0][1], L[i][1], f)];
      ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length; i++) { const q = at(i, g); ctx.lineTo(q[0], q[1]); } ctx.closePath();
      ctx.globalAlpha = ga * al * 0.3; ctx.fillStyle = '#8DBF7A'; ctx.fill(); ctx.globalAlpha = ga * al * 0.6; ctx.strokeStyle = INK; ctx.lineWidth = 5 * u1; ctx.stroke(); ctx.globalAlpha = ga * al; ctx.strokeStyle = '#C9F27A'; ctx.lineWidth = 2.4 * u1; ctx.stroke();
      for (let k = 0; k < 3; k++) { const f = ((T * 1.2 + k / 3) % 1) * g; ctx.globalAlpha = ga * al * (1 - f) * 0.9; ctx.beginPath(); for (let i = 1; i < L.length; i++) { const q = at(i, f); if (i === 1) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); } ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const f = (p * 1.6 + i / 6) % 1, q = at(1 + (rnd(sd, i) * (L.length - 1) | 0), f); ctx.globalAlpha = ga * al * (1 - f); blit(ctx, spr('p_stone', false, 0), q[0], q[1], 1.5 * u1); }
      ctx.globalAlpha = ga;
    };
    FX.gaze_cone = FX.stone_gaze = FX.gorgons_gaze = FX.gorgon_gaze = look;
  }
  /** Labyrinth Gate: low walls round her, each corner a point of the road (s.lp: the feet of the walls, then their tops). */
  {
    const old = PJ.labyrinth_gate, face = function (ctx, a, b, bt, at, al, u) {
      const ga = ctx.globalAlpha, P = (f, h) => { const x0 = lerp(a[0], b[0], f), y0 = lerp(a[1], b[1], f), x1 = lerp(at[0], bt[0], f), y1 = lerp(at[1], bt[1], f); return [lerp(x0, x1, h), lerp(y0, y1, h)]; };
      const quad = (h0, h1) => { const q = [P(0, h0), P(1, h0), P(1, h1), P(0, h1)]; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); };
      ctx.lineJoin = 'round'; ctx.globalAlpha = ga * al; quad(0, 1); ctx.fillStyle = '#D9A441'; ctx.fill(); quad(0, 0.24); ctx.fillStyle = '#A8741E'; ctx.fill(); quad(0.84, 1); ctx.fillStyle = '#FFE08A'; ctx.fill();
      // the red meander along the face
      ctx.strokeStyle = '#D3242E'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); const n = 7;
      for (let i = 0; i < n; i++) { const f = (i + 0.12) / n, d = 0.76 / n; [[f, 0.34], [f, 0.72], [f + d, 0.72], [f + d, 0.46], [f + d * 0.5, 0.46]].forEach((q, j) => { const r = P(q[0], q[1]); if (!j) ctx.moveTo(r[0], r[1]); else ctx.lineTo(r[0], r[1]); }); }
      ctx.stroke(); quad(0, 1); ctx.strokeStyle = INK; ctx.lineWidth = 3.4 * u; ctx.stroke(); ctx.globalAlpha = ga;
    };
    PJ.labyrinth_gate = function (ctx, x, y, ang, s, sub, H) {
      const L = s.lp;
      if (H || !Array.isArray(L) || L.length < 4) { old(ctx, x, y, ang, s, sub, H); return; }
      const u = num(s.u1, 1), li = lifeInfo(s), al = li.a, g = eOut(clamp01(num(s.age, 1) / 0.25)), top = (i, j) => [lerp(L[i][0], L[j][0], g), lerp(L[i][1], L[j][1], g)];
      if (L.length >= 8) { face(ctx, L[1], L[2], top(2, 6), top(1, 5), al, u); face(ctx, L[0], L[1], top(1, 5), top(0, 4), al, u); face(ctx, L[3], L[2], top(2, 6), top(3, 7), al, u); }
      else face(ctx, L[0], L[1], top(1, 3), top(0, 2), al * 0.94, u);
    };
  }
  // two-point effects whose ends are at different heights: the ends come as s.lp
  {
    const old = FX.lightning, S2 = {};
    FX.lightning = FX.shock = function (ctx, x, y, s, p, sd) {
      if (Array.isArray(s.lp) && s.lp.length >= 2) { const a = s.lp[0], b = s.lp[1], u = num(s.u1, 1); S2.x2 = b[0]; S2.y2 = b[1]; S2.color = s.color; S2.thick = clamp(num(s.thick, 1) * Math.max(1, u), 0.5, 3); old(ctx, a[0], a[1], S2, p, sd); return; }
      old(ctx, x, y, s, p, sd);
    };
  }

  /* ==== ANIM P2 SHOTS BEGIN ==== (builder "shots") everything thrown or shot: hand-drawn poses instead of one picture that is turned, a ribbon through the places the shot
   * really was, and four kinds of landing burst (ANIMATION.md S1 to S7). Drawing only: nothing here is read by the rules, no game random number is used. */
  /** A soft closed line round the given points [x, y, x, y, ...] (through the middles between them): cloth, brew, smoke. */
  function softP(a) {
    return (q) => { const n = a.length; q.moveTo((a[n - 2] + a[0]) / 2, (a[n - 1] + a[1]) / 2);
      for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; q.quadraticCurveTo(a[i], a[i + 1], (a[i] + a[j]) / 2, (a[i + 1] + a[j + 1]) / 2); } q.closePath(); };
  }
  /** The same, open. */
  function softL(q, a) {
    const n = a.length; q.moveTo(a[0], a[1]);
    for (let i = 2; i < n - 2; i += 2) q.quadraticCurveTo(a[i], a[i + 1], (a[i] + a[i + 2]) / 2, (a[i + 1] + a[i + 3]) / 2);
    q.lineTo(a[n - 2], a[n - 1]);
  }
  /** A path seen squeezed and turned, with a pen that is not: for things that turn over in the air. */
  function sk(kx, ky, rot, path) { return (q) => { q.save(); q.scale(kx, ky); if (rot) q.rotate(rot); path(q); q.restore(); }; }

  // ---- S2: the robe in flight: a bundle, streaming up, opened by the wind, a falling canopy; each in two flutters
  const ROBE_S = [
    { p: (w) => [-7, -7, 0, -10.5, 7, -8, 10, -1, 6.5, 5, 9, 12 + w, 3.5, 8.5, 0.5, 14 - w, -3.5, 8, -9, 11 + w, -7.5, 3, -10.5, -1], hem: (w) => [6.9, 6, 8.6, 11 + w, 3.5, 8.8, 0.5, 13 - w, -3.5, 8.4, -8.6, 10 + w, -7.8, 4],
      folds: [[-5, -6, -1, -1, -4, 5], [3, -8, 5, -2, 1, 5], [-1, -9, 2, -4, -1, 2]], neck: [1.5, -8.6, 2.6, 1.3] },
    { p: (w) => [-3.5, -15.5, 3.5, -15.5, 8.4, -12, 12, -3 + w * 0.4, 10.4, 5 + w, 6.6, -2.4, 6.4, 5, 9 + w * 0.6, 13, 4.5, 19 - w, 1, 13.4, -3, 20 + w, -7 + w * 0.4, 13, -6, 5, -6.6, -2.4, -10.4, 6 - w, -12, -3, -8.4, -12],
      hem: (w) => [7.4, 9, 8.2 + w * 0.6, 13, 4.5, 17.6 - w, 1, 13.4, -3, 18.6 + w, -6.6, 13, -6.4, 9], folds: [[-2.6, -8, -3.6, 1, -1.6, 9], [2.6, -8, 3.8, 1, 2.4, 9], [8.6, -9, 10, -4, 9.6, 1], [-8.6, -9, -10, -4, -9.6, 1]], neck: [0, -13.6, 3, 1.3], belt: [-6.3, 0.4, 0, 2, 6.3, 0.4] },
    { p: (w) => [-5, -13, 2, -14.4, 8, -12.5, 15, -15.5 + w, 18.6, -9 + w, 11, -6, 10.4, 0, 17.6, 5 + w, 15.6, 13 + w, 8.6, 9, 4, 14.4 - w, -1, 9.4, -6, 13.4 + w, -9.4, 7, -8, 0, -10, -5, -16.6, -1.6 - w, -18.6, -8 - w, -11, -11.6],
      hem: (w) => [14.6, 4 + w * 0.6, 16.4, 6 + w, 14.8, 11.6 + w, 8.6, 9, 4, 13 - w, -1, 9.4, -6, 12 + w, -8.8, 7, -8.8, 4], folds: [[-3, -8, -4.4, 0, -4, 7], [2.6, -9, 3.4, -1, 3, 8], [7, -6, 9, 1, 12.6, 6], [11, -10, 13.4, -11, 15.6, -11.4]], neck: [-1, -12.6, 3, 1.4], belt: [-8, 0, 0.6, 1.8, 10, -0.6] },
    { p: (w) => [-13, -6, -8.4, -12, 0, -14.6, 8.4, -12, 13, -6, 19, -12 + w, 21.4, -5.4 + w, 15.4, -0.4, 15.4, 7 + w, 8.6, 3, 4, 9 - w, -1, 3.6, -7, 8.6 + w, -11, 3.2, -15.6, 5.6 - w, -15.4, -0.4, -21.4, -4 - w, -19, -10.6 - w],
      hem: (w) => [15.4, 1.6, 14.6, 5.6 + w, 8.6, 3, 4, 7.8 - w, -1, 3.6, -7, 7.4 + w, -11, 3.2, -14.8, 4.4 - w, -15.4, 1.6], folds: [[-3, -10, -7, -5, -10, 1], [3, -10, 7, -5, 9.4, 1], [0, -8.6, -0.6, -3, -0.8, 2], [-14, -6, -17, -7, -18.4, -7], [14, -6, 17, -7, 18.4, -8]], neck: [0, -10.4, 3.6, 1.8] },
  ];
  function E_robeFly(g, P, f) {
    const S = ROBE_S[(f >> 1) & 3], w = f & 1 ? 1.9 : -1.9, p = softP(S.p(w)), hem = S.hem(w);
    if (P.fire) for (let k = 0; k < 4; k++) { g.save(); g.translate(-9 + k * 6 + w * 0.5, 9 - (k & 1) * 5); g.scale(0.62, 0.62 + 0.2 * ((f + k) & 1)); E_flame(g, PF.fire, (f + k) % 3); g.restore(); }
    g.save(); g.translate(1, 2.8); g.beginPath(); p(g); g.fillStyle = P.bD; g.fill(); g.lineWidth = iw(1.3); g.strokeStyle = inkCol; g.stroke(); g.restore();   // the lining, seen under the hem
    form(g, p, P.a, P.aD, P.aL, 0, 4.6, 1.3);
    g.save(); g.beginPath(); p(g); g.clip(); g.lineCap = 'round';
    const line = (a, col, lw, dash) => { g.beginPath(); softL(g, a); g.strokeStyle = col; g.lineWidth = lw; if (dash) g.setLineDash(dash); g.stroke(); if (dash) g.setLineDash([]); };
    line(hem, P.b, 5.6); line(hem, P.c, 1.5, [1.7, 2.1]);
    g.globalAlpha = 0.8; for (const q of S.folds) line(q, P.aD, 1.15); g.globalAlpha = 1;
    if (S.belt) { line(S.belt, P.cD, 2.4); line(S.belt, P.c, 1.4); }
    g.restore();
    inkLine(g, p, iw(1.3));
    const N = S.neck; g.fillStyle = P.bD; g.beginPath(); pE(g, N[0], N[1], N[2], N[3], 0); g.fill(); g.lineWidth = iw(0.7); g.strokeStyle = inkCol; g.stroke();
  }

  // ---- S2: the pot and the goblet: they tip from -20 to +70 degrees and pour; the brew swings out as a tongue, the handle lags behind
  const POUR = [-20, -5, 16, 36, 55, 70].map((d) => d * PI / 180);
  function E_pour(gob) {
    const rx = gob ? 8 : 8.4, my = gob ? -4 : -3, turn = (a, x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    return function (g, P, f) {
      const a = POUR[f], open = 1.7 + Math.abs(a) * 1.7, L = turn(a, rx - 0.6, my), n = Math.max(0, f - 1);
      const brew = (pts) => form(g, softP(pts), P.b, P.bD, P.bL, iw(1.1), 1.6, 0.8);
      const drop = (x, y, r) => form(g, (q) => { q.moveTo(x - r * 0.3, y - r * 2); q.quadraticCurveTo(x + r * 1.25, y - r * 0.2, x + r * 0.8, y + r * 0.5); q.quadraticCurveTo(x, y + r * 1.4, x - r * 0.85, y + r * 0.4); q.quadraticCurveTo(x - r, y - r * 0.5, x - r * 0.3, y - r * 2); q.closePath(); }, P.b, P.bD, P.bL, iw(0.8), r * 0.4, 0.4);
      // the bail of the pot, behind everything: it hangs back by half the tilt
      if (!gob) {
        g.save(); g.rotate(a); g.translate(0, my); g.rotate(-a * 0.75 + (f === 0 ? 0.25 : 0)); g.beginPath(); g.ellipse(0, 0, 9, 9.6 - f * 0.5, 0, PI * 1.02, PI * 1.98); g.restore();
        g.lineCap = 'round'; g.lineWidth = iw(3); g.strokeStyle = inkCol; g.stroke(); g.lineWidth = 1.5; g.strokeStyle = P.a; g.stroke();
      }
      g.save(); g.rotate(a);
      if (gob) {
        for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * 9, -1.6, 2.3, sd > 0 ? -PI * 0.6 : PI * 0.4, sd > 0 ? PI * 0.6 : PI * 1.6); g.lineWidth = iw(3.2); g.strokeStyle = inkCol; g.stroke(); g.lineWidth = 1.4; g.strokeStyle = P.a; g.stroke(); }
        form(g, (q) => pR(q, -1.3, 2.5, 2.6, 5.6, 0.6), P.a, P.aD, P.aL, iw(0.9), 0.9, 0.4);
        form(g, (q) => pE(q, 0, 8.6, 4.8, 1.7, 0), P.a, P.aD, P.aL, iw(1), 0.9, 0.4);
        form(g, (q) => { q.moveTo(-8.6, my); q.quadraticCurveTo(-7, 4, 0, 4.4); q.quadraticCurveTo(7, 4, 8.6, my); q.closePath(); }, P.a, P.aD, P.aL, iw(1.2), 2.8, 1);
        g.strokeStyle = P.aD; g.lineWidth = 1; g.beginPath(); g.moveTo(-6.6, 0.4); g.quadraticCurveTo(0, 3, 6.6, 0.4); g.stroke();
      } else {
        for (const sd of [-1, 1]) limb(g, [sd * 5, 6, sd * 6.4, 10], 1.6, P.aD, null);
        form(g, (q) => { q.moveTo(-8.8, my); q.bezierCurveTo(-11, 5, -6, 9.4, 0, 9.4); q.bezierCurveTo(6, 9.4, 11, 5, 8.8, my); q.closePath(); }, P.a, P.aD, P.aL, iw(1.3), 3.8, 1.2);
        g.strokeStyle = P.aD; g.lineWidth = 1.1; g.beginPath(); g.moveTo(-9, 0.8); g.quadraticCurveTo(0, 3.6, 9, 0.8); g.stroke();
        for (const sd of [-1, 1]) form(g, (q) => pC(q, sd * 8.6, -0.4, 1.7), P.aL, P.a, WHITE, iw(0.9), 0.6, 0.3);
      }
      form(g, (q) => pE(q, 0, my, rx + 0.8, open + 0.9, 0), P.aL, P.a, WHITE, iw(1.1), 0.9, 0.5);
      g.save(); g.beginPath(); pE(g, 0, my, rx - 0.9, open, 0); g.clip(); g.fillStyle = P.aD; g.fill();   // the brew stays level inside
      g.rotate(-a); const lv = turn(-a * 0, 0, my); g.fillStyle = P.b; g.fillRect(-14, lv[1] - 0.6 + (f > 3 ? 1.4 : 0), 28, 20); g.fillStyle = P.bL; g.fillRect(-14, lv[1] - 0.6 + (f > 3 ? 1.4 : 0), 28, 0.9); g.restore();
      g.restore();
      const x = L[0], y = L[1];
      if (f === 0) { brew([-7.6, -1.6, -8.4, -5.4, -11.4, -8.6, -8.4, -8.8, -5, -7, -1, -5.2, 3, -3.6, 0, -2.6]); drop(-13.6, -9.6, 1.2); }
      else if (f === 1) { brew([-7, -3, -6, -6.6, -2.6, -6, 0.6, -10.4, 3.4, -10.8, 3.6, -7, 7, -5.4, 7.4, -2.8]); drop(4.8, -14, 1.4); drop(-3.6, -10.6, 1); }
      else {
        const len = [0, 0, 5, 9, 13, 16][f], out = [0, 0, 8, 7, 5.4, 4][f];
        brew([x - 6, y - 1.6 - (f < 4 ? 2 : 0), x - 1, y - 3 - (f < 4 ? 1.4 : 0), x + out * 0.6, y - 2.4, x + out, y + len * 0.36, x + out + 1.6, y + len * 0.8, x + out * 0.9 + 2.2, y + len + 2.6, x + out * 0.9 - 1.8, y + len + 2.4, x + out * 0.5 - 0.6, y + len * 0.6, x + out * 0.2, y + len * 0.22, x - 1.6, y + 1.8, x - 5, y + 0.6]);
        drop(x + out + 2.4 - (f & 1) * 2, y + len + 7.4, 1.5); if (n > 1) drop(x + out - 1.6 + (f & 1) * 3, y + len + 11.6 - n, 1.1); if (f === 2) drop(x + 11, y - 3.4, 1.1);
      }
    };
  }

  // ---- S3: the wand bolt: a knot of light with a crackle of 4 drawings and two tails that wind round each other
  function E_crackle(g, P, f) {
    const ph = f / 4 * TAU, wave = (x, o) => Math.sin(ph + o + x * 0.3) * (1 + 3.6 * (-x / 26));
    for (const o of [PI, 0]) {
      const up = [], dn = []; for (let x = -1; x >= -25; x -= 3) { const h = 3.7 * (1 + x / 27), y = wave(x, o); up.push(x, y - h); dn.unshift(x, y + h); }
      form(g, softP(up.concat(dn)), o ? P.aD : P.hostile ? P.a : P.aL, null, null, iw(0.7), 0, 0);
    }
    g.lineJoin = 'miter'; g.lineCap = 'round';
    for (let k = 0; k < 3; k++) {   // three twigs of spark, somewhere else in every drawing
      const a = f * 0.75 + k * 2.1 + (k === 1 ? 0.5 : 0), c = Math.cos(a), s = Math.sin(a), r = 9.6 + ((f + k) % 3) * 1.8, b = (f + k) & 1 ? 2 : -2;
      const tw = () => { g.beginPath(); g.moveTo(c * 4, s * 4); g.lineTo(c * r * 0.6 - s * b, s * r * 0.6 + c * b); g.lineTo(c * r * 0.72 + s * b * 0.7, s * r * 0.72 - c * b * 0.7); g.lineTo(c * r, s * r); };
      tw(); g.lineWidth = iw(2.2); g.strokeStyle = inkCol; g.stroke(); g.lineWidth = 1.3; g.strokeStyle = P.hostile ? WHITE : P.bL; g.stroke();
    }
    const R = [8.2, 6.8, 8.8, 7.2][f], tw = f * PI / 8;
    g.beginPath(); pStar(g, 0, 0, R, 2.6, tw); g.lineWidth = iw(1.3); g.strokeStyle = inkCol; g.stroke(); g.fillStyle = P.hostile ? P.a : P.aL; g.fill();
    g.beginPath(); pStar(g, 0, 0, R * 0.78, 2, tw + PI / 4); g.fillStyle = P.b; g.fill();
    g.fillStyle = P.core; g.beginPath(); g.arc(0, 0, 2.7 + (f & 1) * 0.5, 0, TAU); g.fill();
  }

  // ---- S3: the wail of the dead: a wailing head, its hair streaming back; (0, 0) the middle of the face, the hair goes up
  function E_wail(g, P, f) {
    const ph = f / 4 * TAU, o = [0.6, 3, 4.6, 2.4][f];
    const locks = [[-7, -7, -25], [-3.6, -10, -32], [0.6, -11, -36], [4.6, -10, -30], [7.6, -6, -23]];
    const lock = (q, L, i) => { const s = Math.sin(ph + i * 1.3) * 4.6, m = Math.sin(ph + i * 1.3 + 1.2) * 3, w = 3.4; q.moveTo(L[0] - w, L[1] + 3); q.bezierCurveTo(L[0] - w - 1 + m, L[1] - 8, L[0] * 1.15 - 2.6 + s * 0.6, L[2] * 0.72, L[0] * 1.2 + s, L[2]); q.bezierCurveTo(L[0] * 1.2 + 3 + s * 0.4, L[2] * 0.7, L[0] + w + 1 + m, L[1] - 7, L[0] + w, L[1] + 3); q.closePath(); };
    const head = softP([-8.4, -4, -7.6, -11, 0, -14, 7.6, -11, 8.4, -4, 7.8, 2.6, 5.4, 8.4 + o, 2, 12.4 + o, -2, 12.4 + o, -5.4, 8.4 + o, -7.8, 2.6]);
    g.lineJoin = 'round';
    g.strokeStyle = P.glow; g.lineWidth = 6.4; g.beginPath(); locks.forEach((L, i) => lock(g, L, i)); g.stroke(); g.beginPath(); head(g); g.stroke();   // danger: a magenta rim right round
    locks.forEach((L, i) => form(g, (q) => lock(q, L, i), i & 1 ? P.b : P.bL, P.bD, null, iw(0.9), 1.6, 0));
    form(g, head, P.a, P.aD, P.aL, iw(1.3), 3.4, 1.2);
    g.fillStyle = inkCol;
    for (const sd of [-1, 1]) { g.beginPath(); pE(g, sd * 3.6, -2.6, 2.6, 3 + o * 0.14, sd * 0.35); g.fill(); g.lineCap = 'round'; g.strokeStyle = inkCol; g.lineWidth = iw(1); g.beginPath(); g.moveTo(sd * 1.2, -8 + o * 0.3); g.lineTo(sd * 6.4, -6 - o * 0.3); g.stroke(); }
    g.fillStyle = P.glow; for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * 3.4, -2, 1.1, 0, TAU); g.fill(); }
    g.fillStyle = inkCol; g.beginPath(); pE(g, 0, 6.4 + o * 0.5, 2.5 + o * 0.16, 1.6 + o * 0.86, 0); g.fill();
    g.fillStyle = P.bD; g.beginPath(); pE(g, 0, 7.2 + o * 0.9, 1.6, 0.8 + o * 0.34, 0); g.fill();
    g.strokeStyle = P.aD; g.lineWidth = 1; g.beginPath(); g.moveTo(-6, 1.6); g.quadraticCurveTo(-5, 4, -4.4, 6 + o * 0.6); g.moveTo(6, 1.6); g.quadraticCurveTo(5, 4, 4.4, 6 + o * 0.6); g.stroke();
  }

  // ---- S3: what rolls. The marks lie on a ball and go over it; the light stays where it is. 8 drawings are one turn, front side coming down (towards us)
  const ROLL_N = 8, RP = [0, 0, 0];
  function onBall(lat, lon, f, R) { const y0 = Math.sin(lat), z0 = Math.cos(lat) * Math.cos(lon), a = -f / ROLL_N * TAU, c = Math.cos(a), s = Math.sin(a); RP[0] = Math.cos(lat) * Math.sin(lon) * R; RP[1] = (y0 * c - z0 * s) * R; RP[2] = y0 * s + z0 * c; return RP; }
  function E_rollApple(g, P, f) {
    const R = 9.4, st = onBall(-PI / 2, 0, f, 1).slice(), dent = (a) => { let d = 0; for (const sg of [1, -1]) { const at = sg * st[1] > 0 ? PI / 2 : -PI / 2, k = Math.abs(st[1]), q = Math.atan2(Math.sin(a - at), Math.cos(a - at)); d += (sg > 0 ? 0.2 : 0.11) * k * k * k * Math.exp(-q * q / 0.09); } return d; };
    const body = (q) => { for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU, r = R * (1 + 0.05 * Math.abs(st[1]) * Math.cos(2 * a) - dent(a)); if (i) q.lineTo(Math.cos(a) * r, Math.sin(a) * r); else q.moveTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); };
    const stalk = () => {   // the stalk and its leaf ride over the ball with it
      const x = 0, y = st[1] * R * 0.84, ty = st[1] * (R + 4.6) + (st[2] > 0 ? 1.4 : -0.6) * (1 - Math.abs(st[1]));
      limb(g, [x, y, x + 1.4, ty], 1.7, P.hostile ? P.bD : '#6B4A2B', null);
      const s = st[1] < 0 ? 1 : -1; form(g, (q) => { q.moveTo(x + 1.2, y + (ty - y) * 0.6); q.quadraticCurveTo(x + 5, ty - 4 * s, x + 9.4, ty + 0.4 * s); q.quadraticCurveTo(x + 5, ty + 2.6 * s, x + 1.2, y + (ty - y) * 0.6); q.closePath(); }, P.c, P.cD, P.cL, iw(0.9), 1, 0.5);
    };
    if (st[2] <= -0.05) stalk();
    form(g, body, P.a, P.aD, P.aL, 0, 4.6, 1.3);
    g.save(); g.beginPath(); body(g); g.clip();
    const mark = (lat, lon, r, col) => { const q = onBall(lat, lon, f, R); if (q[2] < 0.04) return false; g.fillStyle = col; g.beginPath(); pE(g, q[0], q[1], r * Math.max(0.35, Math.sqrt(1 - Math.min(0.9, (q[0] / R) * (q[0] / R)))), r * Math.max(0.24, q[2]), 0); g.fill(); return true; };
    if (P.hostile) { for (const q of [[0.2, 0.5, 3.4], [-0.5, -0.9, 2.6], [0.5, 2.6, 3.6], [-0.3, 3.7, 2.4], [0.9, -2, 2.6], [-0.9, 1.7, 2.2]]) { mark(q[0], q[1], q[2], P.aD); mark(q[0], q[1], q[2] * 0.5, inkCol); } }
    else for (const q of [[0.1, 0.6, 1.4], [-0.6, -0.8, 1.2], [0.5, 2.4, 1.5], [-0.2, 3.6, 1.2], [0.7, -1.9, 1.3], [0.2, -0.4, 1]]) mark(q[0], q[1], q[2], P.aD);
    mark(PI / 2, 0, 2.1, P.aD); mark(PI / 2, 0, 1, inkCol);
    if (st[2] > 0) mark(-PI / 2, 0, 3.6, P.aD);
    g.restore(); inkLine(g, body, iw(1.4));
    if (P.hostile) { const q = onBall(0.2, 0.5, f, R); if (q[2] > 0.15) { const x = q[0], y = q[1]; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 3.4, y - 1.4, x + 4 + (f & 1), y - 4.6); g.lineWidth = iw(3); g.strokeStyle = inkCol; g.stroke(); g.lineWidth = 2; g.strokeStyle = '#E8F0A8'; g.stroke(); } }   // the worm
    if (st[2] > -0.05) stalk();
    g.fillStyle = WHITE; g.globalAlpha = 0.85; g.beginPath(); g.ellipse(-4.2, -4, 1.5, 2.6, 0.7, 0, TAU); g.fill(); g.globalAlpha = 1;
  }
  const ROCK_M = [[0, 0.2, [0.45, -0.35, 0.3, 0.2, 0.2, 0.7]], [0.4, 2.2, [-0.4, -0.3, 0.1, 0.4, 0.5, 0.2]], [-0.5, 3.8, [0.5, 0.2, -0.2, -0.4, 0.3, -0.7]], [0.2, -1.4, [-0.3, 0.5, 0.3, 0.1, 0.6, 0.4]], [-0.9, 1.2, [0.2, 0.5, -0.4, 0.2, 0, -0.5]]];
  function E_rollRock(g, P, f) {
    const R = 20, body = (q) => { for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + 0.2, r = R * (0.96 + 0.13 * rnd(3 + i * 7, f)); if (i) q.lineTo(Math.cos(a) * r, Math.sin(a) * r); else q.moveTo(Math.cos(a) * r, Math.sin(a) * r); } q.closePath(); };
    g.lineJoin = 'round'; g.beginPath(); body(g); g.strokeStyle = P.glow; g.lineWidth = 8; g.stroke(); form(g, body, P.a, P.aD, P.aL, 0, 9, 2.4);   // danger: a magenta rim
    g.save(); g.beginPath(); body(g); g.clip(); g.lineCap = 'round';
    for (const M of ROCK_M) {   // cracks with a hot core: an enemy's rock
      const q = onBall(M[0], M[1], f, R * 0.94).slice(); if (q[2] < 0) continue; const pts = [q[0], q[1]]; for (let i = 0; i < 6; i += 2) { const v = onBall(M[0] + M[2][i], M[1] + M[2][i + 1], f, R * 0.94); if (v[2] > -0.1) pts.push(v[0], v[1]); }
      g.beginPath(); for (let i = 2; i < pts.length; i += 2) { g.moveTo(pts[0], pts[1]); g.lineTo(pts[i], pts[i + 1]); } g.strokeStyle = P.b; g.lineWidth = 3.6 * (0.5 + 0.5 * q[2]); g.stroke(); g.strokeStyle = P.bL; g.lineWidth = 1.2; g.stroke();
      g.fillStyle = P.b; g.beginPath(); pE(g, q[0], q[1], 3, 3 * Math.max(0.2, q[2]), 0); g.fill();
    }
    g.restore(); inkLine(g, body, iw(1.8));
    g.strokeStyle = WHITE; g.lineWidth = 1.4; g.globalAlpha = 0.9; g.beginPath(); g.arc(0, 0, R * 0.78, PI * 1.08, PI * 1.42); g.stroke(); g.globalAlpha = 1;
  }

  // ---- what turns over in the air: the double axe end over end (8), the half-moon shield flat like a disc (8), the tooth (6), the star (6), the sickle (8)
  function E_axeTurn(g, P, f) {
    const c = [1, 0.66, 0, -0.66, -1, -0.66, 0, 0.66][f], dk = f > 2 && f < 6;
    if (c === 0) {   // seen along the shaft: two thin edges and the butt
      const bl = (q) => { q.moveTo(-14, 0); q.quadraticCurveTo(-6, -2.6, 0, -3.4); q.quadraticCurveTo(6, -2.6, 14, 0); q.quadraticCurveTo(6, 2.6, 0, 3.4); q.quadraticCurveTo(-6, 2.6, -14, 0); q.closePath(); };
      form(g, bl, P.a, P.aD, P.aL, iw(1.2), 1.6, 0.8); g.strokeStyle = P.hostile ? WHITE : P.c; g.lineWidth = 1; g.beginPath(); g.moveTo(-12.4, 0); g.lineTo(-6, 0); g.moveTo(6, 0); g.lineTo(12.4, 0); g.stroke();
      form(g, (q) => pC(q, 0, f === 2 ? 1 : -1, 3.6), P.b, P.bD, P.bL, iw(1.1), 1.2, 0.6); g.fillStyle = P.bD; g.beginPath(); g.arc(0, f === 2 ? 1 : -1, 1.3, 0, TAU); g.fill(); return;
    }
    const A = dk ? P.aD : P.a, AD = P.aD, AL = dk ? P.a : P.aL, m = (p) => sk(1, c, 0, p), th = Math.abs(c) < 0.9 ? 2.2 : 0;
    const blade = (s) => (q) => { q.moveTo(s * 1.4, -10.6); q.quadraticCurveTo(s * 7, -12, s * 13, -17); q.quadraticCurveTo(s * 9.4, -7.2, s * 13, 2.6); q.quadraticCurveTo(s * 7, -1.6, s * 1.4, -3.2); q.closePath(); };
    form(g, m((q) => pR(q, -1.4, -15, 2.8, 31, 1.2)), P.b, P.bD, P.bL, iw(1), 1, 0.5);
    for (const s of [1, -1]) { if (th) { g.save(); g.translate(0, th); g.beginPath(); m(blade(s))(g); g.fillStyle = P.aD; g.fill(); g.lineWidth = iw(1.2); g.strokeStyle = inkCol; g.stroke(); g.restore(); } form(g, m(blade(s)), A, AD, AL, iw(1.2), 3.4, 1); }
    for (const s of [1, -1]) { g.beginPath(); m((q) => { q.moveTo(s * 12.2, -15.6); q.quadraticCurveTo(s * 9.1, -7.2, s * 12.2, 1.2); })(g); g.strokeStyle = P.hostile ? WHITE : P.c; g.lineWidth = 1.3; g.stroke(); }
    form(g, m((q) => pR(q, -2.4, -11.6, 4.8, 9, 1.2)), P.aD, P.aD, P.a, iw(1), 0, 0.8);
    form(g, m((q) => pC(q, 0, 16, 2.1)), P.a, P.aD, P.aL, iw(0.8), 0.8, 0.4);
    if (f === 1 || f === 7) { g.fillStyle = WHITE; g.beginPath(); pStar(g, f === 1 ? 9 : -9, -8 * c, 3.6, 0.8, 0); g.fill(); }   // it catches the light once a turn
  }
  function E_peltaFlat(g, P, f) {
    const r = f / 8 * TAU, m = (p) => sk(1, 0.6, r, p);
    g.save(); g.translate(0, 2.8); g.beginPath(); m(peltaPath)(g); g.fillStyle = P.aD; g.fill(); g.lineWidth = iw(1.4); g.strokeStyle = inkCol; g.stroke(); g.restore();
    form(g, m(peltaPath), P.a, P.aD, P.aL, 0, 3, 1.2);
    g.beginPath(); m((q) => q.arc(0, 0, 10.4, -0.5, 3.64))(g); g.strokeStyle = P.b; g.lineWidth = 1.7; g.stroke();
    inkLine(g, m(peltaPath), iw(1.4));
    form(g, m((q) => pC(q, 0, 4.4, 2.2)), P.b, P.bD, P.bL, iw(0.8), 0.8, 0.4);
    if (P.hostile) { g.beginPath(); m((q) => q.arc(0, 0, 7.2, 0.3, PI - 0.3))(g); g.strokeStyle = WHITE; g.lineWidth = 1; g.stroke(); }
    g.save(); g.beginPath(); m(peltaPath)(g); g.clip(); g.strokeStyle = WHITE; g.lineWidth = 1.5; g.beginPath(); g.ellipse(0, 0, 11, 6.6, 0, PI * 1.1, PI * 1.35); g.stroke(); g.restore();   // the light stays where it is while the shield turns under it
  }
  function E_toothTurn(g, P, f) {
    const c = [1, 0.62, -0.1, -0.62, -1, 0.1][f], p = (q) => { q.moveTo(-3.8, -6); q.quadraticCurveTo(0, -8, 3.8, -6); q.lineTo(3, -1); q.quadraticCurveTo(2.6, 3.8, 0.4, 8); q.quadraticCurveTo(-2, 2.8, -3.2, -1); q.closePath(); };
    if (Math.abs(c) < 0.2) {   // the hollow root, or the point, comes at us
      form(g, (q) => pE(q, 0, 0, 4, 3.4, 0), P.a, P.aD, P.aL, iw(1.1), 1.6, 0.8); if (f === 2) { g.fillStyle = P.bD; g.beginPath(); pE(g, 0, 0, 2, 1.6, 0); g.fill(); } else { g.fillStyle = WHITE; g.beginPath(); g.arc(0, 0.4, 1.3, 0, TAU); g.fill(); } return;
    }
    const m = (q) => sk(1, c, 0, p)(q); form(g, m, P.a, P.aD, P.aL, 0, 2.4, 0.8);
    g.save(); g.beginPath(); m(g); g.clip(); g.fillStyle = P.b; g.fillRect(-5, c > 0 ? -9 : 9 - 4.6 * -c, 10, 4.6 * Math.abs(c)); g.restore(); inkLine(g, m, iw(1.1));
    g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-0.6, -2.6 * c); g.quadraticCurveTo(0, 1.6 * c, 0.2, 4.6 * c); g.stroke();
  }
  function E_starTurn(g, P, f) {
    const c = [1, 0.7, 0.2, -0.7, -1, 0.2][f], th = 2.4 * Math.sqrt(1 - c * c), p = (q) => pStar(q, 0, 0, 7.4, 2.4, 0);
    if (th > 0.3) { g.save(); g.translate(th, 0); g.beginPath(); sk(c, 1, 0, p)(g); g.fillStyle = P.aD; g.fill(); g.lineWidth = iw(1); g.strokeStyle = inkCol; g.stroke(); g.restore(); }
    form(g, sk(c, 1, 0, p), c < 0 ? P.aD : P.a, P.aD, P.aL, iw(1), 1.6, 0.8);
    g.fillStyle = P.core; g.beginPath(); sk(c, 1, PI / 4, (q) => pStar(q, 0, 0, f === 0 ? 5.4 : 3.2, 1, 0))(g); g.fill();
    if (f === 0) { g.strokeStyle = P.core; g.lineWidth = 0.9; g.beginPath(); g.moveTo(-10, 0); g.lineTo(-7.8, 0); g.moveTo(10, 0); g.lineTo(7.8, 0); g.moveTo(0, -10); g.lineTo(0, -7.8); g.moveTo(0, 10); g.lineTo(0, 7.8); g.stroke(); }
  }
  function E_sickleTurn(g, P, f) {
    const r = f / 8 * TAU, m = (p) => sk(1, 0.66, r, p), bl = (q) => { q.moveTo(-3, 7); q.bezierCurveTo(-15, 3, -12, -13, 4, -12.5); q.bezierCurveTo(-5, -8.5, -6.5, 1, 1.4, 5); q.closePath(); };
    g.save(); g.translate(0, 2); g.beginPath(); m(bl)(g); g.fillStyle = P.aD; g.fill(); g.lineWidth = iw(1.1); g.strokeStyle = inkCol; g.stroke(); g.restore();
    form(g, m((q) => { q.moveTo(-3.6, 5); q.lineTo(1.6, 4); q.lineTo(6, 12.5); q.lineTo(3.4, 13.8); q.closePath(); }), P.b, P.bD, P.bL, iw(1), 0.8, 0.4);
    form(g, m(bl), P.a, P.aD, P.aL, iw(1.1), 1.6, 0.9); form(g, m((q) => pR(q, -4.2, 3.6, 7, 2.4, 1)), P.c, P.cD, P.cL, iw(0.8), 0.5, 0.3);
    if (f === 6 || f === 2) { g.fillStyle = WHITE; g.beginPath(); pStar(g, f === 6 ? -6 : 6, f === 6 ? 4 : -4, 4, 0.9, 0); g.fill(); }
  }

  // ---- the gift: a box turning over in the air, its bow flapping (6 drawings are a quarter turn, the faces are alike)
  function E_giftTurn(g, P, f) {
    const a = f / 6 * PI / 2 + 0.16, tl = 0.52, ca = Math.cos(a), sa = Math.sin(a), ct = Math.cos(tl), st = Math.sin(tl), P3 = (x, y, z) => { const X = x * ca + z * sa, Z = z * ca - x * sa; return [X, y * ct + Z * st]; };
    const box = (h, y0, y1) => {
      const face = (nx, nz, sh) => { const X = (u, y) => (nx ? P3(nx * h, y, u * h) : P3(u * h, y, nz * h)), q0 = X(-1, y0), q1 = X(1, y0), q2 = X(1, y1), q3 = X(-1, y1);
        form(g, (q) => pP(q, [q0[0], q0[1], q1[0], q1[1], q2[0], q2[1], q3[0], q3[1]]), sh ? P.aD : P.a, P.aD, sh ? null : P.aL, iw(1.1), sh ? 0 : 1.2, 0.8);
        const b0 = X(-0.24, y0), b1 = X(0.24, y0), b2 = X(0.24, y1), b3 = X(-0.24, y1); g.fillStyle = sh ? P.bD : P.b; g.beginPath(); pP(g, [b0[0], b0[1], b1[0], b1[1], b2[0], b2[1], b3[0], b3[1]]); g.fill(); };
      const vz = (nx, nz) => nz * ca - nx * sa; for (const q of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (vz(q[0], q[1]) > 0.02) face(q[0], q[1], (q[0] * ca + q[1] * sa) > 0.2);
      const t = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((q) => P3(q[0] * h, y0, q[1] * h)); form(g, (q) => pP(q, [].concat(...t)), P.aL, P.a, WHITE, iw(1.1), 1, 0.4);
      for (const q of [[0.24, 1], [1, 0.24]]) { const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map((v) => P3(v[0] * q[0] * h, y0, v[1] * q[1] * h)); g.fillStyle = P.b; g.beginPath(); pP(g, [].concat(...s)); g.fill(); }
    };
    box(6.6, -3, 8); box(7.6, -6, -2.4);
    const c = P3(0, -6, 0), w = Math.sin(f / 6 * TAU) * 1.4;
    for (const s of [-1, 1]) { form(g, (q) => pE(q, c[0] + s * 3.8, c[1] - 2.6 - s * w, 3.8, 2.1 + Math.abs(w) * 0.3, s * (0.5 + w * 0.12)), P.b, P.bD, P.bL, iw(1), 1.3, 0.6); form(g, (q) => { q.moveTo(c[0], c[1] - 1); q.quadraticCurveTo(c[0] + s * 4, c[1] + 0.4 + w, c[0] + s * 7.4, c[1] + 2.4 + s * w); q.lineTo(c[0] + s * 5.4, c[1] + 4 + s * w); q.closePath(); }, P.b, P.bD, P.bL, iw(0.8), 0.8, 0.4); }
    form(g, (q) => pC(q, c[0], c[1] - 1.6, 1.8), P.bL, P.b, WHITE, iw(0.9), 0.7, 0.4);
  }

  // ---- small things that live on their way: notes (4), wisps (4), moths (4), blobs of venom (4), the plain enemy shot (4), the bronze feather (4), the tuft of fleece (4)
  function E_noteFly(g, P, f) {
    const w = [-1.8, 0.7, 2.1, 0.1][f], b = [0.6, 2.1, -0.4, -2.1][f];
    form(g, (q) => pE(q, -2.6, 5, 3.8 + Math.abs(w) * 0.2, 2.7 - Math.abs(w) * 0.2, -0.35 + w * 0.08), P.a, P.aD, P.aL, iw(1.1), 1.8, 0.7);
    form(g, (q) => { q.moveTo(0, 4.6); q.quadraticCurveTo(0.4 + b * 0.6, -2, 0.2 + b, -9); q.lineTo(2 + b, -9); q.quadraticCurveTo(2 + b * 0.6, -2, 1.6, 4.6); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 0.6, 0.4);
    form(g, (q) => { q.moveTo(1.8 + b, -9); q.bezierCurveTo(5 + b, -8.4 + w, 6.6, -6 - w, 9.4 + w * 0.6, -4.6 + w * 1.8); q.bezierCurveTo(8, -1.6 + w, 6, -2.4 - w, 4.6, 0.8 + w); q.bezierCurveTo(5, -2.6, 3.6, -4, 1.6 + b, -4.6); q.closePath(); }, P.a, P.aD, P.aL, iw(1), 1, 0.4);
    if (P.hostile) { g.fillStyle = WHITE; g.beginPath(); pE(g, -3.2, 4.4, 1.5, 1, -0.35); g.fill(); }
  }
  function E_wispFly(g, P, f) {
    const s = [0, 2.6, 0, -2.6][f], m = [-1.6, 0.4, 1.6, -0.4][f], h = [0, 0.5, 0, -0.5][f];
    form(g, (q) => { q.moveTo(6 + h, 0); q.bezierCurveTo(6 + h, -5.6 + h, -0.5, -7 + h, -3.6, -3.7); q.bezierCurveTo(-7, -2.6 + m, -9.6, -2 + s * 0.8, -13, -1 + s); q.quadraticCurveTo(-15, 0 + s * 1.2, -17.6, -1.6 + s * 1.6); q.quadraticCurveTo(-15, 2 + s, -12, 1.4 + s * 0.6); q.bezierCurveTo(-9.4, 3.4 + m, -6.4, 3 + m, -3.6, 3.9); q.bezierCurveTo(-0.5, 7 - h, 6 + h, 5.6 - h, 6 + h, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), 3, 1);
    if (P.trail) { streak(g, -15, -2, 3.2, P.trail, 0.9); streak(g, -10, -2, 1.3, '#FFF3B0', 0.9); }
    g.fillStyle = P.core; g.beginPath(); pE(g, 1.2, -0.3, 3 + h * 0.5, 2.5 - h * 0.5, 0); g.fill();
    g.strokeStyle = P.zig ? WHITE : P.aL; g.lineWidth = P.zig ? 1 : 0.9; g.beginPath(); if (P.zig) { g.moveTo(-3, -1 + m); g.lineTo(-6, 1 - m); g.lineTo(-8, -1 + s * 0.4); g.lineTo(-11, 1 + s * 0.6); } else { g.moveTo(-3.6, -1 + m * 0.4); g.quadraticCurveTo(-7, 0.4 + m, -10.6, 0.2 + s * 0.7); } g.stroke();
    g.fillStyle = inkCol; const sq = f === 2 ? 0.3 : 1;   // it blinks once a round
    if (P.hostile) { g.strokeStyle = inkCol; g.lineWidth = 0.9; g.beginPath(); g.moveTo(1.2, -2.9); g.lineTo(3.6, -2.1); g.moveTo(1.2, 1.5); g.lineTo(3.6, 0.8); g.stroke(); }
    g.beginPath(); pE(g, 2.8, -1.6, 0.85, 0.85 * sq, 0); pE(g, 2.8, 1.6, 0.85, 0.85 * sq, 0); g.fill();
  }
  const blobWob = [[0, -0.2, 0.2], [1.7, -1.4, 1], [0.2, 0.7, -1.1], [-1.6, 1.4, -0.1]];
  function E_globFly(g, P, f) {
    const W = blobWob[f], x = W[0], y = W[1], t = W[2] * 2.2;
    for (const q of [[-9.6 - x, 3.4 + t, 1.5], [-13.4 + x, -1.6 + t, 1.05], [-5.4, 6 - y, 1.2]]) form(g, (v) => pC(v, q[0], q[1], q[2]), P.a, P.aD, P.aL, iw(0.8), 0.6, 0.3);
    form(g, (q) => { q.moveTo(7.6 + x, 0); q.bezierCurveTo(7.6 + x, -5.8 - y, 0, -6.6 + y, -3, -3.8 + t * 0.3); q.quadraticCurveTo(-7, -1.6 + t * 0.6, -12.6 - x, t); q.quadraticCurveTo(-7, 1.6 + t * 0.6, -3, 3.8 + t * 0.2); q.bezierCurveTo(0, 6.6 - y, 7.6 + x, 5.8 + y, 7.6 + x, 0); q.closePath(); }, P.a, P.aD, P.aL, iw(1.1), 3, 1);
    g.fillStyle = P.core; g.beginPath(); pE(g, 2.6 + x * 0.6, -1, 2.8 + y * 0.3, 2 - y * 0.3, 0.2 * t); g.fill(); g.fillStyle = P.aL; g.beginPath(); g.arc(-2.4 + x, 1.6 - y, 1.1, 0, TAU); g.fill();
  }
  function E_shotFly(g, P, f) {
    const tip = [[-19, -2.4], [-15.4, -5], [-18.4, -0.8], [-14, -4]][f], t2 = [[-12.4, 4.8], [-17, 2], [-12.6, 5.2], [-18.8, 1.4]][f], no = [0.6, -1, 1.6, -0.8][f];
    form(g, (q) => { q.moveTo(0, -6); q.bezierCurveTo(-5, -6.6, -9, -5, tip[0], tip[1]); q.quadraticCurveTo(-10.6, no - 1.4, -9.6, no); q.quadraticCurveTo(-10.6, no + 1.6, t2[0], t2[1]); q.bezierCurveTo(-6.4, 4.4, -4, 6.6, 0, 6); q.closePath(); }, P.aD, null, P.a, iw(1), 0, 2);
    form(g, (q) => pE(q, 0, 0, 6 + (f & 1) * 0.5, 6 - (f & 1) * 0.5, 0), P.a, P.aD, P.aL, iw(1.2), 2.4, 1);
    g.fillStyle = WHITE; g.beginPath(); pE(g, 0, 0, 3 + (f & 1) * 0.5, 3 - (f & 1) * 0.6, 0); g.fill();
    g.strokeStyle = WHITE; g.lineWidth = 0.9; g.beginPath(); g.arc(0, 0, 4.6, f * 1.57 + 2.6, f * 1.57 + 4); g.stroke();
  }
  function E_featherTurn(g, P, f) {
    const c = [1, 0.5, 0.14, 0.62][f], up = f === 3 ? -1 : 1, H = 4.8 * c, v = (q) => { q.moveTo(10, 0); q.quadraticCurveTo(3, -H - 0.4, -6.4, -H * 0.55 - up * 0.8); q.lineTo(-5, 0); q.lineTo(-6.4, H * 0.55 - up * 0.8); q.quadraticCurveTo(3, H + 0.4, 10, 0); q.closePath(); };
    form(g, v, f === 3 ? P.aD : P.a, P.aD, P.aL, iw(1), 1.8 * c, 0.8);
    if (c > 0.3) { g.strokeStyle = f === 3 ? P.a : P.aD; g.lineWidth = 0.7; g.beginPath(); for (let x = -4; x < 6; x += 2.4) { g.moveTo(x, 0); g.lineTo(x - 1.8, -H * 0.62); g.moveTo(x, 0); g.lineTo(x - 1.8, H * 0.62); } g.stroke(); }
    g.strokeStyle = P.core; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); g.moveTo(-11, up * 0.5); g.quadraticCurveTo(-2, -up * 0.6, 8.6, 0); g.stroke();
  }
  function E_tuftFly(g, P, f) {
    const a = f / 4 * TAU, b = [[-4.8, 1.6, 3.6], [4.8, 1.6, 3.6], [-2.6, -3.2, 3.5], [2.7, -3.3, 3.5], [0, 0.6, 4.7]];
    for (let i = 0; i < 5; i++) { const x = b[i][0] * (1 + 0.12 * Math.sin(a + i)), y = b[i][1] + Math.cos(a + i * 1.6) * 0.8, r = b[i][2] * (1 + 0.08 * Math.sin(a + i * 2.2)); form(g, (q) => pC(q, x, y, r), P.a, P.aD, P.aL, iw(1), r * 0.62, 0.7); g.strokeStyle = P.aD; g.lineWidth = 0.7; g.beginPath(); g.arc(x + 0.4, y + 0.3, r * 0.45, PI * 0.2 + a, PI * 1.4 + a); g.stroke(); }
  }
  /** Hecate's bolt: the orb with a tail of flame that waves (4). */
  function E_orbFly(g, P, f) {
    const ph = f / 4 * TAU, up = [], dn = []; for (let x = 0; x >= -24; x -= 4) { const h = 5.6 * Math.pow(1 + x / 27, 0.8), y = Math.sin(ph + x * 0.26) * (-x / 24) * 4.4; up.push(x, y - h); dn.unshift(x, y + h); }
    form(g, softP(up.concat(dn)), P.aD, null, P.a, iw(1), 0, 2.4); form(g, (q) => pC(q, 0, 0, 6.6), P.a, P.aD, P.aL, iw(1.1), 3, 1.1);
    g.strokeStyle = P.aL; g.lineWidth = 1.1; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 4.4, ph, ph + 2.2); g.moveTo(Math.cos(ph + PI) * 3, Math.sin(ph + PI) * 3); g.arc(0, 0, 3, ph + PI, ph + PI + 1.6); g.stroke();
    g.fillStyle = P.core; g.beginPath(); pE(g, -0.6, -0.6, 2.7 + (f & 1) * 0.4, 2.7 - (f & 1) * 0.5, 0); g.fill();
    g.fillStyle = P.aL; for (let k = 0; k < 3; k++) { const a = f * TAU / 12 + k * TAU / 3; g.beginPath(); pStar(g, Math.cos(a) * 9.8, Math.sin(a) * 9.8, 2.6 - ((f + k) & 1) * 0.9, 0.6, 0); g.fill(); }
  }
  /** Zeus' bolt (4): it breaks somewhere else in every drawing and throws a twig off. */
  const BOLT_S = [[-19, -2, -4, -6.4, -5, -1.6, 8, -5.4, 6.2, -0.6, 20, 0, 4, 4.8, 5.6, 0.6, -7, 4.8, -6, 0.8], [-20, 1.6, -9, -4.4, -8.6, -0.4, 1.6, -7, 1.4, -2, 20, 0, -0.6, 5.8, 0.4, 1.4, -11.4, 4.4, -10, 0.6]], BOLT_T = [[-2, 4, 3, 8, 7, 6.4], [-6, -3, -3, -8, 2, -8.2]];
  function E_boltFly(g, P, f) {
    if (f & 2) g.scale(1, -1); const a = BOLT_S[f & 1], t = BOLT_T[f & 1];
    g.lineJoin = 'miter'; g.lineCap = 'round'; const tw = () => { g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(t[2], t[3]); g.lineTo(t[4], t[5]); }; tw(); g.strokeStyle = inkCol; g.lineWidth = iw(2.6); g.stroke(); g.strokeStyle = P.b; g.lineWidth = 1.6; g.stroke();
    form(g, (q) => pP(q, a), P.a, P.aD, P.aL, iw(1.2), 1.4, 0.8);
    g.strokeStyle = WHITE; g.lineWidth = 1.1; g.beginPath(); g.moveTo(a[0] + 3, (a[1] + a[19]) / 2); g.lineTo((a[2] + a[16]) / 2 + 2, (a[3] + a[17]) / 2 - 1); g.lineTo((a[4] + a[18]) / 2 + 1, (a[5] + a[19]) / 2); g.lineTo((a[6] + a[12]) / 2, (a[7] + a[13]) / 2 - 1.4); g.lineTo((a[8] + a[14]) / 2, (a[9] + a[15]) / 2); g.lineTo(16, 0); g.stroke();
  }
  /** The winged staff of Hermes (4): the wings beat, the two snakes wind round each other. */
  function E_caduFly(g, P, f) {
    const fl = [2.6, 0, -3.2, -0.6][f], sw = [0, 3, 0, 1.6][f], ph = f / 4 * PI;
    for (const sy of [-1, 1]) form(g, (q) => { q.moveTo(-1, 0); q.bezierCurveTo(-6 + sw, sy * (6 + fl), -14 + sw, sy * (8 + fl), -15 + sw * 0.6, sy * (3.4 + fl * 0.9)); q.lineTo(-11, sy * (2.6 + fl * 0.3)); q.lineTo(-12.5, sy * 0.8); q.closePath(); }, P.b, P.bD, P.bL, iw(0.9), 1, 0.5);
    form(g, (q) => pC(q, 1, 0, 5), P.a, P.aD, P.aL, iw(1.1), 1.6, 0.8);
    for (const o of [0, PI]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const x = -4 + i * 1.3, y = Math.sin(ph + o + i * 0.78) * 3.4; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.lineCap = 'round'; g.strokeStyle = o ? P.cD : P.c; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = WHITE; g.beginPath(); g.arc(-0.4, -1.6, 1.3, 0, TAU); g.fill();
  }
  function defineShotSprites() {
    def('moth', 24, 28, 12, 14, 4, (g, P, f) => { g.scale(1, [1, 0.8, 0.46, 0.72][f]); E_moth(g, P, f === 0 ? 1 : 0); }, WOE, SDEF.moth.o);   // four beats of the wings, not two
    def('zowl', 30, 28, 15, 14, 4, (g, P, f) => Z_owlBird(g, P, [1, 0.3, -1.3, -0.4][f]), ZP.owlBird, SDEF.zowl.o); def('bolt', 46, 22, 23, 11, 4, E_boltFly, ZP.bolt, SDEF.bolt.o); def('caduceus', 34, 28, 18, 14, 4, E_caduFly, ZP.cadu, SDEF.caduceus.o);
    def('s_orb', 46, 28, 28, 14, 4, E_orbFly, PL.orb, { halo: '#9B6BFF', hr: 12, ha: 0.6 });
    const foeCloth = pal([MAG, '#B81E5C', '#FF9AC0'], ['#4A1440', '#2C0A28', '#7A2E68'], ['#FFD23F', '#C98A1E', '#FFF0B0'], { glow: MAG, hostile: true }), foePot = pal(['#6A5570', '#40304A', '#A894B0'], [MAG, '#B81E5C', '#FF9AC0'], null, { glow: MAG, hostile: true });
    def('s_robe', 48, 46, 24, 21, 8, E_robeFly, PL.robe, { halo: '#7CFF6B', hr: 20, ha: 0.3, hpal: foeCloth });
    def('s_shirt', 48, 50, 24, 23, 8, E_robeFly, PL.shirt, { halo: '#FF9A3A', hr: 21, ha: 0.4 });
    def('s_pot', 50, 54, 22, 21, 6, E_pour(false), PL.cauldron, { hr: 18, hpal: foePot }); def('s_goblet', 48, 52, 21, 20, 6, E_pour(true), PL.goblet, { hr: 17, hpal: foePot });
    const cr = (n, p, h) => def(n, 46, 28, 31, 14, 4, E_crackle, p, { halo: h, hr: 13, ha: 0.55 });
    cr('s_wand', PL.wand, '#7FE8D0'); cr('s_sorcery', PL.sorcery, '#FFC0D8'); cr('s_hex', pal(K.purple, K.lilac, null, { glow: '#9B6BFF' }), '#9B6BFF');
    def('s_wail', 40, 64, 20, 42, 4, E_wail, pal(['#D9CDE8', '#8C7CA8', '#FFFFFF'], ['#9A86C0', '#5A4684', '#C8B8E4'], null, { glow: MAG }), { noHalo: true });
    def('s_apple', 34, 34, 17, 17, ROLL_N, E_rollApple, PL.apple); def('s_rock', 54, 54, 27, 27, ROLL_N, E_rollRock, pal(['#8E7F88', '#5C4C5A', '#C2B4BA'], [MAG, '#B81E5C', '#FF9AC0'], null, { glow: MAG }), { noHalo: true });
    def('s_labrys', 34, 42, 17, 20, 8, E_axeTurn, PL.labrys, { hr: 16 }); def('s_cyclone', 34, 42, 17, 20, 8, E_axeTurn, PL.cyclone, { halo: '#9CD4FF', hr: 18, ha: 0.4 });
    def('s_pelta', 30, 28, 15, 13, 8, E_peltaFlat, PL.pelta, { hr: 13 }); def('s_tooth', 14, 22, 7, 11, 6, E_toothTurn, PL.tooth, { hr: 9 }); def('s_star', 24, 24, 12, 12, 6, E_starTurn, PL.star, { halo: '#FFE08A', hr: 10, ha: 0.5 });
    def('s_harpe', 34, 28, 17, 13, 8, E_sickleTurn, ZP.harpe, { halo: '#E8EEF5', hr: 14, ha: 0.3 });
    def('s_gift', 28, 34, 14, 19, 6, E_giftTurn, PL.gift); def('s_note', 24, 24, 9, 12, 4, E_noteFly, PL.note);
    for (const k in WISP) def('s_wisp_' + k, 34, 22, 23, 11, 4, E_wispFly, WISP[k], { halo: WISP[k].glow, hr: 10, ha: 0.5 });
    def('s_chaos', 34, 22, 23, 11, 4, E_wispFly, PL.chaosF, { halo: '#C8A0FF', hr: 11, ha: 0.55 }); def('s_soul', 34, 22, 23, 11, 4, E_wispFly, ZP.soul, { halo: '#FF8A3D', hr: 10, ha: 0.45 });
    def('s_glob', 30, 20, 18, 10, 4, E_globFly, HOST, { hr: 11, hry: 8 }); def('s_spit', 30, 20, 18, 10, 4, E_globFly, ZP.spit, { halo: '#C9F27A', hr: 10, hry: 8, ha: 0.45 });
    def('s_eshot', 32, 18, 22, 9, 4, E_shotFly, HOST, { hr: 10 }); def('s_fshot', 32, 18, 22, 9, 4, E_shotFly, PL.note, { halo: '#FFE08A', hr: 9, ha: 0.45 });
    def('s_feather', 28, 14, 14, 7, 4, E_featherTurn, HOST, { hr: 12, hry: 6 }); def('s_tuft', 24, 22, 12, 11, 4, E_tuftFly, PL.tuft, { halo: '#FFE08A', hr: 11, ha: 0.35 });
  }

  /** A frame from the set that fits the size it is drawn at (rule A6): never blown up by more than a tenth. */
  function shotSpr(name, H, f, k) {
    const want = pxNow() * Math.abs(k), r0 = RES, i0 = RESI; let i = 0; while (i < NB - 1 && RES_B[i] * 1.09 < want) i++;
    RES = RES_B[i]; RESI = i; resUsed[i] = perfNow(); const s = spr(name, H, f); RES = r0; RESI = i0; return s;
  }
  function put(ctx, name, H, f, x, y, rot, k, flip) {
    const s = shotSpr(name, H, f, k); if (!s || !s.c) return;
    if (!rot && !flip) { ctx.drawImage(s.c, x - s.ax * k, y - s.ay * k, s.w * k, s.h * k); return; }
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(flip ? -k : k, k); ctx.drawImage(s.c, -s.ax, -s.ay, s.w, s.h); ctx.restore();
  }
  const cyc = (T, fps, n, off) => { const v = Math.floor(T * fps + (off || 0)) % n; return v < 0 ? v + n : v; };
  /** How far a throw has got, 0 to 1 (a boss's lob: u01, the player's: t01). */
  function flyU(s, T) { const u = num(s.u01, num(s.t01, -1)); return u >= 0 ? clamp01(u) : (T * 1.4) % 1; }
  const sizeK = (s, rk, lo, hi) => { const r = num(s.r, num(s.radius, 0)); return num(s.scale, 1) * (rk && r > 0 ? clamp(r / rk, lo || 0.75, hi || 1.6) : 1); };
  /** A shot of n drawings at fps. turn: 1 = its nose goes first (rotated by ang), 0 = upright; spin: turns a second on top. */
  function flyer(name, n, fps, o) {
    o = o || NO;
    return function (ctx, x, y, ang, s, sub, H) {
      const T = tOf(s), h = !!(H || o.host), k = sizeK(s, o.rk) * (o.k || 1), u = salt(s);
      put(ctx, name, h, cyc(T, fps, n, u * 7), x, y + (o.bob ? Math.sin(T * 7 + u) * o.bob : 0), (o.turn ? ang : 0) + (o.spin ? T * o.spin * (Math.cos(ang) < 0 ? -1 : 1) + u : 0) + (o.sway ? Math.sin(T * o.sway + u) * 0.32 : 0), k);
    };
  }
  /** The same for homing volleys: a glow under each until it is let go. */
  function flyerGlow(name, n, fps, o) { const m = flyer(name, n, fps, o); return function (ctx, x, y, ang, s, sub, H) { const g = spawnGlowOf(s); if (g > 0) { drawSpawnGlow(ctx, x, y, g, tOf(s)); ctx.globalAlpha *= 0.55; } m(ctx, x, y, ang, s, sub, true); }; }
  /** The robe: a bundle as it leaves the hand, streaming on the way up, open at the top, a canopy as it comes down. */
  function robeFly(ctx, x, y, ang, s, H, fire) {
    const T = tOf(s), u = flyU(s, T), v = u + 0.1 * (rnd(5, Math.round(salt(s) / 0.37)) - 0.5), sh = v < 0.12 ? 0 : v < 0.42 ? 1 : v < 0.62 ? 2 : 3, dir = Math.cos(ang) < 0 ? -1 : 1;   /* two robes in the air do not open in step */
    const k = num(s.scale, 1) * (H ? 1.35 : 1.1), tilt = sh === 1 ? 0.45 * dir * (0.6 - u) * 2 : Math.sin(T * 6 + salt(s)) * 0.2;
    put(ctx, fire ? 's_shirt' : 's_robe', H, sh * 2 + cyc(T, 11, 2, salt(s)), x, y, tilt, k, dir < 0);
  }
  /** The pot or the goblet: it tips over once on its way, and does not turn like a wheel. */
  function potFly(ctx, x, y, ang, s, H, gob) {
    const T = tOf(s), u = flyU(s, T), f = Math.min(5, Math.floor(u * 6.2)), dir = Math.cos(ang) < 0 ? -1 : 1, k = num(s.scale, 1) * (H ? 1.4 : 1.15);
    put(ctx, gob ? 's_goblet' : 's_pot', H, f, x, y, Math.sin(T * 9 + salt(s)) * 0.07, k, dir < 0);
  }
  /** What rolls: one turn for every circumference it covers on the road (x is its place along the road). away: seen from behind it goes over the top. */
  function rollFly(ctx, name, x, y, s, H, r0, k, hop) {
    const R = r0 * k, at = num(s.x, 0) / (TAU * R), f = cyc(H ? -at : at, ROLL_N, ROLL_N, salt(s) * 3), T = tOf(s);
    put(ctx, name, H, f, x, y - (hop ? Math.abs(Math.sin(T * hop + salt(s))) * 2 * k : 0), 0, k);
    if (CUR_VIEW && H) for (let i = 0; i < 2; i++) { const u = (T * 2.6 + i * 0.5 + salt(s)) % 1; puffLive(ctx, x + (i ? 1 : -1) * R * (0.5 + 0.7 * u), y + R * 0.8 - u * R * 0.5, R * 0.42, i, u, 'dust', pxNow()); }
  }

  // ---- S4: four kinds of landing burst: liquid, fire, stone, magic (and a cloth that flops down). Each opens at once, does what its stuff does, and breaks up at the end
  // instead of growing thinner. R: how far it may reach (the lens rule cuts it), p 0 to 1, C = [colour, dark, light], sd: every one is another.
  const burstInk = () => (LENS.k > 0 ? clamp(2.3 / LENS.k, 0.35, 2.4) : 1.6);
  function inked(ctx, col, w) { ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
  /** A drop that flies with its round end first. */
  function dropP(q, x, y, r, a) { const c = Math.cos(a), s = Math.sin(a), X = (u, v) => x + (u * c - v * s) * r, Y = (u, v) => y + (u * s + v * c) * r; q.moveTo(X(-2.3, 0), Y(-2.3, 0)); q.quadraticCurveTo(X(0, -1.05), Y(0, -1.05), X(0.8, -0.62), Y(0.8, -0.62)); q.quadraticCurveTo(X(1.5, 0), Y(1.5, 0), X(0.8, 0.62), Y(0.8, 0.62)); q.quadraticCurveTo(X(0, 1.05), Y(0, 1.05), X(-2.3, 0), Y(-2.3, 0)); q.closePath(); }
  function burstLiquid(ctx, x, y, R, p, C, sd) {
    const w = burstInk(), W = R * (0.3 + 0.52 * eOut(Math.min(1, p * 1.7))), H = R * 0.8 * Math.pow(Math.max(0, Math.sin(Math.min(1, p / 0.56) * PI)), 0.75) * (p < 0.56 ? 1 : 0), n = 7;
    if (p > 0.3) {   // what is left on the ground: it runs out into three tongues, and these dry up one by one
      const u = clamp01((p - 0.3) / 0.7); ctx.beginPath();
      for (let i = 0; i < 3; i++) { const v = clamp01(1.25 - u * (1 + 0.35 * i)), X = x + (i - 1) * W * (0.42 + 0.3 * u) + (rnd(sd, i) - 0.5) * R * 0.1, rx = W * (0.62 - 0.1 * i) * v; if (v > 0.02) pE(ctx, X, y + (i === 1 ? 0.05 : -0.01) * R, rx, rx * 0.3 * (0.7 + 0.3 * v), 0); }
      inked(ctx, C[0], w * 2); ctx.beginPath(); for (let i = 0; i < 2; i++) { const v = clamp01(1.1 - u * (1.2 + 0.3 * i)); if (v > 0.05) pE(ctx, x + (i ? 0.3 : -0.38) * W, y - R * 0.04, W * 0.2 * v, W * 0.05 * v, 0); } ctx.fillStyle = C[2]; ctx.fill();
    }
    if (H > R * 0.04) {   // the crown: a sheet of the stuff is thrown up and outwards, its rim drawn out into points, a long one, a short one, each leaning away from the middle; the back wall is darker
      const wall = (k, h, sh, off) => {
        ctx.beginPath(); ctx.moveTo(x - W * k, y + sh);
        for (let i = 0; i < n; i++) { const f = (i + 0.5) / n * 2 - 1, hh = h * ((i + off) & 1 ? 0.62 : 1.06) * (0.8 + 0.4 * rnd(sd + off, i)), tx = x + f * W * k * (1 + 0.5 * h / R) + (rnd(sd + off, i + 9) - 0.5) * W * 0.16, v1 = x + ((i + 1) / n * 2 - 1) * W * k, v0 = x + (i / n * 2 - 1) * W * k, lo = y - h * 0.34 + sh; ctx.bezierCurveTo(v0 + (tx - v0) * 0.4, i ? lo - hh * 0.2 : lo * 0.6 + y * 0.4, tx - W * 0.075, y - hh * 0.74 + sh, tx + f * W * 0.05, y - hh + sh); ctx.bezierCurveTo(tx + W * 0.075, y - hh * 0.74 + sh, v1 - (v1 - tx) * 0.4, i < n - 1 ? lo - hh * 0.2 : lo * 0.6 + y * 0.4, v1, i < n - 1 ? lo : y + sh); }
        ctx.quadraticCurveTo(x + W * k * 0.8, y + W * 0.3, x, y + W * 0.31); ctx.quadraticCurveTo(x - W * k * 0.8, y + W * 0.3, x - W * k, y + sh); ctx.closePath();
      };
      wall(0.8, H * 0.98, -W * 0.12, 10); inked(ctx, C[1], w * 2); wall(1, H * 0.74, 0, 5); inked(ctx, C[0], w * 2);
      ctx.beginPath(); for (const a of [-0.7, -0.2, 0.55]) { ctx.moveTo(x + a * W * 0.94, y + W * 0.06); ctx.quadraticCurveTo(x + a * W * 0.98, y - H * 0.14, x + a * W * 1.08, y - H * 0.3); } ctx.strokeStyle = C[2]; ctx.lineWidth = w * 1.5; ctx.stroke();
    }
    if (p > 0.2) {   // drops torn off the points, on their own arcs
      const t = p - 0.2; ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 7 * 2 - 1) + (rnd(sd, i + 20) - 0.5) * 0.2, vx = a * R * 1.3, vy = -R * (1.1 + 0.9 * rnd(sd, i + 30)), g = R * 5.6, X = x + a * W * 0.95 + vx * t, Y = y - R * (0.5 + 0.3 * rnd(sd, i + 50) - 0.2 * Math.abs(a)) + vy * t + g * t * t / 2, r = R * (0.045 + 0.035 * rnd(sd, i + 40)) * clamp01((1 - p) * 4) * clamp01(t * 14); if (Y < y + R * 0.18 && r > 0.02 * R) dropP(ctx, X, Y, r, Math.atan2(vy + g * t, vx)); }
      inked(ctx, C[0], w * 1.6);
    }
  }
  function burstFire(ctx, x, y, R, p, C, sd) {
    const w = burstInk(), n = 7;
    const petal = (a, r0, L, b, bend) => { const c = Math.cos(a), s = Math.sin(a), X = (u, v) => x + (r0 + u) * c - v * s, Y = (u, v) => y + ((r0 + u) * s + v * c); ctx.moveTo(X(0, 0), Y(0, 0)); ctx.bezierCurveTo(X(L * 0.1, -b), Y(L * 0.1, -b), X(L * 0.55, -b * 1.05 + bend * 0.4), Y(L * 0.55, -b * 1.05 + bend * 0.4), X(L, bend), Y(L, bend)); ctx.bezierCurveTo(X(L * 0.7, bend * 0.3 + b * 0.3), Y(L * 0.7, bend * 0.3 + b * 0.3), X(L * 0.3, b * 1.1), Y(L * 0.3, b * 1.1), X(0, 0), Y(0, 0)); ctx.closePath(); };
    if (p > 0.32) for (let i = 0; i < 4; i++) { const u = clamp01((p - 0.32 - i * 0.05) / (0.68 - i * 0.05)), a = -PI / 2 + (i - 1.5) * 0.85 + (rnd(sd, i) - 0.5) * 0.4; if (u > 0) puffLive(ctx, x + Math.cos(a) * R * (0.4 + 0.3 * u), y + Math.sin(a) * R * (0.4 + 0.42 * u), R * (0.3 - 0.03 * i), i + sd % 3, u, 'smoke', pxNow()); }
    if (p < 0.8) for (let k = 0; k < 3; k++) {   // seven tongues tear loose from the middle, curl over and burn out from the root
      const kk = [1, 0.72, 0.42][k]; ctx.beginPath();
      for (let i = 0; i < n; i++) { const q = clamp01(p * 1.25 - 0.1 * rnd(sd, i + 9)), a = -PI / 2 + (i - (n - 1) / 2) * 0.72 + (rnd(sd, i) - 0.5) * 0.3, L = R * (0.62 + 0.3 * rnd(sd, i + 3)) * Math.pow(Math.sin(Math.min(1, 0.2 + q * 0.86) * PI), 0.8) * kk, r0 = R * (0.04 + 0.72 * Math.max(0, q - 0.28)) + (1 - kk) * R * 0.08; if (L > R * 0.05) petal(a, r0, L, L * 0.27, (i & 1 ? 1 : -1) * L * 0.55 * q); }
      if (k) { ctx.fillStyle = C[k]; ctx.fill(); } else inked(ctx, C[0], w * 2);
    }
    if (p < 0.3) { ctx.beginPath(); burstStar(ctx, x, y, 7, R * (0.16 + p), R * (0.3 + 0.9 * p) , sd, sd); ctx.fillStyle = C[2]; ctx.fill(); }
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const t = p * 0.7, a = -PI / 2 + (rnd(sd, i + 60) - 0.5) * 2.8, v = R * (1.3 + rnd(sd, i + 70)), X = x + Math.cos(a) * v * t + Math.sin(p * 9 + i) * R * 0.05, Y = y + Math.sin(a) * v * t + R * 0.5 * t * t, r = R * 0.05 * (1 - p) * (0.7 + 0.6 * ((i + Math.floor(p * 9)) & 1)); pStar(ctx, X, Y, r * 1.7, r * 0.6, p * 4); } ctx.fillStyle = C[1]; ctx.fill();
  }
  const STONE_SH = [[-1, -0.3, -0.2, -0.9, 0.9, -0.4, 0.7, 0.6, -0.5, 0.8], [-0.9, 0.2, 0, -1, 0.8, 0.1, 0.1, 0.9], [-1, -0.5, 0.6, -0.8, 1, 0.5, -0.3, 0.7]];
  function burstStone(ctx, x, y, R, p, C, sd, ice) {
    const w = burstInk();
    if (p < 0.5) { ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + rnd(sd, i) * 0.5, L = R * (0.34 + 0.4 * rnd(sd, i + 5)) * eOut(Math.min(1, p * 5)), c = Math.cos(a), s = Math.sin(a) * 0.36; ctx.moveTo(x + c * L * 0.1 - s * 3 * w, y + s * L * 0.1 + c * w); ctx.lineTo(x + c * L, y + s * L); ctx.lineTo(x + c * L * 0.1 + s * 3 * w, y + s * L * 0.1 - c * w); } const ga = ctx.globalAlpha; ctx.globalAlpha = ga * clamp01((0.5 - p) * 5); ctx.fillStyle = INK; ctx.fill(); ctx.globalAlpha = ga; }
    if (!ice) for (let i = 0; i < 5; i++) { const u = clamp01(p * 1.12 - i * 0.03), sg = i & 1 ? 1 : -1; if (u > 0) puffLive(ctx, x + sg * R * (0.18 + 0.12 * i + 0.42 * eOut(u)), y - R * (0.04 + 0.16 * u * (1 + (i % 3) * 0.7)), R * (0.32 - 0.03 * i), i + sd % 5, u, 'dust', pxNow()); }
    for (let k = 0; k < 2; k++) {   // splinters: each turns over, those at the back darker
      ctx.beginPath();
      for (let i = k; i < 9; i += 2) { const a = -PI / 2 + (i / 8 * 2 - 1) * 1.15 + (rnd(sd, i) - 0.5) * 0.3, v = R * (2 + 1.2 * rnd(sd, i + 11)), t = p, X = x + Math.cos(a) * v * t * 0.8, Y0 = y + Math.sin(a) * v * t + R * 3.4 * t * t, Y = Math.min(Y0, y + R * 0.1), r = R * (0.075 + 0.075 * rnd(sd, i + 21)) * (p > 0.8 ? (1 - p) / 0.2 : 1), rot = (rnd(sd, i + 31) - 0.5) * 16 * t + i, sq = 0.45 + 0.55 * Math.abs(Math.cos(t * 13 + i * 1.7)), S = STONE_SH[i % 3], c = Math.cos(rot), s = Math.sin(rot);
        for (let j = 0; j < S.length; j += 2) { const ux = S[j] * r * (ice ? 1.5 : 1), uy = S[j + 1] * r * sq * (ice ? 0.6 : 1), X1 = X + ux * c - uy * s, Y1 = Y + ux * s + uy * c; if (j) ctx.lineTo(X1, Y1); else ctx.moveTo(X1, Y1); } ctx.closePath(); }
      inked(ctx, C[k ? 0 : 1], w * 1.8);
    }
    if (p < 0.24) { ctx.beginPath(); burstStar(ctx, x, y - R * 0.06, 6, R * 0.14, R * (0.3 + 1.3 * p), sd, sd); inked(ctx, C[2], w * 1.8); }
  }
  function burstMagic(ctx, x, y, R, p, C, sd) {
    const w = burstInk(), rot = sd % 6;
    if (p < 0.4) {   // a star whose rays let go of the middle
      const q = p / 0.4, n = 8; ctx.beginPath();
      for (let i = 0; i < n; i++) { const a = rot + i / n * TAU, long = i & 1 ? 0.62 : 1, r1 = R * long * (0.3 + 0.7 * eOut(q)), r0 = R * long * 0.7 * Math.pow(q, 1.6), b = R * 0.1 * long * (1 - q * 0.7), c = Math.cos(a), s = Math.sin(a), m = lerp(r0, r1, 0.35); ctx.moveTo(x + c * r0, y + s * r0); ctx.lineTo(x + c * m - s * b, y + s * m + c * b); ctx.lineTo(x + c * r1, y + s * r1); ctx.lineTo(x + c * m + s * b, y + s * m - c * b); ctx.closePath(); }
      inked(ctx, q < 0.45 ? C[2] : C[0], w * 1.8);
    }
    if (p > 0.08) {   // five commas of light run round and wind themselves up
      const q = clamp01((p - 0.08) / 0.92), sw = 1.5 * Math.sin(Math.min(1, q * 1.25) * PI) + 0.05; ctx.beginPath();
      for (let i = 0; i < 5; i++) { const a0 = rot + i / 5 * TAU + q * 2.6, r = R * (0.34 + 0.46 * eOut(q)) * (0.85 + 0.3 * rnd(sd, i)), b = R * 0.085 * (1 - q * 0.55), n = 8; for (let j = 0; j <= n * 2; j++) { const v = Math.pow(j <= n ? j / n : (n * 2 - j) / n, 1.7), a = a0 + sw * v, h = b * Math.pow(1 - v, 0.7) * Math.sqrt(Math.min(1, v * 9)) * (j <= n ? 1 : -1), rr = r * (1 - 0.18 * v) + h; const X = x + Math.cos(a) * rr, Y = y + Math.sin(a) * rr; if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.closePath(); }
      inked(ctx, C[0], w * 1.7);
    }
    ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = rnd(sd, i + 40) * TAU, d = R * (0.3 + 0.75 * eOut(p)) * (0.6 + 0.5 * rnd(sd, i + 50)), tw = Math.abs(Math.sin(p * 11 + i * 2.1)) * clamp01((1 - p) * 3), r = R * 0.12 * tw; if (r > 0.01 * R) pStar(ctx, x + Math.cos(a) * d, y + Math.sin(a) * d - R * 0.12 * p, r, r * 0.25, 0); } ctx.fillStyle = C[2]; ctx.fill();
  }
  /** A cloth that has come down: the canopy sinks, its hem runs out over the ground, then it is torn into three rags. */
  function burstCloth(ctx, x, y, R, p, C, sd) {
    const w = burstInk(), u = eOut(Math.min(1, p / 0.42)), tear = clamp01((p - 0.58) / 0.42), H = R * (0.7 * (1 - u) + 0.13);
    const sheet = (cx, cy, W, h, k, ph) => {   // one piece of cloth: a back with two folds in it, a hem that runs out in scallops
      const a = [], n = 6; for (let i = 0; i <= n; i++) { const f = i / n; a.push(cx - W + 2 * W * f, cy - h * Math.pow(Math.sin(PI * (0.06 + 0.88 * f)), 0.7) * (1 + 0.16 * Math.sin(p * 15 + i * 2.1 + ph))); }
      for (let i = n; i >= 0; i--) { const f = i / n; a.push(cx - W * 1.06 + 2.12 * W * f, cy + R * k * (i & 1 ? 0.17 : 0.05) * (1 + 0.25 * Math.sin(p * 13 + i + ph))); }
      ctx.beginPath(); softP(a)(ctx); inked(ctx, C[0], w * 2); ctx.beginPath(); for (const f of [-0.62, -0.2, 0.24, 0.66]) { ctx.moveTo(cx + f * W, cy + R * k * 0.06); ctx.quadraticCurveTo(cx + f * W * 0.72, cy - h * 0.4, cx + f * W * 0.3, cy - h * 0.8); } ctx.strokeStyle = C[1]; ctx.lineWidth = w * 1.4; ctx.stroke();
    };
    for (let i = 0; i < 4; i++) { const v = clamp01(p * 1.3 - 0.06 * i); if (v > 0 && v < 1) puffLive(ctx, x + (i & 1 ? 1 : -1) * R * (0.5 + 0.5 * eOut(v)), y - R * 0.07 * (i >> 1), R * 0.22, i, v, 'dust', pxNow()); }
    if (!tear) { sheet(x, y, R * (0.5 + 0.38 * u), H, 1, sd); ctx.beginPath(); pE(ctx, x, y - H * 0.86, R * 0.12, R * 0.05, 0); inked(ctx, C[1], w * 1.4); return; }
    for (let i = 0; i < 3; i++) { const q = clamp01(1.15 - tear * (1 + 0.3 * i)); if (q > 0.05) sheet(x + [-0.55, 0.06, 0.6][i] * R * (1 + 0.16 * tear), y + [0, 0.05, -0.02][i] * R, R * [0.32, 0.26, 0.3][i] * q, H * (0.7 + 0.8 * tear) * q, 0.7 * q, sd + i * 2); }   // torn: three rags that curl up
  }
  const BSET = { venom: 'liquid', cauldron: 'liquid', kykeon: 'liquid', fire: 'fire', shirt: 'fire', labours: 'stone', apple: 'stone', army: 'stone', frost: 'ice' }, BCOL = new Map();
  function burstCol(L, set, col, look) {
    const key = set + (col || look); let c = BCOL.get(key);
    if (!c) { if (BCOL.size > 60) BCOL.clear(); const hx = /^#[0-9a-f]{6}$/i; c = col && hx.test(col) ? [col, set === 'fire' ? shadeOf(col, 1.35) : shadeOf(col, 0.62), shadeOf(col, 1.6)] : set === 'fire' ? [L.fill, L.ring, L.fl] : set === 'stone' && look !== 'hostile' ? ['#C9A070', '#8A6840', L.fl] : [L.ring, L.fill === L.ring ? shadeOf(L.ring, 0.62) : L.fill, L.fl]; BCOL.set(key, c); }
    return c;
  }
  /** One landing burst; set: 'liquid', 'fire', 'stone', 'magic', 'ice', 'cloth', or by its look. */
  function burstSet(ctx, x, y, R, p, look, sd, col, set) {
    const L = BLOOK[look] || BLOOK.def, k = set || BSET[look] || 'magic', C = burstCol(L, k, col, look), ga = ctx.globalAlpha, r = lens(R * 0.92); p = clamp01(p);
    const F0 = FLAT, W0 = WARP; ctx.save(); ctx.globalAlpha = ga * (LENS.k > 0 ? LENS.near : 1);
    if (F0 > 0) { const q = onRoad(x, y), z = q[2]; ctx.translate(q[0], q[1]); ctx.rotate(PI / 2); ctx.scale(z, z / F0); unskew(ctx); x = y = 0; FLAT = 0; WARP = null; }   // in a drawing that lies on the road it still stands up
    try { (k === 'liquid' ? burstLiquid : k === 'fire' ? burstFire : k === 'stone' || k === 'ice' ? burstStone : k === 'cloth' ? burstCloth : burstMagic)(ctx, x, y, r, p, C, sd, k === 'ice'); } finally { FLAT = F0; WARP = W0; ctx.restore(); }
  }

  // ---- S6: the ribbon: through the last places the shot really was (core: s.trail, in the shot's own units, newest first), by what the thing is made of
  const RIB = Object.create(null);
  for (const k of ['labrys_whirl', 'queens_cyclone', 'whirling_labrys', 'harpe_slash', 'sickle_of_kronos', 'olympic_discus', 'pelta_rush', 'pelta_throw', 'hoplite_javelin', 'pelian_spear', 'boar_tusk_spear', 'tusk_spear', 'trident_throw', 'owl_spear', 'spear_of_wisdom', 'calydonian_bow', 'centaur', 'arrow_stream', 'quick_shot', 'pegasos', 'bone_chariot', 'stymphalian', 'hydra_darts', 'dart_fan', 'plague_volley', 'dragon_teeth']) RIB[k] = 1;   // steel
  for (const k of ['robe_of_nessus', 'shirt_of_fire', 'robe_toss', 'centaur_blood', 'black_blood', 'cauldron_splash', 'kykeon_goblet', 'kykeon_spill', 'golden_apples', 'rotten_apples', 'cyclops', 'borrowed_gift', 'nemean_club', 'swarm_of_woes', 'amazon_riders', 'spectral_riders', 'ghost_bull', 'stolen_cattle', 'hind_of_ceryneia', 'tidal_wave', 'wave_sweep', 'sown_teeth', 'wing_gust', 'jar_of_ills', 'jar_wisps', 'all_the_gifts', 'soul_reap', 'open_the_lid', 'chaos_spirits', 'dead_wail', 'swine_wand', 'aeaean_sorcery', 'wand_bolts', 'hex_bolts', 'hecates_bolt', 'hecate_orbs', 'serpent_spit', 'gorgons_venom', 'hydra_spawn', 'plague_rain', 'owl_strategy', 'enemy_shot', 'siren', 'woe_swarm', 'skipping_song', 'skipping_note', 'echo_choir', 'labyrinth_walls']) RIB[k] = 0;   // wood, cloth and clay leave none; what has a tail of its own needs no second one
  for (const k of ['lord_of_the_deep']) RIB[k] = 3;   // water
  for (const k of ['soul_tide', 'breaker', 'storm_lanes', 'ground_current', 'flood_road', 'thread_snare', 'loom_snare', 'dirge_cone', 'frost_breath', 'queens_cry', 'nemean_roar', 'war_cry', 'note_ring']) RIB[k] = 0;   // ANIM REPAIR: a wave that fills a lane and a sound have no path to draw a ribbon through
  const RIBK = new Map();
  function ribOf(kind) { let m = RIBK.get(kind); if (m === undefined) { let b = kind; while (b && RIB[b] === undefined) { const i = b.lastIndexOf('_'); b = i > 0 ? b.slice(0, i) : ''; } m = b ? RIB[b] : 2; if (RIBK.size < 400) RIBK.set(kind, m); } return m; }   // 2: a glow of light, what has no entry
  function ribPath(ctx, q, n, w, from) {
    ctx.beginPath(); let k = 0;
    for (let j = 0; j < n * 2; j++) {
      const i = j < n ? j : n * 2 - 1 - j, a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, h = w * Math.pow(1 - i / (n - 1), 0.8) * (i ? 1 : from) * (j < n ? 1 : -1) / 2, X = q[i][0] - dy / L * h, Y = q[i][1] + dx / L * h;
      if (k++) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    }
    ctx.closePath();
  }
  const RBQ = [0, 1, 2, 3, 4, 5, 6].map(() => [0, 0]);
  function ribbon(ctx, x, y, s, H, m, kind) {
    let q = s.trail, n = Math.min(num(s.trailN, 0), 6); if (!m || !q || n < 3) return;
    let lim = clamp(num(s.radius, 6) * 6, 30, 72); if (LENS.k > 0) lim = Math.min(lim, 58 / LENS.k); if (H && LENS.z > 0) lim *= clamp01((LENS.z - 205) / 60); if (lim < 5) return; let len = 0; /* ANIM REPAIR (effects): never longer than 58 css px, and gone when the shot has passed the hero (he stands at z 260) */ for (let i = 1; i < n; i++) { len += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (len > lim) { n = i + 1; const f = 1 - (len - lim) / Math.max(0.01, Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1])); if (f < 0.98) { if (i < 2 && f < 0.2) return; for (let j = 0; j < i; j++) { RBQ[j][0] = q[j][0]; RBQ[j][1] = q[j][1]; } RBQ[i][0] = lerp(q[i - 1][0], q[i][0], f); RBQ[i][1] = lerp(q[i - 1][1], q[i][1], f); if (i === 1) { RBQ[2][0] = RBQ[1][0]; RBQ[2][1] = RBQ[1][1]; RBQ[1][0] = (RBQ[0][0] + RBQ[2][0]) / 2; RBQ[1][1] = (RBQ[0][1] + RBQ[2][1]) / 2; n = 3; } q = RBQ; } break; } } if (len < 5 || n < 3) return;   // the last piece is cut to length too
    const ga = ctx.globalAlpha, w = clamp(num(s.radius, 6) * 0.9, 4, 9) * Math.sqrt(num(s.scale, 1));
    if (x || y) { ctx.save(); ctx.translate(x, y); }
    if (m === 3) {   // water: drops that fall out of the wake
      ctx.beginPath(); for (let i = 1; i < n; i++) for (let j = 0; j < 2; j++) { const r = (2.4 - i * 0.32) * (j ? 0.7 : 1), sg = (i + j) & 1 ? 1 : -1; dropP(ctx, q[i][0] + sg * 2.4 * i * 0.6, q[i][1] + i * i * 0.5 + j * 3, Math.max(0.6, r), PI / 2 - sg * 0.4); } inked(ctx, '#7FD8F0', 1.6);
      ribPath(ctx, q, n, w * 0.8, 0.3); ctx.globalAlpha = ga * 0.7; ctx.fillStyle = '#BFEFFF'; ctx.fill();
    } else if (m === 1) {   // steel: a flat white gleam with a sharp inner edge (an enemy's has a magenta one)
      ribPath(ctx, q, n, w, 0.35); ctx.globalAlpha = ga * (H ? 0.7 : 0.5); ctx.fillStyle = H ? MAG : '#E8F2FF'; ctx.fill(); ribPath(ctx, q, Math.max(3, n - 1), w * 0.45, 0.3); ctx.globalAlpha = ga * 0.95; ctx.fillStyle = WHITE; ctx.fill();
    } else {   // light: its own colour, a pale heart, and two sparks left behind
      const V = !H && s.variant ? variantDef(s.variant) : null, col = H ? MAG : V ? V.tint.glow || V.tint.main : typeof s.color === 'string' ? s.color : /thunder|lightning|sky|bolt/.test(kind) ? '#6FC8FF' : /silver|moon/.test(kind) ? '#BFD8FF' : '#FFC83D';
      ribPath(ctx, q, n, w * 1.25, 0.6); ctx.globalAlpha = ga * 0.55; ctx.fillStyle = col; ctx.fill(); ribPath(ctx, q, Math.max(3, n - 1), w * 0.55, 0.5); ctx.globalAlpha = ga * 0.9; ctx.fillStyle = '#FFFDF0'; ctx.fill();
      const T = tOf(s); ctx.beginPath(); for (let i = 1; i < 3; i++) { const z = q[Math.min(n - 1, i * 2)], r = 2.6 * Math.abs(Math.sin(T * 17 + i * 1.8 + salt(s))); if (r > 0.4) pStar(ctx, z[0] + (i & 1 ? 3 : -3), z[1] + (i & 1 ? -2 : 3), r, r * 0.25, 0); } ctx.fillStyle = col; ctx.fill();
    }
    ctx.globalAlpha = ga; if (x || y) ctx.restore();
  }

  // ---- S5: what runs up the road with the hero (riders, bull, cattle, deer) and the wave. core.js (shotItem) shows them only from the hero's side on: s._sd is how far they are
  // past that place in units, below 0 they are still coming and only the ground shows it.
  function spiritBack(ctx, name, x, y, s, T) {
    const sd = salt(s), k = num(s.scale, 1) * (num(s.width, 0) > 0 ? clamp(s.width / 50, 0.7, 1.3) : 1), d = num(s._sd, 999), px = pxNow() * k, ga = ctx.globalAlpha;
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    if (d < 0) {   // the ground trembles: the dust gathers where it will break out
      const u = clamp01(1 + d / 360); for (let i = 0; i < 5; i++) { const v = clamp01(u * 1.7 - i * 0.12) * 0.58 + (u > 0.6 ? 0.04 * Math.sin(T * 14 + i * 2) : 0); if (v > 0) puffLive(ctx, [-1.7, 1.6, -0.7, 0.8, 0][i] * 10 * (0.6 + u * 0.5), -[0, 0, 7, 8, 14][i] * u, 8 + 6 * u, i * 0.7 + sd, v, 'dust', px); }
    } else {
      const sp = shotSpr(name + '_b', false, frameOf(name + '_b', T, 13, sd), k), out = clamp01(d / 110), hop = Math.abs(Math.sin(T * 13 / 4 * TAU / 2)) * 3;
      for (let i = 0; i < 3; i++) { const u = (T * 2.4 + i / 3 + sd) % 1; puffLive(ctx, (i - 1) * 11 * (0.7 + 0.5 * u), 1 + 9 * u, 7, i + 3, u, 'dust', px); }   // kicked back towards us
      ctx.globalAlpha = ga * 0.93; ctx.drawImage(sp.c, -sp.ax, -sp.ay - hop, sp.w, sp.h); ctx.globalAlpha = ga;
      ctx.strokeStyle = WHITE; ctx.lineCap = 'round'; ctx.lineWidth = 1.6; ctx.beginPath(); for (let i = 0; i < 4; i++) { const u = (T * 3.1 + i * 0.27 + sd) % 1, X = (i < 2 ? -1 : 1) * (19 + (i & 1) * 6), Y = -52 + 46 * u + (i & 1) * 9; ctx.moveTo(X, Y); ctx.lineTo(X * (1 + 0.1 * u), Y + 12 * Math.sin(u * PI)); } ctx.stroke();
      if (out < 1) for (let i = 0; i < 6; i++) { const v = 0.3 + 0.7 * out, a = (i - 2.5) * 0.42; puffLive(ctx, Math.sin(a) * (16 + 22 * out), -6 - Math.cos(a) * 14 * out + (i & 1) * 5, 14 - 3 * out, i + sd, v, 'dust', px); }   // it bursts out of the cloud
    }
    ctx.restore(); ctx.globalAlpha = ga;
  }
  /** Tidal Wave from behind: it swells out of the road in a quarter of a second, runs up it with its crest breaking, and sinks into foam at the end. */
  function seaWave(ctx, x, y, W, al, T, s) {
    const rise = eOut(clamp01(1 + num(s && s._sd, 999) / 150)), g = Math.min(rise, 0.25 + 0.75 * al); if (g <= 0.02 || al <= 0 || W <= 2) return;
    const h = W / 2 * (0.62 + 0.38 * rise), H = clamp(W * 0.3, 22, 42) * g, px = pxNow(), w = burstInk();
    const top = (f, k) => -H * k * (0.62 + 0.38 * Math.sin(PI * clamp01(f))) - H * 0.13 * Math.sin(T * 8 + f * 9) - H * 0.07 * Math.sin(T * 13 - f * 17);
    const swell = (inx, k, foot) => { const a = [-h * 1.08 + inx, foot]; for (let i = 0; i <= 8; i++) { const f = i / 8; a.push((-h + inx) + (2 * h - 2 * inx) * f, top(f, k)); } a.push(h * 1.08 - inx, foot, h * 0.5, foot + 5, 0, foot + 7, -h * 0.5, foot + 5); return softP(a); };
    ctx.save(); ctx.translate(x, y);
    // the wet road it leaves: a sheet with a frayed hem that slides back towards us
    { const a = [-h * 0.98, -2], m = 7; for (let i = 0; i <= m; i++) { const f = i / m; a.push(-h * 1.06 + 2.12 * h * f, H * (0.42 + 0.2 * (i & 1) + 0.12 * Math.sin(T * 5 + i * 2.2))); } a.push(h * 0.98, -2); ctx.beginPath(); softP(a)(ctx); const ga = ctx.globalAlpha; ctx.globalAlpha = ga * 0.55; ctx.fillStyle = '#8FD6EE'; ctx.fill(); ctx.globalAlpha = ga * 0.95; ctx.strokeStyle = WHITE; ctx.lineWidth = w * 1.1; ctx.stroke(); ctx.globalAlpha = ga; }
    ctx.beginPath(); swell(0, 1, 2)(ctx); inked(ctx, '#1F78BE', w * 2.2);
    ctx.save(); ctx.beginPath(); swell(0, 1, 2)(ctx); ctx.clip();
    { const a = [-h * 1.2, -H * 2, h * 1.2, -H * 2]; for (let i = 8; i >= 0; i--) { const f = i / 8; a.push(-h * 1.1 + 2.2 * h * f, top(f, 1) + H * (0.5 + 0.13 * Math.sin(T * 6 + i * 1.7))); } ctx.beginPath(); softP(a)(ctx); ctx.fillStyle = '#3BA7E0'; ctx.fill(); }
    { const a = [-h * 1.2, -H * 2, h * 1.2, -H * 2]; for (let i = 8; i >= 0; i--) { const f = i / 8; a.push(-h * 1.1 + 2.2 * h * f, top(f, 1) + H * (0.24 + 0.09 * Math.sin(T * 7 + i * 2.3 + 1))); } ctx.beginPath(); softP(a)(ctx); ctx.fillStyle = '#9BE2F8'; ctx.fill(); }
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const f = (i + 0.5) / 6, u = (T * 1.7 + i * 0.37) % 1, X = -h * 0.9 + 1.8 * h * f, Y = -H * 0.95 * u, L = H * 0.34 * Math.sin(u * PI), b = w * 1.2; if (L > 1) { ctx.moveTo(X, Y + L * 0.5); ctx.quadraticCurveTo(X + b * 2.4, Y, X + b, Y - L * 0.6); ctx.quadraticCurveTo(X - b * 0.6, Y, X, Y + L * 0.5); } } ctx.fillStyle = WHITE; ctx.fill();   // the water climbs its own back
    ctx.restore();
    // foam: curls along the crest, each rolling in its own time, spray torn off them, and a low skirt at the foot
    const m = Math.max(5, Math.min(10, Math.round(W / 15)));
    for (let i = 0; i <= m; i++) { const f = i / m, r = (H * 0.17 + 2.4) * (0.85 + 0.4 * rnd(29, i)); puffAt(ctx, 'ice', -h + 2 * h * f, top(f, 1) - 1 + 1.6 * Math.sin(T * 9 + i * 2), r, T * 11 + i * 3, 0); }
    for (let i = 0; i < m; i++) { const f = (i + 0.5) / m, r = (H * 0.1 + 1.6) * (0.8 + 0.5 * rnd(31, i)); puffAt(ctx, 'ice', -h * 1.04 + 2.08 * h * f, 4 + Math.sin(T * 8 + i) * 1.2, r, T * 10 + i * 5, 0); }
    ctx.beginPath(); for (let i = 0; i < 7; i++) { const u = (T * 2.3 + i * 0.31) % 1, f = rnd(37, i + (Math.floor(T * 2.3 + i * 0.31) % 9) * 3), vx = (f - 0.5) * H * 1.3, vy = -H * 1.5, X = -h + 2 * h * f + vx * u, Y = top(f, 1) + vy * u + H * 2.1 * u * u, r = 2.1 * (1 - u * 0.6); dropP(ctx, X, Y, r, Math.atan2(vy + H * 4.2 * u, vx)); } inked(ctx, '#DDF4FF', w * 1.2);
    ctx.restore(); void px;
  }

  // ---- which shot is which drawing. What a kind leaves behind (its cloud, pool, burst, warrior) keeps the drawing it had: only the thing in the air is new.
  {
    const FLY = (sub) => sub === '' || sub === 'lob', on = (ids, fn, own) => { for (const id of ids) { const old = PJ[id]; PJ[id] = function (ctx, x, y, ang, s, sub, H) { if (old && (own ? own(s, sub, H) : !FLY(sub))) old(ctx, x, y, ang, s, sub, H); else fn(ctx, x, y, ang, s, sub, H, id); }; } };
    const lying = (s, sub, H) => !FLY(sub) || (sub === '' && isStill(s));
    on(['robe_of_nessus', 'shirt_of_fire', 'robe_toss'], (ctx, x, y, ang, s, sub, H, id) => robeFly(ctx, x, y, ang, s, H || id === 'robe_toss', !H && (id === 'shirt_of_fire' || !!s.evolved)), lying);
    on(['cauldron_splash'], (ctx, x, y, ang, s, sub, H) => potFly(ctx, x, y, ang, s, H, false));
    on(['kykeon_goblet', 'kykeon_spill'], (ctx, x, y, ang, s, sub, H, id) => potFly(ctx, x, y, ang, s, H || id === 'kykeon_spill', true), lying);
    const wand = flyer('s_wand', 4, 15, { turn: 1 }), sorc = flyer('s_sorcery', 4, 15, { turn: 1, k: 1.1 });
    on(['swine_wand'], (ctx, x, y, ang, s, sub, H) => (s.evolved ? sorc : wand)(ctx, x, y, ang, s, sub, H)); on(['aeaean_sorcery'], sorc); on(['wand_bolts'], flyer('s_wand', 4, 15, { turn: 1, host: true })); on(['hex_bolts'], flyer('s_hex', 4, 15, { turn: 1, host: true }));
    on(['hecates_bolt'], flyer('s_orb', 4, 13, { turn: 1 }));
    { const orb = flyerGlow('s_orb', 4, 15, { turn: 1, host: true }); on(['hecate_orbs'], (ctx, x, y, ang, s, sub, H) => {   // ANIM REPAIR (effects): witch fire, not beads: each core turns at its own pace and drags a flame of its own length that licks to one side, then to the other
      const T = tOf(s), u = salt(s), k = sizeK(s, 0), h = (17 + 11 * Math.abs(Math.sin(u * 5.3))) * k, w = 0.32 * Math.sin(T * 9 + u * 7); if (!(spawnGlowOf(s) > 0)) flameAt(ctx, x - Math.cos(ang) * 3 * k, y - Math.sin(ang) * 3 * k, h, u, T, 'mag', (u * 7 | 0) % 3, u * 11 & 1 ? 0.8 : -0.8, ang - PI / 2 + w);
      orb(ctx, x, y, ang + 0.5 * w, s, sub, H); }); }
    on(['dead_wail'], (ctx, x, y, ang, s) => { const T = tOf(s), u = salt(s); put(ctx, 's_wail', false, cyc(T, 9, 4, u * 5), x, y + Math.sin(T * 5 + u) * 2, Math.sin(T * 3.4 + u) * 0.16, num(s.scale, 1) * 0.8 * (num(s.radius, 0) > 0 ? clamp(s.radius / 14, 0.8, 1.7) : 1)); });
    on(['quick_shot'], missile('arrow', { host: true }));
    on(['golden_apples'], (ctx, x, y, ang, s, sub, H) => rollFly(ctx, 's_apple', x, y, s, H, 9.4, sizeK(s, 11), 11));
    on(['rotten_apples'], (ctx, x, y, ang, s) => rollFly(ctx, 's_apple', x, y, s, true, 9.4, num(s.r, num(s.radius, 14)) / 9.6, 0));
    on(['cyclops'], (ctx, x, y, ang, s) => rollFly(ctx, 's_rock', x, y, s, true, 20, num(s.r, num(s.radius, 21)) / 21, 0));
    const lab = flyer('s_labrys', 8, 20, { rk: 17 }), labH = flyer('s_labrys', 8, 18, { host: true, k: 1.05 }), cyc8 = flyer('s_cyclone', 8, 24, { rk: 17 });
    const gale = (ctx, x, y, ang, s, sub, H) => {   // the wind the axe makes: two hooks of air that chase each other round it
      const T = tOf(s), ga = ctx.globalAlpha; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 2; i++) { const a = T * 9 + i * PI, r = 18 + 2.4 * Math.sin(T * 6 + i); for (let j = 0; j <= 5; j++) { const b = a + j * 0.34, q = r - j * 0.9; if (j) ctx.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q * 0.72); else ctx.moveTo(x + Math.cos(b) * q, y + Math.sin(b) * q * 0.72); } }
      ctx.globalAlpha = ga * 0.9; ctx.strokeStyle = INK; ctx.lineWidth = 3.6; ctx.stroke(); ctx.strokeStyle = '#CFEAFF'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.globalAlpha = ga; cyc8(ctx, x, y, ang, s, sub, H);
    };
    on(['labrys_whirl'], (ctx, x, y, ang, s, sub, H) => (s.evolved && !H ? gale : lab)(ctx, x, y, ang, s, sub, H)); on(['queens_cyclone'], gale); on(['whirling_labrys'], labH);
    on(['pelta_rush'], flyer('s_pelta', 8, 22, { rk: 15 })); on(['pelta_throw'], flyer('s_pelta', 8, 22, { host: true, rk: 15 }));
    const fang = flyer('s_tooth', 6, 13, { spin: 5, k: 1.35 }); on(['dragon_teeth', 'army_of_colchis'], fang, (s, sub) => !FLY(sub) || allyLike(s)); on(['sown_teeth'], flyer('s_tooth', 6, 13, { spin: 5, host: true, k: 1.2 }));
    on(['corona_burst'], flyer('s_star', 6, 14, { rk: 7 })); on(['star_shards'], flyer('s_star', 6, 14, { host: true, rk: 7 }));
    const har = flyer('s_harpe', 8, 24, { k: 1.1 }); on(['harpe_slash', 'sickle_of_kronos', 'harpe'], (ctx, x, y, ang, s, sub, H, id) => { if (s.evolved || id === 'sickle_of_kronos') addGlow(ctx, '#FFD54A', x, y, 18, 0.35); har(ctx, x, y, ang, s, sub, H); });
    on(['borrowed_gift'], flyer('s_gift', 6, 9, { bob: 1.6, sway: 6 }));
    on(['skipping_song'], flyer('s_note', 4, 11, { sway: 9 })); on(['skipping_note'], flyer('s_note', 4, 11, { host: true, sway: 9 })); on(['echo_choir'], flyer('s_note', 4, 11, { sway: 9, k: 0.85 }), (s, sub, H) => !H && (sub !== '' || allyLike(s)));
    const WF = {}; for (const k in WISP) WF[k] = flyer('s_wisp_' + k, 4, 11, { turn: 1 }); const wispBad = flyerGlow('s_wisp_ill', 4, 11, { turn: 1, host: true });
    const wisp = (ctx, x, y, ang, s, sub, H) => { if (H) { wispBad(ctx, x, y, ang, s, sub, true); return; } (WF[wispName(sub, s).slice(5)] || WF.ill)(ctx, x, y, ang, s, sub, false); };
    on(['jar_of_ills', 'all_the_gifts'], wisp, (s, sub, H) => zoneSub(sub) || burstSub(sub)); on(['jar_wisps', 'chaos_spirits'], wispBad);
    on(['open_the_lid', 'chaos', 'chaos_spirit'], flyer('s_chaos', 4, 11, { turn: 1 })); on(['soul_reap', 'soul'], (ctx, x, y, ang, s, sub, H) => { addGlow(ctx, '#FF8A3D', x, y, 12, 0.3); soulF(ctx, x, y, ang, s, sub, H); }); const soulF = flyer('s_soul', 4, 11, { turn: 1 });
    on(['hydra_spawn'], flyer('s_glob', 4, 12, { host: true, turn: 1 })); on(['plague_rain'], flyer('s_glob', 4, 12, { host: true, turn: 1, k: 1.2 })); const spitF = flyer('s_spit', 4, 13, { turn: 1 }); on(['serpent_spit', 'gorgons_venom', 'spit'], (ctx, x, y, ang, s, sub, H) => { if (s.evolved) addGlow(ctx, '#C9F27A', x, y, 13, 0.4); spitF(ctx, x, y, ang, s, sub, H); });
    const bad = flyer('s_eshot', 4, 14, { host: true, turn: 1, rk: 6 }), own = flyer('s_fshot', 4, 14, { turn: 1 });
    on(['enemy_shot', 'enemy', 'shot', 'siren'], bad); PJ.plain_shot = (ctx, x, y, ang, s, sub, H) => (H || s.hostile === true ? bad : own)(ctx, x, y, ang, s, sub, H);
    on(['stymphalian'], flyer('s_feather', 4, 12, { host: true, turn: 1 }));
  }
  /* ==== ANIM P2 SHOTS END ==== */
  /* ==== ANIM P2 ULTIMATES BEGIN ==== (builder "shots") what stands and flies over the road: the Drakon's gust (S7) and the blows of the ultimates, in css px. s.P(x, y, alt, out) gives the place on
   * the screen of a point of the world and the px a unit there; s.ox, s.oy where it began, s.hx, s.hy the hero, s.run how far the road has run since, s.age and s.left in seconds. */
  const WFX = Object.create(null), W3 = [0, 0, 0], at3 = (s, x, y, h) => { const o = [0, 0, 0]; s.P(x, y, h || 0, o); return o; };
  function drawWorldFx(ctx, kind, x, y, s) {
    const fn = WFX[kind]; if (!ctx || !fn) return; if (!inited) initFx();
    setRes(ctx, num(s.px, 0)); lensSet(s, ctx); NOW = num(s.now, clock()); FLAT = 0; WARP = null; ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    try { fn(ctx, s, clamp01(num(s.t, 0)), num(s.seed, 1) % 997); } catch (e) { warnOnce('world ' + kind, e); }
    LENS.k = 0; ctx.restore();
  }
  ART.drawWorldFx = drawWorldFx;
  const kNear = (k) => clamp01((3.5 - k) / 0.7);   // what comes at the camera is gone before the lens (k: css px a unit; the hero stands at about 1.6, the lens is at 3.5)
  const ovr = (u) => { u = clamp01(u) - 1; return 1 + 2.4 * u * u * u + 1.4 * u * u; };   // shoots a little over
  /** A cloud drawn at its own size: humps of circles, ink, a lit top, a dark belly. T: its slow life. C: [body, light, dark]. */
  function cloudL(ctx, x, y, r, sd, T, C, torn) {
    const n = 6, L = []; for (let i = 0; i < n; i++) { const f = i / (n - 1) * 2 - 1, q = 1 - clamp01(torn * 1.5 - 0.5 * rnd(sd, i + 40)); if (q > 0.05) L.push([x + f * r * (1 + 0.35 * torn), y - (1 - f * f) * r * 0.34 + Math.sin(T * 1.3 + i * 1.9 + sd) * r * 0.05, r * (0.34 + 0.2 * (1 - f * f) + 0.08 * rnd(sd, i)) * q]); }
    const P = (e, dy, k) => { ctx.beginPath(); for (const c of L) { ctx.moveTo(c[0] + c[2] * k + e, c[1] + dy); ctx.arc(c[0], c[1] + dy, c[2] * k + e, 0, TAU); } };
    P(1.4, 0, 1); ctx.fillStyle = INK; ctx.fill(); P(0, 0, 1); ctx.fillStyle = C[2]; ctx.fill(); P(0, -r * 0.09, 0.9); ctx.fillStyle = C[0]; ctx.fill(); P(0, -r * 0.2, 0.62); ctx.fillStyle = C[1]; ctx.fill();
  }

  // ---- S7: the Drakon's gust: two beats of his wings; with each six long streaks of wind over the whole road that curl up at the end, a low wall of dust, torn leaves
  function windStreak(ctx, pts, w, col) { ribPath(ctx, pts, pts.length, w, 0.15); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = col; ctx.fill(); }
  const LEAF = ['#7FB24A', '#C8A040', '#5E9A3C'];
  WFX.wing_gust = function (ctx, s, p, sd) {
    const beat = s.lifeS / 2, x0 = s.ox - 30, x1 = s.hx - 75, y0 = 300, y1 = 510;
    for (let b = 0; b < 2; b++) {
      const t = (s.age - b * beat) / Math.max(0.3, beat); if (t < 0 || t > 1.3) continue;
      for (let i = 0; i < 11; i++) {   // the dust wall runs ahead of the wind, low and broken
        const u = clamp01(t * 1.25 - 0.16 * rnd(sd + b, i)), q = at3(s, lerp(x0, x1, u * u * (3 - 2 * u)), y0 + (i + 0.5) / 11 * (y1 - y0), 0), nr = kNear(q[2]); if (u <= 0 || u >= 1 || nr < 0.05) continue;
        puffLive(ctx, q[0], q[1] - 6 * q[2] * Math.sin(u * PI), Math.min(34, (7 + 11 * rnd(sd + b, i + 70)) * q[2]) * nr, i * 1.7 + b, 0.12 + 0.86 * u, 'dust', pxNow());
      }
      for (let i = 0; i < 6; i++) {
        const curl = i % 3 === 1, L = 0.86, C = curl ? 0.42 : 0, u = t * 2.1 - 0.1 * ((i * 5) % 6) / 2; if (u <= 0.03 || u >= 1 + C + L) continue;
        const Y = y0 + 14 + (i + 0.5) / 6 * (y1 - y0 - 28), H = 10 + 50 * rnd(sd + b * 7, i), pts = [], n = 27, xe = x1 - 14 + (curl ? 70 : 34) * rnd(sd + b, i + 3), sg = i & 1 ? 1 : -1, E = at3(s, xe, Y + 5 * Math.sin(b) * sg, H + 5 * Math.sin(5 + i)), k = E[2], r0 = 13 * k;
        for (let j = 0; j < n; j++) {   // from its head back to its tail: down the road in a long wave, and into a curl at the end
          const f = u - L * j / (n - 1); if (f > 1 + C) continue; if (f <= 0) break;
          if (f > 1) { if (!curl) continue; const a = (f - 1) / C * 5.4, r = r0 * (1 - 0.115 * a); pts.push([E[0] + sg * r0 - sg * Math.cos(a) * r, E[1] + Math.sin(a) * r * 0.8]); }
          else pts.push(at3(s, lerp(x0, xe, Math.pow(f, 0.8)), Y + 5 * Math.sin((1 - f) * 5 + b) * sg, H + 5 * Math.sin(f * 5 + i)));
        }
        if (pts.length > 3) { ctx.globalAlpha = kNear(k) * clamp01((1 + C + L - u) * 5); windStreak(ctx, pts, clamp(4.4 * k, 3, 9), i & 1 ? '#FFF6E2' : '#EBD9B4'); }
      }
      ctx.globalAlpha = 1;
      for (let i = 0; i < 7; i++) {   // leaves turn over as they fly: a broad side, an edge, the pale back
        const u = t * (0.85 + 0.4 * rnd(sd, i + 9)) - 0.12 * rnd(sd, i + 5); if (u <= 0 || u >= 1) continue;
        const q = at3(s, lerp(x0, x1, u), y0 + rnd(sd + b, i + 20) * (y1 - y0), 14 + 60 * rnd(sd, i + 30) + 12 * Math.sin(u * 11 + i)), nr = kNear(q[2]), r = clamp(5.4 * q[2], 3.5, 11), a = u * 13 + i, sq = Math.cos(u * 19 + i * 2); if (nr < 0.1) continue;
        ctx.save(); ctx.globalAlpha = nr; ctx.translate(q[0], q[1]); ctx.rotate(a); ctx.scale(1, Math.abs(sq) * 0.8 + 0.14); ctx.beginPath(); ctx.moveTo(-r * 1.3, 0); ctx.quadraticCurveTo(-r * 0.2, -r, r * 1.2, 0); ctx.quadraticCurveTo(-r * 0.2, r, -r * 1.3, 0); ctx.closePath(); ctx.restore(); ctx.globalAlpha = nr;
        ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = sq < 0 ? '#D8E8A0' : LEAF[i % 3]; ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  };

  // ---- Zeus: the bolt comes out of a storm: a thin leader feels its way down, the stroke itself, a second one by another way, then it falls to pieces; smoke and sparks where it struck
  const zigP = (x0, y0, x1, y1, sd, amp, n) => { const o = [], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1; for (let i = 0; i <= n; i++) { const f = i / n, off = i === 0 || i === n ? 0 : (rnd(sd, i) - 0.5) * 2 * amp * (0.5 + 0.5 * Math.sin(f * PI)), j = i && i < n ? (rnd(sd, i + 31) - 0.5) * 0.5 / n : 0; o.push([x0 + dx * (f + j) - dy / L * off, y0 + dy * (f + j) + dx / L * off]); } return o; };
  /** A bolt as a body: broad at the top, sharp corners, a point at the foot. */
  function boltBody(ctx, q, w, tip) { const n = q.length, A = [], B = []; for (let i = 0; i < n; i++) { const a = q[Math.max(0, i - 1)], b = q[Math.min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, h = w * lerp(1, tip, i / (n - 1)) / 2; A.push([q[i][0] - dy / L * h, q[i][1] + dx / L * h]); B.unshift([q[i][0] + dy / L * h, q[i][1] - dx / L * h]); } A.concat(B).forEach((v, i) => (i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]))); ctx.closePath(); }
  WFX.lightning_strike = function (ctx, s, p, sd) {
    const k = s.sk, x = s.sx, y = s.sy, R = Math.min(num(s.r, 70) * k, 64), H = Math.min(y - 4, Math.max(150, s.H * 0.5)), xt = x + (rnd(sd, 3) - 0.5) * 110, yt = y - H, calm = !!s.reduced;
    const stroke = (seed, w, a, gap) => {
      const q = zigP(xt + (gap ? 16 : 0), yt, x, y, seed, H * 0.085, 7); ctx.beginPath(); boltBody(ctx, q, w, 0.35);
      for (let i = 0; i < 3; i++) { const o = q[2 + i], d = i & 1 ? 1 : -1, l = H * (0.2 - 0.04 * i); boltBody(ctx, zigP(o[0], o[1], o[0] + d * l * 0.7, o[1] + l, seed + i + 5, l * 0.14, 3), w * 0.5, 0.1); }
      ctx.globalAlpha = a; ctx.strokeStyle = '#2A4A9A'; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#9FE0FF'; ctx.fill(); ctx.beginPath(); boltBody(ctx, q, w * 0.55, 0.3); ctx.fillStyle = '#FFFBE0'; ctx.fill(); ctx.globalAlpha = 1;
    };
    if (p < 0.13) { const u = Math.min(1, p / 0.11), q = zigP(xt, yt, x, y, sd, H * 0.085, 7), m = 1 + Math.ceil(u * 7); ctx.beginPath(); for (let i = 0; i < Math.min(8, m); i++) (i ? ctx.lineTo(q[i][0], q[i][1]) : ctx.moveTo(q[0][0], q[0][1])); for (const d of [-1, 1]) { ctx.moveTo(x + d * R * 0.2, y); ctx.lineTo(x + d * R * 0.32, y - 13 * u); ctx.lineTo(x + d * R * 0.2, y - 24 * u); } ctx.strokeStyle = '#2A4A9A'; ctx.lineWidth = 4.4; ctx.stroke(); ctx.strokeStyle = '#DDF4FF'; ctx.lineWidth = 2; ctx.stroke(); }
    else if (p < 0.4) { const u = (p - 0.13) / 0.27; stroke(sd, lerp(17, 9, u), 1); }
    else if (p < 0.5) { const q = zigP(xt, yt, x, y, sd, H * 0.085, 7); ctx.beginPath(); for (let i = 0; i < 7; i++) if (i % 3 !== 1) boltBody(ctx, [q[i], q[i + 1]], 6, 0.3); ctx.strokeStyle = '#2A4A9A'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#9FE0FF'; ctx.fill(); }
    else if (p < 0.7) { if (!calm) stroke(sd + 17, lerp(12, 5, (p - 0.5) / 0.2), 1, true); }
    if (p > 0.66) { const u = (p - 0.66) / 0.34, q = zigP(xt, yt, x, y, calm ? sd : sd + 17, H * 0.085, 7); ctx.beginPath(); for (let i = 1; i < 8; i++) { const c = q[i], r = 9 * (1 - u) * (0.6 + 0.5 * rnd(sd, i)), a = i * 2 + u * 5; if (r < 0.8) continue; const X = c[0] + (rnd(sd, i + 8) - 0.5) * 34 * u, Y = c[1] + 40 * u * u; boltBody(ctx, [[X - Math.cos(a) * r, Y - Math.sin(a) * r], [X + Math.cos(a + 1.6) * r * 0.3, Y + Math.sin(a + 1.6) * r * 0.3], [X + Math.cos(a) * r, Y + Math.sin(a) * r]], r * 0.5, 0.2); } ctx.strokeStyle = '#2A4A9A'; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = '#CFF0FF'; ctx.fill(); }
    if (p > 0.13) {   // the ground: a star of glare, stones and sparks thrown up, smoke that rolls away
      const u = (p - 0.13) / 0.87;
      for (let i = 0; i < 4; i++) { const v = clamp01(u * 1.2 - 0.12 - 0.05 * i); if (v > 0 && v < 1) puffLive(ctx, x + (i - 1.5) * R * (0.34 + 0.4 * eOut(v)), y - R * (0.08 + 0.2 * v), R * 0.36, i + sd % 5, v, 'ash', pxNow()); }
      if (u < 0.34) { const v = u / 0.34; ctx.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + sd, r = R * (i & 1 ? 0.55 : 1) * (0.5 + 0.5 * eOut(v)), r0 = R * 0.7 * v * v, b = R * 0.13 * (1 - v), c = Math.cos(a), q = Math.sin(a) * 0.42; ctx.moveTo(x + c * r0 - q * b, y + q * r0 + c * b * 0.4); ctx.lineTo(x + c * r, y + q * r); ctx.lineTo(x + c * r0 + q * b, y + q * r0 - c * b * 0.4); ctx.closePath(); } ctx.strokeStyle = '#2A4A9A'; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = v < 0.5 ? '#FFFFFF' : '#FFF27A'; ctx.fill(); }
      ctx.beginPath(); for (let i = 0; i < 7; i++) { const vx = (i / 6 * 2 - 1) * R * 1.5, vy = -R * (1.6 + 1.4 * rnd(sd, i + 50)), Y = y + vy * u + R * 3.6 * u * u, r = 3.6 * (1 - u) * (0.7 + 0.6 * ((i + Math.floor(u * 12)) & 1)); if (r > 0.4 && Y < y + 4) pStar(ctx, x + vx * u, Y, r * 1.6, r * 0.5, u * 7 + i); } ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke(); ctx.fillStyle = '#FFF27A'; ctx.fill();
    }
  };
  /** Wrath of Olympus: the storm that rolls up over the road for as long as it lasts, lit from inside when it strikes, and torn apart at the end. */
  WFX.ab_wrath_of_olympus = function (ctx, s) {
    const T = s.age, h = at3(s, s.hx + 1500, 405, 0), out = s.left < 0 ? clamp01(-s.left / 0.6) : 0, y0 = h[1] - 74, W = s.W, C = ['#5A6A94', '#8A9CC4', '#3A4468'], lit = !s.reduced && (T % 0.35) < 0.09;
    const B = [[-0.02, 8, 74, 1], [1.02, 2, 78, 2], [0.24, -20, 70, 3], [0.78, -24, 74, 4], [0.5, -36, 84, 5], [0.12, 34, 48, 6], [0.88, 32, 50, 7], [0.62, 16, 56, 8], [0.37, 18, 54, 9]];
    for (let i = 0; i < B.length; i++) { const b = B[i], g = ovr((T - 0.045 * i) / 0.42); if (g <= 0) continue; const sg = b[0] < 0.5 ? -1 : 1, on = lit && i % 4 === Math.floor(T / 0.35) % 4; cloudL(ctx, b[0] * W + sg * (1 - g) * W * 0.75 + sg * out * out * 60 + Math.sin(T * 0.5 + i) * 7, y0 + b[1] - out * 10, b[2] * W / 390 * (0.8 + 0.2 * g), b[3], T, on ? ['#C8DCFF', '#FFFFFF', '#7F95CC'] : C, out); }
  };

  // ---- Poseidon: the paving heaves under each ring (blocks jump up out of the road, tip and drop back), then the sea runs up the road
  WFX.quake_ring = function (ctx, s, p, sd) {
    const R = num(s.r, 360), sp = num(s.sp, 720), L = [], X0 = s.ox - s.run;
    for (let i = 0; i < 9; i++) for (let j = 0; j < 5; j++) { const dx = 26 + i * 42 + (j & 1) * 20, y = 306 + (j + 0.5) * 40, d = Math.hypot(dx, y - s.oy); if (d > R || rnd(sd, i * 5 + j) < 0.34) continue; const t = s.age - d / sp; if (t > 0 && t < 0.46) L.push([X0 + dx, y, t, i * 5 + j]); }
    L.sort((a, b) => b[0] - a[0]);
    /* ANIM REPAIR (effects): the blocks of one row share their paths (a third of the paint calls), the holes lie under all of them */
    const ROW = [], HO = [], dr = (v) => v.forEach((c, i) => (i ? ctx.lineTo(c[0], c[1]) : ctx.moveTo(c[0], c[1]))), all = (V) => { ctx.beginPath(); for (const v of V) { dr(v); ctx.closePath(); } };
    for (const q of L) {
      const u = q[2] / 0.34, h = u < 1 ? Math.sin(u * PI) * (15 + 13 * rnd(sd, q[3] + 60)) : 3.4 * Math.sin((u - 1) / 0.35 * PI) * (u < 1.35 ? 1 : 0), tl = (rnd(sd, q[3] + 90) - 0.5) * 22 * Math.sin(Math.min(1, u) * PI), c0 = at3(s, q[0], q[1], 0), nr = kNear(c0[2]); if (nr < 0.1) continue;
      if (h < 0.4 && u < 1) continue; let G = ROW[ROW.length - 1]; if (!G || G.x !== q[0]) ROW.push(G = { x: q[0], a: nr, k: c0[2], side: [], t0: [], t1: [], hi: [], puff: [] });
      const w = 18, d = 15, J = (m) => (rnd(sd, q[3] * 4 + m) - 0.5) * 17, P = (dx, dy, a) => { const m = (dx > 0 ? 2 : 0) + (dy > 0 ? 1 : 0); return at3(s, q[0] + dx + J(m + 200), q[1] + dy + J(m + 700), a).slice(0, 2); };
      if (h > 0.4) {
        HO.push([P(-d, -w, 0), P(-d, w, 0), P(d, w, 0), P(d, -w, 0)]);   // the hole it left
        const a = P(-d, -w, h - tl * 0.5 + 7), b = P(-d, w, h + tl * 0.5 + 7), c = P(d, w, h + tl * 0.5 + 10), e = P(d, -w, h - tl * 0.5 + 10), a0 = P(-d, -w, h - tl * 0.5 - 3), b0 = P(-d, w, h + tl * 0.5 - 3);
        G.side.push([a0, b0, b, c, e, a]); G[q[3] % 3 ? 't0' : 't1'].push([a, b, c, e]); G.hi.push([[lerp(a[0], b[0], 0.16), lerp(a[1], e[1], 0.24)], [lerp(a[0], b[0], 0.6), lerp(a[1], e[1], 0.3)]]);
      }
      if (u > 0.85) for (const sg of [-1, 1]) G.puff.push([c0[0] + sg * 14 * c0[2] * (0.7 + u * 0.4), c0[1], Math.min(24, 8 * c0[2]), q[3], clamp01((u - 0.85) / 0.5)]);
    }
    if (HO.length) { all(HO); ctx.fillStyle = '#3A2418'; ctx.fill(); }
    for (const G of ROW) {
      ctx.globalAlpha = G.a;
      if (G.side.length) {
        all(G.side); ctx.strokeStyle = INK; ctx.lineWidth = clamp(2.6 * G.k, 2, 4); ctx.stroke(); ctx.fillStyle = '#7A5440'; ctx.fill(); ctx.lineWidth = 1.4;
        for (const v of [G.t0, G.t1]) if (v.length) { all(v); ctx.fillStyle = v === G.t0 ? '#DBA863' : '#CC9552'; ctx.fill(); ctx.stroke(); }
        ctx.beginPath(); G.hi.forEach(dr); ctx.strokeStyle = '#FFE6B8'; ctx.lineWidth = 1.8; ctx.stroke();
      }
      for (const v of G.puff) puffLive(ctx, v[0], v[1], v[2], v[3], v[4], 'dust', pxNow());
    }
    ctx.globalAlpha = 1;
  };
  WFX.flood = function (ctx, s, p, sd) {
    const Q = s.quad, T = s.age; if (!Q) return;
    const near = Math.max(Q.x0, s.hx - 62), far = Math.min(Q.x1, s.hx + 1500), g = clamp01(T / 0.8), front = lerp(near + 12, far, g * g * (1.6 - 0.6 * g)), e = clamp01(1 - s.left / 0.8), ym = (Q.y0 + Q.y1) / 2, hw = (Q.y1 - Q.y0) / 2, n = 10;
    const X = (f) => near + (front - near) * Math.pow(f, 1.7), edge = (x, sg) => { const q = at3(s, x, ym + sg * hw * (0.97 + 0.035 * Math.sin(x * 0.045 + T * 4 + sg) + 0.02 * Math.sin(x * 0.12 - T * 5)), 0); return q; };
    ctx.beginPath();
    if (e <= 0) { const a = []; for (let i = 0; i <= n; i++) { const q = edge(X(i / n), -1); a.push(q[0], q[1]); } for (let i = n; i >= 0; i--) { const q = edge(X(i / n), 1); a.push(q[0], q[1]); } softP(a)(ctx); }
    else for (let i = 0; i < 9; i++) {   // it runs off: the sheet parts into pools, and these dry from the rim, one before the other
      const v = clamp01(1.3 - e * (1.1 + 0.5 * rnd(sd, i))), x = X((i + 0.4) / 9), q = at3(s, x, ym + (i % 3 - 1) * hw * 0.5 * Math.min(1, e * 3), 0), a = at3(s, x, ym - hw, 0), b = at3(s, x, ym + hw, 0), w = (b[0] - a[0]) / 2 * (1 - 0.6 * Math.min(1, e * 2.2)) * v, q2 = at3(s, x + 40 + (front - near) * 0.05, ym, 0); if (w > 1) pE(ctx, q[0], q[1], w, Math.max(3, Math.abs(q[1] - q2[1])) * v, 0);
    }
    ctx.globalAlpha = 0.52; ctx.fillStyle = '#00A2F4'; ctx.fill(); ctx.globalAlpha = 0.95; ctx.strokeStyle = '#E8FAFF'; ctx.lineWidth = 2.4; ctx.stroke();
    const M = 8, run = (front - near); ctx.lineCap = 'round';   // foam lines run up the road with the current, each broken in other places
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath(); for (let i = 0; i < M; i++) { const f = ((i / M) + T * 0.42) % 1, x = X(f) + (pass ? 5 : 0); for (let j = 0; j < 4; j++) { const c = rnd(sd + i, j) * 0.2 + j * 0.25 - 0.45, len = (0.07 + 0.09 * rnd(sd + i, j + 5)) * Math.sin(Math.PI * clamp01(f * 1.1)) * (1 - e); if (len < 0.02) continue; for (let m = 0; m <= 4; m++) { const y = c + (m / 4 - 0.5) * 2 * len, q = at3(s, x + 9 * Math.cos((m / 4 - 0.5) * PI) + 3 * Math.sin(T * 5 + j + i), ym + clamp(y, -0.5, 0.5) * 1.84 * hw, 0); if (m) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } } }
      ctx.globalAlpha = pass ? 1 : 0.8; ctx.strokeStyle = pass ? '#FFFFFF' : '#1B62A6'; ctx.lineWidth = pass ? 2 : 3.4; ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 8; i++) { const f = ((i >> 1) / 4 + T * 0.2) % 1, sg = i & 1 ? 1 : -1, q = edge(X(f), sg), r = Math.min(16, 5.4 * q[2]) * Math.sin(PI * clamp01(f * 1.15)) * (1 - e) * kNear(q[2]); if (r > 1.5) puffAt(ctx, 'ice', q[0] + sg * 2, q[1] - r * 0.3, r, T * 9 + i * 3, 0); }
    if (g < 1) { const q = at3(s, front, ym, 0); ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(q[2], q[2]); LENS.k = q[2]; seaWave(ctx, 0, 0, hw * 2 * s.lat, clamp01((1 - g) * 6), T, NO); LENS.k = 1; ctx.restore(); }   // the wave at its head
  };

  // ---- Hades: the gate: the road tears open like a jaw, burns inside, hands reach out of it, souls escape; then it snaps shut
  const gate01 = (s) => { const L = num(s.lifeS, num(s.life, 4)), a = num(s.age, num(s.t, 0) * L); return [clamp01(a / 0.4), clamp01((L - a) / 0.45), a]; };
  /** One hand out of the ground: u 0 to 1: it shoots up, claws the air (the fingers close), and is dragged down. */
  function graveHand(ctx, x, y, k, u, sg, sd) {
    const up = u < 0.22 ? ovr(u / 0.22) : u > 0.74 ? 1 - Math.pow((u - 0.74) / 0.26, 1.6) : 1 + 0.04 * Math.sin(u * 34), H = 34 * k * up, cl = u < 0.22 ? 0 : clamp01((u - 0.3) / 0.16) * (u > 0.5 && u < 0.6 ? 0.4 : 1), wx = x + sg * 5 * k * Math.sin(u * 11 + sd), wy = y - H; if (H < 3 * k) return;
    const arm = () => { ctx.beginPath(); ctx.moveTo(x - 5 * k, y); ctx.quadraticCurveTo(x - 3.4 * k, y - H * 0.5, wx - 3.4 * k, wy + 5 * k); ctx.lineTo(wx + 3.4 * k, wy + 5 * k); ctx.quadraticCurveTo(x + 4 * k, y - H * 0.5, x + 5.4 * k, y); ctx.closePath(); };
    const fing = () => { ctx.beginPath(); for (let i = 0; i < 4; i++) { const a = -PI / 2 + (i - 1.5) * 0.36, l = (i === 1 || i === 2 ? 13 : 11) * k, x0 = wx + (i - 1.5) * 3 * k, y0 = wy - 3 * k, x1 = x0 + Math.cos(a) * l * 0.55, y1 = y0 + Math.sin(a) * l * 0.55, b = a + sg * cl * 2.1; ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x1 + Math.cos(b) * l * 0.55, y1 + Math.sin(b) * l * 0.55); } const a = -PI / 2 - sg * (1.25 - 0.7 * cl); ctx.moveTo(wx - sg * 3 * k, wy + 3 * k); ctx.lineTo(wx - sg * 3 * k + Math.cos(a) * 9 * k, wy + 3 * k + Math.sin(a) * 9 * k); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; arm(); ctx.strokeStyle = INK; ctx.lineWidth = 3.4 * k; ctx.stroke(); fing(); ctx.lineWidth = 6.6 * k; ctx.stroke(); ctx.beginPath(); pE(ctx, wx, wy + 1.4 * k, 5.6 * k, 5 * k, 0); ctx.lineWidth = 3.4 * k; ctx.stroke();
    ctx.fillStyle = '#7C6CB4'; ctx.fill(); arm(); ctx.fill(); fing(); ctx.strokeStyle = '#9C8CD0'; ctx.lineWidth = 3.4 * k; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + 2 * k, y - 2 * k); ctx.quadraticCurveTo(x + 2 * k, y - H * 0.5, wx + 1.6 * k, wy + 5 * k); ctx.strokeStyle = '#53447F'; ctx.lineWidth = 2 * k; ctx.stroke();
  }
  WFX.rift = function (ctx, s, p, sd) {
    const G = gate01(s), g = Math.min(ovr(G[0]), G[1]), T = G[2], R = num(s.r, 140), X = s.ox - (s.scroll ? s.run : 0), Y = s.oy; if (g <= 0) return;
    const L = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + 0.2, r = 0.74 + 0.16 * rnd(sd, i), y = Y + Math.sin(a) * R * r; if (y < 300 || y > 510) continue; L.push([X + Math.cos(a) * R * r * 0.62 * g, y, i]); } L.sort((a, b) => b[0] - a[0]);
    for (const q of L) { const c = at3(s, q[0], q[1], 0), nr = kNear(c[2]), i = q[2], k = Math.min(1.9, c[2]) * 0.62; if (nr < 0.1) continue; ctx.globalAlpha = nr;
      if (i % 3 === 1) { const u = (T * 0.62 + rnd(sd, i + 8)) % 1; if (T > 0.3 || u < 0.3) graveHand(ctx, c[0], c[1] + 2, k * 1.15 * Math.min(1, g * 1.3), u, i & 1 ? 1 : -1, i); }
      else flameAt(ctx, c[0], c[1] + 2, (i & 1 ? 34 : 24) * k * g * (0.85 + 0.3 * Math.sin(T * 5 + i * 2)), rnd(sd, i + 3), T, 'fire', i % 3); }
    for (let i = 0; i < 5; i++) { const u = (T * 0.5 + i / 5) % 1, a = i * 2.4 + u * 3.4, r = R * 0.34 * (1 - u * 0.5), c = at3(s, X + Math.cos(a) * r * 0.5, Y + Math.sin(a) * r, u * 95), k = Math.min(1.8, c[2]) * 0.95 * Math.sin(PI * Math.min(1, u * 1.1 + 0.06)) * Math.min(1, g * 1.4); if (k > 0.1 && T > 0.25) put(ctx, 's_soul', false, cyc(T, 11, 4, i), c[0], c[1], -PI / 2 + 0.7 * Math.cos(a), k); }
    if (G[0] < 1 || G[1] < 1) { const v = G[0] < 1 ? G[0] : 1 - G[1]; for (let i = 0; i < 7; i++) { const c = at3(s, X + (i % 3 - 1) * 14, Y + (i / 6 * 2 - 1) * R * 0.8, 10 * v), nr = kNear(c[2]); puffLive(ctx, c[0], c[1], Math.min(30, 15 * c[2]) * nr, i, 0.1 + 0.88 * v, G[0] < 1 ? 'dust' : 'soot', pxNow()); } }
    ctx.globalAlpha = 1;
  };
  FX.rift = FX.gates_of_hades = FX.underworld_rift = (function (old) {
    return function (ctx, x, y, s, p, sd) {
      if (!FLAT) { old(ctx, x, y, s, p, sd); return; }
      const G = gate01(s), g = Math.min(ovr(G[0]), G[1]), R = num(s.r, 140), T = G[2], ga = ctx.globalAlpha; if (g <= 0) return; const n = 15;
      const hole = (kx, ky, tooth, sh) => { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const sd2 = i < n ? 1 : -1, f = (i < n ? i / n : (n * 2 - i) / n) * 2 - 1, w = Math.sqrt(Math.max(0, 1 - f * f)), j = (i & 1 ? 1 : -1) * tooth * w * (0.6 + 0.8 * rnd(sd, i)), q = onRoad(x + sd2 * (R * kx * w + j) + sh, y + f * R * ky); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); };
      ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i < 30; i++) { const a = i / 30 * TAU, r = R * (0.97 + 0.05 * (i & 1 ? 1 : -1) * rnd(sd, i + 60)) * Math.min(1, g * 1.4), q = onRoad(x + Math.cos(a) * r, y + Math.sin(a) * r); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); ctx.globalAlpha = ga * 0.5 * Math.min(1, g * 2); ctx.fillStyle = '#3A2440'; ctx.fill(); ctx.globalAlpha = ga;   // the ground it has burnt: all that hurts
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3 + rnd(sd, i) * 0.4, r1 = R * (0.8 + 0.16 * rnd(sd, i + 4)) * Math.min(1, g * 1.2), b = 5 * g, c = Math.cos(a), w = Math.sin(a), P = (r, o) => onRoad(x + c * r - w * o, y + w * r + c * o); let q = P(R * 0.4 * g, -b); ctx.moveTo(q[0], q[1]); q = P((R * 0.4 + r1) / 2, 6); ctx.lineTo(q[0], q[1]); q = P(r1, 0); ctx.lineTo(q[0], q[1]); q = P((R * 0.4 + r1) / 2, 6 + b * 0.8); ctx.lineTo(q[0], q[1]); q = P(R * 0.4 * g, b); ctx.lineTo(q[0], q[1]); ctx.closePath(); } ctx.fillStyle = '#FF8A3D'; ctx.fill();
      const pulse = 0.03 * Math.sin(T * 7); hole(0.66 * g, 0.86, 9, 0); ctx.fillStyle = '#FFB347'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); hole((0.58 + pulse) * g, 0.8, 8, 3); ctx.fillStyle = '#D6452A'; ctx.fill(); hole((0.48 - pulse) * g, 0.74, 7, 7); ctx.fillStyle = '#5A1F4A'; ctx.fill(); hole(0.36 * g, 0.64, 6, 11); ctx.fillStyle = '#160F1E'; ctx.fill();
    };
  })(FX.rift);
  /** Earth-Shaker: under the blocks the ground gapes in seven slits that open behind the ring and close again. */
  FX.quake_ring = (function (old) {
    return function (ctx, x, y, s, p, sd) {
      if (!FLAT) { old(ctx, x, y, s, p, sd); return; }
      const R = num(s.r, 360), sp = num(s.sp, 720), t = p * num(s.life, 0.95), ga = ctx.globalAlpha; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i < 9; i++) for (let j = 0; j < 3; j++) { const r0 = R * (0.12 + 0.29 * j), r1 = r0 + R * 0.25, u = (t - r0 / sp) / 0.42; if (u <= 0 || u >= 1) continue; const a = -1.25 + i * 0.31 + (rnd(sd, i * 3 + j) - 0.5) * 0.16, b = 7 * Math.sin(u * PI), P = (r, o) => { const X = Math.cos(a) * r - Math.sin(a) * o, Y = Math.sin(a) * r + Math.cos(a) * o; return onRoad(x + X, LENS.y1 > LENS.y0 ? clamp(y + Y, LENS.y0, LENS.y1) : y + Y); }; [[r0, 0], [lerp(r0, r1, 0.3), 6 - b], [lerp(r0, r1, 0.65), -7 - b * 0.7], [r1, 0], [lerp(r0, r1, 0.65), -7 + b * 0.7], [lerp(r0, r1, 0.3), 6 + b]].forEach((v, m) => { const q = P(v[0], v[1]); if (m) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.closePath(); }
      ctx.strokeStyle = '#8A5A34'; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#2A1810'; ctx.fill(); ctx.globalAlpha = ga;
    };
  })(FX.quake_ring);

  // ---- Ariadne: the gate: blocks of stone jump up out of the road one after another, a red thread runs along the wall, and at the end they fall in the same way
  {
    const old = PJ.labyrinth_gate, N = 5;
    const wall = (ctx, a, b, at, bt, u, age, left, T, wn) => {
      const P = (f, h) => { const x0 = lerp(a[0], b[0], f), y0 = lerp(a[1], b[1], f), x1 = lerp(at[0], bt[0], f), y1 = lerp(at[1], bt[1], f); return [lerp(x0, x1, h), lerp(y0, y1, h)]; }, top = [];
      const quad = (f0, f1, h0, h1) => { const q = [P(f0, h0), P(f1, h0), P(f1, h1), P(f0, h1)]; ctx.moveTo(q[0][0], q[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(q[i][0], q[i][1]); ctx.closePath(); };
      for (let i = 0; i < N; i++) { const d = 0.05 * ((i * 3 + wn) % N), g = ovr((age - d) / 0.22), e = clamp01((0.5 - left - d) / 0.24); top.push(Math.max(0, g) * (1 - e * e)); }
      const cr = (i) => (i & 1 ? 0.18 : 0);   // every second block stands higher: battlements
      ctx.lineJoin = 'round'; ctx.beginPath(); for (let i = 0; i < N; i++) if (top[i] > 0.03) quad(i / N, (i + 1) / N, 0, top[i] * (0.88 + cr(i))); ctx.strokeStyle = INK; ctx.lineWidth = 4 * u; ctx.stroke(); ctx.fillStyle = '#D9A441'; ctx.fill(); ctx.lineWidth = 1.5 * u; ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < N; i++) if (top[i] > 0.03) quad((i + 0.03) / N, (i + 0.97) / N, 0, top[i] * 0.24); ctx.fillStyle = '#A06A1C'; ctx.fill();
      ctx.beginPath(); for (let i = 0; i < N; i++) if (top[i] > 0.03) quad((i + 0.06) / N, (i + 0.94) / N, top[i] * (0.74 + cr(i)), top[i] * (0.86 + cr(i))); ctx.fillStyle = '#FFE08A'; ctx.fill();
      const run = (T * 0.55 + wn * 0.4) % 1.5; for (let pass = 0; pass < 2; pass++) {   // the thread: a key pattern, and a glint that runs along it
        ctx.beginPath(); for (let i = 0; i < N; i++) { if (top[i] < 0.5 || (pass && Math.abs((i + 0.5) / N - run) > 0.16)) continue; const f = (i + 0.14) / N, d = 0.72 / N, h = top[i]; [[f, 0.3], [f, 0.66], [f + d, 0.66], [f + d, 0.4], [f + d * 0.5, 0.4]].forEach((q, j) => { const r = P(q[0], q[1] * h); if (j) ctx.lineTo(r[0], r[1]); else ctx.moveTo(r[0], r[1]); }); }
        ctx.strokeStyle = pass ? '#FFB0A0' : '#D3242E'; ctx.lineWidth = (pass ? 1.3 : 2.7) * u; ctx.stroke(); }
      for (let i = 0; i < N; i++) { const d = 0.05 * ((i * 3 + wn) % N), v = age < 0.7 ? (age - d) / 0.45 : left < 0.5 ? (0.5 - left - d) / 0.4 : -1; if (v > 0 && v < 1) { const q = P((i + 0.5) / N, 0); puffLive(ctx, q[0], q[1], 13 * u * (1 + 0.5 * (i & 1)), i + wn, 0.1 + 0.88 * v, 'dust', pxNow()); } }
    };
    PJ.labyrinth_gate = function (ctx, x, y, ang, s, sub, H) {
      const L = s.lp; if (H || !Array.isArray(L) || L.length < 4) { old(ctx, x, y, ang, s, sub, H); return; }
      const u = num(s.u1, 1), age = num(s.age, 1), left = num(s.dur, num(s.maxLife, 4)) - age, T = tOf(s);
      if (L.length >= 8) { wall(ctx, L[1], L[2], L[5], L[6], u, age, left, T, 0); wall(ctx, L[0], L[1], L[4], L[5], u, age, left, T, 1); wall(ctx, L[3], L[2], L[7], L[6], u, age, left, T, 2); }
      else wall(ctx, L[0], L[1], L[2], L[3], u, age, left, T, 3);
    };
  }

  // ---- the blows of the other ultimates. 'ab_' + ability: s.age since the cast, s.left the time it still runs (below 0: over since), s.front: the part before the hero
  const foot = (s, h) => at3(s, s.hx, s.hy, (h || 0) + num(s.hz, 0)), bell = (u) => Math.sin(PI * clamp01(u)), GOLDC = ['#F0B53A', '#FFE9A0', '#B8741A'];
  const three = (ctx, path, w, C) => { ctx.beginPath(); path(0); ctx.strokeStyle = INK; ctx.lineWidth = w; ctx.stroke(); ctx.fillStyle = C[0]; ctx.fill(); ctx.beginPath(); path(1); ctx.fillStyle = C[1]; ctx.fill(); };   // ink, body, light: two paths for any number of pieces
  /** A crest that stands on the road and runs up it: a front of n pieces at distance r from where it began, each with its own height and its own end. look: 'mane' (tufts that curl
   * forward), 'spear' (leaf blades on a shaft), 'blade' (short broad blades), 'wave' (rolling humps). u: 0 it comes out of the ground, 1 every piece has gone, one before the other. */
  function crest(ctx, s, r, h, n, C, look, u, sd) {
    if (u <= 0 || u >= 1) return; const L = [], w0 = 210 / n;
    for (let i = 0; i < n; i++) {
      const y = 300 + (i + 0.5) * w0, dy = y - s.y0, d2 = r * r - dy * dy; if (d2 < 0) continue; const v = clamp01(1.5 - u * 1.1 - 0.42 * rnd(sd, i)), q = at3(s, s.x0 + Math.sqrt(d2), y, 0), nr = kNear(q[2]), g = Math.min(1, u * 9) * Math.min(1, v * 2) * nr; if (g < 0.06) continue;
      L.push([q[0], q[1], w0 * q[2] * s.lat * 0.56 * (0.5 + 0.5 * g), h * q[2] * (0.7 + 0.6 * rnd(sd, i + 9)) * g, (i & 1 ? 1 : -1) * (0.2 + 0.3 * Math.sin(u * 14 + i * 2))]);
    }
    if (!L.length) return;
    three(ctx, (m) => { for (const c of L) {
      const x = c[0], y = c[1], w = m ? c[2] * 0.42 : c[2], H = m ? c[3] * 0.66 : c[3], b = m ? y - c[3] * 0.08 : y, t = x + c[4] * w;
      if (look === 'spear') { if (!m) { ctx.moveTo(x - w * 0.16, b); ctx.lineTo(x - w * 0.16, b - H * 0.5); ctx.lineTo(x + w * 0.16, b - H * 0.5); ctx.lineTo(x + w * 0.16, b); ctx.closePath(); } const o = m ? H * 0.5 : H * 0.42; ctx.moveTo(x, b - o); ctx.lineTo(x - w * (m ? 0.5 : 0.62), b - o - (H - o) * 0.36); ctx.lineTo(x, b - (m ? H * 1.25 : H)); if (!m) ctx.lineTo(x + w * 0.62, b - o - (H - o) * 0.36); ctx.closePath(); }
      else if (look === 'blade') { ctx.moveTo(x - w * 0.8, b); ctx.lineTo(x - w * 0.5, b - H * 0.7); ctx.lineTo(t, b - H); ctx.lineTo(x + w * 0.7, b - H * 0.5); ctx.lineTo(x + w * 0.8, b); ctx.closePath(); }
      else if (look === 'wave') { ctx.moveTo(x - w * 1.05, b); ctx.bezierCurveTo(x - w * 0.5, b, x - w * 0.6, b - H, t, b - H); ctx.bezierCurveTo(x + w * 0.5, b - H, x + w * 0.5, b, x + w * 1.05, b); ctx.closePath(); }
      else { ctx.moveTo(x - w * 0.9, b); ctx.quadraticCurveTo(x - w * 0.9, b - H * 0.6, t, b - H); ctx.quadraticCurveTo(x - w * 0.1, b - H * 0.62, x + w * 0.15, b - H * 0.5); ctx.quadraticCurveTo(x + w * 0.5, b - H * 0.62, x + w * 0.55 + c[4] * w * 0.5, b - H * 0.72); ctx.quadraticCurveTo(x + w * 0.95, b - H * 0.3, x + w * 0.9, b); ctx.closePath(); }
    } }, clamp(2.2 * L[0][3] / Math.max(1, h), 1.8, 4) * 1.4, C);
  }
  /** One long wave across the whole road at distance r: its crest rises and falls along its length as it rolls, and it breaks up piece by piece at the end. C: [body, lit edge]. */
  function rollWave(ctx, s, r, h, C, u, sd) {
    if (u <= 0 || u >= 1) return; const n = LENS.low ? 11 : 18, T = s.age, A = [], B = []; let lw = 0;
    for (let i = 0; i <= n; i++) {
      const f = i / n, y = 300 + 210 * f, dy = y - s.y0, d2 = r * r - dy * dy; if (d2 < 0) continue; const q = at3(s, s.x0 + Math.sqrt(d2) + 7 * Math.sin(f * 13 + T * 5), y, 0), v = clamp01(1.5 - u * 1.1 - 0.42 * rnd(sd, Math.round(f * 7))), g = Math.min(1, u * 8) * Math.min(1, v * 2) * kNear(q[2]) * Math.sqrt(Math.sin(PI * (0.02 + 0.96 * f)));
      const H = h * q[2] * g * Math.max(0.12, 0.66 + 0.34 * Math.sin(f * 21 + T * 11) + 0.24 * Math.sin(f * 43 - T * 8)); lw = Math.max(lw, q[2]); A.push([q[0] + H * 0.25 * Math.sin(f * 21 + T * 11 + 1), q[1] - H]); B.push([q[0], q[1] + 4 * q[2] * g, H]);
    }
    const m = A.length; if (m < 4) return; const run = (P, k0, dir) => { for (let j = 1; j < m - 1; j++) { const a = P[k0 + dir * j], b = P[k0 + dir * (j + 1)]; ctx.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); } ctx.lineTo(P[k0 + dir * (m - 1)][0], P[k0 + dir * (m - 1)][1]); };
    const body = (E) => { ctx.beginPath(); ctx.moveTo(A[0][0], A[0][1]); run(A, 0, 1); ctx.lineTo(E[m - 1][0], E[m - 1][1]); run(E, m - 1, -1); ctx.closePath(); };
    body(B); inked(ctx, C[0], clamp(2.2 * lw, 2, 4)); body(A.map((a, i) => [lerp(a[0], B[i][0], 0.34), a[1] + B[i][2] * (0.26 + 0.16 * Math.sin(i * 1.9 - T * 9))])); ctx.fillStyle = C[1]; ctx.fill();
    ctx.beginPath(); for (let i = 1; i < m - 1; i += 2) { const w = (T * 1.8 + rnd(sd, i)) % 1, R = B[i][2] * 0.2 * Math.sin(PI * w) + 0.01; if (R > 0.8) pE(ctx, A[i][0], A[i][1] - B[i][2] * 0.7 * w, R, R, 0); } inked(ctx, C[1], 1.8);
  }
  const dustRow = (ctx, s, r, n, col, u, sd, size) => { if (u <= 0 || u >= 1) return; for (let i = 0; i < n; i++) { const y = 306 + (i + 0.5) / n * 198, dy = y - s.y0, d2 = r * r - dy * dy; if (d2 < 0) continue; const q = at3(s, s.x0 + Math.sqrt(d2), y, 0), nr = kNear(q[2]); puffLive(ctx, q[0], q[1], Math.min(26, size * (0.6 + 0.8 * rnd(sd, i)) * q[2]) * nr, i + sd, clamp01(u + 0.12 * rnd(sd, i + 4)), col, pxNow()); } };

  /** Alkaios: the lion of Nemea roars out of the hide: its head rises over him, the jaw drops, gold waves run up the road, and it blows away in tufts of its own mane. */
  WFX.ab_nemean_roar = function (ctx, s) {
    const t = s.age * 0.84, f = foot(s), x = f[0], y = f[1] - 196, up = ovr(t / 0.16), gone = clamp01((t - 0.72) / 0.4), op = clamp01((t - 0.12) / 0.09) * (1 - 0.7 * clamp01((t - 0.62) / 0.12)), jit = s.reduced ? 0 : op * Math.sin(t * 70) * 1.5; if (t > 1.2) return;
    for (let j = 0; j < 3; j++) { const u = (t - 0.12 - 0.12 * j) / 0.6; crest(ctx, s, 60 + 290 * eOut(clamp01(u)), 34 - 6 * j, 9, GOLDC, 'mane', u, j * 11 + 3); } dustRow(ctx, s, 60 + 290 * eOut(clamp01((t - 0.12) / 0.6)), 6, 'dust', (t - 0.12) / 0.8, 5, 9);
    for (let i = 0; i < 15; i++) { const a = i / 15 * TAU + 0.1 * Math.sin(t * 9 + i), h = (45 + 12 * (i & 1) + 15 * op) * up * (1 - 0.75 * gone), r = 27 * up + gone * (60 + 26 * rnd(3, i)); if (h > 3) flameAt(ctx, x + Math.cos(a) * r + jit, y + Math.sin(a) * r - gone * 24, h, i * 0.37, t, 'gold', i % 3, 1.25, a + PI / 2 + gone * (i & 1 ? 1 : -1)); }
    if (gone > 0.55) return; const S = up * 1.62 * (1 - gone * 0.8);
    ctx.save(); ctx.translate(x + jit, y); ctx.scale(S, S * (1 + 0.05 * op)); const P = (a, c, w) => { ctx.beginPath(); softP(a)(ctx); if (w) inked(ctx, c, w); else { ctx.fillStyle = c; ctx.fill(); } }, T = (a, c) => { ctx.beginPath(); for (let i = 0; i < a.length; i += 6) { ctx.moveTo(a[i], a[i + 1]); ctx.lineTo(a[i + 2], a[i + 3]); ctx.lineTo(a[i + 4], a[i + 5]); ctx.closePath(); } ctx.fillStyle = c; ctx.fill(); }, o = op * 17;
    ctx.beginPath(); pE(ctx, -20, -20, 8, 8, 0); pE(ctx, 20, -20, 8, 8, 0); inked(ctx, '#C98A28', 4.4); P([-13, 6, 13, 6, 15, 12 + o, 7, 22 + o, -7, 22 + o, -15, 12 + o], '#D9932A', 5); if (op > 0.15) { P([-11, 7, 11, 7, 11, 11 + o, 4, 18 + o, -4, 18 + o, -11, 11 + o], '#4A0F1C'); P([-6, 14 + o, 0, 11 + o, 6, 14 + o, 3, 18 + o, -3, 18 + o], '#E0705A'); }
    P([-25, -14, -12, -28, 12, -28, 25, -14, 24, 3, 13, 9, -13, 9, -24, 3], '#F0B53A', 5); P([-9, -24, 9, -24, 5, -4, -5, -4], '#FFDB7A'); P([-15, 4, -6, -4, 6, -4, 15, 4, 11, 13, 0, 9, -11, 13], '#FFEDC0', 3.4); ctx.beginPath(); ctx.moveTo(-6, -4); ctx.lineTo(6, -4); ctx.lineTo(0, 3); ctx.closePath(); inked(ctx, '#5A2A1A', 2);
    if (op > 0.15) T([-11, 10, -6, 10, -8.5, 19, 6, 10, 11, 10, 8.5, 19, -9, 13 + o, -5, 14 + o, -7, 7 + o, 5, 14 + o, 9, 13 + o, 7, 7 + o], '#FFFFFF'); T([-20, -13, -7, -7, -18, -5, 20, -13, 7, -7, 18, -5], '#FFFFFF'); ctx.beginPath(); ctx.moveTo(-22, -16); ctx.lineTo(-6, -8); ctx.moveTo(22, -16); ctx.lineTo(6, -8); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); pE(ctx, -12, -8, 2, 2.4, 0); pE(ctx, 12, -8, 2, 2.4, 0); ctx.fillStyle = INK; ctx.fill(); ctx.restore();
  };

  /** Deianira: a poisoned robe falls on every foe, clings to it, drips and smokes, and comes apart in rags at the end. */
  WFX.nessus_mark = function (ctx, s, p, sd) {
    const k = s.sk, w = Math.min(32, num(s.r, 26) * k * 0.82), fall = clamp01(s.age / 0.34), rag = clamp01(1 - s.left / 0.45), x = s.sx, T = s.age + sd % 7, y = s.sy - w * 0.95 - (1 - fall) * (1 - fall) * 110; if (w < 3 || rag >= 1) return; const lw = clamp(w * 0.11, 1.6, 3);
    const cloth = (x0, y0, W, H, ph, m) => { const a = [], n = 5, fl = 0.1 + 0.5 * (1 - fall) + 0.5 * rag; a.push(x0 - W * 0.5, y0, x0, y0 - H * 0.12, x0 + W * 0.5, y0); for (let i = 0; i <= n; i++) { const f = 1 - i / n * 2; a.push(x0 + f * W * (1 + fl * 0.3 * Math.sin(T * 7 + i * 1.7 + ph)), y0 + H * (0.92 + (i & 1 ? 0.16 : 0) + fl * 0.24 * Math.sin(T * 9 + i * 2.3 + ph))); } if (m) return a; ctx.beginPath(); softP(a)(ctx); };
    if (rag < 0.02) { cloth(x, y, w, w * 1.5, 0); inked(ctx, '#6A3AA8', lw); ctx.beginPath(); for (let i = -1; i < 2; i++) { ctx.moveTo(x + i * w * 0.3, y + w * 0.2); ctx.quadraticCurveTo(x + i * w * 0.42 + 2 * Math.sin(T * 6 + i), y + w * 0.7, x + i * w * 0.56, y + w * 1.3); } ctx.strokeStyle = '#43206F'; ctx.lineWidth = lw * 0.9; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - w * 0.5, y + w * 0.1); ctx.quadraticCurveTo(x, y + w * 0.34, x + w * 0.5, y + w * 0.1); ctx.strokeStyle = '#E8C04A'; ctx.lineWidth = lw * 1.1; ctx.stroke(); }
    else for (let i = 0; i < 3; i++) { const W = w * (0.5 - 0.1 * i) * (1 - rag * 0.6); if (W < 1.5) continue; ctx.save(); ctx.translate(x + (i - 1) * w * (0.4 + rag), y + w * 0.6 + rag * rag * w); ctx.rotate((i - 1) * rag * 1.6 + 0.3 * Math.sin(T * 8 + i)); cloth(0, -W, W, W * 1.7, i * 2); inked(ctx, i & 1 ? '#7C4ABC' : '#5A2E94', lw); ctx.restore(); }
    if (fall >= 1) { ctx.beginPath(); for (let i = 0; i < 3; i++) { const u = (T * 1.1 + i / 3) % 1; dropP(ctx, x + (i - 1) * w * 0.62, y + w * 1.4 + u * u * w * 0.8, w * 0.13 * (1 - 0.5 * u), PI / 2); } inked(ctx, '#7CFF6B', lw * 0.8); const u = (T * 0.8) % 1; puffLive(ctx, x + w * 0.5 * Math.sin(sd), y - w * 0.4 * u, w * 0.4, sd % 9, u, 'venom', pxNow()); }
  };

  /** Deianira, the cast itself: the robe of Nessus flies out over the road, its sleeves beating, venom dripping from the hem, two waves of poison roll up the road under it; it drops on the
   * pack, tears, and the rags whirl off and are eaten away. */
  WFX.ab_poisoned_gift = function (ctx, s) {
    const t = s.age, FLY = 1.15, V = ['#5DB83A', '#C9F58C']; if (t > 2.5) return;
    for (let j = 0; j < 2; j++) { const u = (t - 0.12 - 0.55 * j) / 1.25; if (u > 0 && u < 1) { rollWave(ctx, s, 60 + 560 * u, 21 - 4 * j, V, u, 5 + j * 9); dustRow(ctx, s, 34 + 560 * u, 5, 'venom', u, 3 + j, 9); } }
    const at = (a, side) => { const v = clamp01(a / FLY), f = 1 - Math.pow(1 - v, 1.7); return at3(s, s.x0 + 26 + 300 * f, lerp(s.y0, 405, f) + (side || 0), 46 + 84 * Math.sin(PI * (0.1 + 0.8 * v)) - 60 * Math.pow(v, 6)); };
    ctx.beginPath(); let any = 0; for (let i = 0; i < 9; i++) { const a = 0.16 + 0.11 * i, v = (t - a) / 0.42; if (v <= 0 || v >= 1.25) continue; const q = at(a, (rnd(4, i) - 0.5) * 60), g = at3(s, s.x0 + 26 + 300 * (1 - Math.pow(1 - clamp01(a / FLY), 1.7)), 405 + (rnd(4, i) - 0.5) * 60, 0), k = Math.min(2, q[2]); any = 1; if (v < 1) dropP(ctx, q[0], lerp(q[1] + 30 * k, g[1], v * v), 5.2 * k, PI / 2); else for (let j = -1; j < 2; j++) dropP(ctx, g[0] + j * 26 * k * (v - 1) * 2, g[1] - 20 * k * bell((v - 1) * 4) - 1, 2.6 * k, -PI / 2 + j * 0.7); }
    if (any) inked(ctx, '#7CFF6B', 2.4);
    if (t < FLY + 0.08) {   // the robe on the wing
      const q = at(t), k = Math.min(2.2, q[2]) * ovr(t / 0.2) * 1.28, b = Math.sin(t * 13), b1 = Math.sin(t * 13 - 0.9), dn = clamp01((t - 0.95) / 0.2); ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(0.15 * Math.sin(t * 6.5)); ctx.scale(k * (1 + 0.35 * dn), k * (1 - 0.3 * dn));
      for (const d of [-1, 1]) { ctx.beginPath(); softP([d * 11, -31, d * 30, -30 - 9 * b, d * 50, -27 - 22 * b1, d * 60, -12 - 26 * b1, d * 44, -5 - 17 * b1, d * 27, -9 - 6 * b, d * 12, -8])(ctx); inked(ctx, d < 0 ? '#5A2E94' : '#7C4ABC', 2.6 / Math.max(0.7, k) * 1.2); ctx.beginPath(); ctx.moveTo(d * 48, -24 - 21 * b1); ctx.quadraticCurveTo(d * 53, -14 - 22 * b1, d * 45, -8 - 18 * b1); ctx.strokeStyle = '#E8C04A'; ctx.lineWidth = 2.4; ctx.stroke(); }
      const H = [-15, -32, 0, -27, 15, -32]; for (let i = 0; i <= 8; i++) { const f = 1 - i / 4; H.push(f * (27 + 5 * Math.sin(t * 10 + i * 0.8)), 40 + (i & 1 ? 9 : -2) + 6 * Math.sin(t * 12 + i * 1.5)); } ctx.beginPath(); softP(H)(ctx); inked(ctx, '#6A3AA8', 2.6 / Math.max(0.7, k) * 1.2);
      ctx.beginPath(); for (let i = -1; i < 2; i++) { ctx.moveTo(i * 6, -18); ctx.quadraticCurveTo(i * 11 + 4 * Math.sin(t * 10 + i), 10, i * 17 + 4 * Math.sin(t * 12 + i * 2), 36); } ctx.strokeStyle = '#43206F'; ctx.lineWidth = 2.4; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-13, -29); ctx.quadraticCurveTo(0, -17, 13, -29); ctx.strokeStyle = '#E8C04A'; ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < 4; i++) { const w = 4.4 + 1.6 * Math.sin(t * 9 + i * 2); pE(ctx, [-12, 8, -3, 16][i], [2, 10, 24, 28][i], w, w * 0.8, i); } ctx.fillStyle = '#7CFF6B'; ctx.fill(); ctx.restore();
    }
    const o = t - FLY; if (o > 0) {   // it is down: a gulp of poison, and nine rags
      for (let i = 0; i < 6; i++) { const u = o / 0.75 - 0.05 * i; if (u > 0 && u < 1) { const q = at3(s, s.x0 + 326 + 30 * (i & 1), 405 + (i - 2.5) * 34 * (0.5 + 0.7 * eOut(u)), 6 + 34 * u * rnd(8, i)); puffLive(ctx, q[0], q[1], 17 * q[2], i, u, 'venom', pxNow()); } }
      for (let i = 0; i < (LENS.low ? 6 : 9); i++) { const u = (o - 0.018 * i) / (0.95 + 0.35 * rnd(6, i)); if (u <= 0 || u >= 1) continue; const q = at3(s, s.x0 + 326 - 150 * u * rnd(6, i + 11), 405 + (i - 4) * (9 + 26 * eOut(u)), 40 + 120 * u * (1.35 - u) * (0.5 + rnd(6, i + 22)) + 5 * Math.sin(u * 17 + i)), nr = kNear(q[2]), w = (11 + 6 * rnd(6, i + 33)) * Math.min(2, q[2]) * (1 - Math.pow(u, 3)) * nr; if (w < 1.5) continue; const T = t * 11 + i * 2, m = [];
        m.push(-w, -w * 0.5, 0, -w * (0.62 + 0.2 * Math.sin(T)), w, -w * 0.5); for (let j = 0; j < 5; j++) { const f = 1 - j / 2; m.push(f * w * (1.15 - 0.5 * u), w * (0.75 + (j & 1 ? 0.7 : 0) * (1 - 0.6 * u) + 0.24 * Math.sin(T + j * 1.6))); }
        ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(i + u * (i & 1 ? 5 : -5) + 0.5 * Math.sin(T * 0.6)); ctx.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(u * 9 + i))); ctx.beginPath(); softP(m)(ctx); inked(ctx, ['#6A3AA8', '#7C4ABC', '#5A2E94'][i % 3], 2.6); ctx.beginPath(); pE(ctx, w * 0.2, w * 0.1, w * 0.3 * (1 + u), w * 0.24 * (1 + u), 0); ctx.fillStyle = '#7CFF6B'; ctx.fill(); ctx.restore(); }
    }
  };

  /** Atalanta: the wind of her leap: ribbons that follow her path and catch up with her, leaves whirled off it; it stays wound round her for as long as she shoots twice as fast, and then it
   * is let go: it unwinds and flies off up the road with the leaves. */
  const leafP = (ctx, x, y, r, a, fl) => { if (r < 0.8) return; const c = Math.cos(a), d = Math.sin(a), sq = 0.25 + 0.75 * Math.abs(fl); ctx.moveTo(x - c * r * 1.4, y - d * r * 1.4); ctx.quadraticCurveTo(x - d * r * sq, y + c * r * sq, x + c * r * 1.4, y + d * r * 1.4); ctx.quadraticCurveTo(x + d * r * sq, y - c * r * sq, x - c * r * 1.4, y - d * r * 1.4); ctx.closePath(); };
  WFX.ab_swift_foot = function (ctx, s) {
    const t = s.age * 0.64, h = foot(s), x0 = s.x0 - 40, n = 11;
    { const T = s.age, on = clamp01((T - 0.35) / 0.4), off = s.left < 0 ? clamp01(-s.left / 0.58) : 0, k = Math.min(2, h[2]), N = 13; if (on > 0 && off < 1) {
      for (let i = 0; i < 2; i++) for (let half = 0; half < 3; half++) {   // two ribbons wound round her; the far half of a turn is drawn behind her, the near half before her
        const Q = [], a0 = T * 9 + i * PI + half * 2.1; for (let j = 0; j < N; j++) { const f = j / (N - 1), a = a0 - f * 2.1, near = Math.sin(a) > 0; if (near !== !!s.front) { if (Q.length > 2) break; Q.length = 0; continue; } const H = 8 + 62 * ((half + f) / 3) + 26 * i, r = (25 + 5 * Math.sin(a * 2 + T * 5)) * on * (1 + 0.5 * off); const g = off * (0.6 + 0.4 * f); Q.push(off ? (() => { const q = at3(s, s.hx + 430 * g * g + 6, s.hy + Math.cos(a) * r, H * (1 - 0.3 * g)); return [q[0], q[1] - Math.sin(a) * -r * 0.3 * q[2]]; })() : [h[0] + Math.cos(a) * r * k, h[1] - H * k + Math.sin(a) * r * 0.3 * k]); }
        if (Q.length > 2) windStreak(ctx, Q, (i ? 5.4 : 7.4) * k * 0.62 * on * (1 - 0.7 * off), i ? '#F4FFE0' : '#9BE06A');
      }
      three(ctx, (m) => { for (let i = 0; i < (LENS.low ? 5 : 8); i++) { const a = T * (6.5 + i % 3) + i * 2.4; if ((Math.sin(a) > 0) !== !!s.front) continue; const g = clamp01(off * 1.25 - 0.03 * i), r0 = (30 + 9 * (i % 3)) * on, H = 14 + 9 * i + 6 * Math.sin(T * 5 + i), q = g > 0 ? at3(s, s.hx + 480 * g * g, s.hy + Math.cos(a) * r0 * (1 + g), H + 30 * bell(g)) : [h[0] + Math.cos(a) * r0 * k, h[1] - H * k + Math.sin(a) * r0 * 0.3 * k, k]; leafP(ctx, q[0], q[1], 7.4 * Math.min(2, q[2]) * (1 - g * 0.4) * (m ? 0.5 : 1), a * 1.3 + i, Math.cos(T * 13 + i)); } }, 2.6, ['#5E9A3C', '#B8E07A']);
    } }
    if (t > 0.95 || s.front) return;
    for (let i = 0; i < 5; i++) { const a = clamp01(t * 1.7 - 0.12 * i - 0.2), b = Math.min(1, t * 5), pts = []; if (b - a < 0.03) continue; for (let j = 0; j < n; j++) { const f = lerp(b, a, j / (n - 1)); pts.push(at3(s, lerp(x0, s.hx, f), lerp(s.y0, s.hy, f) + 5 * Math.sin(f * 8 + i), 10 + 17 * i + 9 * Math.sin(f * 7 + i * 1.3 + t * 9))); } windStreak(ctx, pts, (i & 1 ? 8 : 12) * h[2] * 0.62, i & 1 ? '#F4FFE0' : '#9BE06A'); }
    three(ctx, (m) => { for (let i = 0; i < 9; i++) { const u = clamp01(t * 1.15 - 0.03 * i), f = rnd(5, i), q = at3(s, lerp(x0, s.hx, f), lerp(s.y0, s.hy, f) + 34 * (rnd(5, i + 20) - 0.5) * (1 + 2 * u), 12 + 60 * rnd(5, i + 40) * (0.4 + u) - 40 * u * u), r = 10 * (1 - u) * (m ? 0.5 : 1), a = u * 9 + i, sq = 0.25 + 0.75 * Math.abs(Math.cos(u * 14 + i)); if (u <= 0 || r < 0.8) continue; const c = Math.cos(a), d = Math.sin(a); ctx.moveTo(q[0] - c * r * 1.4, q[1] - d * r * 1.4); ctx.quadraticCurveTo(q[0] - d * r * sq, q[1] + c * r * sq, q[0] + c * r * 1.4, q[1] + d * r * 1.4); ctx.quadraticCurveTo(q[0] + d * r * sq, q[1] - c * r * sq, q[0] - c * r * 1.4, q[1] - d * r * 1.4); ctx.closePath(); } }, 3, ['#5E9A3C', '#B8E07A']);
    for (let i = 0; i < 4; i++) { const u = clamp01(t * 1.5 - 0.08 * i), q = at3(s, lerp(x0, s.hx, i / 4), lerp(s.y0, s.hy, i / 4), 0); if (u > 0 && u < 1) puffLive(ctx, q[0], q[1], 10 * q[2], i, u, 'dust', pxNow()); }
  };

  /** Medea: a serpent of living gold fire: its body follows its head round the circle, the crest burns, the tongue darts; at the end it burns down from the tail. */
  WFX.helios_serpents = function (ctx, s, p, sd) {
    const x = s.ox, y = s.oy, a0 = Math.atan2((y - s.hy) / 80, (x - s.hx) / 120), T = s.now, n = 19, grow = clamp01(s.age / 0.35), die = clamp01((num(s.t01, 0) - 0.93) / 0.07), L = 1.75 * eOut(grow) * (1 - 0.8 * die), Q = [], h0 = num(s.alt, 24);
    for (let j = 0; j < n; j++) { const f = j / (n - 1), a = a0 - f * L, w = 1 + 0.09 * Math.sin(f * 10 - T * 9); Q.push(at3(s, s.hx + 120 * Math.cos(a) * w, s.hy + 80 * Math.sin(a) * w, 26 + 8 * Math.sin(f * 8 - T * 8))); }
    const k = Math.min(2.6, Q[0][2]), nr = kNear(Q[0][2]); if (nr < 0.1) return; ctx.globalAlpha = nr;
    for (let j = 1; j < n - 1; j++) { const q = Q[j], kk = Math.min(2.4, q[2]); flameAt(ctx, q[0], q[1] - 2 * kk, (15 - 0.55 * j) * kk * (1 + 0.6 * die), j * 0.31 + sd, T, 'gold', j % 3, 1.1); }
    ctx.beginPath(); for (let pass = 0; pass < 3; pass++) { ribPath(ctx, Q, n, (pass === 2 ? 5 : 13) * k, 0.8); if (!pass) { ctx.strokeStyle = INK; ctx.lineWidth = 3.4; ctx.stroke(); } else { ctx.fillStyle = pass === 1 ? '#F09A20' : '#FFE27A'; ctx.fill(); } }
    ctx.beginPath(); for (let j = 1; j < n - 2; j += 2) { const q = Q[j], z = Q[j + 1]; ctx.moveTo(q[0], q[1] - 3 * k); ctx.lineTo(z[0], z[1] + 3 * k); } ctx.strokeStyle = '#B8541A'; ctx.lineWidth = 1.6 * k; ctx.stroke();
    const d = Math.atan2(Q[0][1] - Q[1][1], Q[0][0] - Q[1][0]), jaw = 0.25 + 0.3 * Math.max(0, Math.sin(T * 7 + sd)); ctx.translate(Q[0][0], Q[0][1]); ctx.rotate(d); if (Math.cos(d) < 0) ctx.scale(1, -1); ctx.scale(k * 1.12, k * 1.12);
    if (Math.sin(T * 9 + sd) > 0) { ctx.beginPath(); ctx.moveTo(14, 1); ctx.lineTo(22, 1); ctx.lineTo(26, -2); ctx.moveTo(22, 1); ctx.lineTo(26, 4); ctx.strokeStyle = '#D3242E'; ctx.lineWidth = 1.8; ctx.stroke(); }
    ctx.save(); ctx.rotate(jaw); ctx.beginPath(); softP([-2, -1, 8, 0, 15, 2, 8, 5, -2, 5])(ctx); inked(ctx, '#D97A18', 2); ctx.restore(); ctx.save(); ctx.rotate(-jaw * 0.7); ctx.beginPath(); softP([-6, -6, 3, -9, 12, -5, 17, -1, 10, 2, -4, 4])(ctx); inked(ctx, '#F6AE30', 2.2); ctx.beginPath(); softP([0, -7, 8, -5, 6, -3, 0, -4])(ctx); ctx.fillStyle = '#FFE27A'; ctx.fill(); ctx.beginPath(); pE(ctx, 5, -3.4, 2.2, 1.9, 0); ctx.fillStyle = '#FFFFFF'; ctx.fill(); ctx.beginPath(); pE(ctx, 5.6, -3.2, 1, 1.5, 0); ctx.fillStyle = INK; ctx.fill(); ctx.restore();
  };

  /** Circe: her spell winds up the road like a spring, rolls over them in a pink wave, and little pigs' tails curl out of it. */
  WFX.ab_swinefall = function (ctx, s) {
    const t = s.age * 0.9, n = 22; if (t > 1.17) return;
    crest(ctx, s, 60 + 640 * clamp01((t - 0.05) / 0.95), 34, 7, ['#E887B0', '#FFD6E8'], 'wave', (t - 0.05) / 1.05, 2);
    for (let i = 0; i < 2; i++) { const hd = clamp01(t * 1.7), tl = clamp01(t * 1.7 - 0.62), pts = []; if (hd - tl < 0.03) continue; for (let j = 0; j < n; j++) { const f = lerp(hd, tl, j / (n - 1)), a = f * 13 + i * PI, r = 74 * (1 - 0.4 * f) * Math.min(1, f * 7); pts.push(at3(s, s.x0 + 18 + 620 * f * f, lerp(s.y0, 405, f) + Math.cos(a) * r, 58 + Math.sin(a) * 46 * Math.min(1, f * 7))); } windStreak(ctx, pts, 9, ['#FFF1C0', '#FF9CC8', '#5AC8C0'][i]); }
    ctx.beginPath(); const S = []; for (let i = 0; i < 7; i++) { const u = clamp01((t - 0.18 - 0.05 * i) / 0.75); if (u <= 0 || u >= 1) continue; const q = at3(s, s.x0 + 90 + 90 * i, 320 + 170 * rnd(9, i), 14 + 70 * u), r = 7 * Math.min(1.4, q[2]) * bell(u * 0.9 + 0.1); S.push([q[0], q[1], r, u * 5 + i]); for (let j = 0; j <= 12; j++) { const a = j / 12 * TAU * 1.6 + u * 5 + i, rr = r * (0.35 + 0.65 * j / 12), X = q[0] + Math.cos(a) * rr, Y = q[1] + Math.sin(a) * rr * 0.8; if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } }
    ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.strokeStyle = '#FFB0D0'; ctx.lineWidth = 2.6; ctx.stroke(); dustRow(ctx, s, 60 + 760 * clamp01((t - 0.05) / 0.8), 7, 'pink', (t - 0.05) / 1.1, 8, 9);
  };

  /** Penthesilea: the ghosts of her riders gallop up beside her out of the dust, overtake her, and blow away. */
  WFX.ab_amazon_charge = function (ctx, s) {
    const t = s.age; if (t > 1.1) return; const R = [[-62, 0.02, 1], [66, 0.08, 2], [-104, 0.16, 3], [104, 0.2, 4]], L = [];
    for (const q of R) { const u = (t - q[1]) / 0.8; if (u > 0 && u < 1) L.push([s.x0 - 26 + 520 * u * (0.55 + 0.45 * u), clamp(405 + q[0], 302, 508), u, q[2]]); } L.sort((a, b) => b[0] - a[0]);
    for (const q of L) { const c = at3(s, q[0], q[1], 0), nr = kNear(c[2]), k = c[2] * 0.85; if (nr < 0.1) continue; ctx.save(); ctx.globalAlpha = nr * (q[2] > 0.75 ? (1 - q[2]) / 0.25 : 1); spiritBack(ctx, 'rider', c[0], c[1], { seed: q[3] * 77, scale: k, _sd: 200 }, s.now + q[3] * 0.13); ctx.restore(); if (q[2] > 0.62) for (let i = 0; i < 4; i++) puffLive(ctx, c[0] + (i - 1.5) * 13 * k, c[1] - (14 + 14 * i) * k, 15 * k, i, clamp01((q[2] - 0.62) / 0.38), i & 1 ? 'haze' : 'dust', pxNow()); }
  };

  /** Pandora: the lid flies up: a whirl out of the jar, then what was in it: locusts, a frost that runs up the road, a rain of coins, the bird of Hope, or wild spirits. */
  WFX.ab_open_the_lid = function (ctx, s) {
    const t = s.age * (s.ab && s.ab.lastRoll === 'golden_rain' ? 1 : 0.78), kind = s.ab && s.ab.lastRoll, f = foot(s), k = f[2], jx = f[0] + 17 * k, jy = f[1] - 30 * k, col = { plague_storm: 'venom', frost: 'ice', golden_rain: 'gold', hope: 'gold', chaos: 'haze' }[kind] || 'smoke';
    if (t < 0.95) for (let i = 0; i < 8; i++) { const u = (t - 0.05 * i) / 0.55, a = u * 5 + i * 1.3; if (u > 0 && u < 1) puffLive(ctx, jx + Math.cos(a) * (6 + 30 * u), jy - 92 * eOut(u) + Math.sin(a) * 8, 7 + 15 * u, i, u, i % 3 ? col : 'smoke', pxNow()); }
    if (kind === 'plague_storm' && t < 1.7) {
      const B = []; for (let i = 0; i < 26; i++) { const u = (t - 0.018 * i) / 1.1; if (u <= 0 || u >= 1) continue; const q = at3(s, s.x0 + 20 + 760 * u * u, lerp(s.y0 + 14, 300 + 210 * rnd(4, i), Math.min(1, u * 2.4)) + 12 * Math.sin(u * 23 + i), 34 + 70 * bell(u) * (0.4 + rnd(4, i + 50)) + 6 * Math.sin(u * 31 + i * 2)); B.push([q[0], q[1], Math.min(1.7, q[2]) * (1.4 + 0.7 * rnd(4, i + 80)) * Math.min(1, (1 - u) * 5), Math.sin(t * 60 + i * 2)]); }
      ctx.beginPath(); for (const b of B) { const w = b[2] * 6; ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] - w * 1.3, b[1] - w * (0.7 * b[3] + 0.2)); ctx.lineTo(b[0] - w * 0.5, b[1] + w * 0.2); ctx.closePath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(b[0] + w * 1.3, b[1] - w * (0.7 * b[3] + 0.2)); ctx.lineTo(b[0] + w * 0.5, b[1] + w * 0.2); ctx.closePath(); } ctx.strokeStyle = INK; ctx.lineWidth = 1.6; ctx.stroke(); ctx.fillStyle = '#E4F0B0'; ctx.fill();
      three(ctx, (m) => { for (const b of B) pE(ctx, b[0], b[1] - (m ? b[2] : 0), b[2] * (m ? 0.8 : 2), b[2] * (m ? 1.6 : 3.8), 0); }, 2, ['#5E7A2A', '#A8C84A']);
    } else if (kind === 'frost') { for (let j = 0; j < 2; j++) crest(ctx, s, 50 + 800 * clamp01((t - 0.12 * j) / 0.8), 30 - 8 * j, 11, ['#9CDCF4', '#FFFFFF'], 'blade', (t - 0.12 * j) / 0.95, j * 5 + 1); dustRow(ctx, s, 50 + 800 * clamp01(t / 0.8), 7, 'ice', t / 1.1, 6, 9); }
    else if (kind === 'golden_rain' && (s.left > -0.5 || t < 1)) {
      const C = [], F = []; for (let i = 0; i < 14; i++) { const T = t * 0.95 + i * 0.137, c = Math.floor(T), u = T - c; if (c < 1 && u < 0.2 && t < 0.3) continue; if (s.left < 0 && u < -s.left * 2) continue; const j = i * 7 + c * 3, q0 = at3(s, s.hx + 20 + 460 * rnd(j, 1), 312 + 186 * rnd(j, 2), 0), v = u / 0.72, h = v < 1 ? 300 * (1 - v * v) : 26 * bell((v - 1) / 0.38) , kk = Math.min(1.5, q0[2]), Y = q0[1] - h * q0[2] * 0.9; C.push([q0[0], Y, 8 * kk * (v > 1.2 ? Math.max(0, (1.39 - v) / 0.19) : 1), Math.cos(u * 26 + i)]); if (v < 1) F.push([q0[0], Y, 26 * kk]); }
      ctx.beginPath(); for (const c of F) { ctx.moveTo(c[0] - 2, c[1]); ctx.lineTo(c[0], c[1] - c[2]); ctx.lineTo(c[0] + 2, c[1]); ctx.closePath(); } ctx.fillStyle = 'rgba(255,240,170,0.75)'; ctx.fill();
      three(ctx, (m) => { for (const c of C) if (c[2] > 0.6) pE(ctx, c[0], c[1], Math.max(1, Math.abs(c[3]) * c[2]) * (m ? 0.5 : 1), c[2] * (m ? 0.6 : 1), 0); }, 2.6, ['#F2B632', '#FFF0A8']);
    } else if (kind === 'hope' && t < 1.6) {   // she stayed in the jar: a small bird of light that circles up round the hero and opens its wings over her
      const u = clamp01(t / 1.25), pts = [], P = (v) => { const a = v * 9 - 0.6, r = 46 * bell(v * 0.8 + 0.12); return [f[0] + Math.cos(a) * r * (1 - v * 0.5), f[1] - (30 + 150 * v) * k * 0.62 + Math.sin(a) * r * 0.24]; }; for (let j = 0; j < 14; j++) pts.push(P(Math.max(0, u - j * 0.032))); if (u < 1) windStreak(ctx, pts, 9, '#FFE27A');
      const e = clamp01((t - 1.25) / 0.35), c = P(u), z = 1.7 + 1 * e, fl = e > 0 ? 1 : Math.sin(t * 22); if (e < 1) { ctx.globalAlpha = 1 - e * e; ctx.beginPath(); for (const d of [-1, 1]) { ctx.moveTo(c[0] + d * 2 * z, c[1]); ctx.quadraticCurveTo(c[0] + d * 10 * z, c[1] - (14 * fl + 3) * z, c[0] + d * 21 * z, c[1] - (11 * fl + 1) * z); ctx.quadraticCurveTo(c[0] + d * 15 * z, c[1] - (3 * fl - 3) * z, c[0] + d * 9 * z, c[1] + 4 * z); ctx.lineTo(c[0] + d * 2 * z, c[1] + 5 * z); ctx.closePath(); } inked(ctx, '#FFF6D0', 2.6); ctx.beginPath(); pE(ctx, c[0], c[1] + z, 4.4 * z, 7 * z, 0); ctx.moveTo(c[0] - 4 * z, c[1] + 14 * z); ctx.lineTo(c[0], c[1] + 5 * z); ctx.lineTo(c[0] + 4 * z, c[1] + 14 * z); ctx.closePath(); inked(ctx, '#FFD45A', 2.4); ctx.globalAlpha = 1; }
      three(ctx, (m) => { for (let i = 0; i < 8; i++) { const v = clamp01(t * 0.9 - 0.06 * i), q = P(v * 0.96), r = 5 * bell(v) * (m ? 0.5 : 1); if (r > 0.6) pStar(ctx, q[0] + 20 * Math.sin(i * 2.2), q[1] + 34 * v * v, r, r * 0.42, t * 4 + i); } }, 2.4, ['#FFC93C', '#FFFFFF']);
    }
  };

  /** The lyre that Orpheus' song builds: two horns of gold grow out of the road behind the pack, the yoke snaps across, seven strings are plucked one after another and notes jump off them; when
   * the song is over the strings break one by one and curl up, the horns lean out and fall, the notes fly off. */
  function lyreBig(ctx, s) {
    const T = s.age - 0.22, e = clamp01((0.14 - s.left) / 0.46); if (T <= 0 || e >= 1) return; if (s.lyX == null || T < 0.05) s.lyX = s.hx + 520;
    const q = at3(s, s.lyX, 405, 0), k = q[2] * 1.9, g = ovr(T / 0.34), y = ovr((T - 0.26) / 0.2), lw = clamp(3 / k, 1.6, 6), fall = Math.pow(e, 1.6); if (k < 0.12) return;   // the strings snap as the enemies wake, and it is down a third of a second later
    for (let i = 0; i < 5; i++) { const u = e > 0 ? e * 1.1 - 0.05 * i : T / 0.7 - 0.05 * i; if (u > 0 && u < 1) puffLive(ctx, q[0] + (i - 2) * 26 * k, q[1] - 3 * k, 13 * k, i, 0.1 + 0.88 * u, 'dust', pxNow()); }
    ctx.save(); ctx.translate(q[0], q[1]); ctx.scale(k, k);
    for (const d of [-1, 1]) {   // a horn: it grows, sways with the plucking, and at the end leans out and goes down
      ctx.save(); ctx.translate(d * 34, 0); ctx.rotate(d * (0.02 * Math.sin(T * 9 + d) + 1.5 * fall)); ctx.scale(1, Math.max(0.01, g) * (1 - 0.25 * fall)); ctx.beginPath(); softP([d * -8, 2, d * 9, 2, d * 27, -34, d * 31, -70, d * 17, -104, d * 21, -122, d * 34, -128, d * 27, -136, d * 12, -130, d * 5, -106, d * 18, -70, d * 13, -38])(ctx); inked(ctx, '#E3A92F', lw); ctx.beginPath(); softP([d * 6, -8, d * 21, -38, d * 25, -68, d * 16, -92, d * 21, -68, d * 16, -40])(ctx); ctx.fillStyle = '#FFE9A0'; ctx.fill(); ctx.restore();
    }
    const up = -108 * Math.min(1, Math.max(0, g)) + 34 * fall;   // the strings, from the yoke to the sound box
    for (let pass = 0; pass < 2; pass++) { ctx.beginPath(); for (let i = 0; i < 7; i++) { const X = (i - 3) * 9, cut = clamp01(e * 3.2 - 0.3 * ((i * 3) % 7)), ph = (T * 1.7 - i * 0.13) % 1, A = 6 * Math.exp(-3.4 * Math.max(0, ph)) * Math.sin(T * 46 + i) * (T > 0.3 ? 1 : 0); if (y <= 0.05) continue; if (cut <= 0) { ctx.moveTo(X, up); ctx.quadraticCurveTo(X * 0.8 + A * 1.6, up * 0.5 - 6, X * 0.6, -16); } else { const l = 38 * (1 - cut), sg = i & 1 ? 1 : -1; ctx.moveTo(X, up); ctx.bezierCurveTo(X, up + l, X + sg * 14 * cut, up + l * 1.1, X + sg * 15 * cut, up + l * 0.4); ctx.moveTo(X * 0.6, -16); ctx.bezierCurveTo(X * 0.6, -16 - l, X * 0.6 - sg * 14 * cut, -16 - l * 1.1, X * 0.6 - sg * 15 * cut, -16 - l * 0.4); } } ctx.strokeStyle = pass ? '#FFFBE0' : INK; ctx.lineWidth = pass ? 1.9 : 1.9 + lw * 0.9; ctx.stroke(); }
    if (y > 0) { ctx.save(); ctx.translate(0, up - 4 + 50 * fall); ctx.rotate(0.5 * fall); ctx.scale(y, 1); ctx.beginPath(); softP([-52, -4, 0, -8, 52, -4, 52, 4, 0, 1, -52, 4])(ctx); inked(ctx, '#C98A28', lw); ctx.restore(); }
    ctx.save(); ctx.scale(Math.max(0.01, g), Math.max(0.01, g) * (1 - 0.5 * fall)); ctx.beginPath(); softP([-46, 0, -40, -17, -14, -23, 14, -23, 40, -17, 46, 0, 30, 9, -30, 9])(ctx); inked(ctx, '#8A4A1E', lw); ctx.beginPath(); softP([-34, -8, -12, -16, 12, -16, 34, -8, 14, -11, -14, -11])(ctx); ctx.fillStyle = '#C97A3A'; ctx.fill(); ctx.restore(); ctx.restore();
    for (let i = 0; i < (LENS.low ? 5 : 8); i++) { const r = T * 0.75 + i / 8, n = Math.floor(r), u = e > 0 ? clamp01(0.3 + 0.7 * e) : r - n, sg = (i + n) & 1 ? 1 : -1; if (T < 0.35 || (e <= 0 && r < 1)) continue; const X = q[0] + ((i % 7) - 3) * 9 * k + sg * u * (30 + 9 * i) * k * (1 + e), Y = q[1] - (62 + 84 * u + 14 * Math.sin(u * 5 + i)) * k, S = 1.5 * Math.min(1.4, k) * bell(0.1 + 0.88 * u); if (S > 0.15) put(ctx, 's_note', false, cyc(T, 8, 4, i), X, Y, 0.4 * Math.sin(T * 6 + i), S); }
  }
  /** Orpheus: five strings of the lyre run up the road through the air and swing; notes ride on them; at the end the strings let go and curl up. */
  WFX.ab_song_of_stillness = function (ctx, s) {
    if (s.far) { lyreBig(ctx, s); return; } const t = s.age, end = clamp01((s.left < 0 ? 1 : 0) + (0.45 - Math.max(0, s.left)) / 0.45), hd = eOut(clamp01(t / 0.45)), tl = end * 0.97, n = 18; if (hd - tl < 0.03) return; const at = (i, f, o) => { const am = (0.35 + 0.65 * f) * bell(0.12 + f * 0.8) * (1 + 2.4 * end); return at3(s, s.hx + 16 + 700 * f * f, lerp(s.hy + (i - 2) * 3, 405 + (i - 2) * 34, Math.min(1, f * 1.5)) + o + 7 * am * Math.sin(f * 7 - t * 8 + i), 54 + (i - 2) * 2 + 15 * am * Math.sin(f * 9 - t * 10 + i * 0.9)); };
    const L = []; for (let i = 0; i < 5; i++) { const Q = []; for (let j = 0; j <= n; j++) Q.push(at(i, lerp(tl, hd, j / n), 0)); L.push(Q); }
    for (let pass = 0; pass < 2; pass++) { ctx.beginPath(); for (const Q of L) { ctx.moveTo(Q[0][0], Q[0][1]); for (let j = 1; j < n; j++) ctx.quadraticCurveTo(Q[j][0], Q[j][1], (Q[j][0] + Q[j + 1][0]) / 2, (Q[j][1] + Q[j + 1][1]) / 2); } ctx.strokeStyle = pass ? '#FFE27A' : INK; ctx.lineWidth = pass ? 2.8 : 5.4; ctx.stroke(); }
    for (let i = 0; i < 7; i++) { const u = (t * 0.5 + i / 7) % 1, f = 0.12 + 0.86 * u; if (f > hd || f < tl) continue; const q = at((i * 2) % 5, f, 0), k = Math.min(1.8, q[2]) * 1.25 * bell(u * 0.92 + 0.08); if (k > 0.15) put(ctx, 's_note', false, cyc(t, 8, 4, i), q[0], q[1] - 8 * k, 0.3 * Math.sin(t * 6 + i), k); }
  };

  /** Apollo: noon: the sun climbs up over the horizon and opens its eyes; its light sweeps the road; then it goes to pieces in crescents. */
  WFX.ab_noonday_sun = function (ctx, s) {
    const t = s.age, h = at3(s, s.hx + 1500, 405, 0), up = ovr(t / 0.32), e = clamp01((t - 1.35) / 0.5), x = h[0], y = h[1] - 6 - 96 * up, r = 37; if (t > 1.9) return; const blaze = clamp01((t - 0.3) / 0.12) * (1 - e);
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i - 2.5) * 0.36 + 0.13 * Math.sin(t * 2.2 + i), L = 470 * clamp01((t - 0.22) / 0.2), b = 0.075 * blaze * (1 + 0.4 * Math.sin(t * 7 + i * 2)); if (b < 0.004) continue; for (const d of [-1, 1]) ctx.lineTo(x + Math.sin(a + d * b) * L, y + Math.cos(a + d * b) * L); ctx.lineTo(x, y); ctx.closePath(); ctx.moveTo(x, y); } ctx.globalAlpha = 0.3; ctx.fillStyle = '#FFF0A0'; ctx.fill(); ctx.globalAlpha = 1;
    three(ctx, (m) => { for (let i = 0; i < 14; i++) { const a = i / 14 * TAU + t * 0.5, g = Math.min(up, 1) * (1 - e), r0 = r + 4 + e * 90, l = (i & 1 ? 26 : 15) * (0.8 + 0.3 * Math.sin(t * 11 + i * 1.7)) * g * (m ? 0.6 : 1) * (1 + 0.5 * blaze), b = (i & 1 ? 7 : 5) * g * (m ? 0.5 : 1), c = Math.cos(a), d = Math.sin(a), w = 5 * Math.sin(t * 8 + i); if (l < 1.5) continue; ctx.moveTo(x + c * r0 - d * b, y + d * r0 + c * b); ctx.quadraticCurveTo(x + c * (r0 + l * 0.5) - d * w, y + d * (r0 + l * 0.5) + c * w, x + c * (r0 + l), y + d * (r0 + l)); ctx.quadraticCurveTo(x + c * (r0 + l * 0.5) - d * w, y + d * (r0 + l * 0.5) + c * w, x + c * r0 + d * b, y + d * r0 - c * b); ctx.closePath(); } }, 4, ['#F6A623', '#FFE27A']);
    if (e <= 0) {
      ctx.beginPath(); pE(ctx, x, y, r, r, 0); inked(ctx, '#FFC93C', 3.6); ctx.beginPath(); pE(ctx, x - 5, y - 6, r * 0.7, r * 0.66, 0); ctx.fillStyle = '#FFE680'; ctx.fill(); const o = clamp01((t - 0.24) / 0.1) * ((t % 0.9) > 0.84 ? 0.1 : 1);
      ctx.beginPath(); for (const d of [-1, 1]) pE(ctx, x + d * 12, y - 3, 6, Math.max(0.8, 6.4 * o), 0); inked(ctx, '#FFFFFF', 2.4); ctx.beginPath(); for (const d of [-1, 1]) if (o > 0.3) pE(ctx, x + d * 12, y - 1, 2.6, 3 * o, 0); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.moveTo(x - 20, y - 15 - 3 * blaze); ctx.lineTo(x - 6, y - 12 + 2 * blaze); ctx.moveTo(x + 20, y - 15 - 3 * blaze); ctx.lineTo(x + 6, y - 12 + 2 * blaze); ctx.moveTo(x - 9, y + 13); ctx.quadraticCurveTo(x, y + 19 + 3 * blaze, x + 9, y + 13); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    } else three(ctx, (m) => { for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + 0.4 + e * 1.6, d = e * 58, R = r * 0.62 * (1 - e) * (m ? 0.8 : 1), X = x + Math.cos(a) * (d + 14), Y = y + Math.sin(a) * (d + 14); if (R < 1.5) continue; ctx.moveTo(X + Math.cos(a - 1.3) * R, Y + Math.sin(a - 1.3) * R); ctx.arc(X, Y, R, a - 1.3, a + 1.3); ctx.quadraticCurveTo(X + Math.cos(a) * R * 0.45, Y + Math.sin(a) * R * 0.45, X + Math.cos(a - 1.3) * R, Y + Math.sin(a - 1.3) * R); ctx.closePath(); } }, 3.4, ['#FFC93C', '#FFF0A8']);
  };

  /** Artemis: the moon climbs over the road, bright streaks fall from it with the arrows, and it wanes to nothing. */
  WFX.ab_moonfall = function (ctx, s) {
    const t = s.age, h = at3(s, s.hx + 1500, 405, 0), up = ovr(t / 0.4), e = s.left < 0 ? clamp01(-s.left / 0.55) : 0, x = h[0], y = h[1] - 128 * up, r = 42; if (up < 0.05) return;
    ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.3 + 0.08 * Math.sin(t * 1.7 + i), b = 0.05 * (1 - e) * (1 + 0.4 * Math.sin(t * 5 + i * 2)); ctx.moveTo(x, y); ctx.lineTo(x + Math.sin(a - b) * 420, y + Math.cos(a - b) * 420); ctx.lineTo(x + Math.sin(a + b) * 420, y + Math.cos(a + b) * 420); ctx.closePath(); } ctx.globalAlpha = 0.24 * Math.min(1, t * 3); ctx.fillStyle = '#DCE6FF'; ctx.fill(); ctx.globalAlpha = 1;
    const thick = lerp(-0.3, -0.98, e), moon = (R, k) => { ctx.beginPath(); ctx.arc(x, y, R, -PI / 2 - 0.5, PI / 2 - 0.5); ctx.ellipse(x, y, R * Math.abs(k) + 0.01, R, -0.5, PI / 2, -PI / 2, k < 0); ctx.closePath(); }; if (e < 0.97) { moon(r, thick); inked(ctx, '#E6ECFF', 3.6); ctx.save(); ctx.translate(x, y); ctx.scale(0.8, 0.8); ctx.translate(-x + 2, -y - 2); if (e < 0.5) { moon(r, thick); ctx.fillStyle = '#FFFFFF'; ctx.fill(); } ctx.restore(); if (e < 0.35) { ctx.beginPath(); pE(ctx, x + 22, y - 10, 4, 5, 0.4); pE(ctx, x + 27, y + 8, 2.6, 3, 0); pE(ctx, x + 12, y - 26, 2.6, 2.2, 0); ctx.fillStyle = '#B6C2E8'; ctx.fill(); } }
    three(ctx, (m) => { for (let i = 0; i < 9; i++) { const u = (t * 0.8 + i * 0.29) % 1, a = i * 2.1, d = 46 + 30 * rnd(2, i), q = 5 * bell(u) * (1 - e) * (m ? 0.5 : 1); if (q > 0.7) pStar(ctx, x + Math.cos(a) * d * 1.3, y + Math.sin(a) * d * 0.8, q * 1.4, q * 0.45, 0); } }, 2.4, ['#CFE0FF', '#FFFFFF']);
  };
  /** Her falling arrows: a shaft of light behind each that narrows and frays. */
  PJ.silver_arrow_moon = (function () {
    const old = PJ.silver_arrow_moon || PJ.silver_arrow;
    return function (ctx, x, y, ang, s, sub, H) { const c = Math.cos(ang), d = Math.sin(ang), T = tOf(s), sd = salt(s); three(ctx, (m) => { for (let i = -1; i < 2; i++) { const L = (i ? 38 : 66) * (0.85 + 0.2 * Math.sin(T * 40 + i * 2 + sd)) * (m ? 0.8 : 1), w = (i ? 1.8 : 4.4) * (m ? 0.5 : 1), o = i * 5; ctx.moveTo(x - d * (o - w) , y + c * (o - w)); ctx.lineTo(x - c * L - d * o * 0.4, y - d * L + c * o * 0.4); ctx.lineTo(x - d * (o + w), y + c * (o + w)); ctx.closePath(); } }, 1.8, ['#A9C4FF', '#FFFFFF']); if (old) old(ctx, x, y, ang, s, sub, H); };
  })();

  /** A snake that runs along the road from the hero: head at distance d1, tail at d0, along the angle a. */
  function snakeRun(ctx, s, a, d0, d1, w, C, sd, T) {
    const n = 24, Q = []; for (let j = 0; j < n; j++) { const d = lerp(d1, d0, j / (n - 1)), o = 9 * Math.sin(d * 0.05 - T * 7 + sd) * Math.min(1, d / 60); Q.push(at3(s, s.x0 + Math.cos(a) * d - Math.sin(a) * o, clamp(s.y0 + Math.sin(a) * d + Math.cos(a) * o, 300, 510), 5 + 2 * Math.sin(j * 0.5 + T * 5))); }
    const k = Math.min(2.2, Q[0][2]), nr = kNear(Q[0][2]); if (nr < 0.1 || d1 - d0 < 6) return; for (let p = 0; p < 3; p++) { ribPath(ctx, Q, n, w * k * (p === 2 ? 0.36 : 1), 0.7); if (!p) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); } else { ctx.fillStyle = C[p - 1]; ctx.fill(); } }
    const g = Math.atan2(Q[0][1] - Q[1][1], Q[0][0] - Q[1][0]); ctx.save(); ctx.translate(Q[0][0], Q[0][1]); ctx.rotate(g); ctx.scale(k * w / 9, k * w / 9); ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(15, 0); ctx.lineTo(18, -3); ctx.moveTo(15, 0); ctx.lineTo(18, 3); ctx.strokeStyle = '#D3242E'; ctx.lineWidth = 1.6; ctx.stroke(); ctx.beginPath(); softP([-6, -5, 2, -7, 10, -2, 10, 2, 2, 7, -6, 5])(ctx); inked(ctx, C[0], 2); ctx.beginPath(); pE(ctx, 3, -3.4, 1.6, 1.6, 0); pE(ctx, 3, 3.4, 1.6, 1.6, 0); ctx.fillStyle = '#FFF27A'; ctx.fill(); ctx.restore();
  }
  /** Medusa: her scream drives snakes out of her hair up the whole road, two waves of sound behind them. */
  WFX.ab_gorgon_shriek = function (ctx, s) {
    const t = s.age * 0.76; if (t > 1.2) return; for (let j = 0; j < 2; j++) crest(ctx, s, 40 + 380 * eOut(clamp01((t - 0.14 * j) / 0.7)), 22, 9, ['#A6C86A', '#EDF7C0'], 'wave', (t - 0.14 * j) / 0.75, j * 9 + 4);
    for (let i = 0; i < 7; i++) { const u = (t - 0.03 * ((i * 3) % 7)) / 0.95; if (u > 0 && u < 1) snakeRun(ctx, s, (i - 3) * 0.24, 420 * clamp01(u * 1.7 - 0.7), 20 + 400 * eOut(Math.min(1, u * 1.5)), i & 1 ? 9 : 11, i & 1 ? ['#4E9A3E', '#A8DC6A'] : ['#6A4A9A', '#B79AE0'], i * 2, s.now); }
  };
  /** Perseus holds the head of Medusa up behind him: its snakes writhe, the eyes open, two cold rays go up the road; then the lids fall and it sinks back into its bag. */
  WFX.ab_gorgons_gaze = function (ctx, s) {
    const t = s.age * 0.76, f = foot(s), up = ovr(t / 0.18) * (1 - Math.pow(clamp01((t - 0.98) / 0.24), 2)), op = clamp01((t - 0.18) / 0.08) * (1 - clamp01((t - 0.86) / 0.1)), x = f[0], y = f[1] - 70 - 120 * up, S = 0.6 + 1.05 * up; if (t > 1.22 || up <= 0.05) return;
    if (op > 0.05) { ctx.beginPath(); const L = clamp01((t - 0.2) / 0.16); for (const d of [-1, 1]) { const q = at3(s, s.hx + 60 + 520 * L, 405 + d * 62 * L, 20), w = Math.max(4, 70 * q[2] * L) * (0.9 + 0.12 * Math.sin(t * 40 + d)); ctx.moveTo(x + d * 8 * S - 2, y - 2); ctx.lineTo(q[0] - w * 0.5, q[1]); ctx.lineTo(q[0] + w * 0.5, q[1] - 8 * Math.sin(t * 30)); ctx.lineTo(x + d * 8 * S + 2, y - 2); ctx.closePath(); } ctx.globalAlpha = 0.5 * op; ctx.fillStyle = '#C9F27A'; ctx.fill(); ctx.globalAlpha = 0.9 * op; ctx.strokeStyle = '#F4FFD0'; ctx.lineWidth = 1.8; ctx.stroke(); ctx.globalAlpha = 1; }
    if (op > 0.05) { ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + t * 1.3, r0 = 26 * S, r1 = (46 + (i & 1 ? 16 : 0) + 7 * Math.sin(t * 23 + i * 2)) * S * op, c = Math.cos(a), d = Math.sin(a); ctx.moveTo(x + c * r0 - d * 4, y + d * r0 + c * 4); ctx.lineTo(x + c * r1, y + d * r1); ctx.lineTo(x + c * r0 + d * 4, y + d * r0 - c * 4); ctx.closePath(); } ctx.globalAlpha = 0.85 * op; ctx.fillStyle = '#D8F58A'; ctx.fill(); ctx.globalAlpha = 1; }
    for (let i = 0; i < 9; i++) { const a = -PI + (i + 0.5) / 9 * PI + 0.06 * Math.sin(t * 5), Q = [], n = 8; for (let j = 0; j < n; j++) { const v = 1 - j / (n - 1), b = a + 0.45 * Math.sin(v * 4 - t * 12 + i * 1.7) * v, r = (12 + 27 * v) * S; Q.push([x + Math.cos(b) * r, y - 2 + Math.sin(b) * r]); } Q.reverse(); ribPath(ctx, Q, n, 9 * S, 1); inked(ctx, i & 1 ? '#5AA848' : '#3E8A3A', 2.6); ctx.beginPath(); pE(ctx, Q[n - 1][0], Q[n - 1][1], 4.2 * S, 3.6 * S, 0); inked(ctx, '#7CC85A', 2); }
    ctx.save(); ctx.translate(x, y); ctx.scale(S, S); ctx.beginPath(); softP([-16, -14, 0, -20, 16, -14, 16, 4, 8, 16, 0, 19, -8, 16, -16, 4])(ctx); inked(ctx, '#8FBF8A', 3.4); ctx.beginPath(); softP([-9, -14, 4, -16, 6, -2, -8, 0])(ctx); ctx.fillStyle = '#B4DCA8'; ctx.fill(); ctx.beginPath(); for (const d of [-1, 1]) pE(ctx, d * 7.4, -3, 5, 0.8 + 4 * op, 0); inked(ctx, op > 0.2 ? '#F4FFB0' : '#6E9A6A', 2.2); if (op > 0.4) { ctx.beginPath(); for (const d of [-1, 1]) pE(ctx, d * 7.4, -3, 1.2, 3.6 * op, 0); ctx.fillStyle = INK; ctx.fill(); } ctx.beginPath(); ctx.moveTo(-14, -11 + 3 * op); ctx.lineTo(-3, -7 + 3 * op); ctx.moveTo(14, -11 + 3 * op); ctx.lineTo(3, -7 + 3 * op); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.beginPath(); pE(ctx, 0, 9, 5.4, 1.4 + 2.6 * op, 0); inked(ctx, '#5A1420', 2); ctx.restore();
    three(ctx, (m) => { for (let i = 0; i < 12; i++) { const u = (t - 0.3 - 0.03 * i) / 0.6; if (u <= 0 || u >= 1) continue; const q = at3(s, s.hx + 60 + 440 * rnd(8, i), 320 + 170 * rnd(8, i + 20), 44 * bell(u)), r = Math.min(1.5, q[2]) * 6 * (1 - 0.6 * u) * (m ? 0.5 : 1), a = u * 7 + i; for (let j = 0; j < 5; j++) { const b = a + j * TAU / 5, g = r * (0.7 + 0.5 * rnd(i, j)); if (j) ctx.lineTo(q[0] + Math.cos(b) * g, q[1] + Math.sin(b) * g); else ctx.moveTo(q[0] + Math.cos(b) * g, q[1] + Math.sin(b) * g); } ctx.closePath(); } }, 2.6, ['#9A958A', '#D6D2C6']);
  };

  /** An owl on the wing, seen with its face to us: b the beat of the wings (1 up, -1 down), the head stays level whatever the body does. */
  function owlL(ctx, x, y, k, b, tilt) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(tilt); ctx.beginPath();
    for (const d of [-1, 1]) { const T = (a, l) => [d * (5 + Math.cos(a) * l), -2 - Math.sin(a) * l], A = b * 0.85, p1 = T(A + 0.35, 13), p2 = T(A + 0.12, 25), p3 = T(A - 0.28, 23), p4 = T(A - 0.62, 19), p5 = T(A - 0.95, 14), n = [T(A - 0.12, 20), T(A - 0.46, 17), T(A - 0.8, 12)]; ctx.moveTo(d * 4, -5); ctx.quadraticCurveTo(p1[0], p1[1], p2[0], p2[1]); ctx.lineTo(n[0][0], n[0][1]); ctx.lineTo(p3[0], p3[1]); ctx.lineTo(n[1][0], n[1][1]); ctx.lineTo(p4[0], p4[1]); ctx.lineTo(n[2][0], n[2][1]); ctx.lineTo(p5[0], p5[1]); ctx.lineTo(d * 4, 5); ctx.closePath(); }
    inked(ctx, '#A67C4A', 2.4); ctx.beginPath(); softP([-3, 9, 3, 9, 5, 16 + 2 * b, 0, 14, -5, 16 + 2 * b])(ctx); inked(ctx, '#8A6238', 2.2); ctx.beginPath(); pE(ctx, 0, 2, 7, 9, 0); inked(ctx, '#E2C48E', 2.4); ctx.beginPath(); for (let i = 0; i < 3; i++) for (let j = -1; j < 2; j++) { ctx.moveTo(j * 3.4 - 1.2, 2 + i * 3); ctx.lineTo(j * 3.4, 3.4 + i * 3); ctx.lineTo(j * 3.4 + 1.2, 2 + i * 3); } ctx.strokeStyle = '#9A7040'; ctx.lineWidth = 1; ctx.stroke();
    ctx.rotate(-tilt * 0.8); ctx.beginPath(); softP([-8.4, -15, -5, -14, 0, -13, 5, -14, 8.4, -15, 8, -5, 0, 0, -8, -5])(ctx); inked(ctx, '#B98C54', 2.4); ctx.beginPath(); pE(ctx, -3.5, -7.4, 3.9, 4.1, 0); pE(ctx, 3.5, -7.4, 3.9, 4.1, 0); ctx.fillStyle = '#FFF2D0'; ctx.fill(); ctx.beginPath(); pE(ctx, -3.3, -7.4, 2.5, 2.5, 0); pE(ctx, 3.3, -7.4, 2.5, 2.5, 0); ctx.fillStyle = '#FFC93C'; ctx.fill(); ctx.lineWidth = 0.9; ctx.strokeStyle = INK; ctx.stroke(); ctx.beginPath(); pE(ctx, -3.1, -7.3, 1.2, 1.3, 0); pE(ctx, 3.1, -7.3, 1.2, 1.3, 0); ctx.fillStyle = INK; ctx.fill(); ctx.beginPath(); ctx.moveTo(-1.6, -5.6); ctx.lineTo(1.6, -5.6); ctx.lineTo(0, -2.4); ctx.closePath(); inked(ctx, '#F09A30', 1.2); ctx.restore();
  }
  /** Athena: three owls of hers circle round her as long as the ward holds, behind her and before her, beat their wings, lose feathers and fly off. */
  WFX.ab_owl_strategy = function (ctx, s) {
    const t = s.age, out = s.left < 0 ? clamp01(-s.left / 0.5) : 0, g = ovr(t / 0.35) + 1.6 * out * out;
    for (let i = 0; i < 3; i++) { const a = t * 1.9 + i * TAU / 3, fr = Math.cos(a) < 0; if (fr !== s.front) continue; const q = at3(s, s.hx + Math.cos(a) * 52 * g, s.hy + Math.sin(a) * 74 * g, 74 + 12 * Math.sin(t * 3 + i * 2) + 130 * out + (1 - Math.min(1, t / 0.3)) * -40), k = Math.min(2.2, q[2]) * 0.82, nr = kNear(q[2]) * (1 - out * out); if (nr < 0.05) continue; ctx.globalAlpha = nr; owlL(ctx, q[0], q[1], k, Math.sin(t * 15 + i * 2) * 0.9 + 0.1, 0.28 * Math.cos(a)); }
    ctx.globalAlpha = 1; if (s.front) return;
    three(ctx, (m) => { for (let i = 0; i < 6; i++) { const u = (t * 0.55 + i / 6) % 1, c = Math.floor(t * 0.55 + i / 6), a = i * 2.3 + c, q = at3(s, s.hx + 20 + 30 * Math.cos(a), s.hy + 74 * Math.sin(a), 92 - 84 * u), r = 6 * Math.min(1.6, q[2]) * (m ? 0.5 : 1) * (1 - out) * Math.min(1, u * 6, (1 - u) * 5), b = 0.9 * Math.sin(u * 13 + i); if (r < 0.8) continue; const X = q[0] + 12 * Math.sin(u * 13 + i), c1 = Math.cos(b), s1 = Math.sin(b); ctx.moveTo(X - c1 * r * 1.5, q[1] - s1 * r * 1.5); ctx.quadraticCurveTo(X - s1 * r * 0.7, q[1] + c1 * r * 0.7, X + c1 * r * 1.5, q[1] + s1 * r * 1.5); ctx.quadraticCurveTo(X + s1 * r * 0.5, q[1] - c1 * r * 0.5, X - c1 * r * 1.5, q[1] - s1 * r * 1.5); ctx.closePath(); } }, 2.4, ['#C9B48A', '#FFF4D6']);
  };

  /** Ares: spears of blood-red bronze break out of the road, then two torn war banners blow from his shoulders and sparks rise for as long as the frenzy lasts. */
  WFX.ab_bloodlust = function (ctx, s) {
    const t = s.age, f = foot(s), k = f[2], e = s.left < 0 ? clamp01(-s.left / 0.5) : 0, g = Math.min(1, t * 4) * (1 - e);
    if (!s.front) {
      for (let j = 0; j < 2; j++) crest(ctx, s, 70 + 130 * j, 52 - 10 * j, 7 + 2 * j, ['#C23B3B', '#FFC9A0'], 'spear', (t - 0.1 * j) / 0.62, j * 5 + 2); dustRow(ctx, s, 70 + 130 * clamp01(t * 3), 6, 'dust', t / 0.7, 3, 10); if (g <= 0.02) return;
      for (const d of [-1, 1]) for (let m = 0; m < 2; m++) { const Q = [], n = 9; for (let j = 0; j < n; j++) { const v = j / (n - 1); Q.push([f[0] + d * (8 + (26 + 12 * m) * v * g) * k + 5 * k * v * Math.sin(t * 11 - v * 6 + d + m), f[1] - (50 - 7 * m + 20 * v * g * (1 - 0.6 * m)) * k + 6 * k * v * Math.sin(t * 9 - v * 7 + m * 2)]); } Q.reverse(); const w = 15 * k * g; ctx.beginPath(); for (let j = 0; j < n; j++) { const q = Q[j], h = w * (0.4 + 0.6 * (1 - j / (n - 1))) * (j ? 1 : 0.3 + 0.5 * Math.abs(Math.sin(t * 7 + d))); ctx.lineTo(q[0], q[1] - h / 2); } for (let j = n - 1; j >= 0; j--) { const q = Q[j], h = w * (0.4 + 0.6 * (1 - j / (n - 1))) * (j & 1 && j < 5 ? 0.35 : 1); ctx.lineTo(q[0], q[1] + h / 2); } ctx.closePath(); inked(ctx, m ? '#8A1F28' : '#D2383A', 2.8); }
    }
    three(ctx, (m) => { for (let i = s.front ? 0 : 5; i < (s.front ? 5 : 10); i++) { const u = (t * 0.9 + i * 0.31) % 1, r = 4.6 * bell(u) * g * (m ? 0.5 : 1); if (r < 0.7) continue; const X = f[0] + (26 * Math.sin(i * 2.4) + 7 * Math.sin(u * 9 + i)) * k, Y = f[1] + 6 - (6 + 84 * u) * k; ctx.moveTo(X, Y - r * 1.8); ctx.quadraticCurveTo(X + r * 0.9, Y - r * 0.2, X + r * 0.6 * Math.cos(u * 14), Y + r); ctx.quadraticCurveTo(X - r, Y + r * 0.6, X, Y - r * 1.8); ctx.closePath(); } }, 2.4, ['#FF7A3A', '#FFE08A']);
  };

  /** Achilles: the water of the Styx winds up round him from the ground, and stays; gold blades burst out of the road when it comes and when it goes. */
  WFX.ab_wrath_of_achilles = function (ctx, s) {
    const t = s.age, e = s.left < 0 ? -s.left / 0.6 : 0, g = Math.min(1, t * 2.4), n = 30;
    if (!s.front) { crest(ctx, s, 60 + 160 * eOut(clamp01(t / 0.5)), 34, 9, GOLDC, 'blade', t / 0.62, 3); if (e > 0) crest(ctx, s, 60 + 160 * eOut(clamp01(e)), 34, 9, GOLDC, 'blade', e, 4); dustRow(ctx, s, 60 + 160 * eOut(clamp01(t / 0.5)), 6, 'dust', t / 0.7, 3, 9); }
    for (let i = 0; i < 2; i++) {   // two bands of water; each is cut where it passes behind him
      let run = []; const flush = () => { if (run.length > 1) { const L = run.length; ctx.beginPath(); for (let j = 0; j < L * 2; j++) { const q = run[j < L ? j : L * 2 - 1 - j], h = q[3] * (j < L ? -1 : 1); if (j) ctx.lineTo(q[0], q[1] + h); else ctx.moveTo(q[0], q[1] + h); } ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke(); ctx.fillStyle = i ? '#3C7FC0' : '#2A5F9E'; ctx.fill(); ctx.beginPath(); run.forEach((q, j) => (j ? ctx.lineTo(q[0], q[1] - q[3] * 0.45) : ctx.moveTo(q[0], q[1] - q[3] * 0.45))); ctx.strokeStyle = '#C8ECFF'; ctx.lineWidth = 2; ctx.stroke(); } run = []; };
      for (let j = 0; j <= n; j++) { const v = j / n, a = v * 7.2 - t * 5.5 + i * PI, fr = Math.cos(a) < 0.08; if (v > g) break; if (fr !== s.front) { flush(); continue; } const q = at3(s, s.hx + Math.cos(a) * 20 * (1 + e), s.hy + Math.sin(a) * (27 + 7 * Math.sin(v * 9 + t * 4)) * (1 + 0.6 * e), Math.max(0, (4 + 62 * v + 4 * Math.sin(v * 12 - t * 7)) * (1 - e * e) + num(s.hz, 0))); q.push(7.5 * q[2] * 0.62 * bell(0.06 + 0.88 * v / Math.max(0.3, g)) * (1 - 0.8 * clamp01(e))); run.push(q); }
      flush();
    }
    if (e > 0 && e < 1 && s.front) { const f = foot(s); three(ctx, (m) => { for (let i = 0; i < 9; i++) { const a = -PI * (0.12 + 0.76 * i / 8), r = 4 * (1 - e) * (m ? 0.5 : 1); if (r > 0.6) dropP(ctx, f[0] + Math.cos(a) * 70 * e, f[1] - 14 + Math.sin(a) * 60 * e + 90 * e * e, r, a + PI * e * 0.6); } }, 2.2, ['#3C7FC0', '#C8ECFF']); }
  };

  /** Hermes: wings beat at his heels, the air streams past him towards us, and feathers come off. */
  WFX.ab_winged_sprint = function (ctx, s) {
    const t = s.age, f = foot(s), k = f[2], e = s.left < 0 ? clamp01(-s.left / 0.4) : 0, g = Math.min(1, t * 5) * (1 - e), n = 10;
    if (!s.front) {   // his heels throw up dust and feathers all the way; when he brakes, the wind he brought runs on without him
      for (let i = 0; i < 6; i++) { const r = t * 2.3 + i / 6, u = r - Math.floor(r), c = i + 7 * Math.floor(r); if (e > 0 && u < e) continue; const q = at3(s, s.hx - 6 - 74 * u, clamp(s.hy + (i & 1 ? 1 : -1) * (7 + 30 * u * (0.5 + rnd(9, c))), 302, 508), 3 + 20 * u * rnd(9, c + 3)); puffLive(ctx, q[0], q[1], (5 + 9 * u) * Math.min(2.1, q[2]) * kNear(q[2]), c % 9, 0.08 + 0.9 * u, 'dust', pxNow()); }
      if (s.left < 0) { const u = -s.left / 0.6;
        for (let i = 0; i < (LENS.low ? 5 : 8); i++) { const hd = clamp01(u * 1.7 - 0.07 * ((i * 5) % 8)), tl = clamp01(u * 1.7 - 0.62 - 0.07 * ((i * 5) % 8)), Q = [], Y = 306 + 28 * i; if (hd - tl < 0.04) continue; for (let j = 0; j < n; j++) { const v = lerp(hd, tl, j / (n - 1)); Q.push(at3(s, s.hx - 6 + 430 * v, lerp(lerp(s.hy, Y, 0.35), Y, Math.min(1, v * 1.8)), 8 + 15 * (i % 3) + 26 * v * v + 9 * Math.sin(v * 9 + i))); } windStreak(ctx, Q, (i % 3 ? 10 : 15) * Math.min(1.8, Q[n - 1][2]) * 0.7, i % 3 ? '#FFFFFF' : i & 1 ? '#FFB45E' : '#FFD98A'); }
        dustRow(ctx, Object.assign(Object.create(s), { x0: s.hx, y0: s.hy }), 20 + 330 * eOut(u), 6, 'dust', 0.08 + 0.9 * u, 6, 9); three(ctx, (m) => { for (let i = 0; i < 11; i++) { const v = clamp01(u * 1.25 - 0.03 * (i % 5)), q = at3(s, s.hx + 10 + (60 + 330 * rnd(4, i)) * eOut(v), s.hy + (i - 5) * (3 + 15 * v), 24 + 80 * bell(v * 0.85) * (0.4 + rnd(4, i + 9)) - 16 * v); leafP(ctx, q[0], q[1], 9.5 * Math.min(1.9, q[2]) * (1 - v * v) * (m ? 0.45 : 1), i + v * 8, Math.cos(v * 15 + i)); } }, 2.6, ['#FFF6E2', '#FFFFFF']); }
    }
    if (g <= 0.02) return;
    if (!s.front) { for (let i = 0; i < (LENS.low ? 5 : 8); i++) { const u = (t * 1.5 + i * 0.37) % 1.4, Q = [], sg = i & 1 ? 1 : -1, off = sg * (24 + 26 * ((i * 5) % 3)); for (let j = 0; j < n; j++) { const v = clamp01(u - 0.42 * j / (n - 1)); Q.push(at3(s, s.hx + 240 - 330 * v, clamp(s.hy + off + 7 * Math.sin(v * 9 + i), 302, 508), 12 + 26 * (i % 3) + 6 * Math.sin(v * 11 + i * 2))); if (v <= 0) break; } if (Q.length > 2) { ctx.globalAlpha = kNear(Q[0][2]) * g * clamp01((1.4 - u) * 4); windStreak(ctx, Q, (i % 3 ? 8 : 12) * Math.min(2, Q[0][2]) * 0.62, i % 3 ? '#FFFFFF' : i & 1 ? '#FFB45E' : '#FFD98A'); } } ctx.globalAlpha = 1; return; }
    for (const d of [-1, 1]) { const st = 0.5 + 0.5 * Math.sin(t * 24 + d), a = lerp(-1.15, 0.35, st), X = f[0] + d * 9 * k, Y = f[1] - (7 + 3 * Math.abs(Math.sin(t * 12 + (d > 0 ? 0 : 1.6)))) * k; ctx.beginPath(); for (let i = 0; i < 4; i++) { const b = a + i * 0.34, l = (24 - 3.4 * i) * k * 0.72 * g, c = Math.cos(b) * d, z = Math.sin(b), w = 3 * k * 0.72 * g; ctx.moveTo(X, Y); ctx.quadraticCurveTo(X + c * l * 0.6 + z * w * d, Y + z * l * 0.6 - w, X + c * l, Y + z * l); ctx.quadraticCurveTo(X + c * l * 0.6 - z * w * d, Y + z * l * 0.6 + w, X, Y + 3); ctx.closePath(); } inked(ctx, '#FFF6E2', 2.6); }
    three(ctx, (m) => { for (let i = 0; i < 5; i++) { const u = (t * 0.9 + i / 5) % 1, q = at3(s, s.hx - 10 - 70 * u, clamp(s.hy + 60 * Math.sin(i * 2.4 + Math.floor(t * 0.9 + i / 5)) * (0.3 + u), 302, 508), 8 + 30 * bell(u)), r = 6 * (m ? 0.5 : 1) * bell(u) * kNear(q[2]) * g, b = 1.1 * Math.sin(u * 11 + i), c = Math.cos(b), z = Math.sin(b); if (r < 0.8) continue; ctx.moveTo(q[0] - c * r * 1.7, q[1] - z * r * 1.7); ctx.quadraticCurveTo(q[0] - z * r * 0.8, q[1] + c * r * 0.8, q[0] + c * r * 1.7, q[1] + z * r * 1.7); ctx.quadraticCurveTo(q[0] + z * r * 0.6, q[1] - c * r * 0.6, q[0] - c * r * 1.7, q[1] - z * r * 1.7); ctx.closePath(); } }, 2.4, ['#F2D2A0', '#FFFFFF']);
  };
  // what these pictures replace on the road in a run (the drawings themselves stay for a view from the side)
  for (const n of ['dash', 'swift_foot', 'sun_flare', 'swinefall', 'amazon_charge', 'plague_storm', 'golden_rain', 'hope', 'moonfall']) FX[n] = (function (old) { return function (ctx, x, y, s, p, sd) { if (!(s && s.view === 'back')) old(ctx, x, y, s, p, sd); }; })(FX[n]);
  FX.owl_ward = (function (old) {
    return function (ctx, x, y, s, p, sd) {
      if (!FLAT) { old(ctx, x, y, s, p, sd); return; }
      const R = num(s.r, 260) * eOut3(clamp01(p * 8)), al = p > 0.88 ? (1 - p) / 0.12 : 1; if (R > 2 && al > 0) ringWedges(ctx, x, y, R, 5, '#E8D9A0', al * 0.85);   // the ward itself; the owls fly (ab_owl_strategy)
    };
  })(FX.owl_ward);

  // ---- Z1: the hostile areas that were still flat pictures: Circe's web, Pandora's swarm, Orpheus' dirge. Their borders lie on the road in true perspective, their threads run with it
  const spot = (s, x, y) => onRoad(x, roadLat(s, y));
  function loomZone(ctx, s, x, y, w, h) {
    warpOn(s); const Z = zoneAge(s), g = eOut(clamp01(Z.age / 0.12)), end = clamp01(1 - Z.left / 0.35), ga = ctx.globalAlpha * LENS.near, T = NOW, u0 = w / 2, u1 = lerp(u0, -w / 2, g), st = 19, off = (((num(s.roadX, 0) + num(s.wx, 0)) % st) + st) % st, kk = LENS.k > 0 ? LENS.k : 1.6, n = 8, L = (u, v) => spot(s, x + u, y + v), go = (q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    ctx.beginPath(); for (let i = 0; i <= n; i++) go(L(lerp(u0, u1, i / n), -h / 2), i); for (let i = n; i >= 0; i--) go(L(lerp(u0, u1, i / n), h / 2), 1); ctx.closePath(); ctx.globalAlpha = ga * 0.55 * (1 - end); ctx.fillStyle = HAZ; ctx.fill(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const threads = () => {
      ctx.beginPath();
      for (let j = 0; j < 4; j++) { const v0 = (j - 1.5) * h / 4.4; for (let part = 0; part < (end > 0 ? 2 : 1); part++) { const m = end > 0 ? lerp(u0, u1, 0.35 + 0.3 * rnd(3, j)) : u1, a = part ? u1 : u0, b = end > 0 ? lerp(m, a, end) : m; for (let i = 0; i <= n; i++) go(L(lerp(a, b, i / n), v0 + 1.6 * Math.sin(i * 1.4 + j * 2 + T * 5) + (end > 0 ? end * 9 * Math.sin(i * 0.9 + j) * i / n : 0)), i); } }
      for (let u = Math.ceil((u1 + off) / st) * st - off, c = 0; u <= u0 && c < 16; u += st, c++) { const id = Math.round((u + num(s.roadX, 0) + num(s.wx, 0)) / st), cut = end > 0 ? end * (0.7 + 0.6 * rnd(id, 2)) : 0; for (const d of [-1, 1]) { const m = Math.max(0, 1 - cut); if (m <= 0.02) continue; for (let i = 0; i <= 4; i++) { const f = 1 - i / 4 * m; go(L(u + (((i + id) & 1) ? 2.6 : -2.6) + cut * 8 * (i / 4), d * h / 2 * f), i); } } }
    };
    threads(); ctx.globalAlpha = ga; ctx.strokeStyle = INK; ctx.lineWidth = 4.6 / Math.max(1, kk * 0.62); ctx.stroke(); ctx.strokeStyle = '#FF9DBE'; ctx.lineWidth = 2.2 / Math.max(1, kk * 0.62); ctx.stroke();
    ctx.beginPath(); for (const d of [-1, 1]) for (let i = 0; i <= n; i++) go(L(lerp(u0, u1, i / n * (1 - 0.8 * end)), d * h / 2 + 1.2 * Math.sin(i * 2 + T * 4)), i); for (const q of [u0, u1]) for (let i = 0; i < 5; i++) { const v = (i - 2) * h / 5, f = (q === u0 ? 1 : -1) * (6 + 5 * rnd(7, i)); go(L(q, v), 0); go(L(q + f, v + 3 * Math.sin(T * 6 + i)), 1); }
    ctx.strokeStyle = INK; ctx.lineWidth = 6 / Math.max(1, kk * 0.62); ctx.globalAlpha = ga * (1 - end); ctx.stroke(); ctx.strokeStyle = MAG; ctx.lineWidth = 3.2 / Math.max(1, kk * 0.62); ctx.stroke(); ctx.globalAlpha = ga;
  }
  function woeZone(ctx, s, x, y, R) {
    warpOn(s); const Z = zoneAge(s), g = eOut(clamp01(Z.age / 0.25)), end = clamp01(1 - Z.left / 0.4), ga = ctx.globalAlpha, A = ga * LENS.near, T = NOW, rr = R * (0.5 + 0.5 * g) * (1 - 0.3 * end), kk = LENS.k > 0 ? LENS.k : 1.6, sd = num(s.wx, 0) % 7;
    blobPath(ctx, s, x, y, 22, (a, i) => rr * (0.96 + 0.05 * Math.sin(a * 5 + T * 1.6) + 0.02 * Math.sin(T * 3 + i * 2))); ctx.globalAlpha = A * 0.52 * (1 - end); ctx.fillStyle = HAZ; ctx.fill(); ctx.setLineDash([R * 0.34, R * 0.2, R * 0.16, R * 0.26]); ctx.lineDashOffset = T * 26; ctx.lineCap = 'round'; ctx.globalAlpha = A * (1 - end); ctx.strokeStyle = INK; ctx.lineWidth = 6 / kk; ctx.stroke(); ctx.strokeStyle = MAG; ctx.lineWidth = 3.2 / kk; ctx.stroke(); ctx.setLineDash(NOD);
    ctx.beginPath(); for (let i = 0; i < 3; i++) for (let j = 0; j <= 9; j++) { const v = j / 9, a = i * TAU / 3 + T * 1.5 + v * 1.7, r = rr * (0.22 + 0.62 * v), q = spot(s, x + Math.cos(a) * r, y + Math.sin(a) * r); if (j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.globalAlpha = A * 0.4 * (1 - end); ctx.strokeStyle = INK; ctx.lineWidth = 7 / kk; ctx.stroke(); ctx.globalAlpha = ga;
    const M = []; for (let i = 0; i < 10; i++) { const a = i * 2.4 + T * (1.5 + 0.5 * (i % 3)) * (i & 1 ? 1 : -1), r = rr * (0.24 + 0.6 * rnd(5, i)) * (1 + 0.14 * Math.sin(T * 3 + i)), px = x + Math.cos(a) * r, py = roadLat(s, y + Math.sin(a) * r); M.push([px, py, i, a, 6 + 9 * rnd(6, i) + 4 * Math.sin(T * 6 + i * 2) + 60 * end * end]); } M.sort((a, b) => b[0] - a[0]);
    ctx.beginPath(); for (const m of M) { const q = onRoad(m[0], m[1]); ctx.moveTo(q[0] + 3 * q[2], q[1]); ctx.ellipse(q[0], q[1], 3 * q[2], 5 * q[2], 0, 0, TAU); } ctx.globalAlpha = A * 0.3; ctx.fillStyle = INK; ctx.fill(); ctx.globalAlpha = A * (1 - end * end);
    for (const m of M) standAt(ctx, 'moth', (Math.floor(T * 18 + m[2] * 1.7)) & 3, m[0], m[1], (0.9 + 0.35 * rnd(8, m[2])) * Math.min(1, g * 1.3), 0.35 * Math.sin(m[3] * 2), m[4]);
    ctx.globalAlpha = ga;
  }
  /** The dirge: the waves of sound as they really lie on the road: broad in the middle, thin at the sides, each a little out of true. */
  function dirgeWaves(ctx, s, x, y, ang, sp, len) {
    const T = NOW, Z = zoneAge(s), al = clamp01(Z.age / 0.15) * clamp01(Z.left / 0.2), ga = ctx.globalAlpha; ctx.lineJoin = 'round'; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const u = (T * 0.85 + i / 4) % 1, r = len * (0.08 + 0.9 * u), n = 9, wd = 13 * Math.sin(PI * Math.min(1, u * 1.1 + 0.05)); if (wd < 1) continue; for (let pass = 0; pass < 2; pass++) for (let j = 0; j <= n; j++) { const f = (pass ? n - j : j) / n * 2 - 1, a = ang + f * sp * 0.46, d = r + 5 * Math.sin(f * 7 + T * 14 + i * 2) + (pass ? wd * (1 - f * f) : 0), q = spot(s, x + Math.cos(a) * d, y + Math.sin(a) * d); if (pass || j) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); } ctx.closePath(); }
    ctx.globalAlpha = ga * al; ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = MAG; ctx.fill(); ctx.globalAlpha = ga;
  }
  FX.zone = (function (old) {
    return function (ctx, x, y, s, p, sd) {
      if (LOOK[s.look]) { fxAge(s, p); LOOK[s.look](ctx, x, y, s, p, sd); return; }   // RIVALS (X1)
      if (FLAT > 0 && s.hostile !== false) {
        const look = s.look; fxAge(s, p);
        if (look === 'loom' || look === 'snare') { loomZone(ctx, s, x, y, num(s.w, num(s.width, 190)), num(s.h, num(s.height, 40))); return; }
        if (look === 'woe' || look === 'swarm') { woeZone(ctx, s, x, y, num(s.r, 68)); return; }
        if (look === 'dirge' || look === 'cone') { old(ctx, x, y, s, p, sd); dirgeWaves(ctx, s, x, y, num(s.angle, PI), sprU(s.spread, 0.45), num(s.len, num(s.r, 420))); return; }
      }
      old(ctx, x, y, s, p, sd);
    };
  })(FX.zone);
  FX.enemy_zone = FX.hazard = FX.hostile_zone = FX.zone;
  /* ==== ANIM P2 ULTIMATES END ==== */
  const guard3 = (n, fn) => function (ctx) { if (!ctx) return; const ga = ctx.globalAlpha; try { return fn.apply(null, arguments); } catch (e) { ctx.globalAlpha = ga; warnOnce(n, e); } };
  ART.drawResurrect = guard3('drawResurrect', drawResurrect);
  ART.drawBoom = guard3('drawBoom', drawBoom);
  ART.drawPortal = guard3('drawPortal', drawPortal);
  ART.drawPrologueGlow = guard3('drawPrologueGlow', drawPrologueGlow);
  ART.drawPrologueStrike = guard3('drawPrologueStrike', drawPrologueStrike);
  ART.drawPrologueGear = guard3('drawPrologueGear', drawPrologueGear);
  ART.drawLordStrike = guard3('drawLordStrike', drawLordStrike);
  ART.drawLaneWave = guard3('drawLaneWave', drawLaneWave);
  ART.drawPickupIcon = drawPickupIcon;
  ART.drawAlly = drawAlly;
  ART.drawIcon = drawIcon;
  ART.drawHeart = drawHeart;
  ART.heartShards = heartShards;
  ART.drawHeartShard = drawHeartShard;
  ART.drawRearChevron = drawRearChevron;
  // PLAYTEST2 §3.5, §4.3
  ART.drawRevealItem = function (ctx, id, w, h, t, o) { try { drawRevealItem(ctx, id, num(w, 200), num(h, 240), t, o); } catch (e) { warnOnce('drawRevealItem', e); } };
  ART.drawBossTag = function (ctx, x, y, o) { try { return drawBossTag(ctx, num(x, 0), num(y, 0), o); } catch (e) { warnOnce('drawBossTag', e); return { w: 0, h: 0 }; } };
  // DUEL §4.7 (the Loom of the Fates)
  ART.drawUrn = drawUrn;
  ART.urnShards = urnShards;
  ART.drawUrnShard = drawUrnShard;
  ART.urnBodyPath = urnBodyPath;
  ART.drawSpindle = drawSpindle;
  ART.drawThread = drawThread;
  ART.paintDecal = paintDecal;   // for art_chars: the relic decal on the held weapon (unit ~5 radius at the origin)
  // ids this module draws with dedicated art (for test sheets and debugging)
  ART.fxInfo = function () {
    return {
      projectiles: Object.keys(PJ), effects: Object.keys(FX), allies: Object.keys(ALLY), pickups: Object.keys(PK),
      duelEffects: ['slash_arc', 'hit_spark', 'clash_spark', 'combo_ring', 'break_stars', 'opening', 'perfect', 'dash_trail', 'clash_cue'],
      decals: Object.keys(DECAL),
      icons: { weapon: Object.keys(WI), blessing: Object.keys(BLESS), upgrade: Object.keys(UPG), ability: Object.keys(ABIL), trait: Object.keys(TRAIT), mount: Object.keys(MOUNT), ui: Object.keys(UI) },
    };
  };
  /* RIVALS (RIVALS.md C5, X1): the kit for the pictures of the worlds' own rivals (js/art_rivals_*.js, loaded right after this file). Nothing here is used unless such a file registers something.
   *   K.PJ[kind] = (ctx, x, y, angle, s, sub, hostile)     a shot; core draws it 22 above the road: what stands or rolls on the road moves itself down by 22 (K.road(fn) does it)
   *   K.lane(kind, (ctx, kind, u, s) => …)                 a lane picture, standing on the road at (0, 0): u 0..1 of its life, s = { t seconds, w, lane, q, reduced }; K.laneHalf(s) = half its width as drawn
   *   K.LOOK[look] = (ctx, x, y, s, p, seed)               a ground picture (a zone of that look): s.w s.h or s.r, s.stage, s.winter, s.age, s.left in seconds
   *   K.FX[kind] = (ctx, x, y, s, p, seed)                 an effect; p 0..1
   *   K.WFX[kind] or K.WFX['ab_' + ultimate] = (ctx, s, p, seed)    over the road in css px, places from s.P(x, y, alt, out); say where: K.UP_FX[kind] = 1 | 2 | 3, K.UP_AB[ultimate] = [1 | 3 | 4, seconds after the cast] (core.js, UP_FX)
   *   K.HAND_SHOT[kind] = 'w' | 'o' | 'm'                  the picture of this boss shot starts in his weapon hand, the other one, between both (core.js, HAND_SHOT)
   *   K.RIB[kind] = 0 | 1 | 2 | 3                          the ribbon behind a shot: none, steel, light (when nothing is said), water
   *   K.def(name, w, h, ax, ay, frames, (g, P, f) => …, palette)    a sprite; K.spr / K.blit / K.emblem draw it
   *   K.hero(id, banner, attackWeapon)                     his colour on the badges and his weapon on the oath badge
   *   K.weaponIcon(id, [sprite, turn, frame, size, 'A' | 'B'], evolved);  K.ABIL[id] = K.TRAIT[id] = K.MOUNT[id] = [runner id, (g) => … in a 100 x 100 box] */
  ART.FXKIT = { PJ, FX, WFX, LANE, LOOK, RIB, ABIL, TRAIT, MOUNT, WI, EVOS, BANNER, RUNNER_A, GOD_WI, GOD_BANNER, DECAL, SDEF, PF, LENS, INK, WHITE, HAZ, MAG, TAU, PI, UP_FX: {}, UP_AB: {}, HAND_SHOT: {}, FLAT_SHOT: {},
    get NOW() { return NOW; }, get FLAT() { return FLAT; }, marksOver, marksTop, onMark, marksN: () => MARKS.n,
    lane(kind, fn) { LANE[kind] = fn; RIB[kind] = 0; PJ[kind] = laneShot(kind); },
    laneHalf(s) { const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null; return num(s.w, 66) / 2 * num(f && f.latMul, 1.15); },
    road(fn) { return (ctx, x, y, ang, s, sub, H) => fn(ctx, x, s.view ? y + 22 : y, ang, s, sub, H); },
    weaponIcon(id, row, evolved) { WI[id] = row; if (evolved) EVOS.add(id); },
    hero(id, banner, attack) { BANNER[id] = banner; if (attack) RUNNER_A[id] = attack; },
      num, clamp, clamp01, lerp, eOut, eOut3, eIn2, lEase, hashi, rnd, strHash, hexRgb, rgba, shade, darken, pC, pE, pR, pP, pStar, pal, form, F, F3, inkLine, limb,
      limbQ, ringS, halo, streak, def, spr, blit, blitA, blitR, softSprite, glowS, blobS, puffS, addGlow, frameOf, bucketOf, stand, standAt, sprAt, tOf, salt, missile,
      homingHostile, withSubs, laneShot, flyer, flyerGlow, put, rollFly, onBall, sizeK, onRoad, roadLat, spot, nearAt, lens, warpOn, zoneAge, fxAge, blobPath, remains,
      spotFilm, spotCracks, A_pool, A_puffCloud, A_burnLane, A_strip, A_cone, A_impact, stoneOn, shadowEll, flameAt, flamePath, puffAt, puffLive, puffSet, drawBreath,
      shardPath, sparkOn, dropP, inked, ribPath, ringStroke, flashDisc, spikes, parts, puffs, FX_BURST, FX_CONFETTI, burstLiquid, burstFire, burstStone, burstMagic,
      burstCloth, burstSet, burstCol, burstInk, inkedRing, burstStar, dustPuff, shoutArcs, p3Line, p3Spark, p3Puff, lowRipple, lowCol, lordStones, lordDrops, lordFan,
      lordRip, lpuff, w4Bolt, w4Soul, w4Spout, w4Drops, w4Arc, w4Cracks, w4Rings, w4Flame, gp, unskew, crest, crestRow, seaWave, snakeRun, cloudL, windStreak, boltBody,
      zigP, boltLine, graveHand, kNear, ovr, at3, discBack, hexBack, diamondBack, plaqueBack, shieldBack, laurel, star5, emblem, ico, gCoin, gHeart, gFlowerDrop, gSun,
      gTrident, gBoar, gBull, gDragon, gHounds, gHorseHead, gGorgon, gSandal, gHelm, gOwl, gTemple,
  };
})();
