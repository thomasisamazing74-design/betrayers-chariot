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
  function softSprite(col, kind) {
    const size = kind === 2 ? 48 : 64;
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
  // additive glow, budgeted (DESIGN §14.7: at most 40 per frame)
  let glowFrame = -1, glowCount = 0;
  function addGlow(ctx, col, x, y, r, a) {
    const f = Math.floor(perfNow() / 12);
    if (f !== glowFrame) { glowFrame = f; glowCount = 0; }
    if (glowCount >= 40 || a <= 0.01 || r <= 0) return;
    glowCount++;
    const op = ctx.globalCompositeOperation, ga = ctx.globalAlpha;
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = ga * a;
    blit(ctx, glowS(col), x, y, r);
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
  function isStill(s) { return s.vx === 0 && s.vy === 0 && !s.ay; }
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
    if (!rot && ctx.getTransform) { const m = ctx.getTransform(); if (m && m.b !== 0 && Math.abs(m.b) < 1e-6 && Math.abs(m.c) < 1e-6) ctx.setTransform(m.a, 0, 0, m.d, m.e, m.f); }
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
  function A_pyre(ctx, x, y, R, al, T, on) {
    const ga = ctx.globalAlpha;
    if (R <= 0) return;
    if (!on) {
      ctx.globalAlpha = ga * al * 0.35; ctx.strokeStyle = '#FF7A1A'; ctx.lineWidth = 2; ctx.setLineDash(DASH_SHORT);
      ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.setLineDash(NOD);
      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6 + T * 0.4;
        ctx.globalAlpha = ga * al * 0.6;
        stand(ctx, spr('flame_fire', false, (i + (T * 8 | 0)) % 3), x + Math.cos(a) * R, y + Math.sin(a) * R, 0.35, 0, 2);
      }
      ctx.globalAlpha = ga; return;
    }
    ctx.globalAlpha = ga * al * 0.22; blit(ctx, blobS('#FF8A2A'), x, y, R * 1.15);
    ctx.globalAlpha = ga * al * 0.5; ctx.strokeStyle = '#FFB347'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = '#FFF0B0'; ctx.lineWidth = 1.4; ctx.stroke();
    const n = Math.max(10, Math.min(22, Math.round(R / 5.5)));
    const fs = clamp(R / 75, 0.7, 1.3);
    for (let i = 0; i < n; i++) {
      const a = i * TAU / n + T * 0.25;
      const fl = 0.8 + 0.25 * Math.sin(T * 11 + i * 1.7);
      ctx.globalAlpha = ga * al;
      stand(ctx, spr('flame_fire', false, (i + (T * 10 | 0)) % 3), x + Math.cos(a) * R, y + Math.sin(a) * R, fs * fl, 0, 4 * fs * fl);
    }
    ctx.globalAlpha = ga;
  }
  // rings: 0 bronze shield ring, 1 flowers, 2 notes, 3 notes of the gods, 4 lion's roar, 5 gold shock
  function A_ring(ctx, x, y, R, al, T, look) {
    if (R <= 0.5 || al <= 0) return;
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
      ctx.globalAlpha = ga * al * 0.28; ctx.fillStyle = '#2E5A1E';
      ctx.beginPath(); pR(ctx, x0, y0, w, h, h / 2); ctx.fill();
      ctx.globalAlpha = ga * al * 0.55; ctx.strokeStyle = '#9CD46A'; ctx.lineWidth = 1.6; ctx.setLineDash(DASH_SHORT); ctx.stroke(); ctx.setLineDash(NOD);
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
        blit(ctx, spr('flame_mag', false, (i + (T * 10 | 0)) % 3), px, py, 0.75 + 0.3 * rnd(19, i));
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
    ctx.beginPath(); pR(ctx, x0, y0, w, h, 5); ctx.stroke();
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
    ctx.beginPath(); ctx.moveTo(x, y); arcP(ctx, x, y, len, ang - h, ang + h, true); ctx.closePath();
    ctx.globalAlpha = ga * al * (look === 2 ? 0.5 : (look === 4 ? 0.3 : (hostile ? 0.25 : 0.18))); ctx.fillStyle = fill; ctx.fill();
    ctx.globalAlpha = ga * al * (hostile ? 0.95 : 0.55); ctx.strokeStyle = edge; ctx.lineWidth = hostile ? 2.2 : 1.6; ctx.stroke();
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
      ctx.globalAlpha = ga * al * 0.9; ctx.strokeStyle = MAG; ctx.lineWidth = 2; ctx.stroke();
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
      blitR(ctx, spr('moth', hostile, ((T * 14 + i) | 0) & 1), x + Math.cos(a) * rr, y + Math.sin(a) * rr, a + PI / 2, 0.9, 0.9);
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
      blitR(ctx, spr('flame_mag', false, (i + (T * 12 | 0)) % 3), x + c * len * f, y + s * len * f + Math.sin(T * 17 + i) * wMax * f * 0.5, ang + PI / 2, 0.8, 0.8);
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

  const CLUB = missile('club', { spin: 15, rk: 22 }), VIAL = missile('vial', { spin: 9 }), VENOM_POP = burstH('venom', 40);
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
        A_cloud(ctx, x, y, areaR(s, H ? 60 : 100), li.a, T + salt(s), H ? 2 : (fire ? 1 : 0));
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
    if (zoneSub(sub) || (sub === '' && isStill(s))) { const li = lifeInfo(s); A_puddle(ctx, x, y, areaR(s, H ? 40 : 68), li.a, tOf(s), H, salt(s) * 3 + 1); return; }
    if (burstSub(sub)) { VENOM_POP(ctx, x, y, ang, s, sub, H); return; }
    VIAL(ctx, x, y, ang, s, sub, H);
  };
  PJ.pyre_of_oeta = function (ctx, x, y, ang, s, sub, H) {
    const li = lifeInfo(s);
    const on = !(s.off === true || s.active === false || s.lit === false || s.on === false);
    if (H) { A_cloud(ctx, x, y, areaR(s, 75), li.a, tOf(s), 2); return; }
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
    blit(ctx, spr('tuft', H, 0), x, y + bob, num(s.scale, 1) * kr);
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
      if (!H && CUR_VIEW === 'back') { runnerBack(ctx, name, x, y, s, T); return; }   // BOSSES2 PB, rule 12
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
      blitR(ctx, spr('moth', H, ((T * 14 + salt(s)) | 0) & 1), x, y, ang + PI / 2 * 0, 1, 1);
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
      A_strip(ctx, x, y, num(s.w, num(s.width, 300)), num(s.h, num(s.height, 70)), li.a, tOf(s), 3, -1);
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
    blitR(ctx, spr('flame_mag', false, ((T * 12) | 0) % 3), x, y, ang + PI / 2, 0.6, 0.6);
    blit(ctx, spr('spk_white', false, 0), x, y, 0.6);
  };
  PJ.ember = PJ.wing_gust;
  PJ.sown_teeth = missile('tooth', { host: true, spin: 10 });
  PJ.hecate_orbs = homingHostile('orb', { fps: 12 });
  PJ.wand_bolts = missile('wandbolt', { host: true, fps: 14 });
  PJ.kykeon_spill = function (ctx, x, y, ang, s, sub) {
    if (zoneSub(sub) || (sub === '' && isStill(s))) { const li = lifeInfo(s); A_puddle(ctx, x, y, areaR(s, 75), li.a, tOf(s), true, salt(s) * 3 + 2); return; }
    GOBLET_H(ctx, x, y, ang, s, sub, true);
  };
  PJ.loom_snare = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_strip(ctx, x, y, num(s.w, num(s.width, 190)), num(s.h, num(s.height, 40)), li.a, tOf(s), 1, -1); };
  PJ.whirling_labrys = missile('labrys', { host: true, spin: 12 });
  PJ.pelta_throw = missile('pelta', { host: true, spin: 15, rk: 15 });
  PJ.spectral_riders = function (ctx, x, y, ang, s, sub) { PJ.amazon_riders(ctx, x, y, ang, s, sub, true); };
  PJ.queens_cry = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_cone(ctx, x, y, num(s.angle, ang), sprU(s.spread, PI * 2 / 3), num(s.len, num(s.r, 260)), li.a, tOf(s), 3, li.p); };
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
  PJ.frost_breath = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_cone(ctx, x, y, num(s.angle, ang), sprU(s.spread, 50 * PI / 180), num(s.len, num(s.r, 260)), li.a, tOf(s), 4, li.p); };
  PJ.lift_the_lid = function (ctx, x, y, ang, s, sub) {
    if (sub === 'frost' || sub === 'frost_breath') { PJ.frost_breath(ctx, x, y, ang, s); return; }
    if (sub === 'chaos' || sub === 'chaos_spirits' || sub === 'spirit') { PJ.chaos_spirits(ctx, x, y, ang, s, sub, true); return; }
    PJ.plague_rain(ctx, x, y, ang, s, sub, true);
  };
  PJ.note_ring = function (ctx, x, y, ang, s) { const li = lifeInfo(s); A_noteRing(ctx, x, y, areaR(s, 60), s.gaps, li.a, tOf(s)); };
  PJ.skipping_note = withSubs(missile('note', { host: true, noRot: true, wobble: 10 }), { burst: burstH('skipH', 50) });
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
      if (!h) h = kind.indexOf('enemy') === 0 ? ESHOT : hostileDefault;
    }
    r = [h, sub];
    if (PJR.size < 2000) PJR.set(kind, r);
    return r;
  }
  // RESTYLE §2.2: a cartoon speed smear behind a flying shot (third-person path only, s.view set). Flat fills,
  // no gradient: a tapered colour wedge, a white core and two ink speed lines, in the shot's local units.
  function speedSmear(ctx, x, y, ang, s, H) {
    const sp = num(s.speed, Math.hypot(num(s.vx, 0), num(s.vy, 0))) || 400;
    const sc = num(s.scale, 1), L = clamp(sp * 0.045, 10, 40) * sc, w = 7 * sc;
    const c = Math.cos(ang), sn = Math.sin(ang), px = -sn, py = c;
    const ga = ctx.globalAlpha;
    const wedge = (l, ww) => { ctx.beginPath(); ctx.moveTo(x + px * ww / 2, y + py * ww / 2); ctx.lineTo(x - c * l, y - sn * l); ctx.lineTo(x - px * ww / 2, y - py * ww / 2); ctx.closePath(); };
    ctx.globalAlpha = ga * 0.6; ctx.fillStyle = H ? '#FF2E88' : (typeof s.color === 'string' ? s.color : '#FFC83D'); wedge(L, w); ctx.fill();
    ctx.globalAlpha = ga * 0.85; ctx.fillStyle = WHITE; wedge(L * 0.6, w * 0.45); ctx.fill();
    ctx.globalAlpha = ga;
  }
  function drawProjectile(ctx, kind, x, y, angle, s) {
    if (!ctx) return;
    if (!inited) initFx();
    setRes(ctx, s && s.view ? +s.px : 0);
    s = s || EMPTY;
    const r = resolve(typeof kind === 'string' ? kind : String(kind));
    ctx.save();
    CUR_VIEW = typeof s.view === 'string' ? s.view : null;
    FLAT = flatOf(s); WARP = FLAT > 0 && s.hostile !== true && typeof s.warp === 'function' ? s.warp : null;
    try {
      const H = s.hostile === true;
      if (CUR_VIEW && num(s.alpha, 1) < 1 && s.alpha >= 0) ctx.globalAlpha *= s.alpha;
      if (CUR_VIEW && s.smear !== false && !zoneSub(r[1]) && !burstSub(r[1]) && !isStill(s) && !ALLY_KINDS.has(kind)) speedSmear(ctx, +x || 0, +y || 0, num(angle, 0), s, H);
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
    TINT = null; FLAT = 0; WARP = null;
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
    const ga = ctx.globalAlpha;
    const sp = puffS(col);
    for (let i = 0; i < n; i++) {
      const q = clamp01(p * 1.15 - rnd(seed, i + 5) * 0.15);
      if (q <= 0) continue;
      const a = rnd(seed, i) * TAU;
      const d = R * (0.25 + 0.6 * rnd(seed, i + 13)) * eOut(q);
      const r = R * (0.35 + 0.3 * rnd(seed, i + 17)) * (0.5 + 0.7 * eOut(q));
      ctx.globalAlpha = ga * (a0 || 0.85) * (1 - q) * Math.min(1, q * 6);
      blit(ctx, sp, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - rise * q, r);
    }
    ctx.globalAlpha = ga;
  }
  function ringStroke(ctx, x, y, r, w, col, a) {
    if (r <= 0.3 || a <= 0) return;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a; ctx.strokeStyle = col; ctx.lineWidth = w;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.globalAlpha = ga;
  }
  function flashDisc(ctx, x, y, r, a, col) {
    if (a <= 0 || r <= 0) return;
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * a; blit(ctx, blobS(col || WHITE), x, y, r);
    ctx.globalAlpha = ga;
  }
  function spikes(ctx, x, y, n, r0, r1, a0, seed, col, w, a) {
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
  function FX_BURST(ctx, x, y, R, p, look, sd, col) {
    const L = BLOOK[look] || BLOOK.def;
    const ring = col || L.ring, fill = col || L.fill;
    const ga = ctx.globalAlpha;
    if (R <= 0) return;
    const e = eOut3(p);
    // the blast area, soft
    if (p < 0.6) { ctx.globalAlpha = ga * 0.45 * (1 - p) * (1 - p / 0.6); blit(ctx, blobS(fill), x, y, R * (0.35 + 0.65 * e)); ctx.globalAlpha = ga; }
    if (p < 0.3) flashDisc(ctx, x, y, R * (0.3 + 0.4 * p / 0.3), 1 - p / 0.3, L.fl);
    if (look === 'labours') A_ring(ctx, x, y, R * e, 1 - p, NOW, 5);
    else {
      ringStroke(ctx, x, y, R * e, 3.4 * (1 - p) + 0.8, ring, 1 - p);
    }
    if (look === 'confetti') { FX_CONFETTI(ctx, x, y, p, sd, 16, R); }
    QB.spr = L.part; QB.host = L.host; QB.grav = L.grav; QB.v0 = R * 1.1; QB.v1 = R * 0.9;
    QB.n = R > 90 ? 10 : 7; QB.spin = L.part === 'note' || L.part === 'heart' ? 2 : 10;
    parts(ctx, x, y, p, sd, QB, 1);
    if (L.smoke && p > 0.15) puffs(ctx, x, y, (p - 0.15) / 0.85, sd + 4, 3, L.smoke, R * 0.45, R * 0.3, 0.55);
    if (look === 'shirt' || look === 'fire') {
      const ga2 = ctx.globalAlpha;
      for (let i = 0; i < 7; i++) {
        const a = i * TAU / 7 + rnd(sd, i) * 0.6, d = R * 0.55 * e;
        ctx.globalAlpha = ga2 * (1 - p);
        blit(ctx, spr('flame_fire', false, (i + (NOW * 10 | 0)) % 3), x + Math.cos(a) * d, y + Math.sin(a) * d, 1.2 * (1 - p * 0.5));
      }
      ctx.globalAlpha = ga2;
    }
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
    FX_BURST(ctx, x, y, num(s.r, 60), p, look, sd, look === 'def' ? s.color : null);
  };
  FX.fire = function (ctx, x, y, s, p, sd) {
    // a burning status (looping), or a burst of flame when given a radius
    const k = num(s.r, 14) / 14, ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
    const nm = s.hostile ? 'flame_mag' : 'flame_fire';
    for (let i = 0; i < 3; i++) {
      const ph = (NOW * 1.6 + i / 3 + rnd(sd, i)) % 1;
      ctx.globalAlpha = ga * fade * Math.sin(ph * PI);
      blit(ctx, spr(nm, false, (i + (NOW * 11 | 0)) % 3), x + (i - 1) * 7 * k + Math.sin(NOW * 5 + i) * 2, y - 4 * k - ph * 10 * k, (0.7 + 0.25 * (1 - ph)) * k);
    }
    for (let i = 0; i < 3; i++) {
      const ph = (NOW * 0.9 + i / 3 + rnd(sd, i + 5)) % 1;
      ctx.globalAlpha = ga * fade * (1 - ph);
      blit(ctx, spr(s.hostile ? 'ember_mag' : 'ember', false, 0), x + (rnd(sd, i + 9) - 0.5) * 20 * k + Math.sin(NOW * 3 + i) * 3, y - 10 * k - ph * 26 * k, 1);
    }
    ctx.globalAlpha = ga;
  };
  FX.poison = function (ctx, x, y, s, p, sd) {
    const k = num(s.r, 14) / 14, ga = ctx.globalAlpha, fade = p > 0.85 ? (1 - p) / 0.15 : 1;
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
    const al = 1 - p * p;
    const th = clamp(num(s.thick, 1), 0.5, 3);   // FIX round: Chain Lightning passes thick 1.8 so the hops read on a phone
    for (let pass = 0; pass < 3; pass++) {
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let i = 1; i < n; i++) {
        const f = i / n, off = (rnd(sd + flick, i) - 0.5) * Math.min(26 * th, L * 0.3);
        ctx.lineTo(x + dx * f + nx * off, y + dy * f + ny * off);
      }
      ctx.lineTo(x2, y2);
      ctx.globalAlpha = ga * al * (pass === 0 ? 0.35 : 1);
      ctx.strokeStyle = pass === 0 ? INK : (pass === 1 ? col : WHITE);
      ctx.lineWidth = (pass === 0 ? 6 : (pass === 1 ? 3.4 : 1.2)) * th;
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
    const R = num(s.r, 30), col = s.color || '#FFD66B', ga = ctx.globalAlpha;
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
  FX.slam = function (ctx, x, y, s, p, sd) {
    // a ground impact: crack ring, dust and rock chips
    const R = num(s.r, 60), col = s.hostile === false ? '#FFD66B' : MAG, e = eOut3(p);
    ringStroke(ctx, x, y, R * e, 7 * (1 - p) + 2, INK, (1 - p) * 0.85);
    ringStroke(ctx, x, y, R * e, 3.6 * (1 - p) + 1, col, 1 - p);
    const ga = ctx.globalAlpha;
    ctx.globalAlpha = ga * (1 - p) * 0.8; ctx.strokeStyle = '#2A2018'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + rnd(sd, i); const r1 = R * 0.7 * Math.min(1, p * 3); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r1 * 0.5 + 4, y + Math.sin(a) * r1 * 0.5); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); }
    ctx.stroke(); ctx.globalAlpha = ga;
    puffs(ctx, x, y, p, sd, 5, '#B89060', R * 0.55, 18, 0.7);
    parts(ctx, x, y, p, sd + 3, Q_STONE, R / 60);
  };
  FX.stomp = FX.slam; FX.impact = FX.slam;   // RESTYLE: FX.impact is redefined below as the hit-point burst FX.crash_landing = FX.slam; FX.scuttle_stomp = FX.slam; FX.quake = FX.slam;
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
    // jaws snap shut: two rows of fangs closing (magenta)
    const R = num(s.r, 22), a = num(s.angle, PI), ga = ctx.globalAlpha;
    const close = eOut(Math.min(1, p * 2.4)), gap = R * 0.9 * (1 - close);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.globalAlpha = ga * (p < 0.7 ? 1 : (1 - p) / 0.3);
    for (let side = -1; side <= 1; side += 2) {
      ctx.beginPath();
      ctx.moveTo(-R, side * (gap + 2));
      for (let i = 0; i < 4; i++) { const fx = -R + (i + 0.5) * R / 2; ctx.lineTo(fx, side * (gap - R * 0.38)); ctx.lineTo(fx + R / 4, side * (gap + 2)); }
      ctx.lineTo(R, side * (gap + 2)); ctx.lineTo(R, side * (gap + 7)); ctx.lineTo(-R, side * (gap + 7)); ctx.closePath();
      ctx.fillStyle = WHITE; ctx.fill(); ctx.lineWidth = 1.6; ctx.strokeStyle = MAG; ctx.stroke();
    }
    ctx.restore(); ctx.globalAlpha = ga;
    if (p > 0.35) spikes(ctx, x, y, 5, 4, R * (0.6 + p), a, sd, MAG, 1.6, 1 - p);
  };
  FX.triple_bite = function (ctx, x, y, s, p, sd) {
    const a = num(s.angle, PI), r = num(s.r, 22), d = r * 1.6;
    for (let i = -1; i <= 1; i++) {
      const q = clamp01(p * 1.4 - (i + 1) * 0.12);
      if (q <= 0) continue;
      const aa = a + i * 0.5;
      SCR_FX.r = r * 0.8; SCR_FX.angle = aa;
      FX.bite(ctx, x + Math.cos(aa) * d * 0.5, y + Math.sin(aa) * d * 0.5, SCR_FX, q, sd + i);
    }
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
    if (look === 'puddle' || look === 'pool') { A_puddle(ctx, x, y, num(s.r, 60), a, NOW, host, (sd % 97) * 0.1); return; }
    if (look === 'strip' || look === 'lane' || look === 'burning' || look === 'fire') { A_strip(ctx, x, y, num(s.w, num(s.width, 300)), num(s.h, num(s.height, 70)), a, NOW, host ? 3 : 2, -1); return; }
    if (look === 'loom' || look === 'snare') { A_strip(ctx, x, y, num(s.w, num(s.width, 190)), num(s.h, num(s.height, 40)), a, NOW, host ? 1 : 0, -1); return; }
    if (look === 'woe' || look === 'swarm') { A_swarm(ctx, x, y, num(s.r, 68), 6, a, NOW, host); return; }
    if (look === 'dirge' || look === 'cone') { A_cone(ctx, x, y, num(s.angle, PI), sprU(s.spread, 0.45), num(s.len, num(s.r, 420)), a, NOW, host ? 2 : 0, -1); return; }
    if (look === 'fire_ring' || look === 'pyre') { A_pyre(ctx, x, y, num(s.r, 75), a, NOW, true); return; }
    A_cloud(ctx, x, y, num(s.r, 80), a, NOW + (sd % 13), host ? 2 : (look === 'burn' ? 1 : 0));
  };
  FX.enemy_zone = FX.zone; FX.hazard = FX.zone; FX.hostile_zone = FX.zone; FX.venom_cloud = function (ctx, x, y, s, p, sd) { SCR_FX.r = num(s.r, 100); SCR_FX.hostile = !!s.hostile; SCR_FX.look = 'cloud'; FX.zone(ctx, x, y, SCR_FX, p, sd); SCR_FX.hostile = false; SCR_FX.look = ''; };
  FX.note_ring = function (ctx, x, y, s, p, sd) { A_noteRing(ctx, x, y, num(s.r, 60), s.gaps, p > 0.85 ? (1 - p) / 0.15 : 1, NOW); };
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
  FX.shockwave = function (ctx, x, y, s, p, sd) { FX_BURST(ctx, x, y, num(s.r, 120), p, s.hostile ? 'hostile' : 'labours', sd, null); };
  FX.soul = function (ctx, x, y, s, p) { soul(ctx, x, y, p, 1); };
  const COL_GOLD = { color: '#FFD54A' }, COL_BLUE = { color: '#4DA3FF' };
  const SCR_FX = { r: 0, angle: 0, x2: 0, y2: 0, gold: false, hostile: false, look: '' };

  // weapon and ability ids drawn as effects: their area visual at progress p
  const SCR = { t: 0, r: 0, radius: 0, maxR: 0, life: 1, maxLife: 1, angle: 0, spread: undefined, len: undefined, range: undefined, w: undefined, h: undefined, width: undefined, height: undefined, x2: undefined, y2: undefined, points: undefined, targets: undefined, gaps: undefined, evolved: false, hostile: false, scale: 1, vx: 0, vy: 0, uid: 0, size: undefined, square: false, count: undefined };
  const GROW = new Set(['hoplon_bash', 'moly_bloom', 'lyre_pulse', 'lyre_of_the_gods', 'nemean_roar', 'song_of_stillness']);
  function pjAsEffect(h, sub, grow, id, ctx, x, y, s, p) {
    for (const k in SCR) if (k !== 't' && k !== 'life' && k !== 'maxLife' && k !== 'vx' && k !== 'vy' && k !== 'maxR') SCR[k] = s[k] !== undefined ? s[k] : (k === 'scale' ? 1 : (k === 'r' || k === 'radius' || k === 'angle' || k === 'uid' ? 0 : (k === 'evolved' || k === 'hostile' || k === 'square' ? false : undefined)));
    SCR.t = NOW; SCR.life = 1 - p; SCR.maxLife = 1;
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
    s = s || EMPTY;
    NOW = clock();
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
    FLAT = 0; WARP = null;
    ctx.restore();
  }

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
    const R = num(s.r, 34) * num(s.scale, 1);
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
  function inkedRing(ctx, x, y, rx, ry, w, col, a) {
    if (rx < 0.5 || a <= 0) return;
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
    const R = num(s.r, 34), a = p > 0.45 ? (1 - p) / 0.55 : 1, q = eOut(p);
    inkedRing(ctx, x, y, R * (0.4 + 0.85 * q), R * (0.4 + 0.85 * q), 3.4 * (1 - p) + 0.6, '#FFF3D0', a * 0.85);
    for (let i = 0; i < 4; i++) { const t = PI * (0.12 + 0.25 * i) * (i < 2 ? 1 : 1) + (i === 1 ? 0.25 : i === 2 ? -0.05 : 0); dustPuff(ctx, x + Math.cos(t) * R * (0.5 + 0.8 * q), y + Math.sin(t) * R * 0.5 * q, R * (0.27 - 0.03 * (i & 1)) * (1 - p * 0.65), a); }
  };
  // a low attack jumped over: a faint blue ring under the runner; and the flat wave a low attack leaves when it lands
  FX.low_clear = function (ctx, x, y, s, p) { const R = num(s.r, 34); inkedRing(ctx, x, y, R * (0.5 + 0.9 * eOut(p)), R * (0.5 + 0.9 * eOut(p)), 3 * (1 - p) + 0.6, lowCol(), (1 - p) * 0.75); };
  function lowRipple(ctx, x, y, R, a, T) {   // a rolling wave: ink, blue crest, white inner line, small wavelets
    if (R <= 1 || a <= 0) return;
    const ga = ctx.globalAlpha, w = clamp(R * 0.12, 5, 13), n = 40;
    ctx.globalAlpha = ga * a; ctx.lineJoin = 'round';
    ctx.beginPath(); for (let i = 0; i <= n; i++) { const t = i / n * TAU, r = R + Math.sin(t * 10 + T * 12) * w * 0.28; if (i) ctx.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r); else ctx.moveTo(x + r, y); } ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = w + 5; ctx.stroke(); ctx.strokeStyle = lowCol(); ctx.lineWidth = w; ctx.stroke(); ctx.strokeStyle = WHITE; ctx.lineWidth = w * 0.3; ctx.stroke();
    if (R > 26) { ctx.globalAlpha = ga * a * 0.55; ctx.beginPath(); ctx.arc(x, y, R - w * 1.7, 0, TAU); ctx.strokeStyle = lowCol(); ctx.lineWidth = w * 0.4; ctx.stroke(); }
    ctx.globalAlpha = ga;
  }
  FX.low_wave = function (ctx, x, y, s, p) { lowRipple(ctx, x, y, num(s.r, 90) * (0.2 + 0.8 * eOut(p)), p > 0.6 ? (1 - p) / 0.4 : 1, NOW); };
  const ringFx = FX.enemy_ring;
  FX.enemy_ring = function (ctx, x, y, s, p, sd) {
    if (!s.low || (Array.isArray(s.gaps) && s.gaps.length)) { ringFx(ctx, x, y, s, p, sd); return; }
    lowRipple(ctx, x, y, num(s.r, 60), p > 0.85 ? (1 - p) / 0.15 : 1, NOW);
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
  function drawLordStrike(ctx, att, u, s) {
    if (!(u >= 0 && u < 1)) return;
    if (!inited) initFx();
    s = s || EMPTY; const sc = num(s.scale, 1), ga = ctx.globalAlpha, e = eOut3(clamp01(u * 2.4)), a = u > 0.45 ? (1 - u) / 0.55 : 1;
    strikePersp.bx = s.bx != null ? +s.bx : null; strikePersp(sc);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.globalAlpha = ga * a;
    if (att === 'spear_thrust') {
      // a lance of light along the stripe, widening towards the runner, a hit star at its end
      const D = 300 * e, p = gp(D, 0), w = 13 * Math.min(1.9, p[2]), tail = gp(D * Math.max(0, u * 1.8 - 0.5), 0), y0 = lerp(-58, 0, clamp01(u * 2)), ty = Math.max(y0, tail[1] - 20);
      for (const q of [[INK, 1.3, 7], ['#E4322B', 1, 0], ['#FFD9A0', 0.55, -3], ['#FFFFFF', 0.24, -6]]) { ctx.fillStyle = q[0]; ctx.beginPath(); ctx.moveTo(-3 * q[1], ty); ctx.lineTo(-w * q[1], p[1] - 22 * p[2]); ctx.lineTo(0, p[1] + 16 * p[2] + q[2]); ctx.lineTo(w * q[1], p[1] - 22 * p[2]); ctx.lineTo(3 * q[1], ty); ctx.closePath(); ctx.fill(); }
      for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) { const b = gp(D * (0.45 + 0.3 * i), sd * (30 + i * 8)), c = gp(D * (0.75 + 0.25 * i), sd * (30 + i * 8)); p3Line(ctx, (q) => { q.moveTo(b[0], b[1]); q.lineTo(c[0], c[1]); }, 2.4, '#FFFFFF', 3); }
    } else if (att === 'shield_wall') {
      const R = 60 + 130 * e;
      for (const q of [[INK, 25], ['#C9702A', 18], ['#FFC83D', 10], ['#FFF6D0', 3.4]]) { ctx.beginPath(); for (let i = 0; i <= 18; i++) { const b = (i / 18 - 0.5) * 110 / 57.3, g = gp(Math.cos(b) * R, Math.sin(b) * R); ctx.lineTo(g[0], g[1] - 20 * g[2]); } ctx.strokeStyle = q[0]; ctx.lineWidth = q[1] * (1 - 0.4 * u); ctx.stroke(); }
      for (let i = 0; i < 6; i++) { const b = (i / 5 - 0.5) * 1.8, g = gp(Math.cos(b) * (R + 26), Math.sin(b) * (R + 26)); p3Spark(ctx, g[0], g[1] - 24 * g[2], 9 * (1 - u * 0.5), i & 1 ? '#FFFFFF' : P3.GOLD); }
    } else if (att === 'spear_reap') {
      // low, so blue as its telegraph: the blade's trail from his left to his right a hand above the road
      const b1 = -1.75 + 3.5 * eOut(clamp01(u * 2)), b0 = Math.max(-1.75, b1 - 2.7 * (1 - clamp01(u * 1.3 - 0.3)));
      if (b1 > b0) for (const q of [[INK, 23, 0], [lowCol(), 16, 0], ['#FFFFFF', 6, 7]]) { ctx.beginPath(); for (let i = 0; i <= 22; i++) { const b = lerp(b0, b1, i / 22), g = gp(Math.cos(b) * (205 + q[2]), Math.sin(b) * (205 + q[2])); ctx.lineTo(g[0], g[1] - 7); } ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.stroke(); }
      const g = gp(Math.cos(b1) * 205, Math.sin(b1) * 205); p3Spark(ctx, g[0], g[1] - 7, 15, '#FFFFFF');
    } else if (att === 'war_stomp') {
      // cracks run out from under his foot, slabs jump; the rolling wave itself is core's low ring
      const o = gp(70, 0);
      for (let i = 0; i < 9; i++) { const b = i * TAU / 9 + 0.2, L = (70 + 55 * rnd(5, i)) * e, c = Math.cos(b), n = Math.sin(b), m = gp(70 + c * L * 0.55, n * L * 0.55 + (i & 1 ? 9 : -9)), g = gp(70 + c * L, n * L), w = 5 * m[2]; ctx.beginPath(); ctx.moveTo(o[0] - n * w, o[1] - w * 0.4); ctx.lineTo(m[0] + w * 0.7, m[1]); ctx.lineTo(g[0], g[1]); ctx.lineTo(m[0] - w * 0.7, m[1] + w * 0.5); ctx.lineTo(o[0] + n * w, o[1] + w * 0.4); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); ctx.strokeStyle = P3.EMB; ctx.lineWidth = 1.4; ctx.stroke(); }
      for (let i = 0; i < 7; i++) { const b = i * TAU / 7, g = gp(70 + Math.cos(b) * 95 * e, Math.sin(b) * 95 * e), up = 60 * Math.sin(Math.min(1, u * 1.5) * PI) * (0.5 + 0.6 * rnd(9, i)); if (i & 1) { ctx.save(); ctx.translate(g[0], g[1] - up); ctx.rotate(i + u * 5); ctx.beginPath(); pP(ctx, [-7, -4, 3, -7, 8, 1, 1, 7, -6, 5]); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#7A6660'; ctx.fill(); ctx.restore(); } else p3Puff(ctx, g[0], g[1] - 5, 19 * g[2] * (1 - u * 0.3), 1, i); }
    } else if (att === 'war_shout' || att === 'war_cry' || att === 'plant_spear') {
      for (let i = 0; i < 3; i++) { const v = clamp01(u * 1.5 - i * 0.22); if (v <= 0 || v >= 1) continue; const R = 30 + 150 * eOut(v); inkedRing(ctx, 0, -84, R, R * 0.62, 9 * (1 - v) + 2, i === 1 ? '#FFD98A' : P3.RED, (1 - v) * 1.1 > 1 ? 1 : (1 - v) * 1.1); }
    } else worldStrike(ctx, att, u, e, s);
    ctx.restore();
  }

  // ---- WORLDS C.1-C.3: the blows of Hades, Poseidon and Zeus. Low blows keep the blue of their warnings.
  // a jagged bolt between two points: gold edge, ink, white core. n = zigzags, w = width, sd = shape
  function w4Bolt(ctx, x0, y0, x1, y1, w, sd, col) {
    const n = 5, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let i = 1; i < n; i++) { const q = i / n, o = ((i + sd) & 1 ? 1 : -1) * L * 0.055 * (0.4 + 1.1 * rnd(sd * 7 + 1, i)); ctx.lineTo(x0 + dx * q + nx * o, y0 + dy * q + ny * o); }
    ctx.lineTo(x1, y1); const j = ctx.lineJoin; ctx.lineJoin = 'miter';
    for (const q of [[INK, w + 5], [col || P3.GOLD, w], ['#FFFFFF', w * 0.42]]) { ctx.strokeStyle = q[0]; ctx.lineWidth = q[1]; ctx.stroke(); }
    ctx.lineJoin = j;
  }
  // a shade: hood, trailing tail, two dark eyes and a wailing mouth. (x, y) = the middle of its head
  function w4Soul(ctx, x, y, r, j, col) {
    const w = Math.sin(NOW * 7 + j * 2.1) * r * 0.3;
    ctx.beginPath(); ctx.moveTo(x - r, y + r * 0.2); ctx.quadraticCurveTo(x - r, y - r * 1.15, x, y - r * 1.15); ctx.quadraticCurveTo(x + r, y - r * 1.15, x + r, y + r * 0.2);
    ctx.quadraticCurveTo(x + r * 0.9, y + r * 1.3, x + r * 0.6 + w, y + r * 2.5); ctx.lineTo(x + r * 0.2 + w * 0.6, y + r * 1.7); ctx.lineTo(x - r * 0.15 + w, y + r * 2.8); ctx.lineTo(x - r * 0.45, y + r * 1.6); ctx.lineTo(x - r * 0.9 + w * 0.5, y + r * 2.1); ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = Math.max(2, r * 0.3); ctx.stroke(); ctx.fillStyle = col || '#A98AF0'; ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); pE(ctx, x - r * 0.4, y - r * 0.62, r * 0.3, r * 0.2, -0.5); ctx.fill();
    ctx.fillStyle = '#1E1040'; ctx.beginPath(); pE(ctx, x - r * 0.4, y - r * 0.1, r * 0.2, r * 0.32, 0.2); pE(ctx, x + r * 0.4, y - r * 0.1, r * 0.2, r * 0.32, -0.2); pE(ctx, x, y + r * 0.62, r * 0.22, r * 0.38, 0); ctx.fill();
  }
  // a column of water, r wide at its foot, h high, foam on top
  function w4Spout(ctx, x, y, r, h, sd) {
    if (h < 2) return; const wb = Math.sin(NOW * 20 + sd) * r * 0.08;
    ctx.beginPath(); ctx.moveTo(x - r, y); ctx.quadraticCurveTo(x - r * 0.42 + wb, y - h * 0.3, x - r * 0.62, y - h); ctx.lineTo(x + r * 0.62, y - h); ctx.quadraticCurveTo(x + r * 0.42 + wb, y - h * 0.3, x + r, y); ctx.quadraticCurveTo(x, y + r * 0.42, x - r, y); ctx.closePath();
    ctx.strokeStyle = INK; ctx.lineWidth = 4.4; ctx.stroke(); ctx.fillStyle = '#2F9AC8'; ctx.fill();
    ctx.fillStyle = '#9FEBF6'; ctx.beginPath(); ctx.moveTo(x - r * 0.62, y - 2); ctx.quadraticCurveTo(x - r * 0.2 + wb, y - h * 0.35, x - r * 0.34, y - h); ctx.lineTo(x - r * 0.02, y - h); ctx.quadraticCurveTo(x + r * 0.02 + wb, y - h * 0.35, x - r * 0.22, y); ctx.closePath(); ctx.fill();
    for (let p = 0; p < 2; p++) { ctx.fillStyle = p ? '#FFFFFF' : INK; ctx.beginPath(); for (let i = 0; i < 5; i++) pC(ctx, x + (i - 2) * r * 0.36, y - h - (i === 2 ? r * 0.3 : i & 1 ? r * 0.16 : 0) + Math.sin(NOW * 18 + i * 2) * 2, r * 0.32 + (p ? 0 : 2.4)); for (let i = 0; i < 4; i++) pC(ctx, x + (i - 1.5) * r * 0.62, y + r * 0.08, r * 0.24 + (p ? 0 : 2.2)); ctx.fill(); }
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
  function w4Rings(ctx, u, cols, y, R1, R0) { for (let i = 0; i < 3; i++) { const v = clamp01(u * 1.5 - i * 0.22); if (v <= 0 || v >= 1) continue; const R = (R0 || 30) + (R1 || 150) * eOut(v); inkedRing(ctx, 0, y, R, R * 0.62, 9 * (1 - v) + 2, cols[i % cols.length], Math.min(1, (1 - v) * 1.1)); } }
  function w4Flame(ctx, x, y, w, h, cols, j) {
    if (h < 4) return;
    for (let p = 0; p < 3; p++) { const k = [1, 0.7, 0.38][p], lean = Math.sin(NOW * 9 + j * 1.7) * w * 0.3; ctx.beginPath(); ctx.moveTo(x - w * k * 0.5, y); ctx.quadraticCurveTo(x - w * k * 0.6, y - h * k * 0.5, x + lean * k, y - h * k); ctx.quadraticCurveTo(x + w * k * 0.62, y - h * k * 0.42, x + w * k * 0.5, y); ctx.closePath(); if (!p) { ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); } ctx.fillStyle = cols[p]; ctx.fill(); }
  }
  const SOULF = ['#1FA878', '#5CF2A0', '#EFFFF0'];
  function worldStrike(ctx, att, u, e, s) {
    const still = !!s.reduced;
    if (att === 'fork_lunge' || att === 'tide_lunge') {
      const sea = att === 'tide_lunge', D = 300 * e, p = gp(D, 0), w = (sea ? 16 : 6.5) * Math.min(1.9, p[2]), tail = gp(D * Math.max(0, u * 1.8 - 0.5), 0), y0 = lerp(-58, 0, clamp01(u * 2)), ty = Math.max(y0, tail[1] - 20), C = sea ? ['#1C86C8', '#8CF5E4'] : ['#7B3FF2', '#C9B4FF'];
      for (const ln of sea ? [0] : [-1, 1]) { const ox = ln * 11 * p[2], tx = ln * 5; for (const q of [[INK, 1.3, 7], [C[0], 1, 0], [C[1], 0.55, -3], ['#FFFFFF', 0.24, -6]]) { ctx.fillStyle = q[0]; ctx.beginPath(); ctx.moveTo(tx - 3 * q[1], ty); ctx.lineTo(ox - w * q[1], p[1] - 22 * p[2]); ctx.lineTo(ox, p[1] + 16 * p[2] + q[2]); ctx.lineTo(ox + w * q[1], p[1] - 22 * p[2]); ctx.lineTo(tx + 3 * q[1], ty); ctx.closePath(); ctx.fill(); } }
      if (sea) w4Drops(ctx, p[0], p[1], 9, u, 58 * p[2], 60, ['#FFFFFF', '#8CF5E4'], 3);
      else for (const sd of [-1, 1]) for (let i = 0; i < 2; i++) { const b = gp(D * (0.45 + 0.3 * i), sd * (30 + i * 8)); p3Spark(ctx, b[0], b[1] - 10, 8 * (1 - u * 0.5), '#7CFFE0'); }
    } else if (att === 'bolt_lance') {
      const D = 250 * eOut(clamp01(u * 5)), p = gp(D, 0), j = still ? 0 : Math.floor(u * 12);
      w4Bolt(ctx, -8, -64, p[0], p[1], 12 * Math.min(1.6, p[2]) * (1 - u * 0.5), 31 + j);
      if (u > 0.08) { const q = clamp01((u - 0.08) * 1.6); burstStar(ctx, p[0], p[1], 9, 11 * p[2], 27 * p[2] * eOut(q), j, 1); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#FFE36B'; ctx.fill(); burstStar(ctx, p[0], p[1], 7, 5 * p[2], 14 * p[2] * eOut(q), j + 1, 1); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
    } else if (att === 'fork_reap') {
      const b = w4Arc(ctx, 205, [[INK, 23, 0], [lowCol(), 16, 0], ['#FFFFFF', 5, 7]], e, u, '#7CFFE0');
      for (let i = 1; i < 4; i++) { const g = gp(Math.cos(b - i * 0.42) * 205, Math.sin(b - i * 0.42) * 205); if (b - i * 0.42 > -1.75) w4Flame(ctx, g[0], g[1] - 8, 14 * (1 - u * 0.6), 34 * (1 - u * 0.6), SOULF, i); }
    } else if (att === 'tide_reap') {
      const b = w4Arc(ctx, 210, [[INK, 27, 0], [lowCol(), 20, 0], ['#FFFFFF', 7, 9]], e, u, '#FFFFFF');
      for (let p = 0; p < 2; p++) { ctx.fillStyle = p ? '#FFFFFF' : INK; ctx.beginPath(); for (let i = 0; i < 8; i++) { const c = b - i * 0.2; if (c < -1.75) break; const g = gp(Math.cos(c) * 218, Math.sin(c) * 218); pC(ctx, g[0], g[1] - 12 - (i % 3) * 3, (8 - i * 0.6) * (1 - u * 0.4) + (p ? 0 : 2.2)); } ctx.fill(); }
    } else if (att === 'sky_sweep') {
      const b = w4Arc(ctx, 215, [[INK, 21, 0], [lowCol(), 14, 0], ['#FFFFFF', 5, 5]], e, u, '#FFE36B', 1.85), j = still ? 0 : Math.floor(u * 14);
      for (let i = 0; i < 4; i++) { const c = b - 0.24 - i * 0.44; if (c < -1.85) break; const g = gp(Math.cos(c) * 200, Math.sin(c) * 200), h = gp(Math.cos(c - 0.16) * 246, Math.sin(c - 0.16) * 246); w4Bolt(ctx, g[0], g[1] - 26, h[0], h[1] - 2, 3.4, i + j * 5); }
    } else if (att === 'cerberus_bites') {
      const g = gp(18, -34); for (const sd of [-1, 0, 1]) p3Puff(ctx, g[0] + sd * 24, g[1], 14 * (1 - u * 0.4), 1 - u, sd + 1);
    } else if (att === 'soul_tide' || att === 'breaker' || att === 'ground_current' || att === 'flood_road') {
      const sea = att === 'breaker' || att === 'flood_road', C = sea ? ['#FFFFFF', '#8CF5E4', '#2F9AC8'] : att === 'soul_tide' ? ['#C9B4FF', '#8A5AE0', '#5CF2D6'] : ['#FFFFFF', '#FFE36B', '#BFEFFF'];
      for (let i = 0; i < 2; i++) { const v = clamp01(u * 1.4 - i * 0.25); if (v <= 0 || v >= 1) continue; const g = gp(60, 0), R = 40 + 120 * eOut(v); inkedRing(ctx, 0, g[1], R, R * 0.34, 8 * (1 - v) + 2, C[i], 1 - v); }
      if (sea) for (const sd of [-1, 0, 1]) { const g = gp(52, sd * 58); w4Spout(ctx, g[0], g[1], 17, (att === 'breaker' ? 46 : 70) * Math.sin(clamp01(u * 1.15) * PI), sd + 2); }
      else if (att === 'soul_tide') for (const sd of [-1, 0, 1]) { const g = gp(40, sd * 56); ctx.save(); ctx.globalAlpha *= 1 - u; w4Soul(ctx, g[0], g[1] - 40 - 50 * u, 13, sd + 1); ctx.restore(); }
      else { w4Cracks(ctx, e, u, '#FFE36B', null, 12); for (const sd of [-1, 1]) { const g = gp(70, sd * 30), h = gp(140 * e + 20, sd * 92); w4Bolt(ctx, g[0], g[1] - 4, h[0], h[1] - 4, 5 * (1 - u * 0.6), (still ? 0 : Math.floor(u * 12) * 3) + sd + 1); } }
      if (att === 'flood_road') { const D = 420 * eOut(u), a = gp(D, -96), b = gp(D, 96); for (let p = 0; p < 2; p++) { ctx.fillStyle = p ? '#FFFFFF' : INK; ctx.beginPath(); for (let i = 0; i <= 9; i++) pC(ctx, lerp(a[0], b[0], i / 9), a[1] + Math.sin(i * 2 + NOW * 8) * 3, 9 * a[2] * 0.7 + (p ? 0 : 2.4)); ctx.fill(); } }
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
      else if (u < 0.8) {   // the sky answers the raised bolt; falling_bolts lands at the runner, so here only the bolt in his hand crackles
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
  // C.1: one lane of a whole-lane wave, standing on the road at (0, 0), s.w wide, seen by the runner it comes at. A strike lies along the
  // whole lane instead: s.q holds its road rectangle (near-left, far-left, far-right, near-right in local units).
  function drawLaneWave(ctx, att, u, s) {
    if (!inited) initFx(); s = s || EMPTY; NOW = clock();
    const f = G.CAM && G.CAM.frame ? G.CAM.frame() : null, half = num(s.w, 66) / 2 * num(f && f.latMul, 1.15), q = s.q, T = num(s.t, NOW), j = num(s.lane, 0);
    ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (att === 'soul_tide') {
      ctx.fillStyle = 'rgba(74,46,138,0.55)'; ctx.beginPath(); pE(ctx, 0, 0, half, half * 0.3, 0); ctx.fill();
      for (let i = 0; i < 5; i++) { const o = [[-0.62, 52, 11], [0.6, 56, 11], [0, 66, 12], [-0.32, 34, 13], [0.34, 32, 13]][i]; w4Soul(ctx, o[0] * half + Math.sin(T * 5 + i) * 3, -o[1] + Math.sin(T * 8 + i * 2) * 4, o[2], i + j, ['#7B5AC8', '#7B5AC8', '#8FE8D8', '#A98AF0', '#B79CF6'][i]); }
    } else if (att === 'breaker') {   // low: it comes up to the knee, so the jump over it reads
      const h = 34 + 3 * Math.sin(T * 9 + j);
      ctx.beginPath(); ctx.moveTo(-half - 1, 5); ctx.lineTo(-half - 1, -h); ctx.lineTo(half + 1, -h); ctx.lineTo(half + 1, 5); ctx.closePath(); ctx.fillStyle = '#176A8C'; ctx.fill();
      ctx.fillStyle = '#2FB0D8'; ctx.beginPath(); ctx.moveTo(-half - 1, -h); ctx.lineTo(half + 1, -h); ctx.lineTo(half + 1, -h * 0.55); for (let i = 4; i >= 0; i--) ctx.quadraticCurveTo(lerp(-half, half, (i + 0.5) / 5), -h * 0.15 - 4 * Math.sin(T * 8 + i), lerp(-half, half, i / 5) - (i ? 0 : 1), -h * 0.55); ctx.closePath(); ctx.fill();
      for (let p = 0; p < 2; p++) { ctx.fillStyle = p ? '#FFFFFF' : INK; ctx.beginPath(); for (let i = 0; i < 6; i++) { const x = lerp(-half, half, i / 5); pC(ctx, x, -h - 1 + Math.sin(T * 11 + i * 1.9 + j) * 2.4, 8.6 + (p ? 0 : 2.6)); } ctx.fill(); }
      ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); for (let i = 0; i < 6; i++) pC(ctx, lerp(-half, half, i / 5), 3 + Math.sin(T * 9 + i) * 1.4, 5.4); ctx.fill();
      w4Drops(ctx, 0, -h, 4, (T * 1.8 + j * 0.3) % 1, half, 22, ['#FFFFFF', '#8CF5E4'], j + 2);
    } else {
      const a = u > 0.5 ? (1 - u) * 2 : 1, st = att === 'storm_lanes', k = s.reduced ? 0 : Math.floor(u * 8), Q = q && q.length === 8 ? q : [-half, 20, -half * 0.5, -60, half * 0.5, -60, half, 20];
      const at = (g, l) => [lerp(lerp(Q[0], Q[2], g), lerp(Q[6], Q[4], g), l), lerp(Q[1], Q[3], g)]; ctx.globalAlpha *= clamp01(a);
      ctx.beginPath(); ctx.moveTo(Q[0], Q[1]); ctx.lineTo(Q[2], Q[3]); ctx.lineTo(Q[4], Q[5]); ctx.lineTo(Q[6], Q[7]); ctx.closePath(); ctx.fillStyle = st ? '#FFE36B' : lowCol(); const g0 = ctx.globalAlpha; ctx.globalAlpha = g0 * (st ? 0.6 : 0.75); ctx.fill(); ctx.globalAlpha = g0;
      if (st) for (let i = 2; i >= 0; i--) { const p = at([0.12, 0.45, 0.74][i], 0.5), z = Math.max(0.22, Math.abs(at([0.12, 0.45, 0.74][i], 1)[0] - at([0.12, 0.45, 0.74][i], 0)[0]) / (2 * half)); w4Bolt(ctx, p[0] + 26 * z, p[1] - 270 * z, p[0], p[1], 11 * z, i * 4 + k + j); burstStar(ctx, p[0], p[1], 8, 10 * z, 26 * z, i, 1); ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill(); }
      else for (const l of [0.3, 0.7]) { ctx.beginPath(); for (let i = 0; i <= 9; i++) { const g = Math.pow(i / 9, 1.7), p = at(1 - g, clamp01(l + (i & 1 ? 1 : -1) * (0.08 + 0.2 * rnd(k * 3 + 2, i)))); if (i) ctx.lineTo(p[0], p[1] - 3 * g); else ctx.moveTo(p[0], p[1]); } ctx.lineJoin = 'miter'; for (const c of [[INK, 8], ['#FFE36B', 5], ['#FFFFFF', 2]]) { ctx.strokeStyle = c[0]; ctx.lineWidth = c[1]; ctx.stroke(); } }
    }
    ctx.restore();
  }
  const LW = { t: 0, w: 66, lane: 0, view: 'back', q: null, reduced: false }, LWQ = new Array(8), LWA = {}, LWB = {};
  function laneShot(kind) {
    return function (ctx, x, y, ang, s) {
      LW.w = num(s.width, 66); LW.lane = num(s.lane, 0); LW.t = num(s.t, NOW); LW.q = null; LW.reduced = !!s.reduced;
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
  for (const k of ['fork_lunge', 'fork_reap', 'grave_quake', 'dead_wail', 'helm_veil', 'don_helm', 'open_graves', 'tide_lunge', 'tide_reap', 'steed_charge', 'earth_shaker', 'deep_call', 'raise_tide', 'flood_road', 'bolt_lance', 'sky_sweep', 'eagle_dive', 'thunderclap', 'gather_storm', 'call_eagle', 'call_storm', 'kings_wrath']) FX[k] = NOFX;
  FX.geysers = function (ctx, x, y, s, p, sd) { ctx.lineJoin = 'round'; const h = Math.sin(clamp01(p * 1.1 + 0.12) * PI * 0.92); w4Spout(ctx, x, y + 4, 40, 150 * h, sd & 7); w4Drops(ctx, x, y - 60, 8, p, 74, 90, ['#FFFFFF', '#8CF5E4'], sd & 15); };
  FX.falling_bolts = function (ctx, x, y, s, p, sd) {
    ctx.lineJoin = 'round'; ctx.globalAlpha *= p > 0.5 ? (1 - p) * 2 : 1; const j = s.reduced ? 0 : Math.floor(p * 5);
    inkedRing(ctx, x, y, 74 * eOut(p) + 8, 30 * eOut(p) + 3, 6 * (1 - p) + 1.5, '#FFE36B', 1);
    w4Bolt(ctx, x + 50, y - 420, x, y, 16 * (1 - p * 0.6), (sd & 7) + j); burstStar(ctx, x, y, 9, 14, 38 * eOut(clamp01(p * 3)), sd, 1); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  };
  FX.cerberus_bites = function (ctx, x, y, s, p, sd) {   // two rows of teeth snap shut on the spot
    ctx.lineJoin = 'round'; const g = 34 * (1 - eOut(clamp01(p * 3.4))), al = p > 0.55 ? (1 - p) / 0.45 : 1; ctx.globalAlpha *= al;
    for (const f of [-1, 1]) { ctx.beginPath(); const yb = y - 34 + f * (g + 17); ctx.moveTo(x - 44, yb - f * 2); for (let i = 0; i < 5; i++) { ctx.lineTo(x - 44 + i * 17.6 + 8.8, yb - f * (i === 0 || i === 4 ? 27 : 19)); ctx.lineTo(x - 44 + (i + 1) * 17.6, yb - f * 2); } ctx.quadraticCurveTo(x, yb + f * 22, x - 44, yb - f * 2); ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.stroke(); ctx.fillStyle = '#F6F0FF'; ctx.fill(); ctx.strokeStyle = '#7B3FF2'; ctx.lineWidth = 2; ctx.stroke(); }
    for (let i = 0; i < 4; i++) p3Spark(ctx, x + (i & 1 ? 1 : -1) * (30 + 34 * p), y - 34 + (i > 1 ? 1 : -1) * 26 * p, 8 * (1 - p), '#7CFFE0'); void sd;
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
    const R = num(s.r, 60) * num(s.scale, 1), e = eOut3(p), ga = ctx.globalAlpha;
    const col = s.color || '#4DA3FF';
    ctx.globalAlpha = ga * (1 - p);
    ctx.beginPath(); ctx.arc(x, y - R * 0.5, R * (0.35 + 0.75 * e), 0, TAU);
    ctx.lineWidth = 7 * (1 - p) + 2; ctx.strokeStyle = INK; ctx.stroke();
    ctx.lineWidth = 4.4 * (1 - p) + 1; ctx.strokeStyle = col; ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y - R * 0.5, Math.max(1, R * (0.35 + 0.75 * e) - 5), 0, TAU); ctx.lineWidth = 1.6; ctx.strokeStyle = WHITE; ctx.stroke();
    // two echoes, the second lagging
    for (let i = 0; i < 2; i++) {
      const q = clamp01(p * 1.3 - i * 0.18);
      if (q <= 0 || q >= 1) continue;
      ctx.globalAlpha = ga * (1 - q) * 0.75;
      ctx.beginPath(); echoPath(ctx, x, y, R * 1.6 * (1 + 0.35 * eOut(q)));
      ctx.lineJoin = 'round'; ctx.lineWidth = 3; ctx.strokeStyle = i ? WHITE : col; ctx.stroke();
    }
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
    const w = f ? 0.4 : -0.6;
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
    ctx.globalAlpha = ga * al * 0.85; ctx.strokeStyle = edge; ctx.lineWidth = 2; ctx.stroke();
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
  FX.shriek = function (ctx, x, y, s, p, sd) {
    const R = num(s.r, 420);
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
    FX_BURST(ctx, x, y, num(s.r, 40), p, 'frost', sd, null);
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
  FX.plague = function (ctx, x, y, s, p, sd) { A_cloud(ctx, x, y, num(s.r, 80) * eOut3(clamp01(p * 4)), p > 0.8 ? (1 - p) / 0.2 : 1, NOW, 0); };
  FX.plague_cloud = FX.plague;
  FX.soul_reap = function (ctx, x, y, s, p) { soul(ctx, x, y, p, 1); };
  FX.shade_bite = function (ctx, x, y, s, p, sd) { soul(ctx, x, y, p, 0.8); FX.bite ? FX.bite(ctx, x, y, s, p, sd) : null; };
  FX.thrust = function (ctx, x, y, s, p) {
    const ang = num(s.angle, 0), L = num(s.len, num(s.length, 200)), W = num(s.width, 40);
    PJ_thrust(ctx, x + Math.cos(ang) * L / 2, y + Math.sin(ang) * L / 2, ang, L, W, p);
  };
  FX.spear_thrust = FX.thrust; FX.pelian_spear = FX.thrust;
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
    if (burstish(ph)) { FX_BURST(ctx, x, y, areaR(s, 40), Math.max(0, progOf(s)), 'frost', 3, '#7FD8C8'); return; }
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
    if (zoneish(ph)) { const li = lifeInfo(s); A_cloud(ctx, x, y, areaR(s, 80), li.a, tOf(s), 0); return; }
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
    if (zoneish(ph)) { const li = lifeInfo(s); A_cloud(ctx, x, y, areaR(s, 40), li.a, tOf(s), 0); return; }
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
  FX.ult_burst = function (ctx, x, y, s, p, sd) {
    if (s.reduced) return;
    const B = (G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.burst) || EMPTY;
    const n = num(B.rays, 14);
    const rel = clamp(num(s.release, 1), 0.2, 1);   // the fraction of the effect's life at which the ultimate releases
    const g = clamp01(p / rel);
    const after = p > rel ? clamp01((p - rel) / Math.max(0.05, 1 - rel)) : 0;
    const flash = g > 0.86 ? (g - 0.86) / 0.14 : 0;
    const R = num(s.r, 170) * (0.15 + 0.85 * eOut3(g)) * (1 + after * 0.25);
    const cy = y - num(s.lift, 52);
    const col = typeof s.color === 'string' ? s.color : '#FFC83D';
    const ga = ctx.globalAlpha;
    const a = (0.35 + 0.35 * g) * (1 - after);
    if (a <= 0.003) return;
    const spin = p * 0.9 + sd * 0.01;
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = ga * a * (pass ? 0.9 : 0.75);
      ctx.fillStyle = pass ? lightOf(col) : col;
      ctx.beginPath();
      for (let i = pass; i < n; i += 2) {
        const an = spin + i * TAU / n, w = TAU / n * 0.32, L = R * (0.85 + 0.3 * rnd(sd, i));
        ctx.moveTo(x, cy); ctx.lineTo(x + Math.cos(an - w) * L, cy + Math.sin(an - w) * L * 0.9); ctx.lineTo(x + Math.cos(an + w) * L, cy + Math.sin(an + w) * L * 0.9); ctx.closePath();
      }
      ctx.fill();
    }
    ctx.globalAlpha = ga * a * 0.8; blit(ctx, blobS(col), x, cy, R * 0.55 * (1 + flash * 0.4));
    if (flash > 0 || (after > 0 && after < 0.4)) {
      const f = flash > 0 ? flash : 1 - after / 0.4;
      ctx.globalAlpha = ga * f * 0.9; blit(ctx, blobS('#FFFFFF'), x, cy, R * 0.45);
    }
    ctx.globalAlpha = ga;
  };
  FX.ult_release = function (ctx, x, y, s, p, sd) {
    const RG = (G.DATA && G.DATA.ULT_ANIM && G.DATA.ULT_ANIM.ring) || EMPTY;
    const col = typeof s.color === 'string' ? s.color : '#FFC83D';
    const r = num(s.r, num(RG.r, 140)) * eOut3(p);
    const a = 1 - p;
    if (a <= 0.003) return;
    const ga = ctx.globalAlpha;
    if (!s.reduced && p < 0.35) { ctx.globalAlpha = ga * (1 - p / 0.35) * 0.5; blit(ctx, blobS('#FFFFFF'), x, y - 46, 60 + p * 90); }
    // a flat ring on the ground (ink, colour, white core) plus a fainter upright ring around the body
    ctx.lineJoin = 'round';
    for (let pass = 0; pass < 3; pass++) {
      ctx.globalAlpha = ga * a * (pass === 0 ? 0.8 : 1);
      ctx.strokeStyle = pass === 0 ? INK : pass === 1 ? col : WHITE;
      ctx.lineWidth = (pass === 0 ? 11 : pass === 1 ? 7 : 2.5) * (1 - p * 0.5);
      ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, r), Math.max(0.1, r * 0.34), 0, 0, TAU); ctx.stroke();
    }
    if (!s.reduced) {
      ctx.globalAlpha = ga * a * 0.45; ctx.strokeStyle = col; ctx.lineWidth = 5 * (1 - p);
      ctx.beginPath(); ctx.ellipse(x, y - 50, Math.max(0.1, r * 0.7), Math.max(0.1, r * 0.7), 0, 0, TAU); ctx.stroke();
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
  ART.drawTelegraph = drawTelegraph;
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
  function runnerBack(ctx, name, x, y, s, T) {
    const sp = spr(name + '_b', false, frameOf(name, T, 12, salt(s)));
    if (!sp || !sp.c) return;
    const k = num(s.scale, 1) * (num(s.width, 0) > 0 ? clamp(s.width / 50, 0.7, 1.5) : 1), ga = ctx.globalAlpha, sd = salt(s);
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    // dust kicked back towards the camera, then the spirit itself
    for (let i = 0; i < 4; i++) { const u = (T * 2.2 + i * 0.27 + sd) % 1; ctx.globalAlpha = ga * 0.4 * (1 - u); ctx.fillStyle = i & 1 ? '#FFF3D0' : '#D8B07A'; ctx.beginPath(); ctx.arc((i - 1.5) * 9 * (0.7 + u * 0.6), 4 + u * 14, 3 + 5 * u, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = ga * 0.86; ctx.drawImage(sp.c, -sp.ax, -sp.ay, sp.w, sp.h);
    ctx.restore();
  }
  /** Tidal Wave from behind: a wall of water as wide as its stripe, foam on top, rolling up the road (rule 12). */
  function waveBack(ctx, x, y, W, al, T) {
    if (al <= 0 || W <= 2) return;
    const ga = ctx.globalAlpha, h = W / 2, H = clamp(W * 0.42, 26, 70), n = 12;
    const top = (f) => -H * (0.5 + 0.5 * Math.sqrt(Math.sin(PI * clamp01(f)))) - 4 * Math.sin(T * 7 + f * 9);
    ctx.save(); ctx.translate(x, y); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // wet road behind it
    ctx.globalAlpha = ga * al * 0.35; ctx.fillStyle = '#7FD0F2'; ctx.beginPath(); ctx.moveTo(-h, 0); ctx.lineTo(h, 0); ctx.lineTo(h * 1.16, H * 0.55); ctx.lineTo(-h * 1.16, H * 0.55); ctx.closePath(); ctx.fill();
    const body = (inset) => { ctx.beginPath(); ctx.moveTo(-h * 1.1 + inset, 3); ctx.quadraticCurveTo(-h * 1.0, -H * 0.2, -h * 0.98 + inset, top(0) + inset); for (let i = 0; i <= n; i++) { const f = i / n; ctx.lineTo(-h * 0.98 + W * 0.98 * f + (f < 0.5 ? inset : -inset), top(f) + inset); } ctx.quadraticCurveTo(h * 1.0, -H * 0.2, h * 1.1 - inset, 3); ctx.quadraticCurveTo(0, 9, -h * 1.04 + inset, 2); ctx.closePath(); };
    body(0); ctx.globalAlpha = ga * al * 0.92; ctx.fillStyle = '#2E9CD8'; ctx.fill(); ctx.lineWidth = 4.5; ctx.strokeStyle = INK; ctx.stroke();
    // the light side near the crest, and streaks running up the back of the swell
    ctx.globalAlpha = ga * al * 0.8; ctx.fillStyle = '#7FD0F2'; ctx.beginPath(); ctx.moveTo(-h + 3, top(0) + 4); for (let i = 1; i <= n; i++) ctx.lineTo(-h + W * i / n - (i === n ? 3 : 0), top(i / n) + 4); for (let i = n; i >= 0; i--) ctx.lineTo(-h + W * i / n, top(i / n) * 0.62 + 3 * Math.sin(T * 5 + i)); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = ga * al * 0.75; ctx.strokeStyle = WHITE; ctx.lineWidth = 2.4; ctx.beginPath();
    for (let i = 0; i < 5; i++) { const f = (i + 0.5) / 5, u = (T * 1.6 + i * 0.31) % 1, yy = -H * 0.7 * u; ctx.moveTo(-h + W * f, yy); ctx.quadraticCurveTo(-h + W * f + 4, yy - 5, -h + W * f, yy - 11); }
    ctx.stroke();
    ctx.globalAlpha = ga * al; const m = Math.max(5, Math.round(W / 13));
    for (let pass = 0; pass < 2; pass++) { ctx.fillStyle = pass ? WHITE : INK; ctx.beginPath(); for (let i = 0; i <= m; i++) { const f = i / m; pC(ctx, -h + W * f, top(f) - 1 + 3 * Math.sin(i * 2.7), 3.4 + 4.2 * rnd(29, i) + 1.4 * Math.sin(T * 6 + i * 1.7) + (pass ? 0 : 2)); } for (let i = 0; i < 5; i++) { const u = (T * 1.7 + i * 0.23) % 1, d = i & 1 ? 1 : -1; pC(ctx, d * h * (1.02 + u * 0.12), -H * 0.5 * (1 - u) + 2, (4 + 3 * rnd(31, i)) * (1 - u * 0.5) + (pass ? 0 : 1.8)); } ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = ga;
  }
  const waveKind = (old) => function (ctx, x, y, ang, s, sub, H) { if (CUR_VIEW === 'back' && !H) waveBack(ctx, x, y, num(s.width, num(s.radius, 70) * 2), lifeInfo(s).a, tOf(s)); else old(ctx, x, y, ang, s, sub, H); };
  PJ.tidal_wave = PJ.wave_sweep = waveKind(PJ.tidal_wave);

  // ---- Ariadne: the thread from her hand to every tied foe (s.lp = the points in this item's own units, s.u1 = one CSS px)
  function PB_thread(ctx, s, T, al) {
    const L = s.lp, u = num(s.u1, 1), n = L ? L.length : 0;
    if (n < 2) return;
    const ga = ctx.globalAlpha, bead = num(s.pulseT, 9) / 0.25, path = () => {
      ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
      // the first stretch swings out to her right before it goes up the road, so it is seen beside her, not only behind her back
      { const a = L[0], b = L[1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), o = clamp(d * 0.35, 10 * u, 34 * u) * (bead < 1 ? 0.8 : 1); ctx.bezierCurveTo(a[0] + o, a[1] - d * 0.3, b[0] + o * 0.8, b[1] + d * 0.25 + Math.sin(T * 4) * 1.4 * u, b[0], b[1]); }
      for (let i = 2; i < n; i++) { const a = L[i - 1], b = L[i], sag = Math.min(16 * u, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.14) * (bead < 1 ? 0.25 : 1); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag + Math.sin(T * 4 + i) * 1.4 * u, b[0], b[1]); }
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
    edge(1); ctx.globalAlpha = ga * al * 0.62; ctx.fillStyle = '#3E9E2E'; ctx.fill(); ctx.globalAlpha = ga * al * 0.85; ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = '#8CF06A'; ctx.stroke();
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
      sweepArc(ctx, x, y, num(s.angle, 0), sprU(s.spread, 1.75), num(s.r, 130), p, BLADE.ares[0], BLADE.ares[1], 0.34);
      const h = sprU(s.spread, 1.75), a = num(s.angle, 0) - h / 2 + h * eOut3(clamp01(p * 1.7)), ga = ctx.globalAlpha, L = num(s.r, 130);
      ctx.globalAlpha = ga * (p < 0.6 ? 1 : (1 - p) / 0.4); blitA(ctx, spr('zsword', false, 0), x + Math.cos(a) * L * 0.62, y + Math.sin(a) * L * 0.62, a, 1.5, 48); ctx.globalAlpha = ga;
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
      ctx.globalAlpha = ga * (p > 0.85 ? (1 - p) / 0.15 : 1); blitR(ctx, spr('zowl', false, ((NOW * 12) | 0) & 1), bx, bz, Math.atan2(L[1][1] - L[0][1], L[1][0] - L[0][0]), 1.7 * u, 1.7 * u); ctx.globalAlpha = ga;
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
      for (let i = 0; i < 7; i++) { const v = (T * 0.8 + rnd(sd, i)) % 1, a = rnd(sd, i + 9) * TAU; ctx.globalAlpha = ga * al * (1 - v); stand(ctx, spr('flame_fire', false, (i + (T * 9 | 0)) % 3), x + Math.cos(a) * R * 0.85, y + Math.sin(a) * R * 0.85, 1.1, 0, v * 34); }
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
      ctx.globalAlpha = ga * al * 0.34; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.fillStyle = '#C6D8E8'; ctx.fill();
      // light that slides over the metal
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R * 0.9, 0, TAU); ctx.clip(); ctx.fillStyle = WHITE;
      const v = ((T * 0.75) % 1) * 3.4 - 1.7;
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
      const g = 0.5 + 0.5 * Math.sin(T * 9), sx = cx + R * 0.68, sy = cy - R * 0.72, sr = 7 + 6 * g;
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * PI / 4, rr = i & 1 ? sr * 0.24 : sr; ctx[i ? 'lineTo' : 'moveTo'](sx + Math.cos(a) * rr, sy + Math.sin(a) * rr); } ctx.closePath(); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.stroke(); ctx.fillStyle = WHITE; ctx.fill();
      ctx.globalAlpha = ga;
    };
  }
  // the gaze: flat up the road from her eyes, or lifted to the flyers (s.lp = the eyes, then the far rim)
  {
    const look = function (ctx, x, y, s, p, sd) {
      const al = p < 0.15 ? p / 0.15 : p > 0.7 ? (1 - p) / 0.3 : 1, ga = ctx.globalAlpha, L = s.lp, T = NOW;
      if (FLAT) {
        const a = num(s.angle, 0), sp = sprU(s.spread, PI / 3), len = num(s.len, num(s.range, num(s.r, 300)));
        coneFan(ctx, x, y, a, sp, len * eOut3(clamp01(p * 3)), al, '#8DBF7A', '#C9F27A', T);
        for (let i = 0; i < 7; i++) { const u = (p * 1.6 + i / 7) % 1, b = a + sp * 0.42 * (rnd(sd, i) * 2 - 1); ctx.globalAlpha = ga * al * (1 - u); stand(ctx, spr('p_stone', false, 0), x + Math.cos(b) * len * u, y + Math.sin(b) * len * u, 1.7, 0, 5); }
        ctx.globalAlpha = ga; return;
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
})();
