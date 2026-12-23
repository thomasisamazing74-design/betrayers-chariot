/* Betrayer's Road: G.UI. Owner: UI builder.
 * Boot, every DOM screen (title, story, level-up, boss intro, hand-off, pause, results, Temple, Sky of the
 * Fallen, settings, offline card), the DOM HUD in both layouts, save and load (localStorage + hosted store
 * + hot snapshot), the Offering Bowl, meta progression, RunConfig building, sound unlock and music per screen.
 * Plain browser JS, no modules. Reads G.DATA; calls G.Game, G.ART and G.SFX only through guards.
 */
window.G = window.G || {};
(() => {
  'use strict';

  /* ================================================================== */
  /* Small utilities                                                    */
  /* ================================================================== */
  const D = () => G.DATA || {};
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const now = () => Date.now();
  const TAU = Math.PI * 2;
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const clone = (o) => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } };
  const RM = (() => { try { return window.matchMedia('(prefers-reduced-motion: reduce)'); } catch (e) { return null; } })();
  const reducedMotion = () => !!(RM && RM.matches);
  const dprOf = () => Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  const warn = (msg, e) => { try { console.warn('[ui] ' + msg, e || ''); } catch (x) { /* ignore */ } };

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = String(text);
    return e;
  }
  function fmtInt(n) {
    const v = Math.floor(Math.max(0, num(n, 0)));
    return String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(num(sec, 0)));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(r).padStart(2, '0');
  }
  function fmtMult(x) { return '\u00d7' + (Math.round(num(x, 1) * 10) / 10).toFixed(1); }
  function capWord(s) { s = String(s || ''); return s.charAt(0).toUpperCase() + s.slice(1); }
  function svgIcon(kind) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    const paths = {
      pause: ['M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', 'fill'],
      temple: ['M3 9.5 12 4l9 5.5v1.3H3zM5 12h2.2v6.5H5zM10.9 12h2.2v6.5h-2.2zM16.8 12H19v6.5h-2.2zM3 19.6h18V21H3z', 'fill'],
      sky: ['M12 2.5l1.8 5.6 5.9.1-4.8 3.5 1.8 5.7L12 14l-4.7 3.4 1.8-5.7-4.8-3.5 5.9-.1zM4 19.5l.7 1.7 1.8.1-1.4 1.1.5 1.8L4 23.1l-1.6 1.1.5-1.8-1.4-1.1 1.8-.1zM20 18l.5 1.3 1.4.1-1.1.8.4 1.4-1.2-.8-1.2.8.4-1.4-1.1-.8 1.4-.1z', 'fill'],
      settings: ['M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6zm8.6 5.1-1.9-.3a7 7 0 0 1-.6 1.5l1.1 1.6-1.9 1.9-1.6-1.1a7 7 0 0 1-1.5.6l-.3 1.9h-2.7l-.3-1.9a7 7 0 0 1-1.5-.6l-1.6 1.1-1.9-1.9 1.1-1.6a7 7 0 0 1-.6-1.5l-1.9-.3v-2.7l1.9-.3c.1-.5.3-1 .6-1.5L5.1 6.7 7 4.8l1.6 1.1c.5-.3 1-.5 1.5-.6l.3-1.9h2.7l.3 1.9c.5.1 1 .3 1.5.6L16.5 4.8l1.9 1.9-1.1 1.6c.3.5.5 1 .6 1.5l1.9.3z', 'fill'],
      loom: ['M6 3h12v2.2H6zM6 18.8h12V21H6zM8 5.2h8l-1.2 3.3h-5.6zM8 18.8h8l-1.2-3.3h-5.6zM9.6 9.5h4.8v5H9.6zM3.5 11.2c2.6-1.6 4.4 1.6 6.1 0v1.6c-1.7 1.6-3.5-1.6-6.1 0z', 'fill'],
      collection: ['M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', 'fill'],
      // ECONOMY §7.2: the Training Grounds, a sword over a rising chevron
      train: ['M17.6 2.4 21.6 2.4 21.6 6.4 12.6 15.4 10.9 13.7 9.5 15.1 8.1 13.7 9.5 12.3 7.8 10.6 9.2 9.2 10.9 10.9zM7.2 14.6 9.4 16.8 6.6 19.6 4.4 17.4zM3 21.6l9-5.6 9 5.6v2.2l-9-5.6-9 5.6z', 'fill'],
      // PLAYTEST1 §2.1: CHARACTER (a runner's head and shoulders), UPGRADE (an up-chevron over a column), info (i)
      runner: ['M12 2.6a4.6 4.6 0 1 1 0 9.2 4.6 4.6 0 0 1 0-9.2zM3.4 21.4c.4-4.9 3.9-7.9 8.6-7.9s8.2 3 8.6 7.9z', 'fill'],
      upgrade: ['M12 1.8 20.2 10h-5v2.2h-6.4V10h-5zM8.8 14h6.4v2.4H8.8zM8.8 18.2h6.4v3.6H8.8z', 'fill'],
      info: ['M12 2.4a9.6 9.6 0 1 1 0 19.2 9.6 9.6 0 0 1 0-19.2zm-1.4 8.2v7.6h2.8v-7.6zM12 5.6a1.7 1.7 0 1 0 0 3.4 1.7 1.7 0 0 0 0-3.4z', 'fill', 1],
      home: ['M12 3 2.6 11.2l1.6 1.8L5.5 12v8.6h5v-5.4h3v5.4h5V12l1.3 1 1.6-1.8z', 'fill'],
      lock: ['M7 10V7.5a5 5 0 0 1 9.6-2l-2.3 1A2.5 2.5 0 0 0 9.5 7.5V10H19v11H5V10zm4 4v3.5h2V14z', 'fill', 1],
      back: ['M14.5 5 7.5 12l7 7', 'stroke'],
      close: ['M6 6l12 12M18 6 6 18', 'stroke'],
      shut: ['M7 10V7.5a5 5 0 0 1 10 0V10h2v11H5V10zm2.5 0h5V7.5a2.5 2.5 0 0 0-5 0zM11 14v3.5h2V14z', 'fill', 1],
      chev: ['M9 5l7 7-7 7', 'stroke'],
    };
    const p = paths[kind] || paths.pause;
    const path = document.createElementNS(NS, 'path');
    path.setAttribute('d', p[0]);
    if (p[1] === 'fill') { path.setAttribute('fill', 'currentColor'); if (p[2]) path.setAttribute('fill-rule', 'evenodd'); }
    else { path.setAttribute('fill', 'none'); path.setAttribute('stroke', 'currentColor'); path.setAttribute('stroke-width', '2.4'); path.setAttribute('stroke-linecap', 'round'); path.setAttribute('stroke-linejoin', 'round'); }
    s.appendChild(path);
    return s;
  }
  function ringSvg(cls) {
    const NS = 'http://www.w3.org/2000/svg';
    const s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 40 40');
    s.setAttribute('class', cls);
    s.setAttribute('aria-hidden', 'true');
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', '20'); c.setAttribute('cy', '20'); c.setAttribute('r', '18');
    s.appendChild(c);
    return s;
  }

  /* ================================================================== */
  /* Data look-ups (guarded: data.js may be missing or partial)          */
  /* ================================================================== */
  const FIRST = () => D().FIRST_RUNNER || 'alkaios';
  const RUNNER_IDS = () => (Array.isArray(D().RUNNER_ORDER) && D().RUNNER_ORDER.length ? D().RUNNER_ORDER : Object.keys(D().RUNNERS || { alkaios: 1 }));
  const runnerOf = (id) => (D().RUNNERS || {})[id] || null;
  const runnerName = (id) => (runnerOf(id) ? runnerOf(id).name : capWord(id || 'Someone'));
  const banner = (id) => { const r = runnerOf(id); return (r && r.palette && r.palette.banner) || '#C9862B'; };
  const bossOf = (id) => (D().BOSSES || {})[id] || null;
  const blessingOf = (id) => (D().BLESSINGS || {})[id] || null;
  const upgradeOf = (id) => (D().UPGRADES || {})[id] || null;
  function weaponOf(id) {
    const W = D().WEAPONS || {}, E = D().EVOLUTIONS || {};
    if (W[id]) return W[id];
    if (E[id]) {
      const base = W[E[id].base] || {};
      return Object.assign({}, base, { id, name: E[id].name, desc: E[id].desc, evolvedFrom: E[id].base, evolution: null });
    }
    return null;
  }
  function weaponBase(id) { const E = D().EVOLUTIONS || {}; return E[id] ? E[id].base : id; }
  function isEvolvedId(id) { return !!(D().EVOLUTIONS || {})[id]; }
  function slotLetter(id) { const w = weaponOf(id); return w && w.slot ? w.slot : null; }
  function bossTitleOf(id) {
    try { if (D().bossTitle) return D().bossTitle(id); } catch (e) { /* fall through */ }
    const b = bossOf(id);
    return b ? (b.name + ' ON ' + b.mountName).toUpperCase() : String(id || '').toUpperCase();
  }
  function fmtD(t, vars) { try { if (D().fmt) return D().fmt(t, vars); } catch (e) { /* ignore */ } return String(t || '').replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m)); }
  const STORYT = (k, d) => { const s = D().STORY || {}; return s[k] !== undefined ? s[k] : d; };

  /* ================================================================== */
  /* Sound (guarded G.SFX)                                               */
  /* ================================================================== */
  const uiSfxLog = [];      // the UI's own sound calls (tests: G.UI.debug.sfxLog; core's S.sfxLog has core's)
  function sfx(name, opts) {
    uiSfxLog.push(name); if (uiSfxLog.length > 64) uiSfxLog.shift();
    try { if (G.SFX && typeof G.SFX.play === 'function') G.SFX.play(name, opts); } catch (e) { /* audio is optional */ }
  }
  function music(id) { try { if (G.SFX && typeof G.SFX.music === 'function') G.SFX.music(id); } catch (e) { /* ignore */ } }
  function musicState(o) { try { if (G.SFX && typeof G.SFX.setMusicState === 'function') G.SFX.setMusicState(o); } catch (e) { /* ignore */ } }
  const click = () => sfx('ui_click');

  /* ================================================================== */
  /* Canvas helpers, icons and portraits                                 */
  /* ================================================================== */
  function makeCanvas(w, h, cls, noStyle) {
    const c = document.createElement('canvas');
    if (cls) c.className = cls;
    const r = dprOf();
    c.width = Math.max(1, Math.round(w * r));
    c.height = Math.max(1, Math.round(h * r));
    if (!noStyle) { c.style.width = w + 'px'; c.style.height = h + 'px'; }
    return c;
  }
  function isBlank(cv) {
    try {
      const x = cv.getContext('2d');
      const d = x.getImageData(0, 0, cv.width, cv.height).data;
      const step = Math.max(4, Math.floor(d.length / 4 / 2500) * 4);
      for (let i = 3; i < d.length; i += step) if (d[i] > 8) return false;
      return true;
    } catch (e) { return false; }
  }
  function shade(hex, amt) {
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m) return hex || '#888';
    const n = parseInt(m[1], 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    return '#' + [r, g, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  }
  function mix(a, b, t) {
    const pa = /^#?([0-9a-f]{6})$/i.exec(a || ''), pb = /^#?([0-9a-f]{6})$/i.exec(b || '');
    if (!pa || !pb) return a || b || '#888';
    const na = parseInt(pa[1], 16), nb = parseInt(pb[1], 16);
    const ch = (s) => Math.round(((na >> s) & 255) * (1 - t) + ((nb >> s) & 255) * t);
    return '#' + [ch(16), ch(8), ch(0)].map((v) => v.toString(16).padStart(2, '0')).join('');
  }

  const iconCache = new Map();
  const portraitCache = new Map();

  function iconInfo(kind, id) {
    const d = D();
    let color = '#C9862B', label = '?', ring = '#E0A040';
    if (kind === 'weapon') {
      const w = weaponOf(id);
      const sl = w && w.slot && d.SLOTS && d.SLOTS[w.slot];
      color = sl ? sl.color : '#C9862B';
      label = w ? w.name : id;
      if (isEvolvedId(id)) { ring = '#FFD54A'; color = '#E0A040'; }
    } else if (kind === 'blessing') {
      const b = blessingOf(id); color = (b && b.color) || '#9AA7B4'; label = b ? b.god || b.name : id;
    } else if (kind === 'upgrade') {
      const u = upgradeOf(id); color = '#8A5A1E'; label = u ? u.name : id;
      if (u && u.runner) { color = banner(u.runner); label = runnerName(u.runner); }
    } else if (kind === 'ability') {
      const a = (d.ABILITIES || {})[id]; color = a ? banner(a.runner) : '#C9862B'; label = a ? a.name : id;
    } else if (kind === 'enemy' || kind === 'mount') {
      const m = (d.MOUNTS || {})[id] || (d.ENEMIES || {})[id]; color = '#2F4A44'; ring = '#5CF2D6'; label = m ? m.name : id;
      label = String(label).replace(/^the\s+/i, '');
    } else if (kind === 'coin') { color = '#FFD54A'; label = ''; }
    else if (kind === 'ui') {
      if (id === 'heal' || id === 'honey_cake') { color = '#E8A63A'; label = 'Honey'; }
      else if (id === 'coins' || id === 'drachma_pouch') { color = '#FFD54A'; label = ''; kind = 'coin'; }
      else label = id;
    }
    const words = String(label).split(/[\s'-]+/).filter((w) => w && !/^(of|the|and)$/i.test(w));
    const glyph = words.length ? (words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 2)) : '';
    return { color, ring, glyph: glyph.toUpperCase(), kind };
  }

  function drawCoin(x, cx, cy, r) {
    x.save();
    const g = x.createRadialGradient(cx - r * 0.3, cy - r * 0.35, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#FFF3B0'); g.addColorStop(0.45, '#FFD54A'); g.addColorStop(1, '#C8901E');
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.lineWidth = Math.max(1, r * 0.14); x.strokeStyle = '#B8860B'; x.stroke();
    x.lineWidth = Math.max(1, r * 0.1); x.strokeStyle = 'rgba(120, 80, 10, 0.8)'; x.lineCap = 'round';
    // the owl stamp: three strokes
    x.beginPath(); x.arc(cx - r * 0.22, cy - r * 0.12, r * 0.16, 0, TAU); x.stroke();
    x.beginPath(); x.arc(cx + r * 0.22, cy - r * 0.12, r * 0.16, 0, TAU); x.stroke();
    x.beginPath(); x.moveTo(cx - r * 0.3, cy + r * 0.38); x.quadraticCurveTo(cx, cy + r * 0.05, cx + r * 0.3, cy + r * 0.38); x.stroke();
    x.restore();
  }

  function fallbackIcon(x, kind, id, s) {
    const info = iconInfo(kind, id);
    if (info.kind === 'coin') { drawCoin(x, s / 2, s / 2, s * 0.4); return; }
    const cx = s / 2, cy = s / 2, r = s * 0.44;
    const g = x.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, shade(info.color, 0.35)); g.addColorStop(0.6, info.color); g.addColorStop(1, shade(info.color, -0.45));
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    x.lineWidth = Math.max(1.5, s * 0.05); x.strokeStyle = '#120C10'; x.stroke();
    x.lineWidth = Math.max(1, s * 0.03); x.strokeStyle = info.ring;
    x.beginPath(); x.arc(cx, cy, r * 0.82, 0, TAU); x.stroke();
    if (info.glyph) {
      x.fillStyle = '#FFF6E2';
      x.font = '900 ' + Math.round(s * (info.glyph.length > 1 ? 0.34 : 0.44)) + "px 'Cinzel', Georgia, serif";
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineWidth = Math.max(1, s * 0.05); x.strokeStyle = 'rgba(18,12,16,0.8)';
      x.strokeText(info.glyph, cx, cy + s * 0.02);
      x.fillText(info.glyph, cx, cy + s * 0.02);
    }
  }

  /** Paints a G.ART.drawIcon icon into canvas c at size (CSS px); falls back to a drawn medallion. */
  function paintIcon(c, kind, id, size, dpr) {
    if (!c) return;
    const r = dpr || dprOf();
    const px = Math.max(1, Math.round(size * r));
    if (c.width !== px || c.height !== px) { c.width = px; c.height = px; }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const key = kind + '|' + id + '|' + px;
    let src = iconCache.get(key);
    if (!src) {
      src = document.createElement('canvas');
      src.width = px; src.height = px;
      let ok = false;
      if (G.ART && typeof G.ART.drawIcon === 'function') {
        try {
          const x = src.getContext('2d');
          x.setTransform(r, 0, 0, r, 0, 0);
          x.save();
          G.ART.drawIcon(x, kind, id, size);
          x.restore();
          ok = !isBlank(src);
        } catch (e) { ok = false; }
      }
      if (!ok) {
        src = document.createElement('canvas');
        src.width = px; src.height = px;
        const x = src.getContext('2d');
        x.setTransform(r, 0, 0, r, 0, 0);
        fallbackIcon(x, kind, id, size);
      }
      iconCache.set(key, src);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, px, px);
    ctx.drawImage(src, 0, 0);
  }
  function iconCanvas(kind, id, size, cls) { const c = makeCanvas(size, size, cls); paintIcon(c, kind, id, size); return c; }

  // Fallback bust: banner-coloured ground, shoulders, head and a hint of each runner's silhouette key.
  const HEADGEAR = {
    alkaios: { hair: '#D9A441', cloth: '#E0A040', key: 'hood' },
    deianira: { hair: '#1B120C', cloth: '#5B2A86', key: 'braid' },
    atalanta: { hair: '#A4532A', cloth: '#3E7A3A', key: 'pony' },
    medea: { hair: '#1B120C', cloth: '#8E1B2C', key: 'rays' },
    circe: { hair: '#E8C35A', cloth: '#1F7A74', key: 'long' },
    penthesilea: { hair: '#1B120C', cloth: '#2F6FB0', key: 'crest' },
    ariadne: { hair: '#1B120C', cloth: '#D9A441', key: 'stars' },
    pandora: { hair: '#5A3A22', cloth: '#F1E9D2', key: 'flowers' },
    orpheus: { hair: '#2A1A10', cloth: '#5DA9E9', key: 'wreath' },
  };
  function fallbackPortrait(x, id, w, h, opts) {
    const r = runnerOf(id);
    const pal = (r && r.palette) || {};
    const hg = HEADGEAR[id] || { hair: '#2A1A10', cloth: '#7A6A55', key: '' };
    const thrall = !!(opts && opts.thrall);
    const dk = (c) => (thrall ? mix(c, '#2A2433', 0.35) : c);
    const bg = x.createRadialGradient(w * 0.5, h * 0.35, 2, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
    bg.addColorStop(0, shade(dk(pal.banner || '#6B4A2B'), 0.25)); bg.addColorStop(1, shade(dk(pal.banner || '#6B4A2B'), -0.55));
    x.fillStyle = bg; x.fillRect(0, 0, w, h);
    const u = Math.min(w, h) / 100;
    const cx = w / 2, by = h;
    x.save();
    x.lineJoin = 'round';
    // long hair behind
    if (hg.key === 'long' || hg.key === 'braid') {
      x.fillStyle = dk(hg.hair);
      x.beginPath(); x.ellipse(cx, h * 0.48, 22 * u, 34 * u, 0, 0, TAU); x.fill();
    }
    // shoulders
    x.fillStyle = dk(hg.cloth);
    x.beginPath(); x.moveTo(cx - 44 * u, by); x.quadraticCurveTo(cx - 40 * u, h * 0.7, cx, h * 0.66); x.quadraticCurveTo(cx + 40 * u, h * 0.7, cx + 44 * u, by); x.closePath(); x.fill();
    x.strokeStyle = '#120C10'; x.lineWidth = 2 * u; x.stroke();
    // neck and head
    const skin = dk(pal.skin || '#C98B5B');
    x.fillStyle = skin;
    x.fillRect(cx - 7 * u, h * 0.5, 14 * u, h * 0.18);
    x.beginPath(); x.ellipse(cx, h * 0.42, 17 * u, 20 * u, 0, 0, TAU); x.fill(); x.stroke();
    // hair cap
    x.fillStyle = dk(hg.hair);
    x.beginPath(); x.ellipse(cx, h * 0.33, 18 * u, 11 * u, 0, Math.PI, TAU); x.fill();
    // silhouette key
    x.lineWidth = 2 * u;
    if (hg.key === 'hood') {
      x.fillStyle = dk('#D9A441');
      x.beginPath(); x.ellipse(cx, h * 0.33, 22 * u, 15 * u, 0, Math.PI * 0.95, Math.PI * 2.05); x.fill(); x.stroke();
      [-1, 1].forEach((sd) => { x.beginPath(); x.arc(cx + sd * 15 * u, h * 0.2, 5 * u, 0, TAU); x.fill(); x.stroke(); });
    } else if (hg.key === 'braid') {
      x.fillStyle = dk('#1B120C');
      for (let i = 0; i < 4; i++) { x.beginPath(); x.ellipse(cx + 18 * u, h * (0.5 + i * 0.09), 5 * u, 6 * u, 0, 0, TAU); x.fill(); }
      x.fillStyle = dk('#E0A040'); x.fillRect(cx + 13 * u, h * 0.6, 10 * u, 3 * u);
    } else if (hg.key === 'pony') {
      x.fillStyle = dk(hg.hair);
      x.beginPath(); x.moveTo(cx - 14 * u, h * 0.3); x.quadraticCurveTo(cx - 40 * u, h * 0.26, cx - 42 * u, h * 0.5); x.quadraticCurveTo(cx - 30 * u, h * 0.36, cx - 12 * u, h * 0.4); x.fill();
    } else if (hg.key === 'rays') {
      x.fillStyle = dk('#FFC24A');
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.15 + i * 0.7 / 6);
        x.beginPath(); x.moveTo(cx + Math.cos(a - 0.08) * 17 * u, h * 0.36 + Math.sin(a - 0.08) * 17 * u);
        x.lineTo(cx + Math.cos(a) * 30 * u, h * 0.36 + Math.sin(a) * 30 * u);
        x.lineTo(cx + Math.cos(a + 0.08) * 17 * u, h * 0.36 + Math.sin(a + 0.08) * 17 * u); x.fill();
      }
    } else if (hg.key === 'crest') {
      x.fillStyle = dk('#B8862E');
      x.beginPath(); x.ellipse(cx, h * 0.31, 19 * u, 12 * u, 0, Math.PI, TAU); x.fill(); x.stroke();
      x.fillStyle = dk('#C8102E');
      x.beginPath(); x.moveTo(cx - 16 * u, h * 0.18); x.quadraticCurveTo(cx, h * 0.02, cx + 22 * u, h * 0.16); x.quadraticCurveTo(cx + 4 * u, h * 0.13, cx - 16 * u, h * 0.22); x.fill();
    } else if (hg.key === 'stars') {
      x.fillStyle = thrall ? '#8AA' : '#FFFFFF';
      for (let i = 0; i < 7; i++) { const a = Math.PI * (1.1 + i * 0.8 / 6); x.beginPath(); x.arc(cx + Math.cos(a) * 26 * u, h * 0.36 + Math.sin(a) * 26 * u, 2.6 * u, 0, TAU); x.fill(); }
    } else if (hg.key === 'flowers') {
      x.fillStyle = dk('#F48FB1');
      [[-12, 0.24], [0, 0.2], [12, 0.24]].forEach((p) => { x.beginPath(); x.arc(cx + p[0] * u, h * p[1], 4.5 * u, 0, TAU); x.fill(); });
    } else if (hg.key === 'wreath') {
      x.fillStyle = dk('#6FAE3E');
      for (let i = 0; i < 6; i++) { const a = Math.PI * (1.05 + i * 0.9 / 5); x.beginPath(); x.ellipse(cx + Math.cos(a) * 18 * u, h * 0.36 + Math.sin(a) * 15 * u, 5 * u, 2.6 * u, a + Math.PI / 2, 0, TAU); x.fill(); }
    } else if (hg.key === 'long') {
      x.fillStyle = dk(hg.hair);
      x.beginPath(); x.ellipse(cx, h * 0.3, 20 * u, 10 * u, 0, Math.PI, TAU); x.fill();
    }
    // eyes
    x.fillStyle = thrall ? '#5CF2D6' : '#1B120C';
    x.beginPath(); x.arc(cx - 6 * u, h * 0.43, (thrall ? 2.5 : 1.8) * u, 0, TAU); x.arc(cx + 6 * u, h * 0.43, (thrall ? 2.5 : 1.8) * u, 0, TAU); x.fill();
    if (thrall) {
      x.strokeStyle = 'rgba(92, 242, 214, 0.7)'; x.lineWidth = 1.2 * u;
      x.beginPath(); x.moveTo(cx, h * 0.18); x.lineTo(cx, 0); x.stroke();
    }
    x.restore();
  }

  /** Paints G.ART.drawPortrait(id) into canvas c (CSS w×h); opts {thrall}. Falls back to a drawn bust. */
  function paintPortrait(c, id, w, h, opts) {
    if (!c) return;
    h = h || w;
    const r = dprOf();
    const pw = Math.max(1, Math.round(w * r)), ph = Math.max(1, Math.round(h * r));
    if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const thrall = !!(opts && opts.thrall), final = !!(opts && opts.final);
    const key = id + '|' + (thrall ? 't' : 'n') + (final ? 'f' : '') + '|' + pw + 'x' + ph;
    let src = portraitCache.get(key);
    if (!src) {
      src = document.createElement('canvas');
      src.width = pw; src.height = ph;
      let ok = false;
      if (G.ART && typeof G.ART.drawPortrait === 'function') {
        try {
          const x = src.getContext('2d');
          x.setTransform(r, 0, 0, r, 0, 0);
          x.save();
          G.ART.drawPortrait(x, id, w, h, { thrall, final });
          x.restore();
          ok = !isBlank(src);
        } catch (e) { ok = false; }
      }
      if (!ok) {
        src = document.createElement('canvas');
        src.width = pw; src.height = ph;
        const x = src.getContext('2d');
        x.setTransform(r, 0, 0, r, 0, 0);
        fallbackPortrait(x, id, w, h, { thrall });
      }
      portraitCache.set(key, src);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    ctx.drawImage(src, 0, 0);
  }
  function portraitCanvas(id, w, h, opts, cls) { const c = makeCanvas(w, h || w, cls); paintPortrait(c, id, w, h || w, opts); return c; }

  /**
   * Draws a runner's boss form (mount and thrall rider) fitted into a w×h canvas, by rendering it once
   * large and cropping to its drawn pixels. Returns false when the art is missing.
   */
  const bossFitCache = new Map();
  function paintBossFit(c, bossId, w, h) {
    const r = dprOf();
    const pw = Math.round(w * r), ph = Math.round(h * r);
    c.width = pw; c.height = ph;
    const ctx = c.getContext('2d');
    if (!ctx) return false;
    let src = bossFitCache.get(bossId);
    if (src === undefined) {
      src = null;
      if (G.ART && typeof G.ART.drawBoss === 'function') {
        try {
          const big = document.createElement('canvas');
          big.width = 720; big.height = 560;
          const x = big.getContext('2d');
          x.save();
          G.ART.drawBoss(x, bossId, 330, 470, { view: 'front', t: 0.6, flash: 0, hp: 1, anim: 'idle', facing: -1, vx: 0, depth: 1, alt: 0, alpha: 1, uid: 'card-' + bossId, telegraph: 0, scale: 1, phase: 0, attack: null, attackT: 0, thrall: 1, mountGone: 0, airborne: 0, final: !!(bossOf(bossId) || {}).final });
          x.restore();
          const d = x.getImageData(0, 0, big.width, big.height).data;
          // Bounds from rows and columns with real coverage, so the thin thrall thread above the boss does not
          // stretch the crop to the top of the canvas.
          const rows = new Uint16Array(big.height), cols = new Uint16Array(big.width);
          for (let y = 0; y < big.height; y += 2) {
            for (let xx = 0; xx < big.width; xx += 2) {
              if (d[(y * big.width + xx) * 4 + 3] > 40) { rows[y]++; cols[xx]++; }
            }
          }
          let x0 = big.width, y0 = big.height, x1 = -1, y1 = -1;
          for (let y = 0; y < big.height; y += 2) if (rows[y] >= 4) { if (y < y0) y0 = y; y1 = y; }
          for (let xx = 0; xx < big.width; xx += 2) if (cols[xx] >= 3) { if (xx < x0) x0 = xx; x1 = xx; }
          if (x1 > x0 && y1 > y0) src = { img: big, x0, y0, w: x1 - x0 + 2, h: y1 - y0 + 2 };
        } catch (e) { src = null; }
      }
      bossFitCache.set(bossId, src);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, pw, ph);
    if (!src) return false;
    const k = Math.min(pw * 0.94 / src.w, ph * 0.94 / src.h);
    const dw = src.w * k, dh = src.h * k;
    ctx.drawImage(src.img, src.x0, src.y0, src.w, src.h, (pw - dw) / 2, (ph - dh) / 2, dw, dh);
    return true;
  }

  /** The Offering Bowl: a bronze bowl heaped with drachmae (own drawing). fill 0..1 */
  function paintBowl(c, size, fill) {
    const r = dprOf();
    const px = Math.round(size * r);
    if (c.width !== px) { c.width = px; c.height = px; }
    const x = c.getContext('2d');
    if (!x) return;
    x.setTransform(r, 0, 0, r, 0, 0);
    x.clearRect(0, 0, size, size);
    const s = size / 100;
    const f = clamp(num(fill, 0), 0, 1);
    // glow
    const gl = x.createRadialGradient(50 * s, 52 * s, 4 * s, 50 * s, 52 * s, 50 * s);
    gl.addColorStop(0, 'rgba(255, 213, 74, ' + (0.12 + 0.3 * f) + ')'); gl.addColorStop(1, 'rgba(255, 213, 74, 0)');
    x.fillStyle = gl; x.fillRect(0, 0, size, size);
    // coins heap
    const heap = 6 + Math.round(f * 9);
    for (let i = 0; i < heap; i++) {
      const a = (i * 2.4) % 1, row = Math.floor(i / 5);
      drawCoin(x, (26 + ((i * 37) % 48)) * s, (54 - row * 7 - a * 3) * s, 7.5 * s);
    }
    // bowl
    const g = x.createLinearGradient(0, 52 * s, 0, 86 * s);
    g.addColorStop(0, '#F2C46D'); g.addColorStop(0.35, '#C9862B'); g.addColorStop(1, '#6B4318');
    x.fillStyle = g;
    x.beginPath(); x.moveTo(12 * s, 56 * s); x.quadraticCurveTo(50 * s, 104 * s, 88 * s, 56 * s); x.closePath(); x.fill();
    x.strokeStyle = '#120C10'; x.lineWidth = 2 * s; x.stroke();
    x.fillStyle = '#8A5A1E';
    x.beginPath(); x.ellipse(50 * s, 56 * s, 38 * s, 5 * s, 0, 0, TAU); x.fill(); x.stroke();
    x.fillStyle = '#B8862E';
    x.fillRect(42 * s, 78 * s, 16 * s, 6 * s); x.strokeRect(42 * s, 78 * s, 16 * s, 6 * s);
    // meander band on the bowl
    x.strokeStyle = 'rgba(18, 12, 16, 0.7)'; x.lineWidth = 1.2 * s;
    for (let i = 0; i < 6; i++) {
      const bx = 24 * s + i * 9 * s, by = 64 * s;
      x.beginPath(); x.moveTo(bx, by + 5 * s); x.lineTo(bx, by); x.lineTo(bx + 6 * s, by); x.lineTo(bx + 6 * s, by + 3 * s); x.lineTo(bx + 3 * s, by + 3 * s); x.stroke();
    }
  }

  /* ================================================================== */
  /* The opening panels: G.ART.drawStory by the data's image key          */
  /* ================================================================== */
  const BF = { W: 480, H: 300 };
  function paintStoryPanel(c, st) {
    const x = c.getContext('2d');
    if (!x) return;
    const k = c.width / BF.W;
    x.setTransform(k, 0, 0, k, 0, 0);
    x.clearRect(0, 0, BF.W, BF.H);
    try { if (st && typeof ART().drawStory === 'function' && ART().drawStory(x, st.image, BF.W, BF.H, 1, { runnerId: st.hero }) !== false) return; } catch (e) { warn('story panel', e); }
    // without the art module: a plain sky and road
    x.setTransform(k, 0, 0, k, 0, 0);
    x.fillStyle = '#5EC8FF'; x.fillRect(0, 0, BF.W, BF.H);
    x.fillStyle = '#7ED957'; x.fillRect(0, 230, BF.W, 70);
    x.fillStyle = '#E8B878'; x.fillRect(0, 246, BF.W, 54);
  }

  /* ================================================================== */
  /* Save: localStorage + hosted per-user store + hot snapshot           */
  /* ================================================================== */
  const SAVE_KEY = () => (D().SAVE && D().SAVE.key) || 'myth_chase_save_v1';
  const HOSTED_GAP_MS = () => 1000 * num(D().SAVE && D().SAVE.hostedEverySec, 20);
  const SOFT_GAP_MS = 60000;        // lastSeen and bowl ticks alone reach the hosted copy at most once a minute
  const FORCE_GAP_MS = 2000;        // floor between writes asked for at once (purchases, run end)
  const LOCK_KEY = 'myth_chase_bowl_lock_v1';
  const TAB_ID = Math.random().toString(36).slice(2, 10);
  const SETTINGS_DEF = () => D().SETTINGS_DEFAULTS || { sfx: 0.8, music: 0.7, shake: 'on', flashes: 'on', shortTurnings: false, autopilot: false, touchSens: 1.25, damageNumbers: true };

  let save = null;

  function freshSave() {
    let s = null;
    try { if (typeof D().newSave === 'function') s = D().newSave(); } catch (e) { s = null; }
    if (!isObj(s)) {
      s = {
        v: 1, bank: 0, upgrades: {}, runnerUpgrades: {}, met: [FIRST()],
        stats: { runs: 0, bestDistance: 0, bestLegs: 0, kills: 0, longestChain: 0, mostTurnings: 0 },
        settings: Object.assign({}, SETTINGS_DEF()), story: { introSeen: false }, lastSeen: 0, savedAt: 0,
        runnerStats: {}, bestRun: null, runsPlayed: 0, recentRuns: [], seenBetrayal: {}, seenBossIntro: false, bowl: { pending: 0 },
      };
    }
    return s;
  }
  function levelsOf(o) {
    const out = {};
    if (!isObj(o)) return out;
    for (const k in o) { const v = Math.floor(num(o[k], 0)); if (v > 0) out[k] = Math.min(9999, v); }
    return out;
  }
  /** ECONOMY §4.1: a runner's training levels (atk, spc, ult) stay inside 0..maxLevel; Oath keys are left as they are. */
  function clampTrain(l) {
    const mx = num(D().HERO_TRAINING && D().HERO_TRAINING.maxLevel, 10);
    ['atk', 'spc', 'ult'].forEach((k) => { if (k in l) l[k] = Math.min(mx, l[k]); });
    return l;
  }
  function normSettings(raw, isFresh) {
    const def = SETTINGS_DEF();
    const s = Object.assign({}, def, isObj(raw) ? raw : {});
    const vol = (v, d) => { v = num(v, d); if (v > 1) v = v / 100; return clamp(v, 0, 1); };
    s.sfx = vol(s.sfx, def.sfx);
    s.music = vol(s.music, def.music);
    const opt = D().SETTINGS_OPTIONS || { shake: ['on', 'reduced', 'off'], flashes: ['on', 'reduced'] };
    if (opt.shake.indexOf(s.shake) < 0) s.shake = def.shake;
    if (opt.flashes.indexOf(s.flashes) < 0) s.flashes = def.flashes;
    s.shortTurnings = !!s.shortTurnings;
    s.autopilot = !!s.autopilot;
    s.autoFire = !!s.autoFire;
    s.swipeDash = s.swipeDash !== false;
    s.damageNumbers = s.damageNumbers !== false;
    s.touchSens = Math.round(clamp(num(s.touchSens, def.touchSens), 1, 1.6) * 100) / 100;
    s.ultAnim = s.ultAnim !== false && s.ultAnim !== 'off';      // PLAYTEST1 §5.1 "Ultimate animations
    if (isFresh && reducedMotion()) { s.shake = 'reduced'; s.flashes = 'reduced'; }
    return s;
  }
  /** One world's record; null when there is nothing in it. */
  function normWorld(w) {
    if (!isObj(w)) return null;
    const o = {};
    ['cleared', 'bestSec', 'bestStage', 'firstAt'].forEach((k) => { if (k in w) o[k] = Math.max(0, num(w[k], 0)); });
    if ('unlocked' in w) o.unlocked = w.unlocked === true;
    if (w.seen === true) o.seen = true;      // WORLDS E.1: its story panel was shown
    // the last world: who first beat its boss, kept so that the ending can still play if the page closed before it; ended: it has been seen
    if (isObj(w.win) && typeof w.win.hero === 'string') o.win = { hero: w.win.hero, hearts: Math.max(0, Math.floor(num(w.win.hearts, 0))), sec: Math.max(0, num(w.win.sec, 0)) };
    if (w.ended === true) o.ended = true;
    return Object.keys(o).length ? o : null;
  }
  function mergeWorlds(a, b) {
    const out = {}, low = (p, q) => (p > 0 && q > 0 ? Math.min(p, q) : Math.max(p, q));
    Object.keys(Object.assign({}, a, b)).forEach((id) => {
      const x = a[id] || {}, y = b[id] || {}, o = {};
      ['cleared', 'bestStage'].forEach((k) => { if (k in x || k in y) o[k] = Math.max(num(x[k], 0), num(y[k], 0)); });
      ['bestSec', 'firstAt'].forEach((k) => { if (k in x || k in y) o[k] = low(num(x[k], 0), num(y[k], 0)); });
      if ('unlocked' in x || 'unlocked' in y) o.unlocked = x.unlocked === true || y.unlocked === true;
      if (x.seen === true || y.seen === true) o.seen = true;
      if (x.win || y.win) o.win = clone(x.win || y.win);
      if (x.ended === true || y.ended === true) o.ended = true;
      out[id] = o;
    });
    return unlockAfterClears(out);
  }
  /** WORLDS E.2: the row after a cleared world is always unlocked. Unlocks are never taken away. */
  function unlockAfterClears(worlds) {
    const WL = D().WORLDS || [];
    WL.forEach((w, i) => { if (i && worlds[WL[i - 1].id] && worlds[WL[i - 1].id].cleared > 0) worlds[w.id] = Object.assign({}, worlds[w.id], { unlocked: true }); });
    return worlds;
  }
  /** Brings any stored copy (old, partial or hand-edited) to the full current shape. */
  function normalize(raw) {
    const isFresh = !isObj(raw);
    const src = isObj(raw) ? (clone(raw) || {}) : {};
    const out = freshSave();
    for (const k in src) if (!(k in out)) out[k] = src[k];     // keep unknown fields for later versions
    out.v = 1;
    out.bank = Math.max(0, Math.floor(num(src.bank, 0)));
    out.upgrades = levelsOf(src.upgrades);
    out.runnerUpgrades = {};
    if (isObj(src.runnerUpgrades)) for (const rid in src.runnerUpgrades) { const l = clampTrain(levelsOf(src.runnerUpgrades[rid])); if (Object.keys(l).length) out.runnerUpgrades[rid] = l; }
    const known = D().RUNNERS || null;
    const met = [FIRST()];
    (Array.isArray(src.met) ? src.met : []).forEach((id) => { if (typeof id === 'string' && met.indexOf(id) < 0 && (!known || known[id])) met.push(id); });
    out.met = met;
    const st = isObj(src.stats) ? src.stats : {};
    ['runs', 'bestDistance', 'bestLegs', 'kills', 'longestChain', 'mostTurnings'].forEach((k) => { out.stats[k] = Math.max(0, num(st[k], 0)); });
    for (const k in st) if (!(k in out.stats) && typeof st[k] === 'number') out.stats[k] = st[k];
    out.settings = normSettings(src.settings, isFresh || !isObj(src.settings));
    out.story = { introSeen: !!(src.story && src.story.introSeen) };
    out.prologueSeen = src.prologueSeen === true;      // TUTORIAL D.1
    out.lastSeen = Math.max(0, num(src.lastSeen, 0));
    out.savedAt = Math.max(0, num(src.savedAt, 0));
    out.runnerStats = {};
    if (isObj(src.runnerStats)) {
      for (const rid in src.runnerStats) {
        const r = src.runnerStats[rid];
        if (!isObj(r)) continue;
        out.runnerStats[rid] = { met: Math.max(0, num(r.met, 0)), driven: Math.max(0, num(r.driven, 0)), betrayals: Math.max(0, num(r.betrayals, 0)), bestDist: Math.max(0, num(r.bestDist, 0)), kills: Math.max(0, num(r.kills, 0)) };
        if (num(r.lastSeen, 0) > 0) out.runnerStats[rid].lastSeen = r.lastSeen;
      }
    }
    out.bestRun = isObj(src.bestRun) ? {
      distance: Math.max(0, num(src.bestRun.distance, 0)), minutes: Math.max(0, num(src.bestRun.minutes, 0)),
      drachmae: Math.max(0, num(src.bestRun.drachmae, 0)), chain: Array.isArray(src.bestRun.chain) ? src.bestRun.chain.filter((x) => typeof x === 'string') : [],
    } : null;
    out.runsPlayed = Math.max(num(src.runsPlayed, 0), out.stats.runs);
    out.recentRuns = (Array.isArray(src.recentRuns) ? src.recentRuns : []).filter(isObj)
      .map((r) => {
        const e = { drachmae: Math.max(0, num(r.drachmae, 0)), minutes: Math.max(0, num(r.minutes, 0)) };
        if (typeof r.id === 'string' && r.id) e.id = r.id;
        // DUEL §4.1: the Fate Threads already granted for this run (earnFromRun pays only the difference)
        if (num(r.threads, 0) > 0) e.threads = Math.floor(num(r.threads, 0));
        if (num(r.threadFirsts, 0) > 0) e.threadFirsts = Math.floor(num(r.threadFirsts, 0));
        // ECONOMY §1.5 / §5: the Fate Threads (new units) and the distance drachmae already banked for this run
        if (num(r.fate, 0) > 0) e.fate = Math.floor(num(r.fate, 0));
        if (num(r.fateFirsts, 0) > 0) e.fateFirsts = Math.floor(num(r.fateFirsts, 0));
        if (num(r.distPay, 0) > 0) e.distPay = Math.floor(num(r.distPay, 0));
        return e;
      }).slice(-5);
    out.seenBetrayal = {};
    if (isObj(src.seenBetrayal)) for (const k in src.seenBetrayal) if (src.seenBetrayal[k]) out.seenBetrayal[k] = true;
    out.seenBossIntro = !!src.seenBossIntro;
    out.bowl = { pending: Math.max(0, num(src.bowl && src.bowl.pending, 0)) };
    // 3-way merge fields (CONTRACT: settingsAt, recentRuns[].id, pendingRun) and the reset marker
    out.settingsAt = Math.max(0, num(src.settingsAt, 0));
    out.resetAt = Math.max(0, num(src.resetAt, 0));
    const pr = src.pendingRun;
    out.pendingRun = isObj(pr) && typeof pr.id === 'string' && pr.id ? {
      id: pr.id, coins: Math.max(0, Math.floor(num(pr.coins, 0))), distance: Math.max(0, num(pr.distance, 0)), timeSec: Math.max(0, num(pr.timeSec, 0)),
      kills: Math.max(0, Math.floor(num(pr.kills, 0))), legs: Math.max(1, Math.floor(num(pr.legs, 1))), level: Math.max(1, Math.floor(num(pr.level, 1))),
      chain: Array.isArray(pr.chain) ? pr.chain.filter((x) => typeof x === 'string') : [], at: Math.max(0, num(pr.at, 0)),
      fate: Math.max(0, Math.floor(num(pr.fate, 0))),
    } : null;
    if (out.pendingRun && typeof pr.startRunner === 'string' && (!known || known[pr.startRunner])) out.pendingRun.startRunner = pr.startRunner;
    if (out.pendingRun) {
      out.pendingRun.beaten = Array.isArray(pr.beaten) ? pr.beaten.filter((x) => typeof x === 'string') : (Array.isArray(pr.chain) ? pr.chain.slice(1).filter((x) => typeof x === 'string') : []);   // a run cut short under the old rules: its chain was the bosses beaten
      if (typeof pr.worldId === 'string') out.pendingRun.worldId = pr.worldId;
      if (pr.won === true) out.pendingRun.won = true;     // WORLDS E.4: closed during the victory scene
      if (num(pr.heartsLost, 0) > 0) out.pendingRun.heartsLost = Math.floor(num(pr.heartsLost, 0));
    }
    // PLAYTEST3 C2.3: the worlds (a cleared one always has the next one unlocked), the world the next run starts in
    out.worlds = {};
    const wr = isObj(src.worlds) ? src.worlds : {}, WL = D().WORLDS || [];
    WL.map((w) => w.id).concat(Object.keys(wr)).forEach((id) => { if (!out.worlds[id]) { const w = normWorld(wr[id]); if (w) out.worlds[id] = w; } });
    unlockAfterClears(out.worlds);
    if (WL[0] && !out.worlds[WL[0].id]) out.worlds[WL[0].id] = { cleared: 0, bestSec: 0, bestStage: 0, firstAt: 0 };
    if (WL[1] && !out.worlds[WL[1].id]) out.worlds[WL[1].id] = { unlocked: false };
    out.world = typeof src.world === 'string' ? src.world : null;
    out.world = typeof D().startWorld === 'function' ? D().startWorld(out) : out.world || (WL[0] && WL[0].id) || 'world';
    out.lastOpener = typeof src.lastOpener === 'string' ? src.lastOpener : null;
    // PLAYTEST1 §2.5 / §6.4: the first-open tutorials and the one-time tips (true flags only; "Replay tips" stamps tipsResetAt)
    out.tut = {};
    if (isObj(src.tut)) for (const k in src.tut) if (src.tut[k] === true) out.tut[k] = true;
    out.tips = {};
    if (isObj(src.tips)) {
      for (const k in src.tips) if (src.tips[k] === true) out.tips[k] = true;
      const n = Math.floor(num(src.tips.aimShows, 0));
      if (n > 0) out.tips.aimShows = Math.min(99, n);
    }
    out.tipsResetAt = Math.max(0, num(src.tipsResetAt, 0));
    // DUEL §4.9: the Loom's state, the loadout and seenDuelTip (coerced, and an old save migrated once, by G.GACHA)
    if (G.GACHA && typeof G.GACHA.normalize === 'function') {
      try { G.GACHA.normalize(out, src); } catch (e) { warn('gacha normalize', e); }
    } else {
      ['gacha', 'loadout'].forEach((k) => { if (k in src) out[k] = clone(src[k]); });
      out.seenDuelTip = !!src.seenDuelTip;
    }
    return out;
  }
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  /* ---------------------------------------------------------------- localStorage (this device; shared by its tabs) */
  let localOk = true;                     // false once localStorage throws (the artifact sandbox): see saveBlocked()
  let tabBase = null, tabBaseRaw = null;  // the copy this page last wrote to, or adopted from, localStorage
  function readLocalRaw() {
    try { const t = window.localStorage.getItem(SAVE_KEY()); localOk = true; return t; } catch (e) { localOk = false; return null; }
  }
  function readLocal() {
    const t = readLocalRaw();
    if (!t) return null;
    try { const d = JSON.parse(t); if (isObj(d)) { tabBase = normalize(d); tabBaseRaw = t; } return d; } catch (e) { return null; }
  }
  /** Another tab wrote a copy since this page last synced with localStorage: merge it in (3-way, base = tabBase). */
  function syncTabs() {
    if (!save || !localOk) return false;
    const raw = readLocalRaw();
    if (!raw || raw === tabBaseRaw) return false;
    let other = null;
    try { other = JSON.parse(raw); } catch (e) { return false; }      // a torn write: the next sync takes it
    if (!isObj(other)) return false;
    const before = contentKey(save);
    save = merge3(tabBase, save, other);
    restoreGacha();
    tabBase = normalize(other); tabBaseRaw = raw;
    return contentKey(save) !== before;
  }
  function writeLocal() {
    if (!save) return;
    let merged = false;
    try {
      merged = syncTabs();
      const txt = JSON.stringify(save);
      window.localStorage.setItem(SAVE_KEY(), txt);
      tabBase = clone(save); tabBaseRaw = txt;
      localOk = true;
    } catch (e) { localOk = false; /* private mode, full or sandboxed: keep going */ }
    if (merged) adopted();
    noteStorage();
  }

  /**
   * A real change to the save: stamps savedAt, writes localStorage now, and the hosted copy at most once
   * per 20 s (or at once with force: run end and purchases). Never writes the hosted copy before its
   * first read has answered.
   */
  function commit(force) {
    if (!save) return;
    save.savedAt = Math.max(now(), num(save.savedAt, 0) + 1);
    writeLocal();
    writeGachaBackup();
    hosted.dirty = true;
    if (force) hosted.force = true;
    pumpHosted();
  }
  /** lastSeen / bowl ticks: localStorage now, the hosted copy lazily, savedAt untouched. */
  function softCommit() {
    if (!save) return;
    writeLocal();
    hosted.soft = true;
    pumpHosted();
  }

  /* ---------------------------------------------------------------- 3-way merge (CONTRACT: Load) */
  const ADD_STATS = ['runs', 'kills'];
  const ADD_RS = ['met', 'driven', 'betrayals', 'kills'];
  function contentKey(s) {
    if (!isObj(s)) return '';
    const c = Object.assign({}, s);
    delete c.savedAt; delete c.lastSeen;
    try { return JSON.stringify(c); } catch (e) { return ''; }
  }
  function maxLevels(a, b) {
    const o = {};
    [a || {}, b || {}].forEach((x) => { for (const k in x) o[k] = Math.max(num(o[k], 0), num(x[k], 0)); });
    return levelsOf(o);
  }
  function capOf(s) {
    const keep = save;
    save = s;
    try { return num(bowlCap(), 0); } catch (e) { return 0; } finally { save = keep; }
  }
  /**
   * Merges two copies that grew apart from a common base (the last copy both sides shared):
   * counters add both sides' gains, levels and bests take the max, sets take the union, recentRuns
   * joins by id, settings follow the later settingsAt, a reset since the base wins.
   */
  function merge3(base, local, remote) {
    const B = normalize(isObj(base) ? base : null), L = normalize(local), R = normalize(remote);
    const lastSeen = Math.max(L.lastSeen, R.lastSeen);
    const fin = (o) => { o.lastSeen = lastSeen; return o; };
    if (L.resetAt > B.resetAt || R.resetAt > B.resetAt) return fin(L.resetAt >= R.resetAt ? L : R);
    const lk = contentKey(L), bk = contentKey(B), rk = contentKey(R);
    // ECONOMY §4.3: when one copy is stale (an old build wrote it) and another is in ECONOMY units, never take a side as
    // it is: the full merge below lifts the stale copy to the new units first (G.GACHA.merge)
    const kinds = [B, L, R].map((x) => econKindOf(x.gacha));
    const mixed = kinds.indexOf('stale') >= 0 && kinds.indexOf('known') >= 0;
    if (!mixed && lk === bk) return fin(R);                 // nothing changed here since the last sync: take theirs as it is
    if (!mixed && (rk === bk || rk === lk)) return fin(L);  // nothing changed there: keep ours
    const add = (r, l, b) => Math.max(0, num(r, 0) + num(l, 0) - num(b, 0));
    const O = clone(L.savedAt >= R.savedAt ? L : R);   // fields this version does not know: from the newer copy
    O.v = 1;
    O.bank = Math.floor(add(R.bank, L.bank, B.bank));
    O.upgrades = maxLevels(R.upgrades, L.upgrades);
    O.runnerUpgrades = {};
    Object.keys(Object.assign({}, R.runnerUpgrades, L.runnerUpgrades)).forEach((rid) => {
      const l = maxLevels(R.runnerUpgrades[rid], L.runnerUpgrades[rid]);
      if (Object.keys(l).length) O.runnerUpgrades[rid] = l;
    });
    O.met = R.met.slice();
    L.met.forEach((id) => { if (O.met.indexOf(id) < 0) O.met.push(id); });
    O.stats = {};
    Object.keys(Object.assign({}, L.stats, R.stats)).forEach((k) => {
      O.stats[k] = ADD_STATS.indexOf(k) >= 0 ? add(R.stats[k], L.stats[k], B.stats[k]) : Math.max(num(R.stats[k], 0), num(L.stats[k], 0));
    });
    // settings: the copy with the later settingsAt; on a tie, the side that changed them since the base
    const sj = (x) => JSON.stringify(x.settings);
    const localSettings = L.settingsAt !== R.settingsAt ? L.settingsAt > R.settingsAt : (sj(R) === sj(B) && sj(L) !== sj(B));
    O.settings = clone(localSettings ? L.settings : R.settings);
    O.settingsAt = Math.max(L.settingsAt, R.settingsAt);
    O.story = Object.assign({}, R.story, L.story, { introSeen: !!(R.story.introSeen || L.story.introSeen) });
    O.prologueSeen = !!(L.prologueSeen || R.prologueSeen);
    O.runnerStats = {};
    Object.keys(Object.assign({}, R.runnerStats, L.runnerStats)).forEach((rid) => {
      const r = R.runnerStats[rid] || {}, l = L.runnerStats[rid] || {}, b = B.runnerStats[rid] || {};
      const o = { met: 0, driven: 0, betrayals: 0, bestDist: Math.max(num(r.bestDist, 0), num(l.bestDist, 0)), kills: 0 };
      ADD_RS.forEach((k) => { o[k] = add(r[k], l[k], b[k]); });
      const ls = Math.max(num(r.lastSeen, 0), num(l.lastSeen, 0));
      if (ls > 0) o.lastSeen = ls;
      O.runnerStats[rid] = o;
    });
    O.bestRun = !R.bestRun ? L.bestRun : !L.bestRun ? R.bestRun : (L.bestRun.distance > R.bestRun.distance ? L.bestRun : R.bestRun);
    O.runsPlayed = Math.max(add(R.runsPlayed, L.runsPlayed, B.runsPlayed), O.stats.runs);
    const ids = (list) => new Set(list.map((e) => e.id).filter(Boolean));
    const bIds = ids(B.recentRuns), rIds = ids(R.recentRuns);
    O.recentRuns = R.recentRuns.concat(L.recentRuns.filter((e) => e.id && !bIds.has(e.id) && !rIds.has(e.id))).slice(-num(OFF().recentRuns, 5));
    O.seenBetrayal = Object.assign({}, R.seenBetrayal, L.seenBetrayal);
    O.seenBossIntro = !!(R.seenBossIntro || L.seenBossIntro);
    O.bowl = { pending: add(R.bowl.pending, L.bowl.pending, B.bowl.pending) };
    const cap = capOf(O);
    if (cap > 0) O.bowl.pending = Math.min(O.bowl.pending, cap);
    const done = ids(O.recentRuns);
    O.pendingRun = [L.pendingRun, R.pendingRun].filter((p) => p && !done.has(p.id)).sort((a, b) => b.at - a.at)[0] || null;
    O.resetAt = Math.max(L.resetAt, R.resetAt);
    // PLAYTEST3 C2.4: each world's record; the current world (O.world) is the newer copy's, if it may be started
    O.worlds = mergeWorlds(R.worlds || {}, L.worlds || {});
    if (typeof D().startWorld === 'function') O.world = D().startWorld(O);
    // PLAYTEST1 §2.5: tutorial and tip flags merge true-wins; a side's flags older than the latest "Replay tips" are dropped
    O.tipsResetAt = Math.max(L.tipsResetAt, R.tipsResetAt);
    O.tut = {}; O.tips = {};
    [L, R].forEach((x) => {
      if (x.tipsResetAt < O.tipsResetAt) return;
      for (const k in x.tut) if (x.tut[k] === true) O.tut[k] = true;
      for (const k in x.tips) { if (x.tips[k] === true) O.tips[k] = true; else if (k === 'aimShows') O.tips.aimShows = Math.max(num(O.tips.aimShows, 0), num(x.tips[k], 0)); }
    });
    O.savedAt = Math.max(now(), L.savedAt + 1, R.savedAt + 1);
    // DUEL §4.9: the Loom's counters add both sides' gains, pity takes the max, firsts the union, loadout the later `at`
    if (G.GACHA && typeof G.GACHA.merge === 'function') { try { G.GACHA.merge(O, B, L, R); } catch (e) { warn('gacha merge', e); } }
    return fin(O);
  }
  /**
   * With no base yet (first sync on this device, or a hot copy): the copy this page started from, its
   * counters floored to the remote's, so old data merges as a max and only this session's gains add.
   */
  function floorBase(boot, remote) {
    const b = normalize(isObj(boot) ? boot : null), r = normalize(remote);
    b.bank = Math.min(b.bank, r.bank);
    b.runsPlayed = Math.min(b.runsPlayed, r.runsPlayed);
    ADD_STATS.forEach((k) => { b.stats[k] = Math.min(num(b.stats[k], 0), num(r.stats[k], 0)); });
    b.bowl.pending = Math.min(b.bowl.pending, r.bowl.pending);
    for (const rid in b.runnerStats) {
      const x = b.runnerStats[rid], y = r.runnerStats[rid] || {};
      ADD_RS.forEach((k) => { x[k] = Math.min(num(x[k], 0), num(y[k], 0)); });
    }
    if (G.GACHA && typeof G.GACHA.floor === 'function') { try { G.GACHA.floor(b, r); } catch (e) { warn('gacha floor', e); } }
    return b;
  }
  let refreshTimer = 0;
  /** The save was replaced by a merged copy: settings and menus follow (on the next tick, never mid-handler). */
  function adopted() {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => { applyAudioSettings(); applyGameSettings(); refreshMenus(); }, 0);
  }
  function adopt(next) {
    if (!isObj(next)) return;
    const before = contentKey(save);
    save = next;
    if (restoreGacha()) { save.savedAt = Math.max(now(), num(save.savedAt, 0) + 1); hosted.dirty = true; }
    writeLocal();
    writeGachaBackup();
    if (contentKey(save) !== before) adopted();
  }

  /* ---------------------------------------------------------------- the hosted per-user store */
  const BASE_KEY = 'myth_chase_base_v1';
  let memBase = null;      // the base when localStorage throws
  let bootCopy = null;     // the save this page started from (local or hot copy): the base before the first sync
  function getBase() {
    try { const t = window.localStorage.getItem(BASE_KEY); if (t) { const d = JSON.parse(t); if (isObj(d)) return normalize(d); } } catch (e) { /* memory below */ }
    return memBase ? normalize(memBase) : null;
  }
  function setBase(copy) {
    memBase = normalize(copy);
    try { window.localStorage.setItem(BASE_KEY, JSON.stringify(memBase)); } catch (e) { /* kept in memory */ }
  }

  const hosted = {
    state: 'idle', doc: null, readAnswered: false, reading: false, readTries: 0,
    writing: false, dirty: false, soft: false, force: false, again: false, lastWrite: 0, timer: 0, knownRemote: 0,
    setFails: 0, failToast: false,
  };
  function withTimeout(p, ms) {
    return new Promise((resolve, reject) => {
      let done = false;
      const t = setTimeout(() => { if (!done) { done = true; reject(new Error('timeout')); } }, ms);
      Promise.resolve(p).then((v) => { if (!done) { done = true; clearTimeout(t); resolve(v); } },
        (e) => { if (!done) { done = true; clearTimeout(t); reject(e); } });
    });
  }
  function snapExists(snap) {
    if (!snap) return false;
    return typeof snap.exists === 'function' ? !!snap.exists() : !!snap.exists;
  }
  function snapData(snap) {
    try { const d = typeof snap.data === 'function' ? snap.data() : snap.data; return isObj(d) ? clone(d) : null; } catch (e) { return null; }
  }
  const snapCached = (snap) => !!(snap && snap.metadata && snap.metadata.fromCache);

  async function connectHosted() {
    const c = window.claude;
    if (!c || typeof c.use !== 'function') { hostedOff(); return; }
    hosted.state = 'connecting';
    try {
      const [db, user] = await Promise.all([c.use('db'), c.use('user')]);
      if (!db || typeof db.doc !== 'function' || !user || typeof user.id !== 'function') { hostedOff(); return; }
      const id = await user.id();
      if (!id) { hostedOff(); return; }
      hosted.doc = db.doc('data/users/' + id + '/save');
      hosted.state = 'ready';
      firstHostedRead();
    } catch (e) {
      hostedOff();
      warn('hosted save store unavailable; playing on the local copy', e && e.message);
    }
  }
  function hostedOff() { hosted.state = 'off'; noteStorage(); bootCredit(); }
  /** Merges a copy read from the hosted store into ours; that copy becomes the base. */
  function mergeRemote(data) {
    if (!isObj(data) || !save) return;
    syncTabs();
    const base = getBase() || floorBase(bootCopy, data);
    adopt(merge3(base, save, data));
    setBase(data);
    hosted.knownRemote = num(data.savedAt, 0);
  }
  /** Reads until the store answers for real; a cached not-found, a timeout or an error is not an answer. */
  function firstHostedRead() {
    if (hosted.readAnswered || hosted.reading || hosted.state !== 'ready') return;
    hosted.reading = true;
    withTimeout(hosted.doc.get(), 15000).then((snap) => {
      hosted.reading = false;
      if (hosted.readAnswered) return;
      const exists = snapExists(snap);
      if (exists) { const data = snapData(snap); if (data) mergeRemote(data); }
      if (snapCached(snap)) { retryHostedRead(); return; }
      hosted.readAnswered = true;
      noteStorage();
      bootCredit();
      // the hosted copy catches up with what was merged here (or is created)
      if (!exists || contentKey(save) !== contentKey(getBase())) { hosted.dirty = true; hosted.force = true; }
      pumpHosted(0);
    }, () => { hosted.reading = false; retryHostedRead(); });
  }
  function retryHostedRead() {
    hosted.readTries++;
    noteStorage();
    if (hosted.readTries >= 3) bootCredit();      // the store keeps failing: credit the bowl from what we have
    const wait = Math.min(60000, 2000 * Math.pow(2, Math.min(5, hosted.readTries - 1)));
    setTimeout(firstHostedRead, wait);
  }
  function pumpHosted(delay) {
    clearTimeout(hosted.timer);
    hosted.timer = setTimeout(flushHosted, Math.max(0, num(delay, 0)));
  }
  function hostedIdle() {
    hosted.writing = false;
    if (hosted.again || hosted.dirty || hosted.soft) { hosted.again = false; pumpHosted(0); }
  }
  async function flushHosted() {
    if (hosted.state !== 'ready' || !hosted.readAnswered) return;    // never write before the first read answered
    if (hosted.writing) { hosted.again = true; return; }
    if (!hosted.dirty && !hosted.soft) return;
    const since = now() - hosted.lastWrite;
    // purchases and run ends go out at once (a 2 s floor folds a burst of purchases into one write)
    const gap = hosted.force ? FORCE_GAP_MS : (hosted.dirty ? HOSTED_GAP_MS() : SOFT_GAP_MS);
    if (since < gap) { pumpHosted(gap - since + 5); return; }
    hosted.writing = true;
    const wasDirty = hosted.dirty, wasSoft = hosted.soft;
    hosted.dirty = false; hosted.soft = false; hosted.force = false;
    let stage = 'get';
    try {
      // re-read first: another device or tab may have saved since we last looked; merge its copy in
      const snap = await withTimeout(hosted.doc.get(), 8000);
      if (snapExists(snap)) { const data = snapData(snap); if (data) mergeRemote(data); }
      stage = 'set';
      const payload = clone(save);
      await withTimeout(hosted.doc.set(payload), 20000);
      setBase(payload);
      hosted.lastWrite = now();
      hosted.knownRemote = num(payload.savedAt, 0);
      hosted.setFails = 0;
      if (hosted.failToast) { hosted.failToast = false; noteStorage(); }
    } catch (e) {
      if (stage === 'set' && ++hosted.setFails >= 3 && !hosted.failToast) {
        hosted.failToast = true;
        toast('Cloud save failed, retrying.');
        noteStorage();
      }
      hosted.dirty = hosted.dirty || wasDirty;
      hosted.soft = hosted.soft || wasSoft;
      hosted.lastWrite = now();
      pumpHosted(HOSTED_GAP_MS());
    }
    hostedIdle();
  }
  /** One read and merge outside the write path (the tab came back): resolves once merged, failed or skipped. */
  function hostedPeek() {
    if (hosted.state !== 'ready' || !hosted.readAnswered || hosted.writing) return Promise.resolve(false);
    hosted.writing = true;
    return withTimeout(hosted.doc.get(), 5000).then((snap) => {
      if (snapExists(snap)) { const d = snapData(snap); if (d) mergeRemote(d); }
      return true;
    }, () => false).then((r) => { hostedIdle(); return r; });
  }

  /* ---------------------------------------------------------------- storage health (DESIGN §11.8) */
  /** Nothing can keep progress: localStorage throws and the hosted store is off or keeps failing. */
  function saveBlocked() {
    if (localOk) return false;
    return hosted.state === 'off' || (!hosted.readAnswered && hosted.readTries >= 3);
  }
  function noteStorage() {
    if (!screensEl) return;
    const on = saveBlocked();
    screensEl.querySelectorAll('.nosave').forEach((n) => n.classList.toggle('hidden', !on));
  }
  function noSaveLine() {
    const p = el('p', 'nosave' + (saveBlocked() ? '' : ' hidden'), "Progress can't be saved in this view.");
    p.setAttribute('role', 'status');
    return p;
  }

  /* ================================================================== */
  /* Settings plumbing                                                   */
  /* ================================================================== */
  function settings() { return save ? save.settings : normSettings(null, true); }
  function applyAudioSettings() {
    const s = settings();
    try { if (G.SFX && typeof G.SFX.setVolumes === 'function') G.SFX.setVolumes({ sfx: s.sfx, music: s.music }); } catch (e) { /* ignore */ }
  }
  function applyGameSettings() {
    try { if (G.Game && typeof G.Game.setSettings === 'function') G.Game.setSettings(clone(settings())); } catch (e) { /* optional */ }
    try { if (G.Game && typeof G.Game.setAutoFire === 'function') G.Game.setAutoFire(!!settings().autoFire); } catch (e) { /* optional */ }
  }

  /* ================================================================== */
  /* The Offering Bowl (DESIGN §11.6)                                    */
  /* ================================================================== */
  const OFF = () => D().OFFLINE || { recentRuns: 5, minRunMinutes: 3, opmFactor: 0.06, treasuryRate: 0.15, perRunnerMet: 0.5, capBaseMinutes: 240, capPerTreasuryMinutes: 60, minAwayMinutes: 2, lastSeenEverySec: 10 };
  const treasury = () => num(save && save.upgrades.treasury_of_delphi, 0);
  function bowlRate() {
    if (!save) return 0;
    try { if (typeof D().offlineRate === 'function') return Math.max(0, num(D().offlineRate(save.recentRuns, treasury(), save.met.length), 0)); } catch (e) { /* fallback below */ }
    const o = OFF();
    const list = save.recentRuns.slice(-o.recentRuns).map((r) => r.drachmae / Math.max(o.minRunMinutes, r.minutes)).sort((a, b) => a - b);
    const m = list.length >> 1;
    const opm = !list.length ? 0 : list.length % 2 ? list[m] : (list[m - 1] + list[m]) / 2;
    return o.opmFactor * opm * (1 + o.treasuryRate * treasury()) + o.perRunnerMet * save.met.length;
  }
  function bowlCapMinutes() {
    try { if (typeof D().offlineCapMinutes === 'function') return num(D().offlineCapMinutes(treasury()), 240); } catch (e) { /* fallback */ }
    return OFF().capBaseMinutes + OFF().capPerTreasuryMinutes * treasury();
  }
  function bowlCap() { return bowlCapMinutes() * bowlRate(); }
  function bowlCredit(minutes, live) {
    const pending = save.bowl.pending, rate = bowlRate(), cap = bowlCap();
    try { if (typeof D().offlineCredit === 'function') return Math.max(0, num(D().offlineCredit(minutes, pending, rate, cap, live), 0)); } catch (e) { /* fallback */ }
    if (minutes <= 0 || (!live && minutes < OFF().minAwayMinutes)) return 0;
    return Math.max(0, Math.min(cap - pending, rate * minutes));
  }
  /** Credits the time since lastSeen (closed page or hidden tab). Returns drachmae added. */
  function creditAway() {
    if (!save) return 0;
    const t = now();
    const last = num(save.lastSeen, 0);
    save.lastSeen = t;
    if (!last || t < last) { softCommit(); return 0; }           // first visit, or the clock went backwards
    const add = bowlCredit((t - last) / 60000, false);
    if (add > 0) { save.bowl.pending += add; commit(false); } else softCommit();
    return add;
  }
  const bowlWhole = () => Math.floor(save ? save.bowl.pending : 0);
  const bowlFull = () => !!save && bowlCap() > 0 && save.bowl.pending >= bowlCap() - 1e-6;

  /** Only one open tab fills the bowl live, or two tabs would fill it twice as fast. */
  function holdBowlLock() {
    try {
      const raw = window.localStorage.getItem(LOCK_KEY);
      const l = raw ? JSON.parse(raw) : null;
      const t = now();
      if (l && l.tab !== TAB_ID && t - num(l.t, 0) < 3500) return false;
      window.localStorage.setItem(LOCK_KEY, JSON.stringify({ tab: TAB_ID, t }));
      return true;
    } catch (e) { return true; }
  }
  function releaseBowlLock() {
    try {
      const raw = window.localStorage.getItem(LOCK_KEY);
      const l = raw ? JSON.parse(raw) : null;
      if (l && l.tab === TAB_ID) window.localStorage.removeItem(LOCK_KEY);
    } catch (e) { /* ignore */ }
  }
  function collectBowl(fromEl) {
    if (!save) return 0;
    const n = bowlWhole();
    if (n < 1) { sfx('ui_deny'); return 0; }
    save.bank += n;
    save.bowl.pending = Math.max(0, save.bowl.pending - n);
    sfx('ui_buy');
    coinShower(fromEl, Math.min(24, 8 + Math.round(Math.log10(n + 1) * 5)));
    commit(true);
    refreshMenus();
    return n;
  }

  /* ================================================================== */
  /* Meta progression helpers                                            */
  /* ================================================================== */
  const upLevel = (id) => num(save && save.upgrades[id], 0);
  const oathLevel = (rid) => num(save && save.runnerUpgrades[rid] && save.runnerUpgrades[rid]['oath_' + rid], 0);
  function costOf(id, level) {
    try { if (typeof D().costOf === 'function') return D().costOf(id, level); } catch (e) { /* fallback */ }
    const u = upgradeOf(id);
    if (!u || level >= u.maxLevel) return Infinity;
    return Math.round(u.baseCost * Math.pow(u.costGrowth, level));
  }
  /** GODS §6: a gacha-only runner (never in the thrall) counts as met for Oaths and the sky once it is owned. */
  function isGachaOnly(rid) { const r = runnerOf(rid); return !!(r && r.gachaOnly === true); }
  function ownsRunner(rid) {
    try { return !!(save && G.GACHA && typeof G.GACHA.owned === 'function' && G.GACHA.owned(save, 'r:' + rid)); } catch (e) { return false; }
  }
  // met on the road, or owned through the Loom. A road hero woven before being met (the free first weave gives one) is
  // runnable from the loadout, so the Training Grounds, the Oaths and the runner card treat them as known too
  function metOrOwned(rid) { return !!save && (save.met.indexOf(rid) >= 0 || ownsRunner(rid)); }
  // permanent unlocks come only from the Loom: a hero, their Training and their Oaths open once you have woven them
  // (Alkaios is yours from the start). Meeting or playing as a rival mid-run lights their stars but unlocks nothing.
  function unlockedRunner(rid) { return !!save && ownsRunner(rid); }
  function canBuy(id) {
    const u = upgradeOf(id);
    if (!u || !save) return false;
    if (u.runner) return oathLevel(u.runner) < u.maxLevel && unlockedRunner(u.runner);
    try { if (typeof D().canBuyUpgrade === 'function') return !!D().canBuyUpgrade(id, save.upgrades, save.met); } catch (e) { /* fallback */ }
    return upLevel(id) < u.maxLevel;
  }
  function priceOf(id) { const u = upgradeOf(id); if (!u) return Infinity; return costOf(id, u.runner ? oathLevel(u.runner) : upLevel(id)); }
  function affordable(id) { return canBuy(id) && save.bank >= priceOf(id); }
  function anyAffordable() {
    if (!save) return false;
    const ids = (D().TEMPLE_ORDER || []).concat(RUNNER_IDS().filter(unlockedRunner).map((rid) => 'oath_' + rid));
    return ids.some((id) => upgradeOf(id) && affordable(id));
  }
  const lastBuy = { id: null, at: 0 };
  function buy(id, ev) {
    // a double-tap on Buy is one purchase (the second click of a browser double-click counts as one up to 450 ms)
    const gap = performance.now() - lastBuy.at;
    if (lastBuy.id === id && (gap < 250 || (ev && ev.detail >= 2 && gap < 450))) return null;
    lastBuy.id = id; lastBuy.at = performance.now();
    if (!affordable(id)) { sfx('ui_deny'); return false; }
    const u = upgradeOf(id);
    const cost = priceOf(id);
    save.bank -= cost;
    if (u.runner) {
      const r = save.runnerUpgrades[u.runner] || (save.runnerUpgrades[u.runner] = {});
      r[id] = oathLevel(u.runner) + 1;
    } else {
      save.upgrades[id] = upLevel(id) + 1;
    }
    sfx('ui_buy');
    commit(true);
    return true;
  }
  function upgradeText(id, level) {
    try { if (typeof D().upgradeEffectText === 'function') return D().upgradeEffectText(id, level); } catch (e) { /* fallback */ }
    return 'Lv ' + level;
  }
  function laurelsOpen() {
    try { if (typeof D().laurelsUnlocked === 'function') return !!D().laurelsUnlocked(save.upgrades); } catch (e) { /* fallback */ }
    return true;
  }
  function runnerStat(rid) {
    const rs = save.runnerStats[rid] || (save.runnerStats[rid] = { met: 0, driven: 0, betrayals: 0, bestDist: 0, kills: 0 });
    return rs;
  }

  /** RunConfig (CONTRACT) from the save, plus extras core may read: firstRunEver, oaths, settings. */
  function buildRunConfig(o) {
    o = o || {};
    let stats = null;
    try { if (typeof D().runConfigStats === 'function') stats = D().runConfigStats(save.upgrades); } catch (e) { stats = null; }
    if (!isObj(stats)) {
      stats = { maxHpMult: 1, speedMult: 1, damageMult: 1, cooldownMult: 1, areaMult: 1, magnet: 1, magnetMult: 1, coinMult: 1, xpMult: 1,
        armor: 0, regen: 0, luck: 0, revives: 0, rerolls: num(D().LEVELUP && D().LEVELUP.baseRerolls, 2), startLevel: 1, bossCoinMult: 1, shadeMult: 0.3, offline: 0 };
    }
    const oaths = {};
    RUNNER_IDS().forEach((rid) => { const l = oathLevel(rid); if (l > 0) oaths[rid] = l; });
    // DUEL §4.6: the Loom's part (start runner, relics, hero stars, the offering, the starter floor)
    let gc = null;
    try { if (G.GACHA && typeof G.GACHA.runConfig === 'function') gc = G.GACHA.runConfig(save); } catch (e) { warn('gacha runConfig', e); gc = null; }
    if (!isObj(gc)) gc = {};
    const startRunner = typeof gc.startRunner === 'string' && runnerOf(gc.startRunner) ? gc.startRunner : FIRST();
    return {
      startRunner,
      variants: isObj(gc.variants) ? gc.variants : {},
      stars: isObj(gc.stars) ? gc.stars : {},
      charm: typeof gc.charm === 'string' ? gc.charm : null,
      starterBossDmgFloor: num(gc.starterBossDmgFloor, num(D().GACHA && D().GACHA.starterBossDmgFloor, 1.4)),
      stats,
      runnerUpgrades: clone(save.runnerUpgrades) || {},
      metRunners: save.met.slice(),
      autopilot: !!save.settings.autopilot,
      seed: (Math.random() * 2147483647) | 0,
      // extras (not in CONTRACT's list; core may ignore them)
      firstRunEver: save.runsPlayed === 0,
      runsPlayed: save.runsPlayed,
      seenBetrayal: clone(save.seenBetrayal) || {},
      seenBossIntro: !!save.seenBossIntro,
      oaths,
      // WORLDS E.1: the chosen world, or the one asked for (Run Again, the portal) when it may be started; arrive: out of a portal
      worldId: mayStart(o.worldId) ? o.worldId : save.world,
      arrive: !!o.arrive,
      lastOpener: save.lastOpener || null,
      settings: clone(save.settings),
    };
  }

  /* ================================================================== */
  /* The Loom of the Fates (DUEL §4): G.UI.ext for js/gacha.js, backup   */
  /* ================================================================== */
  const GACHA_OK = () => !!(G.GACHA && G.GACHA.screens);
  const GACHA_BK_KEY = () => (D().GACHA && D().GACHA.backupKey) || 'myth_chase_gacha_backup';
  // ECONOMY §4.4: a second copy under GACHA_BK_KEY + ':econ', written only while the save is in ECONOMY units. A build
  // from before the economy update rewrites the first key on every commit (without gacha.fate); it never knows this one.
  const GACHA_ECON_KEY = () => GACHA_BK_KEY() + ':econ';
  let memGachaBk = null, memEconBk = null;
  function econKindOf(g) { try { return G.GACHA && typeof G.GACHA.econKind === 'function' ? G.GACHA.econKind(g) : 'known'; } catch (e) { return 'known'; } }
  function readBkKey(k) {
    try { const t = window.localStorage.getItem(k); if (t) { const d = JSON.parse(t); if (isObj(d)) return d; } } catch (e) { /* memory */ }
    return null;
  }
  function readGachaBackup() {
    const b = readBkKey(GACHA_BK_KEY()) || memGachaBk;
    if (b && econKindOf(b.gacha) === 'known') return b;
    const e = readBkKey(GACHA_ECON_KEY()) || memEconBk;
    return e && econKindOf(e.gacha) === 'known' ? e : b;
  }
  /** After every commit: {gacha, loadout, seenDuelTip, savedAt} under its own key (§4.9, the stale-client guard). */
  function writeGachaBackup() {
    if (!save || !G.GACHA || typeof G.GACHA.backup !== 'function') return;
    let b = null;
    try { b = G.GACHA.backup(save); } catch (e) { b = null; }
    if (!isObj(b)) return;
    memGachaBk = b;
    try { window.localStorage.setItem(GACHA_BK_KEY(), JSON.stringify(b)); } catch (e) { /* kept in memory */ }
    if (econKindOf(b.gacha) === 'known') {
      memEconBk = b;
      try { window.localStorage.setItem(GACHA_ECON_KEY(), JSON.stringify(b)); } catch (e) { /* kept in memory */ }
    }
  }
  function dropGachaBackup() {
    memGachaBk = null; memEconBk = null;
    try { window.localStorage.removeItem(GACHA_BK_KEY()); window.localStorage.removeItem(GACHA_ECON_KEY()); } catch (e) { /* ignore */ }
  }
  /**
   * On every load and after every merge: an adopted copy with no gacha, fewer pulls or a lower rev than the local
   * backup (an old build on another device wrote it) is re-merged with the backup. A reset newer than the backup wins.
   */
  function restoreGacha() {
    if (!save || !G.GACHA || typeof G.GACHA.restoreFromBackup !== 'function') return false;
    const bk = readGachaBackup();
    if (!isObj(bk)) return false;
    if (num(save.resetAt, 0) > num(bk.savedAt, 0)) return false;
    try { return !!G.GACHA.restoreFromBackup(save, bk); } catch (e) { warn('gacha restore', e); return false; }
  }
  function gachaMutate(fn, hostedWrite) {
    if (!save) return;
    fn(save);
    if (G.GACHA && typeof G.GACHA.normalize === 'function') { try { G.GACHA.normalize(save, clone(save)); } catch (e) { warn('gacha normalize', e); } }
    commit(!!hostedWrite);
    // PLAYTEST1 §2.1: the idle road behind the menus shows the selected runner
    try { if (G.Game && typeof G.Game.setIdleRunner === 'function') G.Game.setIdleRunner(titleRunner()); } catch (e) { /* ignore */ }
  }
  /** Back from a Loom screen: where it was opened from (params.from), else the title. */
  function gachaBack() {
    const from = curParams && curParams.from;
    if (from === 'loom' && curScreen !== 'loom') { show('loom', { from: 'title' }); return; }
    if (from === 'results' && run.lastResults) { show('results', run.lastResults); return; }
    show('title');
  }
  /** "Run Again" on the results (and old callers): PLAYTEST1 §2.1 starts the run directly; the picker is CHARACTER. */
  function runOrPick(from, o) { launchRun(o || {}); }
  const ext = {
    getSave: () => save,
    mutate: gachaMutate,
    show: (id, params) => show(id, params || {}),
    back: gachaBack,
    makeCanvas: (w, h) => makeCanvas(w, h),
    portraitCanvas: (id, size, opts) => portraitCanvas(id, size, size, opts || {}),
    button: (label, cls, onClick) => button(label, cls, onClick),
    el: (tag, cls, text) => el(tag, cls, text),
    sfx: (name, opts) => sfx(name, opts),
    coinShower: (n) => coinShower(null, Math.max(1, Math.min(24, num(n, 8)))),
    toast: (text) => toast(text),
    reducedMotion: () => reducedMotion(),
    layout: () => (applyLayout.orient || (appBox().h > appBox().w ? 'portrait' : 'landscape')),
    startRun: (opts) => launchRun(opts || {}),
    openRunnerCard: (rid) => { const from = curScreen === 'collection' ? 'collection' : 'sky'; show('sky', { hub: 'character', runner: rid, from: hubState.from, cardFrom: from }); },
    // PLAYTEST1 §2.3 / §2.5
    hubHeader: (root, opts) => hubHeader(root, opts || {}),
    hubBack: () => hubBack(),
    appBox: () => appBox(),
    tutorial: (id, steps, opts) => tutorial(id, Array.isArray(steps) ? steps : tutSteps(id), opts || {}),
    tutorialFirst: (id, screenId) => tutFirstOpen(id, screenId || curScreen),
    tutorialSeen: (id) => tutorialSeen(id),
  };

  /* ================================================================== */
  /* DOM skeleton and screen manager                                     */
  /* ================================================================== */
  let appEl = null, canvasEl = null, hudEl = null, screensEl = null, fxEl = null, sheetsEl = null;
  const scr = {};
  const SCREEN_IDS = ['title', 'story', 'levelup', 'boss_intro', 'handoff', 'pause', 'results', 'temple', 'sky', 'settings', 'offline', 'train', 'ending'];
  const SCREEN_LOOK = { levelup: 'dim', handoff: 'dim', pause: 'dim', results: 'dark', temple: 'dark', settings: 'dark', offline: 'dark', train: 'dim' };
  const MENU = { title: 1, story: 1, temple: 1, sky: 1, settings: 1, offline: 1, results: 1, train: 1, ending: 1 };
  const RUN_SCREENS = { run: 1, levelup: 1, boss_intro: 1, handoff: 1, pause: 1 };
  let curScreen = 'title';
  let curParams = {};
  const builders = {};
  const leavers = {};

  /** The app element's box in CSS px. #app starts at the page's top left and may be taller than window.innerHeight (PLAYTEST2 §7). */
  function appBox() {
    const w = (appEl && appEl.clientWidth) || window.innerWidth || 390, h = (appEl && appEl.clientHeight) || window.innerHeight || 844;
    return { w, h };
  }
  function clear(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }
  function button(label, cls, onClick, silent) {
    const b = el('button', 'btn' + (cls ? ' ' + cls : ''));
    b.type = 'button';
    if (typeof label === 'string') b.textContent = label;
    else if (Array.isArray(label)) label.forEach((n) => b.appendChild(typeof n === 'string' ? document.createTextNode(n) : n));
    else if (label) b.appendChild(label);
    b.addEventListener('click', (e) => { if (!silent) click(); if (onClick) onClick(e, b); });
    return b;
  }
  /** The drachma (G.ART 'ui'/'coin', sharp up to 3x); CSS sets its shown size, a plain disc stands in without the art. */
  const dpr3 = () => Math.min(3, Math.max(1, window.devicePixelRatio || 1));
  function coinIcon() {
    const c = document.createElement('canvas');
    c.className = 'coin-i cv';
    c.setAttribute('aria-hidden', 'true');
    try { if (typeof ART().drawIcon === 'function') { paintIcon(c, 'ui', 'coin', 18, dpr3()); return c; } } catch (e) { /* the CSS disc */ }
    return el('span', 'coin-i');
  }
  function panel(cls) { return el('div', 'panel' + (cls ? ' ' + cls : '')); }
  function wrapIn(root) { const w = el('div', 'wrap'); root.appendChild(w); return w; }

  function buildDom() {
    appEl = document.getElementById('app');
    if (!appEl) {
      appEl = el('div'); appEl.id = 'app';
      document.body.appendChild(appEl);
    }
    canvasEl = document.getElementById('game');
    if (!canvasEl) { canvasEl = el('canvas'); canvasEl.id = 'game'; appEl.insertBefore(canvasEl, appEl.firstChild); }
    let ui = document.getElementById('ui');
    if (!ui) { ui = el('div'); ui.id = 'ui'; appEl.appendChild(ui); }
    hudEl = document.getElementById('hud');
    if (!hudEl) { hudEl = el('div'); hudEl.id = 'hud'; ui.appendChild(hudEl); }
    screensEl = document.getElementById('screens');
    if (!screensEl) { screensEl = el('div'); screensEl.id = 'screens'; ui.appendChild(screensEl); }
    fxEl = document.getElementById('fx');
    if (!fxEl) { fxEl = el('div'); fxEl.id = 'fx'; ui.appendChild(fxEl); }
    // PLAYTEST3 §C8: every modal sheet (offerings, odds, item cards, the reveal, a runner's card) lives in its own layer
    // over the screens and the menu chrome, outside any scrolling screen
    sheetsEl = document.getElementById('sheets');
    if (!sheetsEl) { sheetsEl = el('div'); sheetsEl.id = 'sheets'; ui.insertBefore(sheetsEl, fxEl); }
    try { new MutationObserver(sheetsSync).observe(sheetsEl, { childList: true }); } catch (e) { /* show() syncs too */ }
    wireGachaScreens();
    SCREEN_IDS.forEach((id) => {
      const s = el('section', 'screen' + (SCREEN_LOOK[id] ? ' ' + SCREEN_LOOK[id] : ''));
      s.id = 'scr-' + id;
      s.setAttribute('data-id', id);
      s.setAttribute('aria-label', id.replace('_', ' '));
      s.addEventListener('scroll', () => headStuck(s), { passive: true });
      screensEl.appendChild(s);
      scr[id] = s;
    });
    buildHud();
    buildChrome();
  }

  /** With a sheet open the menu chrome is gone and the screen under it takes no focus or taps. */
  function sheetsSync() {
    if (!sheetsEl) return;
    const on = sheetsEl.childElementCount > 0;
    sheetsEl.classList.toggle('on', on);
    if (chrome.root) chrome.root.classList.toggle('hidden', on);
    for (const k in scr) { const want = on && k === curScreen; if (scr[k].inert !== want) scr[k].inert = want; }
  }
  function sheetsClear() {
    if (!sheetsEl) return;
    if (sheetsEl.childElementCount) { try { if (G.GACHA && typeof G.GACHA.closeSheets === 'function') G.GACHA.closeSheets(); } catch (e) { /* cleared below */ } }
    closeRunnerCard();
    ws.node = null; ws.from = null;
    clear(sheetsEl);
    sheetsSync();
  }
  /** DUEL §8.5: G.GACHA.screens (loom, collection, loadout) join the screen list as dim menu screens. */
  function wireGachaScreens() {
    if (!GACHA_OK()) return;
    for (const id in G.GACHA.screens) {
      const sc = G.GACHA.screens[id];
      if (!sc || typeof sc.build !== 'function' || SCREEN_IDS.indexOf(id) >= 0) continue;
      SCREEN_IDS.push(id);
      SCREEN_LOOK[id] = 'dim';
      MENU[id] = 1;
      builders[id] = (root, p) => sc.build(root, p || {}, ext);
      leavers[id] = () => { if (typeof sc.leave === 'function') sc.leave(); };
    }
  }

  function show(id, params) {
    params = params || {};
    const prev = curScreen;
    if (leavers[prev] && prev !== id) { try { leavers[prev](); } catch (e) { warn('leave ' + prev, e); } }
    curScreen = id;
    curParams = params;
    sheetsClear();
    // a toast from the last screen would cover this one's footer (DESIGN §12.15)
    if (prev !== id && fxEl) fxEl.querySelectorAll('.toast').forEach((t) => t.remove());
    // PLAYTEST1 §2.5: a tutorial closes on a screen change (its flag is not set)
    if (tut.open && (prev !== id || tut.screen !== id)) tutClose('skipped', false);
    if (id !== 'run') aimTip.hide();
    chromeFor(id, params);
    if (params.hub && HUB_OF[id]) hubState.from = params.from === 'results' ? 'results' : (params.from === 'title' ? 'title' : hubState.from);
    else if (HUB_OF[id] && (params.from === 'title' || params.from === 'results')) hubState.from = params.from;
    for (const k in scr) scr[k].classList.toggle('on', k === id);
    if (appEl) appEl.setAttribute('data-screen', id);
    appEl.classList.toggle('in-run', !!RUN_SCREENS[id] || (id === 'settings' && !!params.inRun));
    if (builders[id]) {
      try { builders[id](scr[id], params); } catch (e) { warn('screen ' + id, e); }
      // PLAYTEST1 §2.3: every hub screen carries the shared header (a screen that did not add its own gets a plain one)
      if (HUB_OF[id] && !scr[id].querySelector('.hub-head')) { try { hubHeader(scr[id], { hub: HUB_OF[id], active: id }); } catch (e) { warn('hub header ' + id, e); } }
      scr[id].scrollTop = 0;
      headStuck(scr[id]);
    }
    pageColour(id, params);
    screenMusic(id, params);
    applyLayout();
    if (MENU[id]) bowlTick(true);
    wakeSync();
    if (id === 'title' && swUp.pending) setTimeout(applyUpdateIfSafe, 400);
  }
  /** The colour of the page behind the app, seen only if something is ever short of the glass (PLAYTEST2 §7.2). */
  function pageColour(id, params) {
    let c = '#FFE6B0';
    if (id === 'sky') c = '#C77BD0';
    else if (id === 'title' || RUN_SCREENS[id] || (params && params.inRun)) {
      try { const h = run.active ? run.lastHud : null; const b = ART().biomeColors && ART().biomeColors(h ? h.biomeId : id === 'title' ? idleBiomeId() : null); if (b && b.road) c = b.road; } catch (e) { c = '#1A1220'; }
    }
    if (pageColour.last !== c) { pageColour.last = c; document.documentElement.style.setProperty('--page-bg', c); }
  }
  function screenMusic(id, params) {
    if (id === 'story' && params.music) music(params.music);
    else if (id === 'title' || id === 'story' || id === 'temple' || id === 'sky' || id === 'offline' || id === 'loom' || id === 'collection' || id === 'loadout' || id === 'train') music('title');
    else if (id === 'settings' && !params.inRun) music('title');
    else if (id === 'results' || id === 'ending') music('results');
  }
  function refreshMenus() {
    if (curScreen === 'title') updateTitleBits();
    else if (curScreen === 'temple') renderTemple(true);
    else if (curScreen === 'sky' && !skyCardOpen()) builders.sky(scr.sky, {});
    else if (curScreen === 'train') renderTrain(true);
  }

  /* ================================================================== */
  /* Effects: coin shower and toasts                                     */
  /* ================================================================== */
  function coinShower(fromEl, n) {
    if (!fxEl) return;
    let x0 = 50;
    try {
      if (fromEl && fromEl.getBoundingClientRect) {
        const r = fromEl.getBoundingClientRect(), a = appEl.getBoundingClientRect();
        x0 = ((r.left + r.width / 2 - a.left) / Math.max(1, a.width)) * 100;
      }
    } catch (e) { /* centre */ }
    let k = 0;
    const tick = () => { sfx('coin'); if (++k < 5) setTimeout(tick, 90); };
    tick();
    if (reducedMotion()) return;
    for (let i = 0; i < n; i++) {
      const c = el('i', 'coinfx');
      c.style.left = clamp(x0 + (Math.random() * 34 - 17), 2, 95) + '%';
      c.style.setProperty('--dx', Math.round(Math.random() * 140 - 70) + 'px');
      c.style.animationDelay = (i * 0.035).toFixed(3) + 's';
      fxEl.appendChild(c);
      setTimeout(() => { if (c.parentNode) c.parentNode.removeChild(c); }, 1500 + i * 35);
    }
  }
  function toast(text) {
    if (!fxEl) return;
    fxEl.querySelectorAll('.toast').forEach((t) => t.remove());
    const t = el('div', 'toast', text);
    fxEl.appendChild(t);
    setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 2900);
  }
  /** Arms on the first tap, confirms on a second tap 0.5 to 3 s later (a double-click or double-tap only arms). */
  function twoStep(btn, label, armedLabel, onConfirm) {
    let armed = false, timer = 0, armedAt = 0;
    const disarm = () => { armed = false; btn.textContent = label; btn.classList.remove('armed'); };
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true; armedAt = performance.now(); btn.textContent = armedLabel; btn.classList.add('armed'); click();
        clearTimeout(timer); timer = setTimeout(disarm, 3000);
      } else if (performance.now() - armedAt < 500) {
        // the second half of the arming gesture: stay armed, the 3 s timer keeps running
      } else { clearTimeout(timer); disarm(); onConfirm(); }
    });
  }

  /* ================================================================== */
  /* PLAYTEST1 §2.1-§2.5: menu chrome (settings circle, Back, info), the  */
  /* hub header with its tabs, and the reusable pointer tutorial         */
  /* ================================================================== */
  const HUBS = {
    character: { tabs: ['loadout', 'collection', 'sky'], labels: ['Runners', 'Collection', 'Sky'] },
    upgrade: { tabs: ['train', 'temple'], labels: ['Training', 'Temple'] },
  };
  const HUB_OF = { loadout: 'character', collection: 'character', sky: 'character', train: 'upgrade', temple: 'upgrade', loom: 'loom' };
  const hubState = { from: 'title', upgradeTab: 'train', characterTab: 'loadout' };
  const chrome = { root: null, set: null, back: null, info: null };
  function hubTabs(hub) {
    const H = HUBS[hub];
    if (!H) return [];
    const T = UIT();
    const ids = (T.hubTabs && Array.isArray(T.hubTabs[hub]) ? T.hubTabs[hub] : H.tabs);
    const labels = (T.hubs && Array.isArray(T.hubs[hub]) ? T.hubs[hub] : H.labels);
    const out = [];
    ids.forEach((id, i) => { if (builders[id]) out.push({ id, label: labels[i] || H.labels[i] || capWord(id) }); });
    return out;
  }
  /** Opens a hub from the title or the results: CHARACTER on Runners, UPGRADE on its last-used tab. */
  function openHub(hub, from) {
    hubState.from = from || 'title';
    const tabs = hubTabs(hub);
    if (!tabs.length) return;
    let id = hub === 'upgrade' ? hubState.upgradeTab : tabs[0].id;
    if (!tabs.some((t) => t.id === id)) id = tabs[0].id;
    const p = { hub, from: hubState.from };
    if (id === 'train' && from === 'results' && run.lastResults && run.lastResults.chain) p.runner = run.lastResults.chain[0];
    show(id, p);
  }
  /** Back from a hub: to where it was entered from (the title, or the results). */
  function hubBack() {
    if (hubState.from === 'results' && run.lastResults) { show('results', run.lastResults); return; }
    show('title');
  }
  function chromeBtn(cls, icon, label, act, fn) {
    const b = el('button', 'chrome-c ' + cls);
    b.type = 'button';
    b.setAttribute('aria-label', label);
    b.setAttribute('data-action', act);
    b.appendChild(svgIcon(icon));
    b.addEventListener('click', (e) => { e.stopPropagation(); if (tut.open) return; click(); fn(); });
    return b;
  }
  /** PLAYTEST3 §C8: only the title keeps a floating circle (settings); Back and (i) are part of each hub's own header row. */
  function buildChrome() {
    const ui = document.getElementById('ui');
    if (!ui || chrome.root) return;
    const c = el('div'); c.id = 'chrome';
    chrome.set = chromeBtn('set-circle hidden', 'settings', 'Settings', 'settings', () => show('settings', { from: curScreen, fromParams: curParams }));
    c.appendChild(chrome.set);
    ui.insertBefore(c, sheetsEl || fxEl || null);
    chrome.root = c;
  }
  function chromeFor(id) {
    if (!chrome.root) return;
    chrome.set.classList.toggle('hidden', id !== 'title' || !!run.active);
    chrome.back = null; chrome.info = null;
  }
  const shownNode = (n) => !!(n && n.isConnected && !n.classList.contains('hidden'));
  /** One line of text that shrinks from `max` px down to `min`, then may take two lines. */
  function fitLine(node, max, min) {
    if (!node || !node.clientWidth) return;
    node.style.whiteSpace = 'nowrap';
    let s = max;
    node.style.fontSize = s + 'px';
    while (s > min && node.scrollWidth > node.clientWidth) { s -= 1; node.style.fontSize = s + 'px'; }
    if (node.scrollWidth > node.clientWidth) node.style.whiteSpace = 'normal';
  }
  /** The header sticks to the top of a scrolled menu and then carries its own backing. */
  function headStuck(root) {
    const h = root && root.querySelector('.hub-head');
    if (h) h.classList.toggle('stuck', root.scrollTop > 4);
  }

  /**
   * PLAYTEST1 §2.3: the shared header of every menu screen: a 44 px row (the fixed settings circle and Back circle on the
   * left, the title centred, an (i) on the right when the screen has a tutorial) and the hub's segmented tabs.
   * opts: {hub, title, active, onBack, info, extra (a node for a second line)}. Inserted at the top of root; returns it.
   */
  function hubHeader(root, opts) {
    opts = opts || {};
    const old = root && root.querySelector(':scope > .hub-head');
    if (old) old.parentNode.removeChild(old);
    const h = el('div', 'hub-head');
    const hub = opts.hub || HUB_OF[opts.active] || null;
    h.setAttribute('data-hub', hub || '');
    const T = UIT();
    const title = opts.title || (T.hubTitles && T.hubTitles[hub]) || (hub ? hub.toUpperCase() : '');
    // one grid row, 44px 1fr 44px: Back, the title, (i); the two circles are real cells, so nothing can float over the title
    const row = el('div', 'hub-row');
    const back = chromeBtn('back-circle', 'back', 'Back', 'back', () => { if (typeof opts.onBack === 'function') opts.onBack(); else hubBack(); });
    row.appendChild(back);
    const tn = el('h2', 'hub-title', title);
    row.appendChild(tn);
    const info = typeof opts.info === 'function' ? chromeBtn('info-circle', 'info', T.info || 'How this works', 'info', () => opts.info()) : null;
    row.appendChild(info || el('span', 'hub-sp'));
    h.appendChild(row);
    if (opts.extra) { const x = el('div', 'hub-extra'); x.appendChild(opts.extra); h.appendChild(x); }
    const tabs = hubTabs(hub);
    if (tabs.length > 1) {
      const bar = el('div', 'hub-tabs');
      bar.setAttribute('role', 'tablist');
      tabs.forEach((t) => {
        const b = el('button', 'hub-tab' + (t.id === opts.active ? ' on' : ''), t.label);
        b.type = 'button';
        b.setAttribute('role', 'tab');
        b.setAttribute('aria-selected', String(t.id === opts.active));
        b.setAttribute('data-action', 'hub-tab');
        b.setAttribute('data-tab', t.id);
        b.addEventListener('click', () => {
          if (t.id === opts.active || tut.open) return;
          click();
          if (hub === 'upgrade') hubState.upgradeTab = t.id;
          show(t.id, { hub, from: hubState.from });
        });
        bar.appendChild(b);
      });
      h.appendChild(bar);
    }
    if (root) root.insertBefore(h, root.firstChild);
    if (curScreen === (opts.active || curScreen)) { chrome.back = back; chrome.info = info; }
    fitLine(tn, 24, 17);
    if (hub === 'upgrade' && opts.active) hubState.upgradeTab = opts.active;
    return h;
  }

  /* ---------------------------------------------------------------- the pointer tutorial (§2.5) */
  const tut = { open: false, id: null, step: 0, steps: [], node: null, svg: null, hand: null, bubble: null, txt: null, cnt: null, next: null, resolve: null, root: null, onEnd: null, geom: null, onResize: null, target: null };
  const TS = () => D().TUTORIAL_STYLE || {};
  function tutorialSeen(id) { return !!(save && isObj(save.tut) && save.tut[id] === true); }
  function setTutSeen(id) {
    if (!save || !id) return;
    if (!isObj(save.tut)) save.tut = {};
    if (save.tut[id] === true) return;
    save.tut[id] = true;
    commit(false);
  }
  function tutTarget(t, root) {
    try {
      if (typeof t === 'function') return t() || null;
      if (typeof t !== 'string' || !t) return null;
      const list = (root || document).querySelectorAll(t);
      for (let i = 0; i < list.length; i++) { const r = list[i].getBoundingClientRect(); if (r.width > 0 && r.height > 0) return list[i]; }
    } catch (e) { /* a bad selector: skipped */ }
    return null;
  }
  /** The box the tutorial may use, in client px: the whole app element (a pinch-zoomed view narrows it). */
  function viewBox() {
    const vv = window.visualViewport, b = appBox();
    if (vv && vv.scale > 1.01 && vv.width > 0) return { l: vv.offsetLeft || 0, t: vv.offsetTop || 0, w: Math.min(b.w, vv.width), h: Math.min(b.h, vv.height) };
    return { l: 0, t: 0, w: b.w, h: b.h };
  }
  function safeInsets() {
    const out = { t: 0, b: 0, l: 0, r: 0 };
    try {
      const cs = getComputedStyle(document.documentElement);
      const px = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
      const probe = tut.probe || (tut.probe = (() => { const d = el('div'); d.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;padding:var(--sat-ui) var(--sar) var(--sab) var(--sal)'; document.body.appendChild(d); return d; })());
      const ps = getComputedStyle(probe);
      out.t = px(ps.paddingTop); out.b = px(ps.paddingBottom); out.l = px(ps.paddingLeft); out.r = px(ps.paddingRight);
      void cs;
    } catch (e) { /* zeros */ }
    return out;
  }
  const HAND_SVG = '<svg viewBox="0 0 44 44" aria-hidden="true"><path d="M19 3.5c2.2 0 3.6 1.6 3.6 3.8v11.2l1.1-.3c.6-1.6 1.9-2.5 3.5-2.4 1.5.1 2.6 1 3 2.3 1-.8 2.4-1 3.7-.4 1.2.6 1.8 1.7 1.9 2.9 1.2-.4 2.6-.1 3.4.9.9 1 1 2.2 1 3.4v7.2c0 6.6-5.2 11.2-11.6 11.2h-3.3c-4.3 0-7.4-1.8-9.6-5.4l-6.1-9.9c-.9-1.5-.6-3.3.8-4.2 1.4-.9 3.2-.5 4.2.8l2.5 3.3V7.3c0-2.2 1.5-3.8 3.6-3.8z" fill="#FFFFFF" stroke="#1A1020" stroke-width="2.6" stroke-linejoin="round"/><path d="M22.6 18.6v6M28.2 19.2v5.4M33.6 21v4.2" fill="none" stroke="#1A1020" stroke-width="2" stroke-linecap="round"/><path d="M15.4 33.4c1.4 3 3.6 4.6 7 4.6" fill="none" stroke="#D9CBB8" stroke-width="2" stroke-linecap="round"/></svg>';
  /**
   * G.UI.tutorial(id, steps, opts) -> Promise<'done'|'skipped'>. steps: [{target: selector | () => Element, text, alt?: {target, text},
   * place?}]; opts: {force, root, onEnd}. Shown once per id (save.tut[id]); never during a run; a step whose target is missing is skipped.
   */
  function tutorial(id, steps, opts) {
    opts = opts || {};
    if (tut.open) tutClose('skipped', false);
    return new Promise((resolve) => {
      if (!id || (!opts.force && tutorialSeen(id)) || run.active || !Array.isArray(steps)) { resolve(tutorialSeen(id) ? 'done' : 'skipped'); return; }
      const root = opts.root || scr[curScreen] || document.body;
      tut.id = id; tut.root = root; tut.onEnd = typeof opts.onEnd === 'function' ? opts.onEnd : null; tut.resolve = resolve;
      tut.screen = curScreen;
      tut.raw = steps.slice();
      tut.steps = tutResolve(steps, root);
      if (!tut.steps.length) { setTutSeen(id); tut.resolve = null; resolve('done'); return; }
      tutOpen();
      tutStep(0);
    });
  }
  function tutResolve(steps, root) {
    const out = [];
    steps.forEach((s) => {
      if (!s) return;
      let target = s.target, text = s.text;
      let node = tutTarget(target, root);
      if (!node && s.alt) { target = s.alt.target; text = s.alt.text || text; node = tutTarget(target, root); }
      if (node && text) out.push({ target, text: String(text), place: s.place || 'auto' });
    });
    return out;
  }
  function tutOpen() {
    const S = TS();
    const n = el('div'); n.id = 'tut';
    n.setAttribute('role', 'dialog'); n.setAttribute('aria-modal', 'true'); n.setAttribute('aria-label', 'How this works');
    n.style.setProperty('--tut-slide', num(S.slideMs, 280) + 'ms');
    n.style.setProperty('--tut-bob', num(S.bobPx, 6) + 'px');
    n.style.setProperty('--tut-bobs', (1 / Math.max(0.2, num(S.bobHz, 1.4))).toFixed(3) + 's');
    n.style.setProperty('--tut-ring', num(S.ringSec, 1.2) + 's');
    n.style.setProperty('--tut-ringc', S.ringColor || '#FFC83D');
    const svg = document.createElementNS(SVGNS, 'svg');
    svg.setAttribute('class', 'tut-dim'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVGNS, 'path');
    path.setAttribute('fill', S.dim || 'rgba(16,10,24,0.62)');
    path.setAttribute('fill-rule', 'evenodd');
    svg.appendChild(path);
    n.appendChild(svg);
    const hand = el('div', 'tut-hand');
    const rings = el('div', 'tut-rings');
    for (let i = 0; i < Math.max(0, Math.min(3, num(S.rings, 2))); i++) { const r = el('i'); r.style.animationDelay = (i * num(S.ringSec, 1.2) / 2).toFixed(2) + 's'; rings.appendChild(r); }
    hand.appendChild(rings);
    const g = el('div', 'tut-glove');
    g.innerHTML = HAND_SVG;
    hand.appendChild(g);
    n.appendChild(hand);
    const bub = el('div', 'tut-bubble');
    bub.setAttribute('tabindex', '-1');
    const txt = el('p', 'tut-text');
    txt.setAttribute('aria-live', 'polite');
    bub.appendChild(txt);
    const foot = el('div', 'tut-foot');
    const cnt = el('span', 'tut-count');
    foot.appendChild(cnt);
    const btns = el('div', 'tut-btns');
    const TT2 = UIT().tut || {};
    const next = el('button', 'btn primary small', TT2.next || 'Next');
    next.type = 'button'; next.setAttribute('data-action', 'tut-next');
    next.addEventListener('click', (e) => { e.stopPropagation(); tutAdvance(); });
    const skip = el('button', 'btn ghost small', TT2.skip || 'Skip');
    skip.type = 'button'; skip.setAttribute('data-action', 'tut-skip');
    skip.addEventListener('click', (e) => { e.stopPropagation(); click(); tutClose('skipped', true); });
    btns.appendChild(next); btns.appendChild(skip);
    foot.appendChild(btns);
    bub.appendChild(foot);
    n.appendChild(bub);
    n.addEventListener('click', (e) => {
      if (e.target.closest && e.target.closest('.tut-bubble')) return;
      const g2 = tut.geom;
      const last = tut.step >= tut.steps.length - 1;
      if (g2 && g2.hole && e.clientX >= g2.hole.l && e.clientX <= g2.hole.r && e.clientY >= g2.hole.t && e.clientY <= g2.hole.b) {
        if (last) { const t = tut.target; tutClose('done', true); try { if (t && t.isConnected && typeof t.click === 'function') t.click(); } catch (x) { /* ignore */ } }
        return;
      }
      tutAdvance();
    });
    n.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutClose('skipped', true); } });
    (fxEl || document.body).appendChild(n);
    tut.node = n; tut.svg = svg; tut.path = path; tut.hand = hand; tut.bubble = bub; tut.txt = txt; tut.cnt = cnt; tut.next = next; tut.skip = skip;
    tut.open = true;
    tut.onResize = () => { if (!tut.open) return; clearTimeout(tut.rt); tut.rt = setTimeout(() => { if (tut.open) tutLayout(true); }, 60); };
    window.addEventListener('resize', tut.onResize);
    window.addEventListener('orientationchange', tut.onResize);
    try { if (window.visualViewport) window.visualViewport.addEventListener('resize', tut.onResize); } catch (e) { /* ignore */ }
  }
  function tutAdvance() {
    if (!tut.open) return;
    if (tut.step >= tut.steps.length - 1) { click(); tutClose('done', true); return; }
    tutStep(tut.step + 1);
  }
  function tutStep(i) {
    tut.step = i;
    const s = tut.steps[i];
    const node = tutTarget(s.target, tut.root);
    if (!node) {
      // the target went away meanwhile: skip it, never point at nothing
      tut.steps.splice(i, 1);
      if (!tut.steps.length) { tutClose('done', true); return; }
      tutStep(Math.min(i, tut.steps.length - 1));
      return;
    }
    tut.target = node;
    try { node.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* old browsers */ }
    // fixer: a step that wants its bubble below, on a short screen, scrolls its target toward the middle to make room
    if (s.place === 'below') {
      try { const rr = node.getBoundingClientRect(), vh = appBox().h; if (vh && vh - rr.bottom < 220) node.scrollIntoView({ block: 'center', inline: 'nearest' }); } catch (e) { /* ignore */ }
    }
    const TT2 = UIT().tut || {};
    tut.txt.textContent = s.text;
    tut.cnt.textContent = fmtD(TT2.step || '{n} / {of}', { n: i + 1, of: tut.steps.length });
    tut.next.textContent = i >= tut.steps.length - 1 ? (TT2.done || 'Got it') : (TT2.next || 'Next');
    sfx(TS().sound || 'tut_step');
    tutLayout(i === 0);
    try { tut.bubble.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
  }
  /** Places the hole, the hand (fingertip on the target's nearest edge centre) and the bubble, inside the visible viewport. */
  function tutLayout(jump) {
    if (!tut.open || !tut.target) return;
    const S = TS(), B = S.bubble || {};
    const pad = num(S.holePad, 8), rad = num(S.holeR, 14), hp = num(S.handPx, 44);
    const v = viewBox();
    const si = safeInsets();
    const W = appBox().w, H = appBox().h;
    const top = v.t + Math.max(si.t, 0), bot = v.t + v.h - Math.max(si.b, 0);
    const lft = v.l + si.l, rgt = v.l + v.w - si.r;
    const r = tut.target.getBoundingClientRect();
    const hole = { l: r.left - pad, t: r.top - pad, r: r.right + pad, b: r.bottom + pad };
    // the dim with its round-rect hole (one even-odd path)
    tut.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    tut.svg.setAttribute('width', W); tut.svg.setAttribute('height', H);
    const rr = Math.min(rad, (hole.r - hole.l) / 2, (hole.b - hole.t) / 2);
    const d = 'M0 0H' + W + 'V' + H + 'H0Z M' + (hole.l + rr) + ' ' + hole.t + 'H' + (hole.r - rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + hole.r + ' ' + (hole.t + rr) +
      'V' + (hole.b - rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + (hole.r - rr) + ' ' + hole.b + 'H' + (hole.l + rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + hole.l + ' ' + (hole.b - rr) +
      'V' + (hole.t + rr) + 'A' + rr + ' ' + rr + ' 0 0 1 ' + (hole.l + rr) + ' ' + hole.t + 'Z';
    tut.path.setAttribute('d', d);
    // the bubble above or below the hole, whichever side has more room (hand room included)
    const bw = Math.min(num(B.maxW, 320), (rgt - lft) - 2 * num(B.sideGap, 16));
    tut.bubble.style.width = Math.round(bw) + 'px';
    const bh = tut.bubble.offsetHeight || 120;
    const inset = num(B.safeInset, 12);
    const roomAbove = hole.t - top, roomBelow = bot - hole.b;
    // a step's place is a preference, kept only when the bubble and the hand fit on that side (fixer: else it covered the target)
    const need = bh + hp + 6 + inset, pl = tut.steps[tut.step].place;
    const below = pl === 'below' ? (roomBelow >= need || roomBelow >= roomAbove) : pl === 'above' ? !(roomAbove >= need || roomAbove >= roomBelow) : roomBelow >= roomAbove;
    const cx = clamp((r.left + r.right) / 2, lft + 8, rgt - 8);
    let tip, by;
    if (below) {
      tip = [cx, clamp(r.bottom, top + 4, bot - hp - 8)];
      by = tip[1] + hp + 6;
      if (by + bh > bot - inset) by = Math.max(top + inset, bot - inset - bh);
    } else {
      tip = [cx, clamp(r.top, top + hp + 8, bot - 4)];
      by = tip[1] - hp - 6 - bh;
      if (by < top + inset) by = Math.min(bot - inset - bh, top + inset);
    }
    let bx = clamp(cx - bw / 2, lft + inset, rgt - inset - bw);
    tut.bubble.style.left = Math.round(bx) + 'px';
    tut.bubble.style.top = Math.round(by) + 'px';
    // the hand: its fingertip (the top centre of the glove box, rotated for "pointing down") sits on tip
    tut.hand.classList.toggle('down', !below);
    tut.hand.style.width = hp + 'px'; tut.hand.style.height = hp + 'px';
    // the glove's index fingertip is at (43%, 8%) of its box; rotated 180deg (pointing down) it is at (57%, 92%)
    const hx = tip[0] - hp * (below ? 0.43 : 0.57), hy = below ? tip[1] - hp * 0.08 : tip[1] - hp * 0.92;
    if (jump || reducedMotion()) { tut.hand.classList.add('jump'); void tut.hand.offsetWidth; }
    tut.hand.style.left = Math.round(hx) + 'px';
    tut.hand.style.top = Math.round(hy) + 'px';
    if (jump || reducedMotion()) { void tut.hand.offsetWidth; tut.hand.classList.remove('jump'); }
    tut.geom = { tip: [Math.round(tip[0]), Math.round(tip[1])], hole, target: { l: r.left, t: r.top, r: r.right, b: r.bottom }, bubble: { l: bx, t: by, r: bx + bw, b: by + bh }, below, view: { l: lft, t: top, r: rgt, b: bot } };
  }
  function tutClose(how, mark) {
    if (!tut.open) return;
    const id = tut.id;
    tut.open = false;
    clearTimeout(tut.rt);
    try { window.removeEventListener('resize', tut.onResize); window.removeEventListener('orientationchange', tut.onResize); if (window.visualViewport) window.visualViewport.removeEventListener('resize', tut.onResize); } catch (e) { /* ignore */ }
    if (tut.node && tut.node.parentNode) tut.node.parentNode.removeChild(tut.node);
    tut.node = null; tut.target = null; tut.geom = null;
    if (mark) setTutSeen(id);
    const res = tut.resolve; tut.resolve = null;
    const end = tut.onEnd; tut.onEnd = null;
    if (end) { try { end(how); } catch (e) { /* ignore */ } }
    if (res) res(how);
  }
  /** The data's steps for a tutorial id (G.DATA.TUTORIALS), else the built-in copy. */
  function tutSteps(id) {
    const T = D().TUTORIALS;
    return T && Array.isArray(T[id]) ? T[id] : (TUT_DEF[id] || []);
  }
  const TUT_DEF = {
    sky: [
      { target: '.sky-intro', text: 'This is the Sky of the Fallen. Every runner who joins your relay is remembered here.' },
      { target: '.const:not(.unmet):not(.loom)', text: 'Each star picture is a runner you have met. Tap it to see their weapons, their ultimate and their best runs.' },
      { target: '.const.unmet:not(.loom)', text: 'Faint stars are rivals you have not met. Beat them on the road and their stars light up.', alt: { target: '.const.loom', text: 'These are woven at the Loom with Fate Threads.' } },
      { target: '.records', text: 'Your longest chain and farthest run live here. Your fallen also fill the Offering Bowl while you are away.' },
    ],
    loom: [
      { target: '[data-action="pull1"]', text: 'Weave to summon a new runner or a relic. Your first weave is free.' },
      { target: '.g-pill[data-cur="thread"]', text: 'Fate Threads drop on the road and from every boss. 50 is one weave, 200 buys five.' },
      { target: '[data-action="odds"]', text: 'Every item\u2019s chance is listed here.' },
    ],
    upgrade: [
      { target: '[data-action="train-atk"]', text: 'Spend drachmae to train this runner\u2019s ATTACK, SPECIAL and ULTIMATE.', place: 'below' },
      { target: '.tr-strip', text: 'Every runner trains separately. Pick one here.' },
      { target: '[data-action="hub-tab"][data-tab="temple"]', text: 'The Temple holds upgrades for every runner.' },
    ],
  };
  /** First open of a screen with a tutorial: after layout settles (the grid painted), unless already seen. */
  /** First-open tutorials are off under automation (navigator.webdriver) so the older UI tests can click through screens,
   *  unless a test opts in with window.__TUT_AUTO = true or G.UI.debug.autoTutorials(true). (i) replays always work. */
  const tutAuto = { on: null };
  function tutAutoOn() {
    if (tutAuto.on !== null) return tutAuto.on;
    try { if (window.__TUT_AUTO === true) return true; if (navigator.webdriver) return false; } catch (e) { /* ignore */ }
    return true;
  }
  function tutFirstOpen(id, screenId) {
    if (tutorialSeen(id) || run.active || !tutAutoOn()) return;
    setTimeout(() => { if (curScreen === screenId && !tut.open && !run.active && !skyCardOpen()) tutorial(id, tutSteps(id), {}); }, 320);
  }
  function tutReplay(id) { tutorial(id, tutSteps(id), { force: true }); }

  /* ================================================================== */
  /* Title                                                               */
  /* ================================================================== */
  const titleArt = { cv: null, raf: 0, last: 0, t0: now(), cw: 0, ch: 0, badge: null, dot: null, badgeCv: null };

  const UIT = () => D().UI_TEXT || {};
  /** PLAYTEST1 §2.1: the cleaner title: h1, one sub line, the selected runner on core's idle road, RUN, and exactly three
   *  buttons below it (CHARACTER, SUMMON, UPGRADE). Settings is the round chrome button top left; the bowl a chip top right. */
  builders.title = (root) => {
    clear(root);
    const cv = el('canvas'); cv.id = 'title-art'; cv.setAttribute('aria-hidden', 'true');
    titleArt.cv = cv; titleArt.cw = 0;
    root.appendChild(cv);
    const col = el('div', 'title-col pt1');
    const head = el('div', 'title-head');
    head.appendChild(el('h1', '', D().TITLE || "Road to Olympus"));
    head.appendChild(el('div', 'sub', D().SUBTITLE || 'Every rescue is a relay.'));
    head.appendChild(worldChip());
    col.appendChild(head);
    const foot = el('div', 'title-foot');
    // the Offering Bowl chip, top right (only with at least one whole drachma in it)
    const badge = el('button', 'bowl-chip hidden');
    badge.type = 'button';
    badge.setAttribute('data-action', 'bowl');
    const bcv = makeCanvas(28, 28);
    badge.appendChild(bcv);
    const bt = el('span');
    badge.appendChild(bt);
    badge.addEventListener('click', () => collectBowl(badge));
    titleArt.badge = badge; titleArt.badgeCv = bcv;
    root.appendChild(badge);
    const T = UIT();
    const ride = button(T.run || 'RUN', 'primary ride', () => rideFromTitle());
    ride.setAttribute('data-action', 'ride');
    foot.appendChild(ride);
    const row = el('div', 'title-row three');
    const mk = (icon, label, aria, fn, act) => {
      const b = button([], 'tbtn', fn);
      const ic = el('span', 'ic');
      if (icon) ic.appendChild(svgIcon(icon));
      b.appendChild(ic);
      b.appendChild(el('span', 'lbl', label));
      b.setAttribute('aria-label', aria);
      b.setAttribute('data-action', act);
      return b;
    };
    const cb = mk('runner', T.character || 'CHARACTER', 'Change character', () => openHub('character', 'title'), 'character');
    titleArt.charIc = cb.querySelector('.ic');
    row.appendChild(cb);
    const lb = mk('loom', T.summon || 'SUMMON', 'Summon at the Loom of the Fates', () => { if (GACHA_OK()) show('loom', { from: 'title' }); }, 'loom');
    const ld = el('i', 'dot gold hidden'); ld.setAttribute('data-dot', 'loom'); lb.appendChild(ld); titleArt.loomDot = ld;
    if (!GACHA_OK()) lb.classList.add('is-off');
    row.appendChild(lb);
    const ub = mk('upgrade', T.upgrade || 'UPGRADE', 'Upgrade: Training Grounds and Temple', () => openHub('upgrade', 'title'), 'upgrade');
    const ud = el('i', 'dot hidden'); ud.setAttribute('data-dot', 'upgrade'); ub.appendChild(ud); titleArt.dot = ud;
    titleArt.trainDot = null;
    row.appendChild(ub);
    foot.appendChild(row);
    foot.appendChild(noSaveLine());
    col.appendChild(foot);
    root.appendChild(col);
    titleArt.charKey = ''; titleArt.worldKey = '';
    updateTitleBits();
    startTitleLoop();
    try { if (G.Game && typeof G.Game.setIdleRunner === 'function') G.Game.setIdleRunner(titleRunner()); } catch (e) { /* the idle scene keeps its runner */ }
    titleVisit();
  };
  leavers.title = () => { if (titleArt.raf) cancelAnimationFrame(titleArt.raf); titleArt.raf = 0; };

  /** The runner the next run starts with (the loadout runner when it can start, else the first runner). */
  function titleRunner() {
    let rid = null;
    try { if (G.GACHA && typeof G.GACHA.runConfig === 'function') rid = G.GACHA.runConfig(save).startRunner; } catch (e) { rid = null; }
    if (!rid && save && isObj(save.loadout)) rid = save.loadout.runner;
    return rid && runnerOf(rid) ? rid : FIRST();
  }
  /** PLAYTEST1 §2.1: a Temple upgrade (or an Oath) is affordable now. */
  function templeDot() { return !!save && anyAffordable(); }
  function updateTitleBits() {
    if (!save || !titleArt.badge) return;
    const n = bowlWhole();
    titleArt.badge.classList.toggle('hidden', n < 1);
    titleArt.badge.classList.toggle('full', bowlFull());
    const span = titleArt.badge.querySelector('span');
    if (span) setText(span, fmtInt(n));
    titleArt.badge.setAttribute('aria-label', 'Collect ' + fmtInt(n) + ' drachmae from the Offering Bowl');
    if (n >= 1) paintBowl(titleArt.badgeCv, 28, bowlCap() > 0 ? save.bowl.pending / bowlCap() : 0);
    const rid = titleRunner();
    if (titleArt.dot) titleArt.dot.classList.toggle('hidden', !(trainDot(rid) || templeDot()));
    if (titleArt.loomDot) {
      let on = false;
      try { on = !!(G.GACHA && typeof G.GACHA.titleDot === 'function' && G.GACHA.titleDot(save)); } catch (e) { on = false; }
      titleArt.loomDot.classList.toggle('hidden', !on);
    }
    updateWorldChip();
    // CHARACTER shows the selected runner's mini-portrait once anyone other than the first runner is owned
    if (titleArt.charIc) {
      const many = RUNNER_IDS().some((id) => id !== FIRST() && ownsRunner(id));
      const key = many ? rid : '';
      if (titleArt.charKey !== key) {
        titleArt.charKey = key;
        clear(titleArt.charIc);
        titleArt.charIc.appendChild(many ? portraitCanvas(rid, 26, 26, null, 'mini') : svgIcon('runner'));
      }
    }
  }
  /** PLAYTEST1 §2.1: the "Add to Home Screen" hint is a once-only toast, 2 s after the third title visit (iOS Safari). */
  const A2HS_VISITS_KEY = 'myth_chase_title_visits_v1';
  function titleVisit() {
    let n = 0;
    try { n = Math.floor(num(Number(window.localStorage.getItem(A2HS_VISITS_KEY)), 0)) + 1; window.localStorage.setItem(A2HS_VISITS_KEY, String(n)); } catch (e) { titleVisit.mem = (titleVisit.mem || 0) + 1; n = titleVisit.mem; }
    const after = Math.max(1, Math.floor(num(UIT().a2hsAfterVisits, 3)));
    if (n < after || !a2hsWanted()) return;
    setTimeout(() => {
      if (curScreen !== 'title' || !a2hsWanted() || tut.open) return;
      toast(UIT().a2hsToast || 'Tip: Share \u2192 Add to Home Screen to play full screen.');
      a2hsDismissed = true;
      try { window.localStorage.setItem(A2HS_KEY, '1'); } catch (e) { /* memory only */ }
    }, 1000 * num(UIT().a2hsDelaySec, 2));
  }

  function startTitleLoop() {
    if (titleArt.raf) cancelAnimationFrame(titleArt.raf);
    titleArt.last = 0;
    titleArt.raf = requestAnimationFrame(titleLoop);
  }
  function titleLoop(ts) {
    titleArt.raf = 0;
    if (curScreen !== 'title' || !titleArt.cv) return;
    if (!document.hidden && (!titleArt.last || ts - titleArt.last >= 33)) {
      titleArt.last = ts;
      drawTitle(reducedMotion() ? 2 : (now() - titleArt.t0) / 1000);
    }
    if (!reducedMotion() || !titleArt.cw) titleArt.raf = requestAnimationFrame(titleLoop);
  }
  function drawTitle(t) {
    const cv = titleArt.cv;
    const w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight);
    const r = Math.min(dprOf(), 1.5);
    if (titleArt.cw !== w || titleArt.ch !== h) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); titleArt.cw = w; titleArt.ch = h; }
    const x = cv.getContext('2d');
    if (!x) return;
    x.setTransform(r, 0, 0, r, 0, 0);
    // RESTYLE: the cartoon third-person poster is core's idle scene on the game canvas behind (the runner on foot from
    // behind, the next thrall boss ahead); this canvas only adds a soft scrim so the lettering reads on the sky
    if (G.CAM && G.Game) {
      x.clearRect(0, 0, w, h);
      const g2 = x.createLinearGradient(0, 0, 0, h);
      g2.addColorStop(0, 'rgba(26, 16, 32, 0.42)'); g2.addColorStop(0.24, 'rgba(26, 16, 32, 0)');
      g2.addColorStop(0.78, 'rgba(26, 16, 32, 0)'); g2.addColorStop(1, 'rgba(26, 16, 32, 0.38)');
      x.fillStyle = g2; x.fillRect(0, 0, w, h);
      return;
    }
    let ok = false;
    if (G.ART && typeof G.ART.drawTitleArt === 'function') {
      try { x.save(); G.ART.drawTitleArt(x, w, h, t); x.restore(); ok = true; } catch (e) { ok = false; x.restore(); }
    }
    if (!ok) fallbackTitle(x, w, h, t);
    drawTitleStars(x, w, h, t);
    // keep the lettering readable over any art
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(10, 7, 14, 0.55)'); g.addColorStop(0.3, 'rgba(10, 7, 14, 0)');
    g.addColorStop(0.62, 'rgba(10, 7, 14, 0)'); g.addColorStop(1, 'rgba(10, 7, 14, 0.75)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }
  /** The met runners' constellations, faint, in the upper sky (DESIGN §12.2). */
  function drawTitleStars(x, w, h, t) {
    if (!save) return;
    const met = save.met;
    const n = met.length;
    x.save();
    for (let i = 0; i < n; i++) {
      const r = runnerOf(met[i]);
      const pts = r && Array.isArray(r.constellation) ? r.constellation : null;
      if (!pts || pts.length < 3) continue;
      const size = Math.min(70, Math.max(44, w / 14));
      const slots = Math.max(n, 3);
      const cx = w * ((i + 0.5) / slots) * 0.9 + w * 0.05;
      const cy = h * (0.08 + 0.07 * ((i * 7) % 3)) + (h > w ? h * 0.2 : h * 0.24);
      const tw = 0.5 + 0.25 * Math.sin(t * 1.3 + i * 1.7);
      x.globalAlpha = 0.35 * tw + 0.15;
      x.strokeStyle = '#FFD66B'; x.lineWidth = 0.8;
      x.beginPath();
      pts.forEach((p, k) => { const px = cx + (p[0] - 0.5) * size, py = cy + (p[1] - 0.5) * size; if (k) x.lineTo(px, py); else x.moveTo(px, py); });
      x.closePath(); x.stroke();
      x.globalAlpha = 0.85 * tw + 0.15;
      x.fillStyle = '#FFF3C8';
      pts.forEach((p) => { x.beginPath(); x.arc(cx + (p[0] - 0.5) * size, cy + (p[1] - 0.5) * size, 1.3, 0, TAU); x.fill(); });
    }
    x.restore();
  }
  // Fallback title art (no art module): a plain sky, hills and road.
  function fallbackTitle(x, w, h) {
    const hz = h * (h > w ? 0.62 : 0.66);
    x.fillStyle = '#5EC8FF'; x.fillRect(0, 0, w, hz + 1);
    x.fillStyle = '#FFD84A'; x.beginPath(); x.arc(w * 0.72, hz * 0.4, Math.min(w, h) * 0.09, 0, TAU); x.fill();
    x.fillStyle = '#7ED957'; x.fillRect(0, hz, w, h - hz);
    x.fillStyle = '#E8B878'; x.fillRect(0, hz + (h - hz) * 0.12, w, (h - hz) * 0.6);
  }

  function rideFromTitle() {
    // in the artifact, wait a moment for the hosted save (a returning player skips the story and keeps the bank)
    if (window.claude && !hosted.readAnswered && hosted.state !== 'off' && hosted.readTries < 3) { waitForSave(); return; }
    rideNow();
  }
  function rideNow() {
    // PLAYTEST1 §2.1: RUN always starts the run directly with the selected runner (the picker is CHARACTER)
    if (save && !save.story.introSeen) show('story', { then: 'run' });
    else rideGo();
  }
  const rideWait = { on: false, poll: 0, node: null };
  /** 'Fetching your save...' with 'Play anyway' under RIDE, for up to 4 s; the title itself never waits. */
  function waitForSave() {
    if (rideWait.on) return;
    const foot = scr.title && scr.title.querySelector('.title-foot');
    if (!foot) { rideNow(); return; }
    rideWait.on = true;
    const line = el('div', 'fetch-line');
    line.setAttribute('role', 'status');
    line.appendChild(el('span', '', 'Fetching your save...'));
    const b = button('Play anyway', 'ghost small', () => endRideWait(true));
    b.setAttribute('data-action', 'play-anyway');
    line.appendChild(b);
    const ride = foot.querySelector('[data-action="ride"]');
    foot.insertBefore(line, ride ? ride.nextSibling : null);
    rideWait.node = line;
    const t0 = now();
    rideWait.poll = setInterval(() => {
      if (curScreen !== 'title') { endRideWait(false); return; }
      if (hosted.readAnswered || hosted.state === 'off' || hosted.readTries >= 3 || now() - t0 >= 4000) endRideWait(true);
    }, 100);
  }
  function endRideWait(go) {
    if (!rideWait.on) return;
    rideWait.on = false;
    clearInterval(rideWait.poll);
    if (rideWait.node && rideWait.node.parentNode) rideWait.node.parentNode.removeChild(rideWait.node);
    rideWait.node = null;
    if (go && curScreen === 'title') rideNow();
  }

  /* ================================================================== */
  /* The worlds (WORLDS A.5 to A.7, D.4, D.6): chip, sheet, portal, ending */
  /* ================================================================== */
  const WT_ = () => UIT().worlds || {};
  const worldTag = (w) => fmtD(WT_().chip || 'WORLD {n}', { n: w.n });
  /** May this save start the world? (false for no id) */
  function mayStart(id) { return !!(id && save && typeof D().worldUnlocked === 'function' && D().worldUnlocked(save, id)); }
  function worldRows() { try { return save && typeof D().worldsView === 'function' ? D().worldsView(save) : []; } catch (e) { warn('worldsView', e); return []; } }
  const openWorlds = () => worldRows().filter((w) => w.state === 'open');
  /** Is this banner a world's gate or surge? */
  function worldWarning(t) { return (D().WORLDS || []).some((w) => t === w.gateBanner || t === w.surge); }
  /** The title's backdrop: the chosen world's first biome once there is a choice, else core's own (null). */
  function idleBiomeId() {
    if (openWorlds().length < 2) return null;
    const w = typeof D().worldOf === 'function' ? D().worldOf(save.world) : null;
    return (w && w.biomes && w.biomes[0]) || null;
  }
  function paintWorldIcon(c, id, size) {
    const x = c.getContext('2d');
    if (!x) return;
    const k = c.width / size;
    x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, size, size);
    try { if (typeof ART().drawWorldIcon === 'function') { ART().drawWorldIcon(x, id, size); return; } } catch (e) { warn('world icon', e); }
    x.fillStyle = '#FFC83D'; x.beginPath(); x.arc(size / 2, size / 2, size * 0.4, 0, TAU); x.fill();
  }
  /** The chip under the title's subtitle; hidden until a second world is open. */
  function worldChip() {
    const b = el('button', 'world-chip hidden');
    b.type = 'button';
    b.setAttribute('data-action', 'world');
    b.setAttribute('aria-haspopup', 'dialog');
    const cv = makeCanvas(28, 28);
    b.appendChild(cv);
    const t = el('span', 'wc-t');
    const k = el('span', 'kr');
    k.appendChild(el('span', 'k')); k.appendChild(el('em', 'wc-new hidden', WT_().fresh || 'NEW'));
    t.appendChild(k); t.appendChild(el('span', 'nm'));
    b.appendChild(t);
    const ch = svgIcon('chev'); ch.setAttribute('class', 'chev'); b.appendChild(ch);
    b.addEventListener('click', () => { click(); openWorldSheet(b); });
    titleArt.world = b; titleArt.worldCv = cv;
    return b;
  }
  function updateWorldChip() {
    const b = titleArt.world;
    if (!b) return;
    const rows = worldRows(), open = rows.filter((w) => w.state === 'open'), at = rows.find((w) => w.chosen) || rows[0], fresh = open.some((w) => w.fresh);
    // NEW belongs to a world: on another world's chip it names the one it means
    const other = at && !at.fresh ? open.find((w) => w.fresh) : null;
    const key = open.length + '|' + (at && at.id) + '|' + fresh + '|' + (other && other.id);
    if (titleArt.worldKey === key) return;
    titleArt.worldKey = key;
    const on = open.length > 1 && !!at;
    b.classList.toggle('hidden', !on);
    if (on) {
      setText(b.querySelector('.k'), worldTag(at)); setText(b.querySelector('.nm'), at.name);
      const tag = (WT_().fresh || 'NEW') + (other ? ': ' + worldTag(other) : '');
      setText(b.querySelector('.wc-new'), tag); b.querySelector('.wc-new').classList.toggle('hidden', !fresh);
      b.setAttribute('aria-label', worldTag(at) + ': ' + at.name + '. ' + (WT_().sheetTitle || 'Choose your road') + (fresh ? ' (' + tag + (other ? ', ' + other.name : '') + ')' : ''));
      paintWorldIcon(titleArt.worldCv, at.id, 28);
    }
    // a run's end clears core's choice of backdrop, so the title sets it each time it is built
    if (curScreen === 'title') { gameCall('setIdleBiome', idleBiomeId()); if (!run.active) pageColour('title', {}); }
  }
  function chooseWorld(id) {
    if (!mayStart(id)) return false;
    if (save.world !== id) { save.world = id; commit(true); }
    return true;
  }

  const ws = { node: null, from: null };
  function closeWorldSheet() {
    const n = ws.node, from = ws.from;
    ws.node = null; ws.from = null;
    if (n && n.parentNode) n.parentNode.removeChild(n);
    sheetsSync();
    if (n && from && from.isConnected) { try { from.focus({ preventScroll: true }); } catch (e) { /* no focus */ } }
  }
  function teaserCanvas(id, w, h, open) {
    const cv = makeCanvas(w, h, 'wp', true), x = cv.getContext('2d');
    // a world without a story panel of its own (the first) shows the opening's first picture, not the next world's gate
    const wd = (D().WORLDS || []).find((q) => q.id === id), st = wd && !wd.story && ((D().STORY && D().STORY.intro) || [])[0];
    if (x) { x.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0); try { if (!(st && typeof ART().drawStory === 'function' && ART().drawStory(x, st.image, w, h, 1) !== false) && typeof ART().drawTeaser === 'function') ART().drawTeaser(x, id, w, h, 1, { open }); } catch (e) { warn('teaser', e); } }
    cv.setAttribute('aria-hidden', 'true');
    return cv;
  }
  /** The four worlds as a dialog over the title (or the last world's results): a tap on an open one chooses it. */
  function openWorldSheet(from) {
    if (!sheetsEl || !save || run.active) return;
    if (ws.node) closeWorldSheet();
    const T = WT_(), wrap = el('div', 'ws-wrap'), card = panel('ws');
    card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true'); card.setAttribute('aria-label', T.sheetTitle || 'Choose your road');
    const head = el('div', 'ws-head');
    head.appendChild(el('h2', '', T.sheetTitle || 'Choose your road'));
    const x = el('button', 'ws-x'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.setAttribute('data-action', 'close-worlds');
    x.appendChild(svgIcon('close'));
    x.addEventListener('click', () => { click(); closeWorldSheet(); });
    head.appendChild(x);
    card.appendChild(head);
    const list = el('div', 'ws-list');
    const land = appBox().w > appBox().h;
    let first = null;
    worldRows().forEach((w) => {
      const open = w.state === 'open', b = el('button', 'wcard ' + w.state + (w.chosen ? ' chosen' : ''));
      b.type = 'button';
      b.setAttribute('data-action', 'pick-world'); b.setAttribute('data-world', w.id);
      const pic = el('span', 'pic');
      pic.appendChild(teaserCanvas(w.id, land ? 190 : 128, land ? 92 : 124, open));
      if (open) pic.appendChild(portraitCanvas(bossRunner(w.final), 44, 44, { final: true }, 'face'));
      b.appendChild(pic);
      const t = el('span', 'tx');
      const k = el('span', 'k', worldTag(w));
      if (w.fresh) k.appendChild(el('em', 'new', T.fresh || 'NEW'));
      if (w.chosen) k.appendChild(el('em', 'on', T.chosen || 'Chosen'));
      t.appendChild(k);
      t.appendChild(el('b', '', w.name));
      if (open) {
        t.appendChild(el('span', 'bl', w.blurb));
        if (w.cleared > 0) t.appendChild(el('span', 'done', fmtD(T.cleared || 'Cleared {n}x', { n: fmtInt(w.cleared) }) + (w.bestSec > 0 ? ' \u00b7 ' + fmtD(T.best || 'Best {time}', { time: fmtTime(w.bestSec) }) : '')));
        if (w.chosen) b.setAttribute('aria-current', 'true');
      } else {
        const l = el('span', 'lk'); l.appendChild(svgIcon('shut')); l.appendChild(document.createTextNode(' ' + fmtD(T.locked || 'Beat {NAME} to open', { NAME: runnerName(w.needs) }))); t.appendChild(l);
        b.setAttribute('aria-disabled', 'true');
      }
      b.appendChild(t);
      b.addEventListener('click', () => {
        if (!open) { denyWiggle(b); return; }
        click(); chooseWorld(w.id);
        const back = curScreen === 'results';
        closeWorldSheet();
        if (back) goHome(); else updateTitleBits();
      });
      if (w.chosen) first = b;
      list.appendChild(b);
    });
    card.appendChild(list);
    wrap.appendChild(card);
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { click(); closeWorldSheet(); } });
    wrap.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const f = [...wrap.querySelectorAll('button')], i = f.indexOf(document.activeElement);
      const to = e.shiftKey ? (i <= 0 ? f[f.length - 1] : f[i - 1]) : f[(i + 1) % f.length];
      e.preventDefault(); to.focus();
    });
    sheetsEl.appendChild(wrap);
    ws.node = wrap; ws.from = from && from.isConnected ? from : null;
    sheetsSync();
    try { (first || x).focus(); } catch (e) { /* no focus */ }
  }

  /** The panels of a world or of the ending: [{image, line}] by their UI_TEXT.worlds.panels keys. */
  const panelsOf = (keys, hero) => keys.map((k) => ({ image: k, line: (WT_().panels || {})[k] || '', hero }));
  /** Every run the player starts: a world's own story panel comes first, once (save.worlds[id].seen). opts: {worldId, arrive}. */
  /* ---- TUTORIAL A.1: the prologue, once per save, offered by the title's RUN only. It is off under automation
     (navigator.webdriver) unless a test asks for it with window.__PROLOGUE_AUTO = true or G.UI.debug.prologue.auto(true). */
  const pro = { auto: null, keys: null, quietTill: 0, node: null, card: null, ic: null, title: null, line: null, dots: null, hand: null, rings: null, skip: null, key: '', dotKey: '', handKey: '' };
  function prologueAutoOn() {
    if (pro.auto !== null) return pro.auto;
    try { if (window.__PROLOGUE_AUTO === true) return true; if (navigator.webdriver) return false; } catch (e) { /* ignore */ }
    return true;
  }
  const prologueDue = () => !!(save && !save.prologueSeen && prologueAutoOn() && G.Game && typeof G.Game.startPrologue === 'function');
  function rideGo() { if (prologueDue()) startPrologue({ from: 'ride' }); else launchRun({}); }
  function launchRun(opts) {
    opts = opts || {};
    const id = mayStart(opts.worldId) ? opts.worldId : save && save.world, w = save && typeof D().worldOf === 'function' ? D().worldOf(id) : null;
    if (w && w.story && w.id === id && !(save.worlds[id] || {}).seen) {
      show('story', { panels: panelsOf([w.story]), done: () => {
        save.worlds[id] = Object.assign({}, save.worlds[id], { seen: true });
        commit(false);
        startRun(opts);
      } });
      return true;
    }
    return startRun(opts);
  }
  /** The results' gold button: the next world, entered out of the portal. */
  function enterPortal(id) {
    if (!chooseWorld(id)) return;
    launchRun({ worldId: id, arrive: true });
  }

  /* The ending (D.6): three panels, then the victory screen, then the normal results. */
  const ending = { raf: 0, last: 0, tried: false };
  const lastWorld = () => (D().WORLDS || []).filter((w) => w.ships).pop() || null;
  /** The first win over the last world's boss: who won it, kept in the save until the ending has been seen (WORLDS D.6). */
  function noteWin(r) {
    const w = lastWorld(), row = w && r.worldId === w.id && r.end === 'world_clear' ? save.worlds[w.id] : null;
    if (!row || row.win || row.ended || num(row.cleared, 0) !== 1) return;
    row.win = { hero: r.chain[r.chain.length - 1] || FIRST(), hearts: Math.max(0, Math.floor(num(r.heartsLost, 0))), sec: num(r.timeSec, 0) };
  }
  /** The win whose ending was never seen to its end (the page closed during the victory scene, the panels or the ending), or null. */
  function endingDue() { const w = save && lastWorld(), row = w && save.worlds[w.id]; return row && row.win && !row.ended ? row.win : null; }
  /** At the first quiet title of a visit: the ending that was cut off. Once a visit; it stays due until CONTINUE. */
  function endingCatchUp() {
    const win = !ending.tried && !run.active && curScreen === 'title' ? endingDue() : null;
    if (!win) return false;
    ending.tried = true;
    startEnding({ r: { chain: [win.hero], heartsLost: win.hearts, timeSec: win.sec } });
    return true;
  }
  function startEnding(data) {
    data = data || run.lastResults || {};
    ending.tried = true;
    const hero = data.r && data.r.chain[data.r.chain.length - 1];
    show('story', { panels: panelsOf(['thunder_falls', 'heroes_rest', 'road_run'], hero), music: 'results', done: () => show('ending', data) });
  }
  function endingDone() {
    const w = save && lastWorld();
    if (w && save.worlds[w.id] && !save.worlds[w.id].ended) { save.worlds[w.id].ended = true; commit(true); }
    if (run.lastResults) show('results', run.lastResults); else show('title');
  }
  builders.ending = (root, p) => {
    clear(root);
    const r = p && p.r;
    if (!r) { show('title'); return; }
    const T = WT_(), rows = worldRows(), box = el('div', 'end-box'), pic = el('div', 'end-pic'), cv = el('canvas');
    const hero = r.chain[r.chain.length - 1] || FIRST();
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', runnerName(hero) + ' on the top step of Olympus');
    pic.appendChild(cv); box.appendChild(pic);
    const card = panel('end-card');
    card.appendChild(el('h2', '', T.endingTitle || 'THE ROAD IS RUN'));
    card.appendChild(el('p', 'who', runnerName(hero)));
    const dl = el('div', 'end-lines');
    [['Runs played', fmtInt(save.stats.runs)], ['Hearts lost', fmtInt(num(r.heartsLost, 0))], ['Time', fmtTime(r.timeSec)], ['Worlds cleared', rows.filter((w) => w.cleared > 0).length + ' / ' + rows.length]]
      .forEach(([k, v]) => { const d = el('div', 'ln'); d.appendChild(el('span', '', k)); d.appendChild(el('b', '', v)); dl.appendChild(d); });
    card.appendChild(dl);
    const b = button(T.continue || 'CONTINUE', 'primary', () => endingDone());
    b.setAttribute('data-action', 'ending-done');
    card.appendChild(b);
    box.appendChild(card);
    root.appendChild(box);
    const t0 = performance.now(), d = Math.min(1.5, dprOf());
    const draw = (ts) => {
      ending.raf = 0;
      if (curScreen !== 'ending' || !cv.isConnected) return;
      if (ts - ending.last >= 48) {
        ending.last = ts;
        const w = Math.max(1, cv.clientWidth), h = Math.max(1, cv.clientHeight), W = Math.round(w * d), H = Math.round(h * d);
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        const x = cv.getContext('2d');
        if (x) { x.setTransform(W / w, 0, 0, H / h, 0, 0); x.clearRect(0, 0, w, h); try { if (typeof ART().drawEnding === 'function') ART().drawEnding(x, w, h, reducedMotion() ? 1 : (ts - t0) / 1000, { runnerId: hero, cx: card.offsetTop < h / 2 ? card.offsetLeft / 2 / w : 0.5 }); } catch (e) { warn('ending', e); return; } }
      }
      ending.raf = requestAnimationFrame(draw);
    };
    ending.last = -1e9;
    ending.raf = requestAnimationFrame(draw);
  };
  leavers.ending = () => { if (ending.raf) cancelAnimationFrame(ending.raf); ending.raf = 0; };

  /* ================================================================== */
  /* Opening story (DESIGN §9.1)                                         */
  /* ================================================================== */
  const story = { panels: [], count: 4, own: false, onDone: null, i: 0, timer: 0, then: 'run', cv: null, text: null, dots: [], done: false };
  builders.story = (root, p) => {
    clear(root);
    // the opening (STORY.intro), or a world's or the ending's panels: p = {panels: [{image, line}], done: () => {}}
    const own = Array.isArray(p.panels) && p.panels.length ? p.panels : null;
    story.panels = own || (D().STORY && D().STORY.intro) || [];
    story.own = !!own; story.onDone = own && typeof p.done === 'function' ? p.done : null;
    story.count = own ? own.length : Math.max(1, Math.min(4, story.panels.length || 4));
    story.i = 0; story.then = p.then || 'run'; story.done = false;
    const w = wrapIn(root);
    const frame = el('div', 'story-frame');
    const box = el('div', 'story-canvas-box');
    const cv = el('canvas');
    cv.width = Math.round(BF.W * 2); cv.height = Math.round(BF.H * 2);
    cv.setAttribute('role', 'img');
    box.appendChild(cv);
    frame.appendChild(box);
    const text = el('p', 'story-text');
    text.setAttribute('aria-live', 'polite');
    frame.appendChild(text);
    const dots = el('div', 'story-dots');
    story.dots = [];
    for (let i = 0; i < story.count; i++) { const d = el('i'); dots.appendChild(d); story.dots.push(d); }
    if (story.count > 1) frame.appendChild(dots);
    const nav = el('div', 'story-nav');
    if (story.count > 1) { const sk = button('Skip', 'ghost', (e) => { e.stopPropagation(); storyFinish(); }); sk.setAttribute('data-action', 'skip-story'); nav.appendChild(sk); }
    const next = button(story.count > 1 ? 'Next' : WT_().continue || 'CONTINUE', 'primary', (e) => { e.stopPropagation(); storyStep(story.i + 1); });
    next.setAttribute('data-action', 'next');
    nav.appendChild(next);
    frame.appendChild(nav);
    w.appendChild(frame);
    story.cv = cv; story.text = text;
    root.onclick = (e) => { if (e.target.closest && e.target.closest('button')) return; click(); storyStep(story.i + 1); };
    storyStep(0);
  };
  leavers.story = () => { clearTimeout(story.timer); if (scr.story) scr.story.onclick = null; };
  function storyStep(i) {
    clearTimeout(story.timer);
    const intro = story.panels, count = story.count;
    if (i >= count) { storyFinish(); return; }
    story.i = i;
    const cv = story.cv;
    paintStoryPanel(cv, intro[i]);
    cv.style.animation = 'none'; void cv.offsetWidth; cv.style.animation = '';
    const line = intro[i] ? intro[i].line : '';
    story.text.textContent = line;
    // PLAYTEST1 §2.1: the title's old second tagline is the last panel's caption now
    if (!story.own && i === count - 1 && D().TAGLINE) { const tg = el('span', 'story-tag', D().TAGLINE); story.text.appendChild(tg); }
    story.text.classList.remove('speak');
    cv.setAttribute('aria-label', line);
    story.dots.forEach((d, k) => d.classList.toggle('on', k === i));
    // the opening runs by itself; the worlds' and the ending's panels wait for a tap
    if (!story.own) story.timer = setTimeout(() => storyStep(i + 1), 1000 * num(intro[i] && intro[i].sec, 3));
  }
  function storyFinish() {
    if (story.done) return;
    story.done = true;
    clearTimeout(story.timer);
    if (story.own) { const f = story.onDone; story.onDone = null; if (f) f(); else show('title'); return; }
    if (save && !save.story.introSeen) { save.story.introSeen = true; commit(false); }
    if (story.then === 'run') rideGo();
    else show(story.then || 'title', story.then === 'settings' ? {} : undefined);
  }

  /* ================================================================== */
  /* Offline card (DESIGN §12.14)                                        */
  /* ================================================================== */
  builders.offline = (root, p) => {
    clear(root);
    const w = wrapIn(root);
    const card = panel('off-panel');
    const n = bowlWhole();
    const cv = makeCanvas(120, 120);
    paintBowl(cv, 120, bowlCap() > 0 ? save.bowl.pending / bowlCap() : 1);
    card.appendChild(cv);
    card.appendChild(el('h2', '', 'The Offering Bowl'));
    const msg = el('p', 'msg');
    const txt = (D().OFFLINE && D().OFFLINE.text) || STORYT('bowl', 'While you were away, the pilgrims left {n} drachmae at the stars of your fallen.');
    const parts = String(txt).split('{n}');
    msg.appendChild(document.createTextNode(parts[0] || ''));
    msg.appendChild(el('b', '', fmtInt(n)));
    msg.appendChild(document.createTextNode(parts.slice(1).join(fmtInt(n))));
    card.appendChild(msg);
    const note = el('p', 'note hidden');
    card.appendChild(note);
    const b = button((D().OFFLINE && D().OFFLINE.button) || 'Collect', 'primary', () => {
      const got = collectBowl(b);
      show(p.back || 'title');
      // another tab or device collected this bowl meanwhile (the 3-way merge emptied it)
      if (!got && n >= 1) toast('Already collected on another device.');
    }, true);
    b.setAttribute('data-action', 'collect');
    card.appendChild(b);
    w.appendChild(card);
  };
  /** A line on the open offline card (a toast would cover its Collect button). */
  function offlineNote(text) {
    const n = scr.offline && scr.offline.querySelector('.note');
    if (!n) { toast(text); return; }
    n.textContent = text;
    n.classList.remove('hidden');
  }

  /* ================================================================== */
  /* Settings (DESIGN §12.13)                                            */
  /* ================================================================== */
  builders.settings = (root, p) => {
    clear(root);
    const inRun = !!p.inRun;
    const w = wrapIn(root);
    const card = panel('st');
    card.appendChild(el('h2', '', 'Settings'));
    const s = settings();
    const changed = (key, val, live) => {
      settings()[key] = val;     // the save may have been replaced by a merged copy since the screen opened
      if (save) save.settingsAt = now();
      if (key === 'sfx' || key === 'music') applyAudioSettings();
      applyGameSettings();
      if (!live) commit(false);
    };
    const row = (label, small, ctl, full) => {
      const r = el('div', 'srow' + (full ? ' full' : ''));
      const k = el('div', 'k', label);
      if (small) k.appendChild(el('small', '', small));
      r.appendChild(k);
      r.appendChild(ctl);
      card.appendChild(r);
      return r;
    };
    const range = (label, key, min, max, step, toVal, fromVal, show2) => {
      const box = el('div', 'rng');
      const inp = el('input');
      inp.type = 'range'; inp.min = String(min); inp.max = String(max); inp.step = String(step);
      inp.value = String(fromVal(s[key]));
      inp.setAttribute('aria-label', label);
      const out = el('output', '', show2(s[key]));
      const paint = () => inp.style.setProperty('--v', ((Number(inp.value) - min) / (max - min) * 100).toFixed(1) + '%');
      paint();
      inp.addEventListener('input', () => { const v = toVal(Number(inp.value)); out.textContent = show2(v); paint(); changed(key, v, true); });
      inp.addEventListener('change', () => { if (swipe && swipe.vert) return; changed(key, toVal(Number(inp.value)), false); if (key === 'sfx') sfx('coin'); });
      // touch: a mostly vertical move (or the page taking the pan) is a scroll, not a setting: put the value back
      let swipe = null;
      inp.addEventListener('pointerdown', (e) => { swipe = e.pointerType === 'touch' ? { v: inp.value, x: e.clientX, y: e.clientY, vert: false } : null; });
      inp.addEventListener('pointermove', (e) => {
        if (!swipe || swipe.vert) return;
        if (Math.abs(e.clientY - swipe.y) - Math.abs(e.clientX - swipe.x) > 10) swipe.vert = true;
      });
      const swipeEnd = (e) => {
        const sw = swipe;
        if (!sw) return;
        if (e.type === 'pointercancel') sw.vert = true;
        setTimeout(() => {
          if (swipe === sw) swipe = null;
          if (!sw.vert || inp.value === sw.v) return;
          inp.value = sw.v;
          const v = toVal(Number(sw.v));
          out.textContent = show2(v); paint(); changed(key, v, false);
        }, 0);
      };
      inp.addEventListener('pointerup', swipeEnd);
      inp.addEventListener('pointercancel', swipeEnd);
      box.appendChild(inp); box.appendChild(out);
      const r = row(label, '', box, true);
      return r;
    };
    const seg = (label, key, opts, small) => {
      const g = el('div', 'seg');
      g.setAttribute('role', 'group');
      g.setAttribute('aria-label', label);
      opts.forEach((o) => {
        const b = el('button', s[key] === o ? 'on' : '', o);
        b.type = 'button';
        b.setAttribute('aria-pressed', String(s[key] === o));
        b.addEventListener('click', () => {
          click();
          g.querySelectorAll('button').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); });
          changed(key, o, false);
        });
        g.appendChild(b);
      });
      row(label, small, g);
    };
    const tog = (label, key, small) => {
      const b = el('button', 'tog' + (s[key] ? ' on' : ''));
      b.type = 'button';
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', String(!!s[key]));
      b.setAttribute('aria-label', label);
      b.setAttribute('data-setting', key);
      b.addEventListener('click', () => {
        click();
        const v = !settings()[key];
        b.classList.toggle('on', v);
        b.setAttribute('aria-checked', String(v));
        changed(key, v, false);
      });
      row(label, small, b);
    };
    const pct = (v) => Math.round(v * 100) + '%';
    range('Sound effects', 'sfx', 0, 100, 5, (v) => v / 100, (v) => Math.round(v * 100), pct);
    range('Music', 'music', 0, 100, 5, (v) => v / 100, (v) => Math.round(v * 100), pct);
    const opt = D().SETTINGS_OPTIONS || { shake: ['on', 'reduced', 'off'], flashes: ['on', 'reduced'] };
    seg('Screen shake', 'shake', opt.shake);
    seg('Flashes', 'flashes', opt.flashes);
    const SR = UIT().settingsRows || {};
    tog(SR.shortTurnings || 'Short boss endings', 'shortTurnings', SR.shortTurningsHint || 'Skip ahead as soon as a boss falls');
    tog('Autopilot on by default', 'autopilot', 'Each run starts with AUTO on');
    tog('Auto-attack', 'autoFire', 'ATTACK and SPECIAL fire by themselves when a foe is in range');
    tog(SR.swipeDash || 'Swipe to dash and jump', 'swipeDash', 'A quick swipe sideways dashes, a quick swipe up jumps');
    range('Touch sensitivity', 'touchSens', 100, 160, 5, (v) => Math.round(v) / 100, (v) => Math.round(v * 100), (v) => '\u00d7' + v.toFixed(2));
    tog('Damage numbers', 'damageNumbers');
    tog(SR.ultAnim || 'Ultimate animations', 'ultAnim', 'A short pose and cut-in before each ULTIMATE');
    const acts = el('div', 'acts');
    if (!inRun) {
      // PLAYTEST1 §6.4: "Replay tips" clears the tutorial and tip flags (stamped, so the merge does not bring them back)
      const rt = button(SR.replayTips || 'Replay tips', '', () => {
        if (!save) return;
        save.tut = {}; save.tips = {}; save.tipsResetAt = now();
        commit(true);
        aimTip.shownRun = null;
        rt.textContent = SR.replayTipsDone || 'Tips will show again';
      });
      rt.setAttribute('data-action', 'replay-tips');
      acts.appendChild(rt);
      acts.appendChild(button('Replay intro', '', () => show('story', { then: 'settings' })));
      if (G.Game && typeof G.Game.startPrologue === 'function') {
        const rp = button(PRL().replay || 'Replay prologue', '', () => startPrologue({ from: 'settings' }));
        rp.setAttribute('data-action', 'replay-prologue');
        acts.appendChild(rp);
      }
      const reset = el('button', 'btn danger', 'Reset save');
      reset.type = 'button';
      reset.setAttribute('data-action', 'reset');
      twoStep(reset, 'Reset save', STORYT('resetConfirm', 'Tap again to erase everything'), resetSave);
      acts.appendChild(reset);
    }
    const back = button('Back', 'primary', () => settingsBack(p));
    back.setAttribute('data-action', 'back');
    const foot = el('div', 'foot');
    foot.appendChild(back);
    card.appendChild(noSaveLine());
    card.appendChild(acts);
    if (!inRun) {
      // PLAYTEST1 §2.1: the permanent "Add to Home Screen" help and the version line (moved off the title)
      const a2 = el('p', 'st-help', UIT().a2hsHelp || 'Add to Home Screen: in Safari tap Share, then \u201CAdd to Home Screen\u201D.');
      a2.setAttribute('data-row', 'a2hs');
      card.appendChild(a2);
    }
    const ver = el('p', 'st-ver', fmtD(SR.version || 'Version {v}', { v: APP_VERSION() }));
    ver.setAttribute('data-row', 'version');
    card.appendChild(ver);
    card.appendChild(foot);
    w.appendChild(card);
  };

  /** Settings' Back: the pause screen in a run, else the menu screen it was opened from (the title by default). */
  function settingsBack(p) {
    p = p || curParams || {};
    if (p.inRun) { show('pause'); return; }
    const from = p.from;
    if (from && (HUB_OF[from] || from === 'results') && builders[from]) { show(from, Object.assign({}, p.fromParams || {})); return; }
    show('title');
  }
  const APP_VERSION = () => (D().VERSION || D().APP_VERSION || (swUp && swUp.version) || 'v1');
  function resetSave() {
    const fresh = normalize(null);
    fresh.savedAt = Math.max(now(), num(save && save.savedAt, 0) + 1);
    fresh.lastSeen = now();
    fresh.resetAt = now();       // a reset wins the 3-way merge over copies from before it
    save = fresh;
    writeLocal();
    hosted.dirty = true; hosted.force = true;
    pumpHosted();
    applyAudioSettings();
    applyGameSettings();
    show('title');
    toast('The thread is spun anew.');
  }

  /* ================================================================== */
  /* Temple of the Road (DESIGN §11.3, §11.4, §12.11)                    */
  /* ================================================================== */
  const temple = { tab: 'upgrades', bank: null, body: null, amt: null, rate: null, meter: null, collect: null, bowlCv: null };
  builders.temple = (root, p) => {
    if (p && p.tab) temple.tab = p.tab;
    clear(root);
    const w = wrapIn(root);
    const card = panel('tp');
    // PLAYTEST1 §2.3: the UPGRADE hub header (title, tabs, the chrome Back); the bank on the header's second line
    const bank = el('div', 'bank');
    bank.setAttribute('aria-label', 'Drachmae');
    temple.bank = bank;
    // the Offering Bowl
    const bowl = el('div', 'bowl');
    const bcv = makeCanvas(56, 56);
    temple.bowlCv = bcv;
    bowl.appendChild(bcv);
    const bt = el('div', 'bt');
    bt.appendChild(el('b', '', 'Offering Bowl'));
    temple.amt = el('div', 'amt');
    temple.rate = el('div', 'rate');
    const meter = el('div', 'meter'); temple.meter = el('i'); meter.appendChild(temple.meter);
    bt.appendChild(temple.amt); bt.appendChild(temple.rate); bt.appendChild(meter);
    bowl.appendChild(bt);
    const col = button('Collect', 'primary small', () => { collectBowl(col); renderTemple(true); }, true);
    col.setAttribute('data-action', 'collect');
    temple.collect = col;
    bowl.appendChild(col);
    card.appendChild(bowl);
    const tabs = el('div', 'tabs');
    tabs.setAttribute('role', 'tablist');
    [['upgrades', 'Upgrades'], ['oaths', 'Oaths']].forEach(([id, label]) => {
      const t = el('button', 'tab' + (temple.tab === id ? ' on' : ''), label);
      t.type = 'button';
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', String(temple.tab === id));
      t.setAttribute('data-tab', id);
      t.addEventListener('click', () => {
        click();
        temple.tab = id;
        tabs.querySelectorAll('.tab').forEach((x) => { const on = x.getAttribute('data-tab') === id; x.classList.toggle('on', on); x.setAttribute('aria-selected', String(on)); });
        renderTemple(false);
      });
      tabs.appendChild(t);
    });
    card.appendChild(tabs);
    temple.body = el('div');
    card.appendChild(temple.body);
    w.appendChild(card);
    hubHeader(root, { hub: 'upgrade', active: 'temple', title: UIT().hubTitles && UIT().hubTitles.upgrade, info: () => { show('train', { hub: 'upgrade', from: hubState.from }); setTimeout(() => { if (curScreen === 'train') tutReplay('upgrade'); }, 350); }, extra: bank });
    renderTemple(false);
  };
  function renderTemple(keepScroll) {
    if (!temple.body || !save) return;
    const root = scr.temple;
    const st = root.scrollTop;
    clear(temple.bank);
    temple.bank.appendChild(coinIcon());
    temple.bank.appendChild(el('span', '', fmtInt(save.bank)));
    templeBowl();
    clear(temple.body);
    if (temple.tab === 'oaths') renderOaths(temple.body);
    else renderUpgrades(temple.body);
    if (keepScroll) root.scrollTop = st;
  }
  function templeBowl() {
    if (!temple.amt || !save) return;
    const n = bowlWhole(), cap = bowlCap(), rate = bowlRate();
    temple.amt.textContent = fmtInt(n) + ' / ' + fmtInt(cap) + ' drachmae';
    const full = bowlFull();
    let left = '';
    if (!full && rate > 0) {
      const mins = Math.max(1, Math.ceil((cap - save.bowl.pending) / rate));
      const hh = Math.floor(mins / 60), mm = mins % 60;
      left = ' \u00b7 full in ' + (hh ? hh + ' h' + (mm ? ' ' : '') : '') + (mm || !hh ? mm + ' min' : '');
    }
    temple.rate.textContent = full ? 'Full: collect to let it fill again' : (rate >= 10 ? Math.round(rate) : rate.toFixed(1)) + ' a minute' + left;
    temple.meter.style.width = (cap > 0 ? clamp(save.bowl.pending / cap, 0, 1) * 100 : 0).toFixed(1) + '%';
    temple.collect.disabled = n < 1;
    temple.collect.classList.toggle('is-off', n < 1);
    paintBowl(temple.bowlCv, 56, cap > 0 ? save.bowl.pending / cap : 0);
  }
  function denyWiggle(b) {
    sfx('ui_deny');
    if (reducedMotion() || !b.animate) return;
    try { b.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(0)' }], { duration: 220 }); } catch (e) { /* ignore */ }
  }
  function renderUpgrades(body) {
    const grid = el('div', 'grid');
    (D().TEMPLE_ORDER || []).forEach((id) => {
      const u = upgradeOf(id);
      if (!u) return;
      const lv = upLevel(id);
      const maxed = lv >= u.maxLevel;
      const locked = !!u.unlock && !laurelsOpen();
      const tile = el('div', 'tile' + (maxed ? ' maxed' : '') + (locked ? ' locked' : ''));
      tile.setAttribute('data-upgrade', id);
      const hd = el('div', 'hd');
      hd.appendChild(iconCanvas('upgrade', id, 40));
      hd.appendChild(el('div', 'nm', u.name));
      tile.appendChild(hd);
      tile.appendChild(el('div', 'ds', u.desc));
      const lvp = el('div', 'lvp');
      if (u.endless || u.maxLevel > 12) lvp.appendChild(el('span', '', 'Lv ' + lv));
      else for (let i = 0; i < u.maxLevel; i++) lvp.appendChild(el('i', i < lv ? 'on' : ''));
      tile.appendChild(lvp);
      const ef = el('div', 'ef');
      if (maxed) { ef.appendChild(document.createTextNode('Max ')); ef.appendChild(el('b', '', upgradeText(id, lv))); }
      else if (locked) ef.textContent = 'Locked until the first ten rows reach L5';
      else { ef.appendChild(document.createTextNode(upgradeText(id, lv) + ' \u2192 ')); ef.appendChild(el('b', '', upgradeText(id, lv + 1))); }
      tile.appendChild(ef);
      let b;
      if (maxed) { b = el('button', 'btn small buy is-off', 'Maxed'); b.disabled = true; }
      else if (locked) { b = el('button', 'btn small buy is-off', 'Locked'); b.disabled = true; }
      else {
        const cost = costOf(id, lv);
        b = el('button', 'btn small buy' + (save.bank >= cost ? ' primary' : ' cant'));
        b.appendChild(coinIcon());
        b.appendChild(el('span', '', fmtInt(cost)));
        b.setAttribute('aria-label', 'Buy ' + u.name + ' level ' + (lv + 1) + ' for ' + fmtInt(cost) + ' drachmae');
        b.addEventListener('click', (ev) => {
          const ok = buy(id, ev);
          if (ok) { renderTemple(true); flashTile(id); }
          else if (ok === false) denyWiggle(b);
        });
      }
      b.type = 'button';
      tile.appendChild(b);
      grid.appendChild(tile);
    });
    body.appendChild(grid);
  }
  function flashTile(id) {
    const t = temple.body && temple.body.querySelector('[data-upgrade="' + id + '"]');
    if (!t || reducedMotion() || !t.animate) return;
    try { t.animate([{ boxShadow: '0 0 0 2px rgba(255,213,74,0.9), 0 0 18px rgba(255,196,80,0.6)' }, { boxShadow: '0 0 0 0 rgba(255,213,74,0)' }], { duration: 650 }); } catch (e) { /* ignore */ }
  }
  function renderOaths(body) {
    const list = el('div', 'oaths');
    const levels = D().OATH_LEVELS || [];
    RUNNER_IDS().filter((rid) => unlockedRunner(rid)).forEach((rid) => {
      const id = 'oath_' + rid;
      const lv = oathLevel(rid);
      const row = el('div', 'oath');
      row.setAttribute('data-upgrade', id);
      row.appendChild(portraitCanvas(rid, 56, 56, null, 'p'));
      const right = el('div');
      right.style.minWidth = '0';
      const name = el('div', 'on1', 'Oath of ' + runnerName(rid));
      right.appendChild(name);
      const steps = el('div', 'steps');
      levels.forEach((o, i) => {
        const s = el('div', 'step' + (i < lv ? ' own' : '') + (i === lv ? ' next' : ''));
        s.appendChild(el('b', '', o.numeral + ' \u00b7 ' + o.name));
        s.appendChild(el('span', '', o.desc));
        steps.appendChild(s);
      });
      right.appendChild(steps);
      let b;
      if (lv >= levels.length) { b = el('button', 'btn small is-off', 'All three sworn'); b.disabled = true; }
      else {
        const cost = costOf(id, lv);
        b = el('button', 'btn small' + (save.bank >= cost ? ' primary' : ' cant'));
        b.appendChild(document.createTextNode('Swear ' + (levels[lv] ? levels[lv].numeral : '') + ' '));
        b.appendChild(coinIcon());
        b.appendChild(el('span', '', fmtInt(cost)));
        b.setAttribute('aria-label', 'Swear ' + (levels[lv] ? levels[lv].name : 'the Oath') + ' for ' + runnerName(rid) + ' for ' + fmtInt(cost) + ' drachmae');
        b.addEventListener('click', (ev) => { const ok = buy(id, ev); if (ok) renderTemple(true); else if (ok === false) denyWiggle(b); });
      }
      b.type = 'button';
      right.appendChild(b);
      row.appendChild(right);
      list.appendChild(row);
    });
    body.appendChild(list);
    if (RUNNER_IDS().some((rid) => !unlockedRunner(rid))) body.appendChild(el('p', 'note', (D().GACHA && D().GACHA.text && D().GACHA.text.oathHint) || 'Weave a hero at Summon to swear their Oaths.'));
    body.appendChild(el('p', 'note oath-note', TT().oathNote || 'Each hero\u2019s Oaths can also be sworn on the Training Grounds.'));
  }

  /* ================================================================== */
  /* Training Grounds (ECONOMY §6, §7): per-runner ATTACK/SPECIAL/ULT   */
  /* ================================================================== */
  const TRACKS = ['atk', 'spc', 'ult'];
  const trackDef = (t) => (D().HERO_TRAINING && D().HERO_TRAINING.tracks && D().HERO_TRAINING.tracks[t]) || { id: t, label: t === 'atk' ? 'ATTACK' : t === 'spc' ? 'SPECIAL' : 'ULTIMATE', color: t === 'atk' ? '#FF7A2E' : t === 'spc' ? '#2EA8FF' : '#B36BFF' };
  function trainCostOf(level) {
    try { if (typeof D().trainCost === 'function') return num(D().trainCost(level), Infinity); } catch (e) { /* fallback */ }
    if (level >= TRAIN_MAX()) return Infinity;
    return Math.round(150 * Math.pow(1.4, level) / 5) * 5;
  }
  function trainEffText(track, level) {
    try { if (typeof D().trainEffectText === 'function') return D().trainEffectText(track, level); } catch (e) { /* fallback */ }
    return level > 0 ? 'Lv ' + level : (TT().untrained || 'Untrained');
  }
  /** The training order of the strip: the collection's sections (9 road heroes, then the 11 Olympians and heroes). */
  function trainRunnerGroups() {
    const secs = D().GACHA && D().GACHA.collection && Array.isArray(D().GACHA.collection.sections) ? D().GACHA.collection.sections : null;
    const known = (id) => !!runnerOf(id);
    if (secs && secs.length) {
      const groups = secs.map((s) => (Array.isArray(s.runners) ? s.runners.filter(known) : []));
      const seen = new Set([].concat.apply([], groups));
      const rest = RUNNER_IDS().filter((id) => !seen.has(id));
      if (rest.length) groups.push(rest);
      return groups.filter((g) => g.length);
    }
    return [RUNNER_IDS().slice()];
  }
  /** The cheapest next training level of a runner the player can train is affordable now (the title and results dots). */
  function trainDot(rid) {
    if (!save || !rid || !unlockedRunner(rid)) return false;
    const l = trainLevelsOf(rid);
    const c = Math.min.apply(null, TRACKS.map((t) => trainCostOf(l[t])));
    return isFinite(c) && save.bank >= c;
  }
  const lastTrain = { key: null, at: 0 };
  /** ECONOMY §7.1: one training level for rid's track, paid in drachmae. true / false (denied) / null (a double tap). */
  function train(rid, track, ev) {
    const key = rid + '|' + track;
    const gap = performance.now() - lastTrain.at;
    if (lastTrain.key === key && (gap < 250 || (ev && ev.detail >= 2 && gap < 450))) return null;
    lastTrain.key = key; lastTrain.at = performance.now();
    if (!save || TRACKS.indexOf(track) < 0 || !runnerOf(rid) || !unlockedRunner(rid)) { sfx('ui_deny'); return false; }
    const L = trainLevelsOf(rid)[track];
    const cost = trainCostOf(L);
    if (L >= TRAIN_MAX() || !isFinite(cost) || save.bank < cost) { sfx('ui_deny'); return false; }
    save.bank -= cost;
    const e = save.runnerUpgrades[rid] || (save.runnerUpgrades[rid] = {});
    e[track] = L + 1;
    commit(true);
    sfx(L + 1 >= TRAIN_MAX() ? 'hero_max' : 'hero_train');
    return true;
  }
  const trs = { rid: null, from: 'title', root: null, bank: null, pop: null };
  builders.train = (root, p) => {
    p = p || {};
    const lo = save && isObj(save.loadout) && typeof save.loadout.runner === 'string' ? save.loadout.runner : null;
    trs.rid = typeof p.runner === 'string' && runnerOf(p.runner) ? p.runner : (lo && runnerOf(lo) ? lo : FIRST());
    trs.from = typeof p.from === 'string' ? p.from : 'title';
    trs.root = root;
    trs.pop = null;
    renderTrain(false);
    tutFirstOpen('upgrade', 'train');
  };
  leavers.train = () => { trs.root = null; };
  function trainBack() {
    const from = trs.from;
    const rid = trs.rid;
    if ((from === 'loadout' || from === 'collection') && GACHA_OK() && builders[from]) { show(from, { runner: rid, from: 'title' }); return; }
    if (from === 'sky') { show('sky', {}); setTimeout(() => { try { if (curScreen === 'sky') openRunnerCard(rid); } catch (e) { /* the Sky alone */ } }, 0); return; }
    if (from === 'results' && run.lastResults) { show('results', run.lastResults); return; }
    if (from === 'temple') { show('temple', { tab: 'oaths' }); return; }
    show('title');
  }
  function renderTrain(keep) {
    const root = trs.root;
    if (!root || !save) return;
    const body0 = root.querySelector('.tr-main');
    const st = body0 ? body0.scrollTop : 0, rst = root.scrollTop;
    const strip0 = root.querySelector('.tr-strip');
    const sst = strip0 ? [strip0.scrollLeft, strip0.scrollTop] : null;
    clear(root);
    const rid = trs.rid;
    const r = runnerOf(rid) || {};
    const can = unlockedRunner(rid);
    const lv = trainLevelsOf(rid);
    const T = TT();
    const card = panel('tr');
    card.setAttribute('data-runner', rid);
    // PLAYTEST1 §2.3: the shared UPGRADE header (Back is the chrome circle); the bank sits on the hero line
    const bank = el('div', 'bank tr-bank');
    bank.setAttribute('aria-label', fmtInt(save.bank) + ' drachmae');
    bank.appendChild(coinIcon());
    bank.appendChild(el('span', '', fmtInt(save.bank)));
    trs.bank = bank;
    const body = el('div', 'tr-body');
    // the runner strip
    const strip = el('div', 'tr-strip');
    strip.setAttribute('role', 'listbox');
    strip.setAttribute('aria-label', 'Heroes');
    let onChip = null;
    trainRunnerGroups().forEach((g, gi) => {
      if (gi) { const dv = el('i', 'tr-div'); dv.setAttribute('aria-hidden', 'true'); strip.appendChild(dv); }
      g.forEach((id) => {
        const ok = unlockedRunner(id);
        const chip = el('button', 'tr-chip' + (id === rid ? ' on' : '') + (ok ? '' : ' locked'));
        chip.type = 'button';
        chip.setAttribute('role', 'option');
        chip.setAttribute('aria-selected', String(id === rid));
        chip.setAttribute('data-runner', id);
        chip.setAttribute('aria-label', runnerName(id) + (ok ? ', ' + trainTotalText(id) : ', ' + (T.locked || 'Locked')));
        chip.appendChild(headCanvas(id, 44, !ok));
        const n = trainSum(id);
        if (ok) chip.appendChild(el('span', 'tb' + (n >= 3 * TRAIN_MAX() ? ' max' : ''), String(n)));
        else chip.appendChild(el('span', 'lk', '\uD83D\uDD12'));
        chip.addEventListener('click', () => {
          click();
          if (trs.rid === id) return;
          trs.rid = id;
          renderTrain(true);
        });
        if (id === rid) onChip = chip;
        strip.appendChild(chip);
      });
    });
    body.appendChild(strip);
    const main = el('div', 'tr-main');
    // the hero
    const hero = el('div', 'tr-hero');
    const land = appBox().w > appBox().h;
    hero.appendChild(portraitCanvas(rid, land ? 64 : 88, land ? 64 : 88, can ? null : { thrall: true }, 'p'));
    const hx = el('div', 'hx');
    hx.appendChild(el('div', 'nm', r.name || runnerName(rid)));
    if (r.epithet) hx.appendChild(el('div', 'ep', r.epithet));
    const tot = el('div', 'tt', can ? trainTotalText(rid) : (T.locked || 'Locked'));
    tot.setAttribute('data-total', String(trainSum(rid)));
    hx.appendChild(tot);
    hero.appendChild(hx);
    main.appendChild(hero);
    // the three track cards
    const cards = el('div', 'tr-cards');
    const map = r.buttons || {};
    TRACKS.forEach((t) => {
      const td = trackDef(t);
      const L = lv[t];
      const c = el('div', 'tr-card' + (L >= TRAIN_MAX() ? ' maxed' : '') + (can ? '' : ' locked'));
      c.setAttribute('data-track', t);
      c.style.setProperty('--tc', td.color || '#C9862B');
      const top = el('div', 'tc-top');
      top.appendChild(iconCanvas('train', t, 32, 'ti'));
      const tx = el('div', 'tx');
      tx.appendChild(el('b', 'tl', td.label));
      let what = '', wid = null, wkind = 'weapon';
      if (t === 'ult') { wkind = 'ability'; wid = r.ability && r.ability.id; what = (r.ability && r.ability.name) || 'Ultimate'; }
      else { wid = t === 'atk' ? (map.attack || (r.slots && r.slots.A)) : (map.special || (r.slots && r.slots.B)); const wd = weaponOf(wid); what = wd ? wd.name : String(wid || ''); }
      tx.appendChild(el('span', 'wn', what));
      top.appendChild(tx);
      if (wid) top.appendChild(iconCanvas(wkind, wid, 28, 'wi'));
      c.appendChild(top);
      const pips = el('div', 'tc-pips' + (L >= TRAIN_MAX() ? ' gold' : ''));
      pips.setAttribute('aria-label', 'Level ' + L + ' of ' + TRAIN_MAX());
      for (let i = 0; i < TRAIN_MAX(); i++) {
        const pi = el('i', i < L ? 'on' : '');
        if (trs.pop && trs.pop.rid === rid && trs.pop.track === t && i === L - 1 && !reducedMotion()) pi.classList.add('pop');
        pips.appendChild(pi);
      }
      c.appendChild(pips);
      const eff = el('div', 'tc-eff');
      // each part of the effect ("+12% damage", "−6% cooldown") stays on one line; narrow cards wrap between the parts
      const effParts = (tag, text) => {
        const w = el(tag, 'ev');
        String(text).split(' \u00b7 ').forEach((pt, i) => { if (i) w.appendChild(el('span', 'sep', ' \u00b7 ')); w.appendChild(el('span', 'pt', pt)); });
        return w;
      };
      if (L >= TRAIN_MAX()) {
        const d = el('div', 'now'); d.appendChild(el('span', 'k', (T.mastered || 'Mastered') + ': ')); d.appendChild(effParts('span', trainEffText(t, L))); eff.appendChild(d);
      } else {
        const d1 = el('div', 'now'); d1.appendChild(el('span', 'k', (T.now || 'Now') + ': ')); d1.appendChild(effParts('span', trainEffText(t, L))); eff.appendChild(d1);
        const d2 = el('div', 'nxt'); d2.appendChild(el('span', 'k', (T.next || 'Next') + ': ')); d2.appendChild(effParts('b', trainEffText(t, L + 1))); eff.appendChild(d2);
      }
      c.appendChild(eff);
      let b;
      if (!can) { b = el('button', 'btn small tc-btn is-off', T.locked || 'Locked'); b.disabled = true; }
      else if (L >= TRAIN_MAX()) { b = el('button', 'btn small tc-btn is-off', T.mastered || 'Mastered'); b.disabled = true; }
      else {
        const cost = trainCostOf(L);
        b = el('button', 'btn small tc-btn' + (save.bank >= cost ? ' primary' : ' cant'));
        b.appendChild(el('span', '', (T.train || 'Train') + ' '));
        b.appendChild(coinIcon());
        b.appendChild(el('span', 'c', fmtInt(cost)));
        b.setAttribute('aria-label', fmtD(T.aria || 'Train {runner}\u2019s {track} to level {level} for {n} drachmae', { runner: runnerName(rid), track: td.label, level: L + 1, n: fmtInt(cost) }));
        b.addEventListener('click', (ev) => {
          const ok = train(rid, t, ev);
          if (ok) {
            coinShower(b, 8);
            trs.pop = { rid, track: t };
            renderTrain(true);
            flashTrain(t);
          } else if (ok === false) denyWiggle(b);
        });
      }
      b.type = 'button';
      b.setAttribute('data-action', 'train-' + t);
      c.appendChild(b);
      cards.appendChild(c);
    });
    main.appendChild(cards);
    // the Oath row: the same Oath as the Temple's Oaths tab (one Oath, two doors)
    const oid = 'oath_' + rid;
    const ou = upgradeOf(oid);
    const levels = D().OATH_LEVELS || [];
    let moreBox = null;
    if (ou || levels.length) {
      // PLAYTEST1 §2.3: the Oath block sits under a "More" disclosure (open state kept while the screen re-renders)
      moreBox = el('details', 'tr-more');
      if (trs.moreOpen) moreBox.open = true;
      moreBox.addEventListener('toggle', () => { trs.moreOpen = moreBox.open; });
      const sm = el('summary', '', UIT().more || 'More');
      sm.setAttribute('data-action', 'more');
      moreBox.appendChild(sm);
      const orow = el('div', 'tr-oath' + (can ? '' : ' locked'));
      orow.setAttribute('data-track', 'oath');
      const ol = el('div', 'ol');
      ol.appendChild(el('b', '', T.oathRow || 'Oath'));
      const olv = oathLevel(rid);
      const steps = el('div', 'osteps');
      levels.forEach((o, i) => { const sp = el('span', 'os' + (i < olv ? ' own' : '') + (i === olv ? ' next' : ''), o.numeral + ' \u00b7 ' + o.name); sp.title = o.desc || ''; steps.appendChild(sp); });
      ol.appendChild(steps);
      orow.appendChild(ol);
      let ob;
      if (!can) { ob = el('button', 'btn small is-off', T.locked || 'Locked'); ob.disabled = true; }
      else if (olv >= levels.length) { ob = el('button', 'btn small is-off', 'All three sworn'); ob.disabled = true; }
      else {
        const cost = costOf(oid, olv);
        ob = el('button', 'btn small' + (save.bank >= cost ? ' primary' : ' cant'));
        ob.appendChild(document.createTextNode('Swear ' + (levels[olv] ? levels[olv].numeral : '') + ' '));
        ob.appendChild(coinIcon());
        ob.appendChild(el('span', '', fmtInt(cost)));
        ob.setAttribute('aria-label', 'Swear ' + (levels[olv] ? levels[olv].name : 'the Oath') + ' for ' + runnerName(rid) + ' for ' + fmtInt(cost) + ' drachmae');
        ob.addEventListener('click', (ev) => { const ok = buy(oid, ev); if (ok) { renderTrain(true); flashTrain('oath'); } else if (ok === false) denyWiggle(ob); });
      }
      ob.type = 'button';
      ob.setAttribute('data-action', 'swear');
      orow.appendChild(ob);
      moreBox.appendChild(orow);
      main.appendChild(moreBox);
    }
    if (!can) main.appendChild(el('p', 'tr-note', T.lockedNote || 'Weave them at Summon to train them.'));
    body.appendChild(main);
    card.appendChild(body);
    const w = el('div', 'wrap tr-wrap');
    w.appendChild(card);
    root.appendChild(w);
    hubHeader(root, { hub: 'upgrade', active: 'train', title: UIT().hubTitles && UIT().hubTitles.upgrade, onBack: () => trainBack(), info: () => tutReplay('upgrade'), extra: bank });
    trs.pop = null;
    if (keep) {
      main.scrollTop = st; root.scrollTop = rst;
      if (sst) { strip.scrollLeft = sst[0]; strip.scrollTop = sst[1]; }
    }
    if (onChip) {
      const chip = onChip;
      const go = () => { try { if (chip.isConnected) chip.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* old browsers */ } };
      if (keep) { const rc = chip.getBoundingClientRect(), sr = strip.getBoundingClientRect(); if (rc.left < sr.left || rc.right > sr.right || rc.top < sr.top || rc.bottom > sr.bottom) go(); }
      else requestAnimationFrame(() => { go(); root.scrollTop = 0; });
    }
  }
  function flashTrain(track) {
    const t = trs.root && trs.root.querySelector('[data-track="' + track + '"]');
    if (!t || reducedMotion() || !t.animate) return;
    try { t.animate([{ boxShadow: '0 0 0 3px rgba(255,213,74,0.95), 0 0 18px rgba(255,196,80,0.7)' }, { boxShadow: '0 0 0 0 rgba(255,213,74,0)' }], { duration: 650 }); } catch (e) { /* ignore */ }
  }
  const HEAD_FIT = {};
  /** A runner's chip picture: the portrait bust (a face reads at 44 px; the road heroes' head keys are hair and helmet
   *  tokens with no face) for a runner you can train; a locked runner keeps the greyed head key (no face given away
   *  before they are met, like the Sky). */
  function headCanvas(id, size, grey) {
    const c = makeCanvas(size, size, 'hd' + (grey ? ' grey' : ''));
    if (!grey) { paintPortrait(c, id, size, size, null); return c; }
    let ok = false;
    try {
      if (G.ART && typeof G.ART.drawHeadKey === 'function') {
        let e = HEAD_FIT[id];
        if (!e) {
          const n = 160, sc = document.createElement('canvas');
          sc.width = n; sc.height = n;
          const x = sc.getContext('2d');
          G.ART.drawHeadKey(x, id, n / 2, n * 0.72, 3);
          const px = x.getImageData(0, 0, n, n).data;
          let x0 = n, y0 = n, x1 = -1, y1 = -1;
          for (let y = 0; y < n; y++) for (let xx = 0; xx < n; xx++) if (px[(y * n + xx) * 4 + 3] > 16) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
          e = HEAD_FIT[id] = x1 < 0 ? null : { c: sc, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
        }
        if (e) {
          const r = dprOf();
          const g = c.getContext('2d');
          g.setTransform(r, 0, 0, r, 0, 0);
          const k = Math.min(size / e.w, size / e.h) * 0.92;
          g.drawImage(e.c, e.x, e.y, e.w, e.h, (size - e.w * k) / 2, (size - e.h * k) / 2, e.w * k, e.h * k);
          ok = true;
        }
      }
    } catch (err) { ok = false; }
    if (!ok) paintPortrait(c, id, size, size, grey ? { thrall: true } : null);
    return c;
  }

  /* ================================================================== */
  /* Sky of the Fallen (DESIGN §11.5, §12.12)                            */
  /* ================================================================== */
  const sky = { bg: null, consts: [], card: null };
  const SKY_STARS = Array.from({ length: 220 }, (_, i) => [((i * 7919) % 1000) / 1000, ((i * 104729) % 997) / 997, ((i * 31) % 17) / 17]);
  function skyCardOpen() { return !!(sky.card && sky.card.parentNode); }
  builders.sky = (root, p) => {
    clear(root);
    sky.card = null;
    const bg = el('canvas'); bg.id = 'sky-bg'; bg.setAttribute('aria-hidden', 'true');
    sky.bg = bg;
    root.appendChild(bg);
    const col = el('div', 'sky-col');
    col.appendChild(el('h2', 'sky-h2', 'Sky of the Fallen'));
    // PLAYTEST1 §2.4: one plain line, always visible, then the records as three chips; the curse only on tall screens
    col.appendChild(el('p', 'sky-intro', UIT().skyIntro || 'Every rival you meet rises here as stars. Tap one to see who they are.'));
    const recs = el('div', 'records');
    const rec = (v, k, key) => { const r = el('div', 'rec'); r.setAttribute('data-rec', key); r.appendChild(el('div', 'v', v)); r.appendChild(el('div', 'k', k)); recs.appendChild(r); };
    rec(fmtInt(save.stats.longestChain), 'Longest chain', 'chain');
    rec(fmtInt(save.stats.bestDistance) + ' m', 'Farthest', 'far');
    rec(fmtInt(save.stats.mostTurnings), UIT().bossesBeaten || 'Bosses beaten', 'turnings');
    col.appendChild(recs);
    const curse = el('p', 'sky-curse');
    curse.textContent = STORYT('curse', '');
    col.appendChild(curse);
    const grid = el('div', 'consts');
    sky.consts = [];
    RUNNER_IDS().forEach((rid) => {
      const met = metOrOwned(rid);
      // GODS §6: a gacha-only runner not yet owned: dim, with where to get them
      const loom = !met && isGachaOnly(rid);
      const b = el('button', 'const' + (met ? '' : ' unmet') + (loom ? ' loom' : ''));
      b.type = 'button';
      b.setAttribute('data-runner', rid);
      b.setAttribute('aria-label', met ? runnerName(rid) + ', open the runner card' : loom ? runnerName(rid) + ': ' + LOOM_LINE : STORYT('unmetName', '???') + ': ' + STORYT('unmetLine', ''));
      const cv = el('canvas');
      b.appendChild(cv);
      b.appendChild(el('span', 'cn' + (loom ? ' cn-loom' : ''), met ? runnerName(rid) : loom ? LOOM_LINE : STORYT('unmetName', '???')));
      b.addEventListener('click', () => { click(); openRunnerCard(rid); });
      grid.appendChild(b);
      sky.consts.push({ cv, rid, met, loom });
    });
    col.appendChild(grid);
    const best = el('div', 'bestchain');
    best.appendChild(el('span', 'k', 'Best run'));
    const chain = save.bestRun && save.bestRun.chain && save.bestRun.chain.length ? save.bestRun.chain : null;
    if (chain) {
      chain.forEach((rid, i) => {
        if (i) best.appendChild(el('i', 'th'));
        const c = portraitCanvas(rid, 32, 32);
        c.title = runnerName(rid);
        best.appendChild(c);
      });
      best.appendChild(el('span', 'muted', '\u00a0' + fmtInt(save.bestRun.distance) + ' m'));
    } else best.appendChild(el('span', 'muted', 'No run yet. The road is waiting.'));
    col.appendChild(best);
    root.appendChild(col);
    hubHeader(col, { hub: 'character', active: 'sky', title: UIT().hubTitles && UIT().hubTitles.character, info: () => { closeRunnerCard(); tutReplay('sky'); } });
    if (!(p && p.runner)) tutFirstOpen('sky', 'sky');
    requestAnimationFrame(() => { drawSkyBg(); drawConstellations(); });
    if (p && p.runner) openRunnerCard(p.runner, p.cardFrom);
  };
  function drawSkyBg() {
    const bg = sky.bg;
    if (!bg || !bg.parentNode) return;
    const w = Math.max(1, appEl.clientWidth), h = Math.max(1, appEl.clientHeight);
    const r = Math.min(dprOf(), 1.5);
    bg.width = Math.round(w * r); bg.height = Math.round(h * r);
    const x = bg.getContext('2d');
    if (!x) return;
    x.setTransform(r, 0, 0, r, 0, 0);
    const g = x.createLinearGradient(0, 0, 0, h);
    // RESTYLE: a bright cartoon twilight (deep blue to violet to a pink horizon), never near-black at the edges
    g.addColorStop(0, '#3A4FC4'); g.addColorStop(0.55, '#6B55D0'); g.addColorStop(1, '#C77BD0');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // a row of ink-outlined cartoon cloud bumps along the bottom
    // (all circles stroked at double width, then filled: only the outer ink edge stays)
    x.fillStyle = '#E9D8FF'; x.strokeStyle = '#1A1020'; x.lineWidth = 6; x.lineJoin = 'round';
    const bump = Math.max(44, w / 7);
    x.beginPath();
    for (let n = 0, bx = -bump * 0.3; bx < w + bump; bx += bump * 0.8, n++) {
      const r = bump * (n % 2 ? 0.48 : 0.62), cy = h + r * 0.35;
      x.moveTo(bx + r, cy); x.arc(bx, cy, r, 0, TAU);
    }
    x.stroke(); x.fill();
    // the Milky Way: a soft diagonal band
    const mw = x.createLinearGradient(0, h * 0.9, w, h * 0.1);
    mw.addColorStop(0, 'rgba(120, 100, 200, 0)'); mw.addColorStop(0.5, 'rgba(150, 130, 230, 0.10)'); mw.addColorStop(1, 'rgba(120, 100, 200, 0)');
    x.fillStyle = mw; x.fillRect(0, 0, w, h);
    SKY_STARS.forEach((s) => {
      x.globalAlpha = 0.25 + 0.6 * s[2];
      x.fillStyle = s[2] > 0.85 ? '#FFE9C0' : '#DCD8FF';
      const sz = s[2] > 0.9 ? 1.8 : 1.1;
      x.fillRect(s[0] * w, s[1] * h, sz, sz);
    });
    x.globalAlpha = 1;
  }
  function drawConstellations() {
    sky.consts.forEach((c) => {
      const w = Math.max(10, c.cv.clientWidth), h = Math.max(10, c.cv.clientHeight);
      const r = dprOf();
      c.cv.width = Math.round(w * r); c.cv.height = Math.round(h * r);
      const x = c.cv.getContext('2d');
      if (!x) return;
      x.setTransform(r, 0, 0, r, 0, 0);
      x.clearRect(0, 0, w, h);
      const ro = runnerOf(c.rid);
      const pts = ro && Array.isArray(ro.constellation) && ro.constellation.length >= 3 ? ro.constellation
        : [[0.5, 0.05], [0.72, 0.14], [0.66, 0.38], [0.9, 0.58], [0.86, 0.95], [0.14, 0.95], [0.1, 0.58], [0.34, 0.38]];
      const s = Math.min(w, h) * 0.84;
      const ox = (w - s) / 2, oy = (h - s) / 2;
      const P = pts.map((p) => [ox + p[0] * s, oy + p[1] * s]);
      if (c.met) {
        x.fillStyle = 'rgba(255, 214, 107, 0.06)';
        x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.fill();
        x.strokeStyle = 'rgba(255, 214, 107, 0.75)'; x.lineWidth = 1.2;
        x.stroke();
        P.forEach((p) => {
          const g = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], 7);
          g.addColorStop(0, 'rgba(255, 240, 200, 0.9)'); g.addColorStop(1, 'rgba(255, 214, 107, 0)');
          x.fillStyle = g; x.beginPath(); x.arc(p[0], p[1], 7, 0, TAU); x.fill();
          x.fillStyle = '#FFFBEA'; x.beginPath(); x.arc(p[0], p[1], 1.8, 0, TAU); x.fill();
        });
      } else if (c.loom) {
        // GODS §6: a gacha-only runner not yet woven: the true shape, dim (no glow)
        x.strokeStyle = 'rgba(214, 208, 255, 0.38)'; x.lineWidth = 1;
        x.beginPath(); P.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.stroke();
        x.fillStyle = 'rgba(230, 226, 255, 0.55)';
        P.forEach((p) => { x.beginPath(); x.arc(p[0], p[1], 1.6, 0, TAU); x.fill(); });
      } else {
        // fixer: a runner still in the thrall: faint stars on a dotted outline (visible, so the Sky tutorial's
        // "faint stars" step points at something; the shape stays jittered until they are freed)
        const J = P.map((p, i) => [p[0] + ((i * 5) % 7) - 3, p[1] + ((i * 3) % 5) - 2]);
        x.save();
        x.strokeStyle = 'rgba(200, 196, 255, 0.34)'; x.lineWidth = 1; x.setLineDash([2, 4]);
        x.beginPath(); J.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); x.stroke();
        x.restore();
        J.forEach((p, i) => {
          const g = x.createRadialGradient(p[0], p[1], 0, p[0], p[1], 5);
          g.addColorStop(0, 'rgba(210, 206, 255, 0.35)'); g.addColorStop(1, 'rgba(210, 206, 255, 0)');
          x.fillStyle = g; x.beginPath(); x.arc(p[0], p[1], 5, 0, TAU); x.fill();
          x.fillStyle = 'rgba(222, 218, 255, ' + (0.5 + 0.12 * (i % 3)) + ')';
          x.beginPath(); x.arc(p[0], p[1], 1.7, 0, TAU); x.fill();
        });
      }
    });
  }
  function closeRunnerCard() {
    if (sky.card && sky.card.parentNode) sky.card.parentNode.removeChild(sky.card);
    sky.card = null;
  }
  function paintBossFallback(c, rid, w, h) {
    const r = dprOf();
    c.width = Math.round(w * r); c.height = Math.round(h * r);
    const x = c.getContext('2d');
    if (!x) return;
    x.setTransform(r, 0, 0, r, 0, 0);
    const pc = makeCanvas(70, 70, '', true);
    paintPortrait(pc, rid, 70, 70, { thrall: true });
    x.save(); x.beginPath(); x.arc(w * 0.38, h * 0.5, 34, 0, TAU); x.clip();
    x.drawImage(pc, w * 0.38 - 35, h * 0.5 - 35, 70, 70); x.restore();
    x.strokeStyle = '#5CF2D6'; x.lineWidth = 2; x.beginPath(); x.arc(w * 0.38, h * 0.5, 34, 0, TAU); x.stroke();
    const b = bossOf(rid);
    if (b && b.mountId) {
      const ic = makeCanvas(44, 44, '', true);
      paintIcon(ic, 'mount', b.mountId, 44);
      x.drawImage(ic, w * 0.62, h * 0.5 - 8, 44, 44);
    }
  }
  const LOOM_LINE = 'Weave them at the Loom';
  function openRunnerCard(rid, from) {
    closeRunnerCard();
    sky.cardFrom = from || 'sky';
    const root = sheetsEl || scr.sky;
    const met = metOrOwned(rid);
    const r = runnerOf(rid);
    const wrap = el('div', 'rcard-wrap');
    wrap.addEventListener('click', (e) => { if (e.target === wrap) { click(); closeRunnerCard(); } });
    const card = panel('rcard');
    card.setAttribute('role', 'dialog');
    if (!met && r && isGachaOnly(rid)) {
      card.appendChild(el('h2', '', r.name || runnerName(rid)));
      if (r.epithet) card.appendChild(el('p', 'note', r.epithet));
      card.appendChild(el('p', 'note', LOOM_LINE + '.'));
    } else if (!met || !r) {
      card.appendChild(el('h2', '', STORYT('unmetName', '???')));
      card.appendChild(el('p', 'note', STORYT('unmetLine', 'Still ahead of you, somewhere on the road.')));
    } else {
      const head = el('div', 'rc-head');
      head.appendChild(portraitCanvas(rid, 96, 96));
      const hx = el('div');
      hx.style.minWidth = '0';
      hx.appendChild(el('div', 'nm', r.name));
      hx.appendChild(el('div', 'ep', r.epithet || ''));
      hx.appendChild(el('div', 'my', r.myth || ''));
      head.appendChild(hx);
      card.appendChild(head);
      card.appendChild(el('div', 'rc-sect', 'Kit'));
      const kit = el('div', 'rc-kit');
      ['A', 'B', 'C', 'D'].forEach((sl) => {
        const wid = r.slots && r.slots[sl];
        const wd = weaponOf(wid);
        const row = el('div', 'rc-w');
        row.appendChild(iconCanvas('weapon', wid, 40));
        const t = el('span');
        t.appendChild(el('b', '', sl));
        t.appendChild(document.createTextNode(wd ? wd.name : String(wid || '')));
        row.appendChild(t);
        kit.appendChild(row);
      });
      card.appendChild(kit);
      const ta = el('div', 'rc-ta');
      const cell = (label, name, desc) => { const d = el('div'); d.appendChild(el('b', '', label + ': ' + name)); d.appendChild(document.createTextNode(desc || '')); ta.appendChild(d); };
      if (r.trait) cell('Trait', r.trait.name, r.trait.desc);
      if (r.ability) cell('Ability', r.ability.name, r.ability.desc);
      card.appendChild(ta);
      card.appendChild(el('div', 'rc-sect', 'Boss form'));
      const bf = el('div', 'rc-boss');
      // WORLDS F.5: a later world's final boss shows his boss form once the player has met him at the end of that road
      const b = bossOf(rid), fw = b && b.final ? (D().WORLDS || []).find((w) => w.final === b.id) : null;
      const metBoss = !fw || fw === D().WORLDS[0] || num((save.runnerStats[rid] || {}).met, 0) > 0 || num((save.worlds[fw.id] || {}).cleared, 0) > 0;
      if (b && metBoss) {
        const cv = el('canvas');
        if (!paintBossFit(cv, rid, 140, 100)) paintBossFallback(cv, rid, 140, 100);
        bf.appendChild(cv);
        const bx = el('div');
        bx.appendChild(el('div', 'mn', bossTitleOf(rid)));
        if (fw) bx.appendChild(el('div', 'mnote', fmtD(STORYT('finalBossOf', 'Final boss of {world}'), { world: fw.name })));
        bf.appendChild(bx);
      } else {
        bf.appendChild(el('div', 'mn', STORYT('neverInThrall', 'Never a rival on this road.')));
      }
      card.appendChild(bf);
      card.appendChild(el('div', 'rc-sect', 'Record'));
      const rs = save.runnerStats[rid] || {};
      const stats = el('div', 'rc-stats');
      const st = (v, k) => { const d = el('div', 'rec'); d.appendChild(el('div', 'v', v)); d.appendChild(el('div', 'k', k)); stats.appendChild(d); };
      st(fmtInt(rs.met || 0), 'Met');
      st(fmtInt(rs.driven || 0), 'Ran as');
      st(fmtInt(rs.betrayals || 0), 'Beat you');
      st(fmtInt(rs.bestDist || 0) + ' m', 'Best');
      st(fmtInt(rs.kills || 0), 'Kills');
      card.appendChild(stats);
      card.appendChild(el('div', 'rc-sect', 'Oath'));
      const oa = el('div', 'rc-oath');
      const lv = oathLevel(rid);
      const OL = D().OATH_LEVELS || [];
      oa.appendChild(el('span', '', lv > 0 && OL[lv - 1] ? 'Oath ' + OL[lv - 1].numeral + ' sworn: ' + OL.slice(0, lv).map((o) => o.name).join(', ') : 'No Oath sworn yet.'));
      const ob = button('Oaths', 'small', () => show('temple', { tab: 'oaths' }));
      oa.appendChild(ob);
      // ECONOMY §7.2: Train next to Oaths
      const tb2 = button(TT().short || 'Train', 'small', () => { const from = sky.cardFrom || 'sky'; closeRunnerCard(); show('train', { runner: rid, from }); });
      tb2.setAttribute('data-action', 'train');
      oa.appendChild(tb2);
      card.appendChild(oa);
      const tl2 = el('div', 'rc-train', trainTotalText(rid));
      tl2.setAttribute('data-total', String(trainSum(rid)));
      card.appendChild(tl2);
    }
    const close = el('div', 'back-row');
    const cb = button('Close', 'primary', () => closeRunnerCard());
    cb.setAttribute('data-action', 'close');
    close.appendChild(cb);
    card.appendChild(close);
    wrap.appendChild(card);
    root.appendChild(wrap);
    sky.card = wrap;
  }

  /* ================================================================== */
  /* In-run HUD (RESTYLE §4.3: full bleed, overlay only)                 */
  /* ================================================================== */
  const hud = { rid: null, bossKey: null, bossT0: null, nextKey: null, chainKey: '', btnKeys: {}, heartsKey: '', heartLock: null, hpLast: -1, ultP: -1, occKey: '' };
  const HEART_PATH_DEF = 'M0.5 0.92 C0.12 0.66 0 0.42 0.1 0.24 C0.2 0.06 0.42 0.04 0.5 0.22 C0.58 0.04 0.8 0.06 0.9 0.24 C1 0.42 0.88 0.66 0.5 0.92 Z';
  const heartPathStr = () => (D().CARTOON && typeof D().CARTOON.heartPath === 'string' && D().CARTOON.heartPath) || HEART_PATH_DEF;
  const HEARTS_MAX = () => Math.max(1, Math.floor(num(D().HEARTS && D().HEARTS.max, 3)));
  const SVGNS = 'http://www.w3.org/2000/svg';
  let heartClipN = 0;
  /** One HUD heart: inline SVG of the shared unit path, with a cel shadow on the right half and a highlight (§4.4). */
  function heartSvg() {
    const s = document.createElementNS(SVGNS, 'svg');
    s.setAttribute('viewBox', '-0.06 -0.02 1.12 1');
    s.setAttribute('class', 'heart full');
    s.setAttribute('aria-hidden', 'true');
    const id = 'hclip' + (heartClipN++);
    const defs = document.createElementNS(SVGNS, 'defs');
    const cp = document.createElementNS(SVGNS, 'clipPath');
    cp.setAttribute('id', id);
    const r = document.createElementNS(SVGNS, 'rect');
    r.setAttribute('x', '0.5'); r.setAttribute('y', '0'); r.setAttribute('width', '0.6'); r.setAttribute('height', '1');
    cp.appendChild(r); defs.appendChild(cp); s.appendChild(defs);
    const b = document.createElementNS(SVGNS, 'path');
    b.setAttribute('class', 'b'); b.setAttribute('d', heartPathStr());
    const sh = document.createElementNS(SVGNS, 'path');
    sh.setAttribute('class', 's'); sh.setAttribute('d', heartPathStr()); sh.setAttribute('clip-path', 'url(#' + id + ')');
    const hl = document.createElementNS(SVGNS, 'ellipse');
    hl.setAttribute('cx', '0.3'); hl.setAttribute('cy', '0.3'); hl.setAttribute('rx', '0.09'); hl.setAttribute('ry', '0.06');
    s.appendChild(b); s.appendChild(sh); s.appendChild(hl);
    return s;
  }
  /* the three buttons: [hud name, css class, label, key hint, data-action] */
  const BTN_DEF = [
    ['attack', 'attack', 'ATTACK', 'J', 'attack'],
    ['special', 'special', 'SPECIAL', 'K', 'special'],
    ['ultimate', 'abil', 'ULTIMATE', 'L', 'ability'],
  ];
  const held = {};          // button name -> true while a pointer or click holds it

  function buildHud() {
    clear(hudEl);
    hudEl.className = 'overlay';
    // top left: pause, AUTO, coins, distance, chain badges
    const tl = el('div', 'hud-tl');
    hud.pause = el('button', 'hud-btn hit');
    hud.pause.type = 'button';
    hud.pause.setAttribute('aria-label', 'Pause');
    hud.pause.setAttribute('data-action', 'pause');
    hud.pause.appendChild(svgIcon('pause'));
    hud.pause.addEventListener('click', () => { click(); pauseFromUi(); });
    tl.appendChild(hud.pause);
    hud.auto = el('button', 'autobtn hit');
    hud.auto.type = 'button';
    hud.auto.setAttribute('aria-label', 'Autopilot');
    hud.auto.setAttribute('aria-pressed', 'false');
    hud.auto.setAttribute('data-action', 'autopilot');
    hud.auto.appendChild(document.createTextNode('AUTO'));
    hud.auto.appendChild(el('small', '', 'T'));
    hud.auto.addEventListener('click', () => { click(); toggleAutopilot(); });
    tl.appendChild(hud.auto);
    hud.coins = el('div', 'hud-coins ink-txt');
    hud.coins.appendChild(coinIcon());
    hud.coinsT = el('span', '', '0');
    hud.coins.appendChild(hud.coinsT);
    tl.appendChild(hud.coins);
    // ECONOMY §1.4: this run's Fate Threads, shown from the first pickup
    hud.fate = el('div', 'hud-fate ink-txt hidden');
    hud.fate.setAttribute('role', 'status');
    hud.fate.setAttribute('aria-label', 'Fate Threads this run: 0');
    hud.fateIc = threadIcon(15);
    hud.fate.appendChild(hud.fateIc);
    hud.fateT = el('span', 'n', '0');
    hud.fate.appendChild(hud.fateT);
    tl.appendChild(hud.fate);
    hud.distM = el('div', 'hud-dist ink-txt', '0 m');
    tl.appendChild(hud.distM);
    hud.badges = el('div', 'badges');
    hud.chainBadge = el('span', 'badge hidden');
    hud.moBadge = el('span', 'badge mo hidden');
    hud.badges.appendChild(hud.chainBadge); hud.badges.appendChild(hud.moBadge);
    tl.appendChild(hud.badges);
    hudEl.appendChild(tl);

    // top centre: RUN n · Biome, the progress bar (runner head, boss portrait), the boss bar, the XP bar
    hud.prog = el('div');
    hud.prog.id = 'hud-prog';
    hud.pl = el('div', 'pl ink-txt', 'STAGE 1');
    hud.prog.appendChild(hud.pl);
    const pb = el('div', 'pbar');
    hud.pFill = el('i');
    hud.head = el('div', 'head');
    hud.headCv = el('canvas');
    hud.head.appendChild(hud.headCv);
    // PLAYTEST3 C2.5: one pip per rival, the final boss's face (red ring) at the end of the road
    hud.pips = el('div', 'pips');
    hud.bosspt = el('div', 'boss');
    hud.bossptCv = el('canvas');
    hud.bosspt.appendChild(hud.bossptCv);
    pb.appendChild(hud.pFill); pb.appendChild(hud.pips); pb.appendChild(hud.bosspt); pb.appendChild(hud.head);
    hud.prog.appendChild(pb);
    hud.bBar = el('div', 'bbar');
    hud.bFill = el('i');
    hud.bBar.appendChild(hud.bFill);
    const brow = el('div', 'brow');
    hud.skulls = el('span', 'skulls');
    hud.skulls.setAttribute('aria-hidden', 'true');
    brow.appendChild(hud.skulls); brow.appendChild(hud.bBar);
    hud.prog.appendChild(brow);
    // DUEL §3.11: the poise (guard) bar under the boss bar, shown only in a duel
    hud.poiseWrap = el('div', 'poise-wrap');
    const crk = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    crk.setAttribute('viewBox', '0 0 14 14'); crk.setAttribute('class', 'crk'); crk.setAttribute('aria-hidden', 'true');
    crk.innerHTML = '<path d="M7 1 5 6l3 1-2 6" fill="none" stroke="#1A1020" stroke-width="4" stroke-linejoin="round"/><path d="M7 1 5 6l3 1-2 6" fill="none" stroke="#FFC83D" stroke-width="1.8" stroke-linejoin="round"/>';
    hud.poiseWrap.appendChild(crk);
    hud.poise = el('div', 'poise');
    hud.poise.setAttribute('aria-label', 'Boss guard');
    hud.poiseFill = el('i');
    hud.poise.appendChild(hud.poiseFill);
    hud.poiseWrap.appendChild(hud.poise);
    hud.poiseWrap.appendChild(el('span', 'brk', 'BREAK'));
    hud.prog.appendChild(hud.poiseWrap);
    hud.xp = el('div', 'xbar');
    hud.xpFill = el('i');
    hud.xp.appendChild(hud.xpFill);
    hud.prog.appendChild(hud.xp);
    hudEl.appendChild(hud.prog);

    // top right: portrait circle with the HP ring and level badge, the hearts under it
    hud.me = el('div');
    hud.me.id = 'hud-me';
    hud.me.appendChild(el('div', 'ring'));
    const face = el('div', 'face');
    hud.meCv = el('canvas');
    face.appendChild(hud.meCv);
    hud.me.appendChild(face);
    hud.lvl = el('div', 'lvl', '1');
    hud.me.appendChild(hud.lvl);
    hudEl.appendChild(hud.me);
    hud.hearts = el('div');
    hud.hearts.id = 'hud-hearts';
    hud.hearts.setAttribute('role', 'img');
    hudEl.appendChild(hud.hearts);
    // PLAYTEST2 I11.4 (placed by PLAYTEST3): the health bar under the hearts. Its icon is a white plus on green: hearts are lives.
    const hb = el('div');
    hb.id = 'hud-hp';
    hb.setAttribute('role', 'progressbar');
    hb.setAttribute('aria-label', UIT().healthLabel || 'Health');
    hb.setAttribute('aria-valuemin', '0');
    const tr = el('div', 'trk');
    hud.hpTrail = el('i', 'trail'); hud.hpFill = el('i', 'fill'); hud.hpShine = el('i', 'shine');
    tr.appendChild(hud.hpTrail); tr.appendChild(hud.hpFill); tr.appendChild(hud.hpShine);
    hb.appendChild(tr);
    hud.hpT = el('span', 'n', '');
    hb.appendChild(hud.hpT);
    const pi = document.createElementNS(SVGNS, 'svg');
    pi.setAttribute('viewBox', '0 0 22 22'); pi.setAttribute('class', 'plus'); pi.setAttribute('aria-hidden', 'true');
    pi.innerHTML = '<circle cx="11" cy="11" r="9.5" fill="#2FA84F" stroke="#1A1020" stroke-width="2.6"/><path d="M11 5.8v10.4M5.8 11h10.4" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>';
    hb.appendChild(pi);
    hud.hpBar = hb;
    hudEl.appendChild(hb);
    renderHearts(HEARTS_MAX(), HEARTS_MAX());

    // bottom right: ATTACK, SPECIAL, ULTIMATE
    hud.btns = el('div');
    hud.btns.id = 'hud-btns';
    hud.btn = {};
    BTN_DEF.forEach(([name, cls, label, key, action]) => {
      const b = el('button', 'abtn ' + cls + ' hit');
      b.type = 'button';
      b.setAttribute('data-action', action);
      b.setAttribute('aria-label', capWord(label.toLowerCase()));
      const cv = el('canvas');
      b.appendChild(cv);
      b.appendChild(el('span', 'lb ink-txt', label));
      const cdn = el('span', 'cdn ink-txt', '');
      b.appendChild(cdn);
      b.appendChild(el('span', 'kh', name === 'ultimate' ? 'L / Space' : key));
      let rdy = null;
      if (name === 'ultimate') { rdy = el('span', 'rdy ink-txt', 'READY!'); b.appendChild(rdy); }
      wireButton(b, name);
      hud.btns.appendChild(b);
      hud.btn[name] = { node: b, cv, cdn, id: null, cd: -1, denyAt: 0 };
    });
    hudEl.appendChild(hud.btns);
    buildPrologue();

    // the heart-shatter overlay (§4.5): created here, display:none whenever nothing plays
    if (!hfx.cv) {
      hfx.cv = el('canvas');
      hfx.cv.id = 'heartfx';
      hfx.cv.setAttribute('aria-hidden', 'true');
      appEl.appendChild(hfx.cv);
    }
  }

  /* ---------------------------------------------------------------- the buttons */
  function wireButton(b, name) {
    // iOS: no callout, magnifier or selection on a long-held ATTACK
    b.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    b.addEventListener('contextmenu', (e) => e.preventDefault());
    b.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button > 0) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId); } catch (x) { /* capture is optional */ }
      if (name === 'attack') { aimG.id = e.pointerId; aimG.x0 = e.clientX; aimG.y0 = e.clientY; aimG.on = false; }
      buttonPress(name);
    });
    // PLAYTEST1 §6.1: hold ATTACK and drag to aim (a tap, or a hold inside the dead zone, keeps the auto-aim)
    if (name === 'attack') {
      b.addEventListener('pointermove', (e) => {
        if (aimG.id !== e.pointerId || !held.attack) return;
        const dx = e.clientX - aimG.x0, dy = e.clientY - aimG.y0;
        if (!aimG.on && Math.hypot(dx, dy) < AIM_DEAD()) return;
        if (!aimG.on) { aimG.on = true; b.classList.add('aiming'); aimUsed(); }
        gameCall('aimMove', dx, dy);
      });
    }
    const up = (e) => {
      if (name === 'attack' && (!e || e.pointerId === undefined || aimG.id === e.pointerId || aimG.id === null)) aimStop();
      buttonRelease(name);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('lostpointercapture', up);
    // keyboard activation (Enter / Space on a focused button) arrives as a click with detail 0: a tap
    b.addEventListener('click', (e) => {
      if (e.detail !== 0) return;
      buttonPress(name);
      setTimeout(() => buttonRelease(name), 80);
    });
  }
  /* ---------------------------------------------------------------- PLAYTEST1 §6: the aim gesture and its one-time tip */
  const aimG = { id: null, x0: 0, y0: 0, on: false };
  const AIM_DEAD = () => Math.max(4, num(D().CONTROLS && D().CONTROLS.aim && D().CONTROLS.aim.deadPx, 14));
  function aimStop() {
    const was = aimG.on;
    aimG.on = false; aimG.id = null;
    const B = hud.btn && hud.btn.attack;
    if (B) B.node.classList.remove('aiming');
    if (was) gameCall('aimEnd');
  }
  /** The player aimed: the tip is done for good. */
  function aimUsed() {
    aimTip.hide();
    if (!save || run.prologue) return;
    if (!isObj(save.tips)) save.tips = {};
    if (save.tips.aim !== true) { save.tips.aim = true; commit(false); }
  }
  const aimTip = {
    node: null, timer: 0, shownRun: null, lastCheck: 0,
    hide() { clearTimeout(this.timer); if (this.node && this.node.parentNode) this.node.parentNode.removeChild(this.node); this.node = null; },
    /** Polled by hudTick: 20 s into a run, at least 5 foes on screen, never aimed, shown at most twice in all (once a run). */
    check(h) {
      if (!save || this.node || !run.active || run.prologue || curScreen !== 'run' || !h || h.paused) return;
      const tips = isObj(save.tips) ? save.tips : {};
      if (tips.aim === true || num(tips.aimShows, 0) >= 2 || this.shownRun === run.id) return;
      if (num(h.timeSec, 0) < 20) return;
      const t = now();
      if (t - this.lastCheck < 1000) return;
      this.lastCheck = t;
      let n = 0;
      try { const st = G.Game && typeof G.Game.getState === 'function' ? G.Game.getState() : null; n = st ? num(st.enemies, 0) : 0; } catch (e) { n = 0; }
      if (n < 5) return;
      this.show();
    },
    show() {
      const B = hud.btn && hud.btn.attack;
      if (!B || !fxEl) return;
      const r = B.node.getBoundingClientRect();
      if (!(r.width > 0)) return;
      this.shownRun = run.id || 'run';
      save.tips = isObj(save.tips) ? save.tips : {};
      save.tips.aimShows = num(save.tips.aimShows, 0) + 1;
      if (save.tips.aimShows >= 2) save.tips.aim = true;
      commit(false);
      const n = el('div', 'aim-tip');
      n.setAttribute('role', 'status');
      n.setAttribute('data-tip', 'aim');
      n.appendChild(el('span', '', UIT().aimTip || 'Hold ATTACK and drag to aim.'));
      fxEl.appendChild(n);
      const W = appBox().w;
      // fixer (verify6): never over the ULTIMATE button or its READY! label: the tip sits left of the button column,
      // above SPECIAL, with its tail at the right end (toward ATTACK); taps pass through it (pointer-events: none)
      const U = hud.btn.ultimate && hud.btn.ultimate.node, Sp = hud.btn.special && hud.btn.special.node;
      const ur = U ? U.getBoundingClientRect() : null, sr = Sp ? Sp.getBoundingClientRect() : null;
      let colL = Math.min(r.left, ur && ur.width > 0 ? ur.left : r.left);
      if (U) { const rd = U.querySelector('.rdy'); const q = rd ? rd.getBoundingClientRect() : null; if (q && q.width > 0) colL = Math.min(colL, q.left); }
      const maxW = Math.max(150, colL - 18);
      if (n.offsetWidth > maxW) n.style.maxWidth = Math.round(maxW) + 'px';
      const bw = n.offsetWidth || 220, bh = n.offsetHeight || 48;
      const left = clamp(colL - 12 - bw, 10, Math.max(10, W - bw - 10));
      const baseTop = sr && sr.width > 0 ? Math.min(sr.top, r.top) : r.top;
      n.style.left = Math.round(left) + 'px';
      n.style.top = Math.round(Math.max(10, baseTop - bh - 18)) + 'px';
      n.style.setProperty('--ax', Math.round(bw - 22) + 'px');
      this.node = n;
      this.timer = setTimeout(() => this.hide(), 4000);
    },
  };

  /** A canvas for measuring text. */
  const fitCv = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  function hudButtons(h) { return (h && isObj(h.buttons)) ? h.buttons : null; }
  /** True when the HUD says this button cannot fire now (so the press gets the deny shake at once). */
  function notReady(name) {
    const h = run.lastHud;
    const bs = hudButtons(h);
    if (name === 'ultimate') {
      const u = (bs && bs.ultimate) || (h && h.ability);
      if (!u) return false;
      return !(u.ready || u.active || num(u.charge, 0) >= 1);
    }
    if (name === 'special' && bs && bs.special) {
      const buf = num(D().CONTROLS && D().CONTROLS.actions && D().CONTROLS.actions.bufferSec, 0.15);
      return !bs.special.ready && num(bs.special.cdSec, 0) > buf;
    }
    return false;
  }
  function denyButton(name) {
    const key = name === 'ability' ? 'ultimate' : name;
    const B = hud.btn && hud.btn[key];
    if (!B) return;
    const t = now();
    if (t - B.denyAt < 350) return;
    B.denyAt = t;
    B.node.classList.remove('deny');
    void B.node.offsetWidth;            // restart the animation
    B.node.classList.add('deny');
    setTimeout(() => B.node.classList.remove('deny'), 260);
    sfx('ui_deny');
  }
  function buttonPress(name) {
    if (!run.active || curScreen !== 'run' || hfx.playing) return;
    if (held[name]) return;
    const lk = run.prologue && run.lastHud && run.lastHud.prologue && run.lastHud.prologue.locks;
    if (lk && lk[name === 'ultimate' ? 'ability' : name]) { pollHud(); const l2 = ((run.lastHud || {}).prologue || {}).locks; if (l2 && l2[name === 'ultimate' ? 'ability' : name]) return; }   // not taught yet: a press does nothing
    held[name] = true;
    const B = hud.btn[name];
    if (B) B.node.classList.add('down');
    if (notReady(name)) denyButton(name);
    if (G.Game && typeof G.Game.buttonDown === 'function') gameCall('buttonDown', name);
    else if (name === 'ultimate') gameCall('useAbility');
  }
  function buttonRelease(name) {
    if (!held[name]) return;
    held[name] = false;
    const B = hud.btn && hud.btn[name];
    if (B) B.node.classList.remove('down');
    if (G.Game && typeof G.Game.buttonUp === 'function') gameCall('buttonUp', name);
  }
  function releaseAllButtons() { aimStop(); BTN_DEF.forEach(([name]) => buttonRelease(name)); }

  function setText(node, v) { v = String(v); if (node._v !== v) { node._v = v; node.textContent = v; } }
  function setW(node, f) { const v = (clamp(num(f, 0), 0, 1) * 100).toFixed(1) + '%'; if (node._w !== v) { node._w = v; node.style.width = v; } }
  function setVar(node, k, v) { if (!node._vars) node._vars = {}; if (node._vars[k] !== v) { node._vars[k] = v; node.style.setProperty(k, v); } }

  function resetHud() {
    hud.rid = null; hud.bossKey = null; hud.bossT0 = null; hud.nextKey = null; hud.chainKey = ''; hud.btnKeys = {}; hud.heartsKey = ''; hud.heartLock = null; hud.hpLast = -1; hud.hpMax = -1; hud.ultP = -1; hud.roadKey = '';
    clearTimeout(hud.shatT); shatterAllStop();
    hudEl.classList.remove('cine');
    hidePrologue();
    hud.fateN = -1;
    if (hud.fate) { hud.fate.querySelectorAll('.fate-float').forEach((n) => n.remove()); renderFate({ fate: 0 }); }
    hga.queue = [];
    gainFinish();
    heartFinish(false);
    releaseAllButtons();
    hudEl.classList.remove('boss-on', 'duel-on');
    hud.poiseLast = -1; hud.poiseBroken = false;
    hudEl.querySelectorAll('.hud-banner, .skip-pill, .speech, .ult-cut').forEach((n) => n.remove());
    renderHearts(HEARTS_MAX(), HEARTS_MAX());
  }

  /** The rival waiting at the end of this stage, or null while the order is unknown. */
  function nextBossId(h) {
    const p = h && Array.isArray(h.plan) ? h.plan.find((x) => x && x.state === 'now' && x.bossId) : null;
    return (h && typeof h.plannedBoss === 'string' && h.plannedBoss) || (p && p.bossId) || null;
  }
  const bossRunner = (id) => (bossOf(id) && bossOf(id).runner) || id;
  /** PLAYTEST3 C2.5: the road through the world: a pip per rival (ahead, now, beaten, lost), the final boss's face at the end. */
  function renderRoad(h) {
    const n = clamp(Math.floor(num(h.stages, 5)), 1, 12), leg = clamp(Math.floor(num(h.leg, 1)), 1, n);
    const plan = Array.isArray(h.plan) ? h.plan : [];
    const last = plan[n - 1] || null, fin = (typeof h.finalBoss === 'string' && h.finalBoss) || (last && last.bossId) || null;
    const st = (i) => (plan[i] && plan[i].state) || (i < leg - 1 ? 'beaten' : i === leg - 1 ? 'now' : 'ahead');
    const next = nextBossId(h);
    let key = n + '|' + fin + '|' + next + '|';
    for (let i = 0; i < n; i++) key += st(i).charAt(0);
    if (hud.roadKey !== key) {
      hud.roadKey = key;
      clear(hud.pips);
      for (let i = 0; i < n - 1; i++) {
        const s = st(i), p = el('i', 'pip ' + s);
        p.style.left = ((i + 1) / n * 100).toFixed(2) + '%';
        if (s === 'now') { const c = el('canvas'); paintPortrait(c, next ? bossRunner(next) : '?', 20, 20); p.appendChild(c); p.title = STORYT('nextRival', 'Next rival') + (next ? ': ' + runnerName(bossRunner(next)) : ''); }
        else if (s === 'beaten' || s === 'lost') {
          const v = document.createElementNS(SVGNS, 'svg');
          v.setAttribute('viewBox', '0 0 10 10');
          v.innerHTML = '<path d="' + (s === 'beaten' ? 'M2.4 5.2 4.3 7.1 7.7 3' : 'M3 3 7 7M7 3 3 7') + '" fill="none" stroke="' + (s === 'beaten' ? '#1A1020' : '#FFFFFF') + '" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>';
          p.appendChild(v);
        }
        hud.pips.appendChild(p);
      }
      paintPortrait(hud.bossptCv, fin ? bossRunner(fin) : '?', 28, 28, { final: true });
      hud.bosspt.className = 'boss ' + st(n - 1);
      hud.bosspt.title = fin ? bossTitleOf(fin) : '';
    }
    const f = (leg - 1 + (h.boss ? 1 : clamp(num(h.legProgress, 0), 0, 1))) / n;
    setW(hud.pFill, f);
    const hl = (f * 100).toFixed(1) + '%';
    if (hud.head._l !== hl) { hud.head._l = hl; hud.head.style.left = 'min(' + hl + ', calc(100% - 24px))'; }
  }
  /** One line of the road card: the longest label that fits between max and min px, else the next one at max down to min. */
  function fitRoad(node, cands) {
    const w = node.clientWidth, key = w + '|' + cands.join('|');
    if (node._fitKey === key || !fitCv) return;
    const big = appEl.classList.contains('landscape') ? 15 : 14, min = 11;
    let text = cands[cands.length - 1], size = min;
    const c = fitCv.getContext('2d');
    c.font = "100px 'Lilita One', 'Arial Black', sans-serif";
    for (const t of cands) {
      const s = Math.floor(Math.min(big, (w - 9) / (c.measureText(t).width / 100 + 0.04 * t.length)) * 2) / 2;
      if (s >= min || !(w > 0)) { text = t; size = Math.min(big, Math.max(min, s || big)); break; }
    }
    node._fitKey = w > 0 ? key : '';
    node.style.fontSize = size + 'px';
    setText(node, text);
  }
  const SKULL = '<svg viewBox="0 0 10 11"><path d="M5 .8C2.5.8.9 2.5.9 4.7c0 1.4.6 2.3 1.5 2.9v2h5.2v-2c.9-.6 1.5-1.5 1.5-2.9C9.1 2.5 7.5 .8 5 .8Z" fill="#FFF4DC" stroke="#1A1020" stroke-width="1.3" stroke-linejoin="round"/><circle cx="3.4" cy="4.9" r="1.1" fill="#1A1020"/><circle cx="6.6" cy="4.9" r="1.1" fill="#1A1020"/></svg>';
  function renderSkulls(n) {
    if (hud.skullN === n) return;
    hud.skullN = n;
    hud.skulls.innerHTML = '';
    for (let i = 0; i < n; i++) { const s = el('i'); s.innerHTML = SKULL; hud.skulls.appendChild(s); }
  }
  /** The health bar: fill, number, colour by the data's bands, a flash and a pale trailing strip on a hit, a shine on a heal. */
  function renderHp(hp, mx) {
    const f = clamp(hp / mx, 0, 1), B = hud.hpBar, H = D().HEALTH || {};
    const low = num(H.lowFrac, 0.3), warnF = num(H.warnFrac, 0.5), rm = reducedMotion();
    const txt = Math.ceil(hp) + ' / ' + Math.ceil(mx);
    if (hud.hpT._v !== txt) { setText(hud.hpT, txt); B.setAttribute('aria-valuenow', String(Math.ceil(hp))); B.setAttribute('aria-valuemax', String(Math.ceil(mx))); B.setAttribute('aria-valuetext', txt.replace('/', 'of')); }
    const t = 'scaleX(' + f.toFixed(3) + ')';
    if (hud.hpFill._t !== t) { hud.hpFill._t = t; hud.hpFill.style.transform = t; hud.hpTrail.style.transform = t; }
    const band = f < low ? 'low' : f <= warnF ? 'mid' : 'ok';
    if (hud.hpBand !== band) { hud.hpBand = band; B.classList.toggle('low', band === 'low'); B.classList.toggle('mid', band === 'mid'); hud.me.classList.toggle('low', band === 'low'); }
    const was = hud.hpLast, sameMax = hud.hpMax === mx;
    hud.hpLast = hp; hud.hpMax = mx;
    if (was < 0 || !sameMax) return;
    if (hp < was - 0.5) {
      B.classList.remove('hit', 'heal');
      if (!rm) { void B.offsetWidth; B.classList.add('hit'); hud.me.classList.remove('hurt'); void hud.me.offsetWidth; hud.me.classList.add('hurt'); }
    } else if (hp > was + Math.max(2, mx * 0.03)) {
      B.classList.remove('hit', 'heal');
      if (!rm) { void B.offsetWidth; B.classList.add('heal'); }
    }
  }
  /** Enrage starts 75 s into the fight (DESIGN §7.1). Core may say so itself (b.enraged / b.fightSec). */
  function isEnraged(b, h) {
    if (typeof b.enraged === 'boolean') return b.enraged;
    const at = num(D().BOSS_RULES && D().BOSS_RULES.enrageAt, 75);
    if (typeof b.fightSec === 'number') return b.fightSec >= at;
    if (typeof b.fightTime === 'number') return b.fightTime >= at;
    if (hud.bossT0 === null) return false;
    return num(h && h.timeSec, 0) - hud.bossT0 >= at;
  }
  function bossNames(rid, b) {
    const bd = bossOf(rid);
    const name = String((bd && bd.name) || (b && b.name) || runnerName(rid)).toUpperCase();
    let mount = bd && bd.mountName;
    if (!mount && b && b.mount) { const m = (D().MOUNTS || {})[b.mount]; mount = m ? m.name : b.mount; }
    return { name, mount: String(mount || '').toUpperCase() };
  }
  function buildTicks(rid) {
    hud.bBar.querySelectorAll('u').forEach((u) => u.remove());
    const bd = bossOf(rid);
    const ticks = bd && Array.isArray(bd.phaseTicks) ? bd.phaseTicks : [];
    ticks.forEach((f) => { const u = el('u'); u.style.left = (clamp(num(f, 0), 0, 1) * 100).toFixed(1) + '%'; hud.bBar.appendChild(u); });
  }
  /** The hearts under the portrait: `full` of `max` are full (the rest `.empty`). */
  function renderHearts(full, max) {
    if (!hud.hearts) return;
    const key = full + '/' + max;
    if (hud.heartsKey === key) return;
    hud.heartsKey = key;
    while (hud.hearts.childNodes.length > max) hud.hearts.removeChild(hud.hearts.lastChild);
    while (hud.hearts.childNodes.length < max) hud.hearts.appendChild(heartSvg());
    Array.prototype.forEach.call(hud.hearts.childNodes, (n, i) => {
      n.classList.toggle('full', i < full);
      n.classList.toggle('empty', i >= full);
    });
    hud.hearts.setAttribute('aria-label', full + ' of ' + max + ' hearts');
  }
  function heartsOf(h) {
    const max = Math.max(1, Math.floor(num(h && h.heartsMax, HEARTS_MAX())));
    const full = hud.heartLock !== null ? hud.heartLock : clamp(Math.floor(num(h && h.hearts, max)), 0, max);
    return { full, max };
  }
  function iconKind(name) { return name === 'ultimate' ? 'ability' : 'weapon'; }
  function renderButtons(h, rid) {
    const bs = hudButtons(h) || {};
    const rr = runnerOf(rid) || {};
    const map = rr.buttons || {};
    const ids = {
      attack: (bs.attack && bs.attack.id) || map.attack || (rr.slots && rr.slots.A),
      special: (bs.special && bs.special.id) || map.special || (rr.slots && rr.slots.B),
      ultimate: (bs.ultimate && bs.ultimate.id) || (h.ability && h.ability.id) || (rr.ability && rr.ability.id),
    };
    BTN_DEF.forEach(([name, , label]) => {
      const B = hud.btn[name];
      const id = ids[name];
      if (id && B.id !== id) {
        B.id = id;
        paintIcon(B.cv, iconKind(name), id, 64);
        const nm = name === 'ultimate' ? (rr.ability && rr.ability.name) : (weaponOf(id) && weaponOf(id).name);
        B.name = nm || capWord(String(id).replace(/_/g, ' '));
      }
    });
    // ECONOMY §7.3: the training chevrons under each button
    BTN_DEF.forEach(([name]) => {
      const B = hud.btn[name];
      const tc = trainClass(bs[name] && bs[name].trainLv);
      if (B.trainCls !== tc) {
        if (B.trainCls) B.node.classList.remove(B.trainCls);
        if (tc) B.node.classList.add(tc);
        B.trainCls = tc;
        let ch = B.node.querySelector('.tch');
        if (tc && !ch) { ch = el('span', 'tch'); ch.setAttribute('aria-hidden', 'true'); B.node.appendChild(ch); }
        if (ch) {
          clear(ch);
          if (tc === 'train-max') ch.textContent = '\u2605';
          else for (let i = 0; tc && i < Number(tc.slice(-1)); i++) ch.appendChild(el('i'));
        }
      }
    });
    // ATTACK: cooldown sweep while it reloads
    const a = bs.attack || {};
    setVar(hud.btn.attack.node, '--cd', clamp(num(a.cd01, 0), 0, 1).toFixed(3));
    // a held J key shows as a pressed ATTACK button too
    const down = !!held.attack || !!a.held;
    if (hud.btn.attack.node.classList.contains('down') !== down) hud.btn.attack.node.classList.toggle('down', down);
    // DUEL §3.5: the gold rim while a clash window is open
    const cue = !!(h.duel && h.duel.clashCue);
    if (hud.btn.attack.node.classList.contains('clash-cue') !== cue) hud.btn.attack.node.classList.toggle('clash-cue', cue);
    // SPECIAL: cooldown sweep and the seconds left
    const s = bs.special || {};
    const scd = clamp(num(s.cd01, 0), 0, 1);
    setVar(hud.btn.special.node, '--cd', scd.toFixed(3));
    const sec = num(s.cdSec, 0);
    const cooling = !s.ready && sec > 0.05 && bs.special !== undefined;
    if (hud.btn.special.node.classList.contains('cooling') !== cooling) hud.btn.special.node.classList.toggle('cooling', cooling);
    setText(hud.btn.special.cdn, cooling ? String(Math.ceil(sec)) : '');
    // ULTIMATE: the charge ring, READY! and the active glow (it mirrors the ability)
    const u = bs.ultimate || h.ability || {};
    const p = clamp(num(u.charge, 0), 0, 1);
    if (Math.abs(hud.ultP - p) > 0.002) { hud.ultP = p; hud.btn.ultimate.node.style.setProperty('--p', p.toFixed(3)); }
    // core's buttons.ultimate.ready is false while a modal (a heart shatter, cards), a Turning or a death is on, so
    // READY! never shows when the button cannot fire; the charge alone decides only without that field
    const ready = (bs.ultimate && typeof bs.ultimate.ready === 'boolean' ? bs.ultimate.ready : p >= 1 && !h.paused) && !u.active;
    const un = hud.btn.ultimate.node;
    if (un.classList.contains('ready') !== ready) un.classList.toggle('ready', ready);
    // charged but held back (a heart shatter, a death, a card): the gold ring and glow go grey until it can fire
    const heldBack = !ready && !u.active && (p >= 1 || hfx.playing || !!h.dead || !!h.runnerDead);
    if (un.classList.contains('held') !== heldBack) un.classList.toggle('held', heldBack);
    if (un.classList.contains('active') !== !!u.active) un.classList.toggle('active', !!u.active);
    const al = (hud.btn.ultimate.name || 'Ultimate') + (u.active ? ', active' : ready ? ', ready' : ', charging ' + Math.round(p * 100) + '%');
    if (un._al !== al) { un._al = al; un.setAttribute('aria-label', 'Ultimate: ' + al); }
    ['attack', 'special'].forEach((n) => {
      const B = hud.btn[n];
      const l = (n === 'attack' ? 'Attack: ' : 'Special: ') + (B.name || '') + (n === 'special' && cooling ? ', ' + Math.ceil(sec) + ' s' : '');
      if (B.node._al !== l) { B.node._al = l; B.node.setAttribute('aria-label', l); }
    });
  }

  /** The poise bar (a transform update at the HUD poll; no layout): width = poise, striped BREAK while broken. */
  function renderPoise(b) {
    if (!hud.poise) return;
    const on = !!(b && b.duel);
    if (hudEl.classList.contains('duel-on') !== on) hudEl.classList.toggle('duel-on', on);
    if (!on) { hud.poiseLast = -1; hud.poiseBroken = false; return; }
    const f = clamp(num(b.poise01, 0), 0, 1);
    const broken = !!b.broken;
    if (Math.abs(f - num(hud.poiseLast, -1)) > 0.002) { hud.poiseFill.style.transform = 'scaleX(' + f.toFixed(3) + ')'; hud.poiseLast = f; }
    hud.poise.setAttribute('data-poise', f.toFixed(3));
    if (broken !== !!hud.poiseBroken) {
      hud.poiseBroken = broken;
      hud.poise.classList.toggle('broken', broken);
      if (broken && !reducedMotion()) { hud.poise.classList.add('flash'); setTimeout(() => { if (hud.poise) hud.poise.classList.remove('flash'); }, 140); }
    }
    hud.poise.classList.toggle('opening', !!b.opening);
  }
  function renderHud(h) {
    if (!h) return;
    if (run.pauseSoon && !h.death && !h.victory && !(h.prologue && h.prologue.scene) && curScreen === 'run' && !hfx.playing) { run.pauseSoon = false; pauseFromUi(); }
    const rid = h.runner && h.runner.id;
    if (rid && hud.rid !== rid) {
      // a run core started with another start runner than the UI's config (the debug startRun(id) path): the chain
      // follows core at the very start of leg 1, never later (a Turning changes the runner only after a boss)
      if (run.active && run.turnings === 0 && run.chain.length === 1 && run.chain[0] !== rid && Math.floor(num(h.leg, 1)) === 1 && !h.boss && num(h.distance, 0) < 200) {
        run.chain[0] = rid;
        if (run.segs[0]) run.segs[0].id = rid;
      }
      hud.rid = rid;
      const px = 68;
      paintPortrait(hud.meCv, rid, px, px);
      paintPortrait(hud.headCv, rid, 24, 24);
      hud.me.title = (h.runner && h.runner.name) || runnerName(rid);
    }
    const hp = Math.max(0, num(h.hp, 0)), mx = Math.max(1, num(h.maxHp, 1));
    renderHp(hp, mx);
    // the scenes (a death, a takeover, the victory) play without the buttons
    const cine = !!(h.death || h.victory || h.turning || h.inHandoff || (h.prologue && h.prologue.scene));
    if (hudEl.classList.contains('cine') !== cine) hudEl.classList.toggle('cine', cine);
    if (h.jump && h.jump.on && save && !run.prologue && !(save.tips && save.tips.jump)) { save.tips = isObj(save.tips) ? save.tips : {}; save.tips.jump = true; commit(false); }
    const al = ((h.runner && h.runner.name) || runnerName(rid)) + ', ' + Math.ceil(hp) + ' of ' + Math.ceil(mx) + ' HP';
    if (hud.me._al !== al) { hud.me._al = al; hud.me.setAttribute('aria-label', al); }
    setText(hud.lvl, String(Math.max(1, Math.floor(num(h.level, 1)))));
    const hs = heartsOf(h);
    renderHearts(hs.full, hs.max);
    setText(hud.distM, fmtInt(h.distance) + ' m');
    setText(hud.coinsT, fmtInt(h.coins));
    renderFate(h);
    setW(hud.xpFill, num(h.xpNext, 0) > 0 ? num(h.xp, 0) / num(h.xpNext, 1) : 0);
    const leg = Math.max(1, Math.floor(num(h.leg, 1)));
    const stageL = fmtD(UIT().stageN || 'STAGE {n}', { n: leg });
    const b = h.boss;
    let labels = [];
    renderRoad(h);
    if (b) {
      const brid = b.runnerId || b.id;
      const fin = !!b.final;
      if (!hudEl.classList.contains('boss-on')) hudEl.classList.add('boss-on');
      if (hud.prog.classList.contains('final') !== fin) hud.prog.classList.toggle('final', fin);
      if (hud.bossKey !== brid) {
        hud.bossKey = brid;
        hud.bossT0 = num(h.timeSec, 0);
        buildTicks(brid);
        hud.bossLabel = bossNames(brid, b);
      }
      const NAME = (hud.bossLabel || bossNames(brid, b)).name;
      const n = Math.max(1, Math.floor(num(b.escal && b.escal.n, leg)));
      const dot = (s) => s.replace(' - ', ' \u00b7 ');      // the outlined face turns a short dash into an equals sign
      labels = fin ? [dot(fmtD(UIT().finalFight || 'FINAL BOSS - {NAME}', { NAME })), 'FINAL BOSS']
        : [dot(fmtD(UIT().bossFight || 'BOSS {n} - {NAME}', { n, NAME })), fmtD(UIT().bossN || 'BOSS {n}', { n })];
      renderSkulls(fin ? 0 : Math.min(n, 5));
      setW(hud.bFill, num(b.hp, 0) / Math.max(1, num(b.maxHp, 1)));
      const enr = isEnraged(b, h);
      if (hud.bBar.classList.contains('enraged') !== enr) hud.bBar.classList.toggle('enraged', enr);
      renderPoise(b);
    } else {
      if (hudEl.classList.contains('boss-on')) hudEl.classList.remove('boss-on');
      if (hud.prog.classList.contains('final')) hud.prog.classList.remove('final');
      renderPoise(null);
      hud.bossKey = null;
      hud.bossT0 = null;
      const line = (biome) => fmtD(UIT().stageLine || 'STAGE {n} \u00b7 {biome}', { n: leg, biome });
      labels = h.biomeName ? [line(h.biomeName), line(String(h.biomeName).replace(/^The /, '')), line(String(h.biomeId || h.biomeName).split('_').map(capWord).join(' ')), stageL] : [stageL];
    }
    fitRoad(hud.pl, labels);
    // the full label stays readable (tooltip, screen readers) when a narrow phone shows the short one
    if (hud.pl._full !== labels[0]) { hud.pl._full = labels[0]; hud.pl.title = labels[0]; hud.pl.setAttribute('aria-label', labels[0]); }
    renderButtons(h, rid);
    const ap = !!h.autopilot;
    if (hud.auto.classList.contains('on') !== ap) { hud.auto.classList.toggle('on', ap); hud.auto.setAttribute('aria-pressed', String(ap)); }
    const turn = num(h.turnings, run.turnings);
    if (run.active) run.turnings = turn;
    [hud.chainBadge, hud.moBadge].forEach((n) => n.classList.toggle('hidden', turn <= 0));
    if (turn > 0) {
      let cb = 1 + 0.1 * turn, mo = Math.min(0.5, 0.05 * turn);
      try { if (D().chainBounty) cb = D().chainBounty(turn); if (D().momentum) mo = D().momentum(turn); } catch (e) { /* fallback */ }
      setText(hud.chainBadge, 'Chain ' + fmtMult(cb));
      setText(hud.moBadge, 'Momentum +' + Math.round(mo * 100) + '%');
    }
    renderPrologue(run.prologue ? h.prologue : null);
  }

  /* ---------------------------------------------------------------- ECONOMY §1.4 / §7.3: threads and training */
  /** The spindle icon (G.ART 'ui'/'thread'); a CSS spindle when the art module cannot draw it. */
  function threadIcon(size) {
    let ok = false;
    const c = makeCanvas(size, size, 'thr-i');
    try {
      if (G.ART && typeof G.ART.drawIcon === 'function') { paintIcon(c, 'ui', 'thread', size, dpr3()); ok = true; }
    } catch (e) { ok = false; }
    if (ok) return c;
    const f = el('span', 'thr-i css');
    f.style.width = f.style.height = size + 'px';
    return f;
  }
  function renderFate(h) {
    if (!hud.fate) return;
    const n = Math.max(0, Math.floor(num(h && h.fate, 0)));
    const hide = n <= 0;
    if (hud.fate.classList.contains('hidden') !== hide) hud.fate.classList.toggle('hidden', hide);
    if (hud.fateN !== n) {
      hud.fateN = n;
      setText(hud.fateT, fmtInt(n));
      hud.fate.setAttribute('aria-label', 'Fate Threads this run: ' + fmtInt(n));
    }
  }
  /** On core's fate_pickup: the row pulses (bigger, with a gold glow, for a boss skein) and a "+n" rises from the number. */
  function fatePickup(evt) {
    if (!hud.fate) return;
    const total = Math.max(0, Math.floor(num(evt.total, num(hud.fateN, 0) + num(evt.n, 1))));
    renderFate({ fate: total });
    if (evt.flushed) return;
    const boss = !!evt.boss;
    const rm = reducedMotion();
    if (!rm) {
      hud.fate.classList.remove('pulse', 'pulse-boss');
      void hud.fate.offsetWidth;
      hud.fate.classList.add(boss ? 'pulse-boss' : 'pulse');
      clearTimeout(hud.fatePulseT);
      hud.fatePulseT = setTimeout(() => { if (hud.fate) hud.fate.classList.remove('pulse', 'pulse-boss'); }, boss ? 380 : 240);
    }
    const f = el('span', 'fate-float' + (rm ? ' rm' : '') + (boss ? ' boss' : ''), '+' + fmtInt(Math.max(1, Math.floor(num(evt.n, 1)))));
    f.setAttribute('aria-hidden', 'true');
    hud.fate.appendChild(f);
    setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 650);
  }
  /** The live runner's training sum, 0..30 (save first; the HUD's train field during a run). */
  function trainSum(rid) {
    const l = trainLevelsOf(rid);
    return l.atk + l.spc + l.ult;
  }
  function trainLevelsOf(rid) {
    const e = save && save.runnerUpgrades ? save.runnerUpgrades[rid] : null;
    try { if (typeof D().trainLevels === 'function') return D().trainLevels(e); } catch (x) { /* fallback */ }
    const c = (v) => clamp(Math.floor(num(v, 0)), 0, 10);
    return { atk: c(e && e.atk), spc: c(e && e.spc), ult: c(e && e.ult) };
  }
  const TRAIN_MAX = () => num(D().HERO_TRAINING && D().HERO_TRAINING.maxLevel, 10);
  const TT = () => (D().HERO_TRAINING && D().HERO_TRAINING.text) || {};
  /** "Training n / 30" for a runner. */
  function trainTotalText(rid) { return fmtD(TT().total || 'Training {n} / {max}', { n: trainSum(rid), max: 3 * TRAIN_MAX() }); }
  /** The small gold chevrons on a HUD button: 1–3 one, 4–6 two, 7–9 three, 10 a star (CSS classes train-1..3, train-max). */
  function trainClass(lv) {
    lv = Math.floor(num(lv, 0));
    if (lv <= 0) return '';
    if (lv >= TRAIN_MAX()) return 'train-max';
    return 'train-' + (lv <= 3 ? 1 : lv <= 6 ? 2 : 3);
  }
  function dropBanners() { hudEl.querySelectorAll('.hud-banner, .ctl-hint').forEach((n) => n.remove()); }
  function hudBanner(text, cls, ms) {
    if (!hudEl || !text) return;
    hudEl.querySelectorAll('.hud-banner').forEach((n) => n.remove());
    const b = el('div', 'hud-banner' + (cls ? ' ' + cls : '') + (hud.ultSeqOn ? ' under-ult' : ''), text);
    b.setAttribute('role', 'status');
    hudEl.appendChild(b);
    setTimeout(() => { if (b.parentNode) b.parentNode.removeChild(b); }, ms || 2500);
  }
  /** ULTIMATE: a 0.6 s portrait cut-in sliding in from the right at 0.22 H (RESTYLE §6.5). */
  function ultCutIn(rid) {
    if (!hudEl) return;
    hudEl.querySelectorAll('.ult-cut').forEach((n) => n.remove());
    rid = rid || hud.rid;
    const c = el('div', 'ult-cut');
    c.setAttribute('aria-hidden', 'true');
    c.appendChild(portraitCanvas(rid, 76, 76));
    const rr = runnerOf(rid);
    c.appendChild(el('span', 'ink-txt', (rr && rr.ability && rr.ability.name) || 'ULTIMATE'));
    hudEl.appendChild(c);
    setTimeout(() => { if (c.parentNode) c.parentNode.removeChild(c); }, 650);
  }

  /* ================================================================== */
  /* Heart shatter (RESTYLE §4.5): overlay canvas #heartfx, 132 frames   */
  /* ================================================================== */
  const hfx = { cv: null, ctx: null, raf: 0, playing: false, t0: 0, f: 0, evt: null, cues: null, S: null, W: 0, H: 0, B: 0, dpr: 1, rm: false,
    shards: null, chips: [], sparks: [], seed: 1, heartPath: null, heartOutline: null };
  // GODS §4.6: the heart-regained fly-up shares the #heartfx canvas
  const hga = { playing: false, raf: 0, t0: 0, evt: null, A: null, B: null, size0: 28, size1: 16, slot: null, cues: {}, queue: [], dpr: 1, W: 0, H: 0, trail: [], log: [] };
  const GAIN = { popMs: 150, flyMs: 700, totalMs: 1000, lift: 120 };
  /** A seeded 0..1 generator (mulberry32) so a shatter looks the same every time it is replayed. */
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  /** The heart outline sampled from the unit path (absolute M/C/Z only, which is what the shared path uses). */
  function heartOutline(n) {
    if (hfx.heartOutline && hfx.heartOutline.length === n) return hfx.heartOutline;
    const tok = heartPathStr().replace(/([MCZmcz])/g, ' $1 ').trim().split(/[\s,]+/);
    const segs = [];
    let i = 0, cur = [0.5, 0.92];
    while (i < tok.length) {
      const c = tok[i++];
      if (c === 'M') { cur = [Number(tok[i++]), Number(tok[i++])]; }
      else if (c === 'C') {
        while (i < tok.length && !/^[A-Za-z]$/.test(tok[i])) {
          const p = [cur, [Number(tok[i]), Number(tok[i + 1])], [Number(tok[i + 2]), Number(tok[i + 3])], [Number(tok[i + 4]), Number(tok[i + 5])]];
          i += 6; segs.push(p); cur = p[3];
        }
      }
    }
    const out = [];
    const per = Math.max(1, Math.round(n / Math.max(1, segs.length)));
    segs.forEach((s) => {
      for (let k = 0; k < per; k++) {
        const t = k / per, u = 1 - t;
        const x = u * u * u * s[0][0] + 3 * u * u * t * s[1][0] + 3 * u * t * t * s[2][0] + t * t * t * s[3][0];
        const y = u * u * u * s[0][1] + 3 * u * u * t * s[1][1] + 3 * u * t * t * s[2][1] + t * t * t * s[3][1];
        out.push([x - 0.5, y - 0.5]);
      }
    });
    hfx.heartOutline = out.length >= 8 ? out : null;
    return hfx.heartOutline;
  }
  function heartP2D() {
    if (hfx.heartPath) return hfx.heartPath;
    try { hfx.heartPath = new Path2D(heartPathStr()); } catch (e) { hfx.heartPath = null; }
    return hfx.heartPath;
  }
  /** Local stand-ins for G.ART's heart art (RESTYLE §4.4), used only when art_fx has not provided them. */
  function localDrawHeart(x, cx, cy, size, o) {
    const p = heartP2D();
    if (!p) return;
    x.save();
    x.translate(cx - size / 2, cy - size / 2);
    x.scale(size, size);
    x.lineJoin = 'round'; x.lineCap = 'round';
    x.fillStyle = o.empty ? 'rgba(255,255,255,0.25)' : '#FF3B5C';
    x.fill(p);
    if (!o.empty) {
      x.save(); x.beginPath(); x.rect(0.5, 0, 0.6, 1); x.clip(); x.fillStyle = 'rgba(26,16,32,0.22)'; x.fill(p); x.restore();
      x.fillStyle = 'rgba(255,255,255,0.75)';
      x.beginPath(); x.ellipse(0.3, 0.3, 0.09, 0.06, -0.5, 0, Math.PI * 2); x.fill();
    }
    if (o.white > 0) { x.globalAlpha = clamp(o.white, 0, 1); x.fillStyle = '#FFFFFF'; x.fill(p); x.globalAlpha = 1; }
    const cr = num(o.crack, 0);
    if (cr >= 0.01) {
      const r = rng(num(o.seed, 7));
      const n = cr >= 0.67 ? 6 : cr >= 0.34 ? 3 : 1;
      x.strokeStyle = '#1A1020'; x.lineWidth = 0.035;
      for (let k = 0; k < n; k++) {
        x.beginPath();
        let px = 0.5 + (k ? (r() - 0.5) * 0.3 : 0), py = k ? 0.3 + r() * 0.25 : 0.22;
        x.moveTo(px, py);
        const steps = 4 + Math.floor(r() * 3);
        const dir = k % 2 ? -1 : 1;
        for (let s = 0; s < steps; s++) { px += dir * (0.02 + r() * 0.06) * (s % 2 ? -1 : 1); py += 0.05 + r() * 0.06; x.lineTo(px, py); }
        x.stroke();
      }
    }
    x.strokeStyle = o.empty ? 'rgba(26,16,32,0.35)' : '#1A1020';
    x.lineWidth = 0.07;
    x.stroke(p);
    x.restore();
  }
  function localShards(seed) {
    const ol = heartOutline(56);
    if (!ol) return [];
    const r = rng(seed);
    const n = 14, per = ol.length / n;
    const c = [0.0 + (r() - 0.5) * 0.06, 0.02 + (r() - 0.5) * 0.06];
    const out = [];
    for (let i = 0; i < n; i++) {
      const pts = [c];
      const a = Math.round(i * per), b = Math.round((i + 1) * per);
      for (let k = a; k <= b; k++) pts.push(ol[k % ol.length]);
      let sx = 0, sy = 0;
      pts.forEach((p) => { sx += p[0]; sy += p[1]; });
      out.push({ pts, cx: sx / pts.length, cy: sy / pts.length });
    }
    return out;
  }
  function localDrawShard(x, sh, px, py, size, rot, alpha) {
    x.save();
    x.globalAlpha = clamp(alpha, 0, 1);
    x.translate(px, py);
    x.rotate(rot);
    x.scale(size, size);
    x.beginPath();
    sh.pts.forEach((p, i) => { if (i) x.lineTo(p[0] - sh.cx, p[1] - sh.cy); else x.moveTo(p[0] - sh.cx, p[1] - sh.cy); });
    x.closePath();
    x.fillStyle = '#FF3B5C'; x.fill();
    x.lineJoin = 'round'; x.strokeStyle = '#1A1020'; x.lineWidth = 0.05; x.stroke();
    x.restore();
  }
  const ART = () => G.ART || {};
  function drawHeartArt(x, cx, cy, size, o) {
    try { if (typeof ART().drawHeart === 'function') { ART().drawHeart(x, cx, cy, size, o); return; } } catch (e) { /* fall back */ }
    localDrawHeart(x, cx, cy, size, o);
  }
  function getShards(seed) {
    try {
      if (typeof ART().heartShards === 'function') {
        const s = ART().heartShards(seed);
        if (Array.isArray(s) && s.length && s.every((p) => p && Array.isArray(p.pts))) return s;
      }
    } catch (e) { /* fall back */ }
    return localShards(seed);
  }
  /** One shard drawn with its centroid at (x, y), rotated about it. */
  function drawShard(x, sh, px, py, size, rot, alpha) {
    try { if (typeof ART().drawHeartShard === 'function') { ART().drawHeartShard(x, sh, px, py, size, rot, alpha); return; } } catch (e) { /* fall back */ }
    localDrawShard(x, sh, px, py, size, rot, alpha);
  }
  const easeOut3 = (u) => 1 - Math.pow(1 - clamp(u, 0, 1), 3);
  const easeInOut = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  function heartCue(name, opts) { sfx(name, opts); }

  function heartStart(evt) {
    if (hga.playing) gainFinish();
    if (hfx.playing) heartFinish(false);
    const max = Math.max(1, Math.floor(num(evt.heartsMax, HEARTS_MAX())));
    const left = clamp(Math.floor(num(evt.hearts, max - 1)), 0, max);
    shatterAllStop();
    hfx.evt = { hearts: left, heartsMax: max, final: evt.final !== undefined ? !!evt.final : left <= 0, short: !!evt.short };
    // PLAYTEST3 C1.3: after a boss's own finisher the shatter is the short form (the same 132 frames, faster)
    const HD = D().HEARTS || {};
    hfx.speed = 2.2 / Math.max(0.4, evt.short ? num(HD.shortShatterSec, 1.2) : num(HD.shatterSec, 2.2));
    releaseAllButtons();
    // the HUD keeps the lost heart full (and flashing) until f6
    hud.heartLock = Math.min(max, left + 1);
    hud.heartsKey = '';
    renderHearts(hud.heartLock, max);
    const lost = hud.hearts && hud.hearts.childNodes[left];
    hfx.lostEl = lost || null;
    let S = null;
    if (lost) {
      const r = lost.getBoundingClientRect();
      if (r.width > 0) S = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    hfx.W = appBox().w; hfx.H = appBox().h;
    if (!S) S = { x: hfx.W - 40, y: 90 };
    hfx.S = S;
    hfx.B = 0.38 * Math.min(hfx.W, hfx.H);
    hfx.rm = reducedMotion();
    hfx.seed = 1 + Math.floor(Math.random() * 1e6);
    hfx.shards = null; hfx.chips = []; hfx.sparks = [];
    hfx.cues = {};
    hfx.f = 0;
    hfx.t0 = performance.now();
    hfx.playing = true;
    // the canvas: full viewport at dpr <= 2
    const cv = hfx.cv;
    if (cv) {
      hfx.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      cv.width = Math.round(hfx.W * hfx.dpr); cv.height = Math.round(hfx.H * hfx.dpr);
      cv.style.display = 'block';
      hfx.ctx = cv.getContext('2d');
    }
    if (lost) lost.classList.add('flash', 'pop');
    heartCue('heart_lose');
    hfx.raf = requestAnimationFrame(heartFrame);
  }
  function heartFrame(ts) {
    if (!hfx.playing) return;
    const f = Math.max(0, (ts - hfx.t0) / 1000 * 60 * num(hfx.speed, 1));
    hfx.f = f;
    heartCues(f);
    if (f >= 132) { heartFinish(true); return; }
    try { heartDraw(f); } catch (e) { warn('heart overlay', e); }
    hfx.raf = requestAnimationFrame(heartFrame);
  }
  function once(k) { if (hfx.cues[k]) return false; hfx.cues[k] = true; return true; }
  function heartCues(f) {
    const E = hfx.evt;
    if (f >= 6 && once('f6')) {
      heartCue('heart_fly');
      if (hfx.lostEl) hfx.lostEl.classList.remove('flash', 'pop');
      hud.heartLock = E.hearts;
      renderHearts(E.hearts, E.heartsMax);
    }
    if (f >= 32 && once('t1')) heartCue('heart_thump');
    if (f >= 38 && once('t2')) heartCue('heart_thump');
    if (f >= 42 && once('c1')) heartCue('heart_crack', { pitch: 1 });
    if (f >= 48 && once('c2')) heartCue('heart_crack', { pitch: 1.1 });
    if (f >= 54 && once('c3')) heartCue('heart_crack', { pitch: 1.2 });
    if (f >= 64 && once('boom')) {
      heartCue('heart_shatter');
      gameCall('shake', 0.5);
      heartBurst();
    }
    if (f >= 110 && once('txt') && E.final) heartCue('game_over_toll');
  }
  function heartBurst() {
    const r = rng(hfx.seed);
    const all = getShards(hfx.seed);
    const list = hfx.rm ? all.filter((s, i) => i % Math.max(1, Math.round(all.length / 6)) === 0).slice(0, 6) : all;
    hfx.shards = list.map((s) => {
      const d = Math.hypot(s.cx, s.cy) || 1;
      const sp = 380 + r() * 520;
      const ox = (r() - 0.5) * 0.6, oy = (r() - 0.5) * 0.6;
      return { s, vx: (s.cx / d + ox) * sp, vy: (s.cy / d + oy) * sp - 120, w: hfx.rm ? 0 : (r() * 2 - 1) * 4 * Math.PI };
    });
    hfx.sparks = [];
    if (!hfx.rm) {
      for (let i = 0; i < 24; i++) {
        const a = r() * Math.PI * 2, sp = 200 + r() * 700;
        hfx.sparks.push({ vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, sz: 5 + r() * 9, c: i % 2 ? '#FFFFFF' : '#FF8FB0' });
      }
    }
  }
  function star4(x, cx, cy, s) {
    x.beginPath();
    x.moveTo(cx, cy - s); x.quadraticCurveTo(cx, cy, cx + s, cy); x.quadraticCurveTo(cx, cy, cx, cy + s);
    x.quadraticCurveTo(cx, cy, cx - s, cy); x.quadraticCurveTo(cx, cy, cx, cy - s); x.fill();
  }
  function heartDraw(f) {
    const x = hfx.ctx;
    if (!x) return;
    const W = hfx.W, H = hfx.H, B = hfx.B, S = hfx.S, E = hfx.evt;
    const C = { x: W / 2, y: H / 2 };
    x.setTransform(hfx.dpr, 0, 0, hfx.dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    // the dim (a full-screen layer, not a border)
    let dim = 0;
    if (f < 6) dim = 0;
    else if (f < 30) dim = 0.45 * ((f - 6) / 24);
    else if (f < 100) dim = 0.45;
    else dim = 0.45 * Math.max(0, 1 - (f - 100) / 32);
    if (dim > 0) { x.fillStyle = 'rgba(26,16,32,' + dim.toFixed(3) + ')'; x.fillRect(0, 0, W, H); }
    // overlay shake (6 px for 4 frames after each crack step)
    let sx = 0, sy = 0;
    if (!hfx.rm) [42, 48, 54].forEach((k) => { if (f >= k && f < k + 4) { sx += Math.sin(f * 9.1) * 6; sy += Math.cos(f * 7.3) * 6; } });
    x.translate(sx, sy);
    const seed = hfx.seed;
    if (f >= 6 && f < 64) {
      let cx = C.x, cy = C.y, size = B, rot = 0, kx = 1, ky = 1, white = 0, alpha = 1, crack = 0;
      if (f < 30) {
        const u = (f - 6) / 24;
        if (hfx.rm) {
          alpha = clamp((f - 6) / 12, 0, 1);
        } else {
          const e = easeOut3(u);
          const P1 = { x: S.x - 0.25 * W, y: S.y + 0.35 * H };
          const bz = (t) => ({ x: (1 - t) * (1 - t) * S.x + 2 * (1 - t) * t * P1.x + t * t * C.x, y: (1 - t) * (1 - t) * S.y + 2 * (1 - t) * t * P1.y + t * t * C.y });
          const p = bz(e);
          cx = p.x; cy = p.y;
          size = 16 + (B - 16) * easeInOut(u);
          rot = (8 * Math.PI / 180) * Math.sin(f * 0.5) * (1 - u);
          // a trail of 6 ghost hearts
          for (let g = 6; g >= 1; g--) {
            const ug = u - g * 0.035;
            if (ug <= 0) continue;
            const q = bz(easeOut3(ug));
            x.save(); x.globalAlpha = 0.2;
            drawHeartArt(x, q.x, q.y, 16 + (B - 16) * easeInOut(ug), { crack: 0, white: 0, seed });
            x.restore();
          }
        }
      } else if (f < 42) {
        const thr = (k) => (f >= k && f < k + 8 ? (f < k + 4 ? (f - k) / 4 : 1 - (f - k - 4) / 4) : 0);
        const s = 1 + 0.12 * Math.max(thr(32), thr(38));
        kx = ky = s;
      } else if (f < 60) {
        crack = f >= 54 ? 0.67 : f >= 48 ? 0.34 : 0.01;
        const k0 = f >= 54 ? 54 : f >= 48 ? 48 : 42;
        const q = clamp((f - k0) / 5, 0, 1);
        if (!hfx.rm) { kx = 1.06 - 0.06 * q; ky = 0.94 + 0.06 * q; }
        if (!hfx.cues['chip' + k0]) {
          hfx.cues['chip' + k0] = true;
          const r = rng(seed + k0);
          for (let i = 0; i < 3; i++) hfx.chips.push({ x: C.x + (r() - 0.5) * B * 0.5, y: C.y - B * 0.1 + (r() - 0.5) * B * 0.3, vx: (r() - 0.5) * 160, vy: -60 - r() * 80, f0: f, s: 4 + r() * 5 });
        }
      } else {
        crack = 0.67;
        const q = clamp((f - 60) / 4, 0, 1);
        kx = ky = 1 - 0.12 * q;
        white = 0.6 * q;
      }
      if (f >= 42) crack = Math.max(crack, 0.01);
      x.save();
      x.globalAlpha = alpha;
      x.translate(cx, cy);
      if (rot) x.rotate(rot);
      x.scale(kx, ky);
      drawHeartArt(x, 0, 0, size, { crack, white, seed });
      x.restore();
    }
    // chips falling from the cracks
    if (hfx.chips.length) {
      x.fillStyle = '#FF3B5C'; x.strokeStyle = '#1A1020'; x.lineWidth = 2;
      hfx.chips.forEach((c) => {
        const t = (f - c.f0) / 60;
        if (t < 0 || t > 1.2) return;
        const px = c.x + c.vx * t, py = c.y + c.vy * t + 700 * t * t;
        x.beginPath(); x.moveTo(px, py - c.s); x.lineTo(px + c.s, py + c.s * 0.6); x.lineTo(px - c.s * 0.8, py + c.s * 0.5); x.closePath(); x.fill(); x.stroke();
      });
    }
    // SHATTER
    if (f >= 64 && hfx.shards) {
      const t = (f - 64) / 60;
      if (f < 72) {
        x.fillStyle = 'rgba(255,255,255,' + (0.8 * (1 - (f - 64) / 8)).toFixed(3) + ')';
        x.beginPath(); x.arc(C.x, C.y, 0.5 * B, 0, Math.PI * 2); x.fill();
      }
      if (f < 82 && !hfx.rm) {
        const u = (f - 64) / 18, rr = 0.6 * Math.min(W, H) * easeOut3(u);
        x.globalAlpha = 1 - u;
        x.lineWidth = 6; x.strokeStyle = '#1A1020';
        x.beginPath(); x.arc(C.x, C.y, rr, 0, Math.PI * 2); x.stroke();
        x.lineWidth = 3; x.strokeStyle = '#FF8FB0';
        x.beginPath(); x.arc(C.x, C.y, rr, 0, Math.PI * 2); x.stroke();
        x.globalAlpha = 1;
      }
      const a = f < 90 ? 1 : Math.max(0, 1 - (f - 90) / 30);
      if (a > 0) {
        hfx.shards.forEach((p) => {
          const px = C.x + p.s.cx * B + p.vx * t, py = C.y + p.s.cy * B + p.vy * t + 0.5 * 1400 * t * t;
          drawShard(x, p.s, px, py, B, p.w * t, a);
        });
      }
      if (hfx.sparks.length && f < 100) {
        const sa = Math.max(0, 1 - (f - 64) / 36);
        hfx.sparks.forEach((s) => {
          x.globalAlpha = sa;
          x.fillStyle = s.c;
          star4(x, C.x + s.vx * t, C.y + s.vy * t + 300 * t * t, s.sz * (1 - 0.5 * t));
        });
        x.globalAlpha = 1;
      }
    }
    // the words under C
    if (f >= 110) {
      const u = (f - 110) / 12;
      const sc = u < 0.6 ? 1.2 * (u / 0.6) : u < 1 ? 1.2 - 0.2 * ((u - 0.6) / 0.4) : 1;
      const text = E.final ? STORYT('runOverTitle', 'THE THREAD IS CUT') : E.hearts === 1 ? 'LAST HEART!' : E.hearts + ' HEARTS LEFT';
      x.save();
      x.translate(C.x, C.y + Math.min(B * 0.75, H * 0.22));
      x.scale(sc, sc);
      const fs = Math.min(34, (W - 24) / Math.max(8, text.length) * 1.7);
      x.font = fs + "px 'Lilita One', 'Arial Black', sans-serif";
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#1A1020';
      x.strokeText(text, 0, 0);
      x.fillStyle = '#FFFFFF';
      x.fillText(text, 0, 0);
      x.restore();
    }
  }
  /* PLAYTEST3 C1.4: the final defeat takes every heart left, one after another, in the HUD itself (no modal). */
  const shAll = { timers: [], n: 0, done: 0 };
  function shatterAllStop() {
    shAll.timers.forEach(clearTimeout); shAll.timers = [];
    if (hudEl) hudEl.querySelectorAll('.hshard').forEach((x) => x.remove());
  }
  function shatterAll(evt) {
    if (hga.playing) gainFinish();
    if (hfx.playing) heartFinish(false);
    shatterAllStop();
    const max = Math.max(1, Math.floor(num(run.lastHud && run.lastHud.heartsMax, HEARTS_MAX())));
    const n = clamp(Math.floor(num(evt.n, max)), 0, max), every = Math.max(60, num(evt.everyMs, 350)), at = Math.max(0, num(evt.atMs, 200));
    shAll.n = n; shAll.done = 0;
    hud.heartLock = n; hud.heartsKey = '';
    renderHearts(n, max);
    for (let i = 0; i < n; i++) {
      shAll.timers.push(setTimeout(() => {
        const slot = hud.hearts.childNodes[n - 1 - i];
        hud.heartLock = n - 1 - i;
        renderHearts(hud.heartLock, max);
        shAll.done++;
        sfx('heart_shatter', { pitch: 1 - 0.06 * i });
        if (!slot) return;
        slot.classList.remove('shat'); void slot.getBoundingClientRect(); slot.classList.add('shat');
        if (reducedMotion()) return;
        const r = slot.getBoundingClientRect(), a = appEl.getBoundingClientRect();
        for (let k = 0; k < 8; k++) {
          const q = el('i', 'hshard'), an = k / 8 * TAU + 0.3, d = 22 + (k % 3) * 9;
          q.style.left = (r.left - a.left + r.width / 2) + 'px'; q.style.top = (r.top - a.top + r.height / 2) + 'px';
          q.style.setProperty('--dx', (Math.cos(an) * d).toFixed(1) + 'px'); q.style.setProperty('--dy', (Math.sin(an) * d + 16).toFixed(1) + 'px');
          hudEl.appendChild(q);
          shAll.timers.push(setTimeout(() => q.remove(), 640));
        }
      }, at + i * every));
    }
  }
  /** Ends the overlay: clears and hides it, sets the hearts DOM, and (resumeGame) hands back to core. */
  function heartFinish(resumeGame) {
    if (!hfx.playing) { if (hfx.cv && hfx.cv.style.display !== 'none' && !hga.playing) hfx.cv.style.display = 'none'; return; }
    hfx.playing = false;
    cancelAnimationFrame(hfx.raf);
    hfx.raf = 0;
    if (hfx.ctx) { try { hfx.ctx.setTransform(1, 0, 0, 1, 0, 0); hfx.ctx.clearRect(0, 0, hfx.cv.width, hfx.cv.height); } catch (e) { /* ignore */ } }
    if (hfx.cv) { hfx.cv.style.display = 'none'; hfx.cv.width = 1; hfx.cv.height = 1; }
    if (hfx.lostEl) hfx.lostEl.classList.remove('flash', 'pop');
    const E = hfx.evt;
    hud.heartLock = null;
    hud.heartsKey = '';
    if (E) renderHearts(E.hearts, E.heartsMax);
    hfx.shards = null; hfx.chips = []; hfx.sparks = [];
    if (resumeGame && run.active) gameCall('resume');
    // GODS §4.6 step 1: a heart won back during the shatter flies up now
    if (hga.queue.length) { const q = hga.queue.shift(); hga.queue = []; if (run.active) gainStart(q); }
  }

  /* ================================================================== */
  /* Heart regained (GODS §4.6): the caught fox's heart flies up to its  */
  /* slot under the portrait on #heartfx (1.0 s, no pause, no modal)     */
  /* ================================================================== */
  /** The start point in viewport px: the game canvas's rect origin + the event's (sx, sy); a fallback mid-screen. */
  function gainStartPoint(evt) {
    const W = appBox().w, H = appBox().h;
    let ox = 0, oy = 0;
    try { const gc = document.getElementById('game'); if (gc) { const r = gc.getBoundingClientRect(); ox = r.left; oy = r.top; } } catch (e) { /* the viewport origin */ }
    const sx = num(evt && evt.sx, NaN), sy = num(evt && evt.sy, NaN);
    // a fox caught at the screen's edge (it enters from behind the runner): the heart pops just inside the view
    if (isFinite(sx) && isFinite(sy) && (sx !== 0 || sy !== 0)) return { x: clamp(ox + sx, 24, W - 24), y: clamp(oy + sy, 24, H - 24) };
    return { x: W * 0.5, y: H * 0.55 };
  }
  /** heart_gained: queue it behind a heart-lost shatter, else fly now. */
  function heartGained(evt) {
    const max = Math.max(1, Math.floor(num(evt.heartsMax, HEARTS_MAX())));
    const hearts = clamp(Math.floor(num(evt.hearts, max)), 1, max);
    const e = { hearts, heartsMax: max, sx: evt.sx, sy: evt.sy, mock: !!evt.mock };
    if (hfx.playing) { hga.queue = [e]; return; }
    gainStart(e);
  }
  function gainStart(e) {
    if (hga.playing) gainFinish();
    const max = e.heartsMax, n = e.hearts;
    hga.evt = e;
    // the target slot stays empty during the flight
    hud.heartLock = n - 1;
    hud.heartsKey = '';
    renderHearts(hud.heartLock, max);
    const slot = hud.hearts && hud.hearts.childNodes[n - 1];
    hga.slot = slot || null;
    hga.W = appBox().w; hga.H = appBox().h;
    let B = null, s1 = 16;
    if (slot) { const r = slot.getBoundingClientRect(); if (r.width > 0) { B = { x: r.left + r.width / 2, y: r.top + r.height / 2 }; s1 = r.width; } }
    hga.B = B || { x: hga.W - 40, y: 90 };
    hga.size1 = s1;
    hga.A = gainStartPoint(e);
    hga.cues = {}; hga.trail = [];
    hga.t0 = performance.now();
    hga.playing = true;
    hga.log.push({ at: Math.round(hga.t0), hearts: n, A: { x: Math.round(hga.A.x), y: Math.round(hga.A.y) }, B: { x: Math.round(hga.B.x), y: Math.round(hga.B.y) } });
    if (hga.log.length > 10) hga.log.shift();
    const cv = hfx.cv;
    if (cv) {
      hga.dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      cv.width = Math.round(hga.W * hga.dpr); cv.height = Math.round(hga.H * hga.dpr);
      cv.style.display = 'block';
      hfx.ctx = cv.getContext('2d');
    }
    cancelAnimationFrame(hga.raf);
    hga.raf = requestAnimationFrame(gainFrame);
  }
  /** The flight point at u (0..1, eased): a quadratic from A to B whose control point is `lift` px over the midpoint. */
  function gainPoint(u) {
    const A = hga.A, B = hga.B;
    const C = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 - GAIN.lift };
    const v = 1 - u;
    return { x: v * v * A.x + 2 * v * u * C.x + u * u * B.x, y: v * v * A.y + 2 * v * u * C.y + u * u * B.y };
  }
  function gainOnce(k) { if (hga.cues[k]) return false; hga.cues[k] = true; return true; }
  function gainFrame(ts) {
    hga.raf = 0;
    if (!hga.playing) return;
    const ms = Math.max(0, (typeof ts === 'number' ? ts : performance.now()) - hga.t0);
    if (ms >= GAIN.popMs && gainOnce('fly')) heartCue('heart_fly');
    if (ms >= GAIN.popMs + GAIN.flyMs && gainOnce('arrive')) gainArrive();
    if (ms >= GAIN.totalMs) { gainFinish(); return; }
    try { gainDraw(ms); } catch (e) { warn('heart gain', e); }
    hga.raf = requestAnimationFrame(gainFrame);
  }
  /** Arrival: the slot fills, pops and rings gold (.heart-regain), heart_regain plays. */
  function gainArrive() {
    const E = hga.evt;
    hud.heartLock = null;
    hud.heartsKey = '';
    if (E) renderHearts(E.hearts, E.heartsMax);
    const slot = hud.hearts && E ? hud.hearts.childNodes[E.hearts - 1] : null;
    if (slot) {
      slot.classList.remove('heart-regain'); void slot.getBoundingClientRect(); slot.classList.add('heart-regain');
      setTimeout(() => { slot.classList.remove('heart-regain'); }, 340);
    }
    heartCue('heart_regain');
  }
  function sparkle(x, cx, cy, t, s) {
    try { if (typeof ART().heartSparkle === 'function') { ART().heartSparkle(x, cx, cy, t); return; } } catch (e) { /* fall back */ }
    x.globalAlpha = clamp(1 - t, 0, 1);
    x.fillStyle = '#FFE45E';
    star4(x, cx, cy, s * (1 - 0.5 * t));
    x.globalAlpha = 1;
  }
  function gainDraw(ms) {
    const x = hfx.ctx;
    if (!x) return;
    const W = hga.W, H = hga.H;
    x.setTransform(hga.dpr, 0, 0, hga.dpr, 0, 0);
    x.clearRect(0, 0, W, H);
    const flyEnd = GAIN.popMs + GAIN.flyMs;
    // the sparkles it leaves behind (6, each fading over 300 ms)
    if (ms >= GAIN.popMs && hga.trail.length < 6) {
      const k = Math.floor((ms - GAIN.popMs) / (GAIN.flyMs / 6));
      while (hga.trail.length <= Math.min(5, k)) { const p = gainPoint(easeInOut(hga.trail.length / 6)); hga.trail.push({ x: p.x, y: p.y, t0: ms }); }
    }
    hga.trail.forEach((s) => { const t = (ms - s.t0) / 300; if (t >= 0 && t < 1) { x.save(); sparkle(x, s.x, s.y, t, 7); x.restore(); } });
    if (ms < flyEnd) {
      let cx, cy, size;
      if (ms < GAIN.popMs) {
        // pop at the fox: 0.6 -> 1.3 -> 1.0
        const u = ms / GAIN.popMs;
        const sc = u < 0.5 ? 0.6 + 0.7 * (u / 0.5) : 1.3 - 0.3 * ((u - 0.5) / 0.5);
        cx = hga.A.x; cy = hga.A.y; size = hga.size0 * sc;
      } else {
        const u = easeInOut((ms - GAIN.popMs) / GAIN.flyMs);
        const p = gainPoint(u);
        cx = p.x; cy = p.y;
        size = hga.size0 + (hga.size1 - hga.size0) * clamp((u - 0.6) / 0.4, 0, 1);
      }
      // a soft glow disc behind it (flat fill, no shadowBlur)
      x.fillStyle = 'rgba(255, 179, 193, 0.45)';
      x.beginPath(); x.arc(cx, cy, size * 0.8, 0, TAU); x.fill();
      drawHeartArt(x, cx, cy, size, { crack: 0, white: 0, seed: 1 });
    }
  }
  /** Ends the fly-up (also on a reset, a new loss or a second gain): the slot is full, the canvas hidden. */
  function gainFinish() {
    if (!hga.playing) return;
    hga.playing = false;
    cancelAnimationFrame(hga.raf);
    hga.raf = 0;
    if (!hga.cues.arrive) { hga.cues.arrive = true; const E = hga.evt; hud.heartLock = null; hud.heartsKey = ''; if (E) renderHearts(E.hearts, E.heartsMax); }
    if (!hfx.playing) {
      if (hfx.ctx) { try { hfx.ctx.setTransform(1, 0, 0, 1, 0, 0); hfx.ctx.clearRect(0, 0, hfx.cv.width, hfx.cv.height); } catch (e) { /* ignore */ } }
      if (hfx.cv) { hfx.cv.style.display = 'none'; hfx.cv.width = 1; hfx.cv.height = 1; }
    }
    hga.trail = [];
  }

  /* ================================================================== */
  /* Run control                                                         */
  /* ================================================================== */
  const run = {
    active: false, ended: false, cfg: null, chain: [], segs: [], turnings: 0, startMet: [], rerolls: 0,
    lastHud: null, queue: [], poll: 0, unpausedPolls: 0, cleared: [], beaten: [], won: false, firstClear: false,
    inCard: false, prologue: false, skipTimer: 0, abandonTimer: 0, abandoning: false, lastResults: null, killsBySeg: [],
  };
  function gameCall(name, ...args) {
    try { if (G.Game && typeof G.Game[name] === 'function') return G.Game[name](...args); } catch (e) { warn('G.Game.' + name, e); }
    return undefined;
  }
  function pollHud() {
    let h = null;
    try { h = G.Game && typeof G.Game.getHud === 'function' ? G.Game.getHud() : null; } catch (e) { h = null; }
    if (h) run.lastHud = h;
    return h || run.lastHud;
  }
  function resetRun(cfg) {
    clearTimeout(run.skipTimer); clearTimeout(run.abandonTimer);
    run.active = true; run.ended = false; run.cfg = cfg; run.id = newId();
    const start = (cfg && cfg.startRunner) || FIRST();
    run.chain = [start];
    run.segs = [{ id: start, from: 0, to: null, kills0: 0 }];
    run.turnings = 0;
    run.startMet = save.met.slice();
    run.rerolls = num(cfg && cfg.stats && cfg.stats.rerolls, 2);
    run.lastHud = null; run.cleared = []; run.beaten = []; run.won = false; run.firstClear = false; run.pauseSoon = false;
    run.queue = []; run.unpausedPolls = 0; run.inCard = false; run.abandoning = false; run.prologue = false;
    resetHud();
  }
  function startHudPoll() {
    stopHudPoll();
    const hz = num(D().UI && D().UI.hudPollHz, 10);
    run.poll = setInterval(hudTick, Math.round(1000 / hz));
  }
  function stopHudPoll() { if (run.poll) clearInterval(run.poll); run.poll = 0; }
  function hudTick() {
    if (!run.active) return;
    const h = pollHud();
    if (!h) return;
    renderHud(h);
    aimTip.check(h);
    // core ended the aim by itself (a modal, the run's end): drop the crosshair glyph
    if (aimG.on && h.buttons && h.buttons.attack && h.buttons.attack.aiming === false && !held.attack) aimStop();
    if (curScreen === 'pause') {
      if (h.paused === false) { if (++run.unpausedPolls >= 3) { run.unpausedPolls = 0; show('run'); } }
      else run.unpausedPolls = 0;
    }
  }

  function startRun(opts) {
    opts = opts || {};
    if (!save) return false;
    if (!G.Game || typeof G.Game.startRun !== 'function') {
      toast('The road is not ready yet. Try again in a moment.');
      if (curScreen !== 'title') show('title');
      return false;
    }
    const cfg = buildRunConfig(opts);
    const firstRun = num(save.stats.runs, 0) === 0;
    resetRun(cfg);
    runnerStat(cfg.startRunner).driven++;
    commit(false);
    show('run');
    try { G.Game.startRun(cfg); } catch (e) {
      warn('startRun failed', e);
      run.active = false;
      show('title');
      toast('The road is not ready yet. Try again in a moment.');
      return false;
    }
    applyGameSettings();
    hud.occKey = '';
    applyLayout();
    music('run');
    musicState({ runnerId: cfg.startRunner, leg: 1 });
    renderHud(pollHud());
    startHudPoll();
    if (firstRun) controlsHint();
    return true;
  }
  /** The very first run: how to steer, over the canvas for 3.5 s (it fades; under reduced motion it just goes). */
  function controlsHint() {
    if (!hudEl || run.prologue) return;
    hudEl.querySelectorAll('.ctl-hint').forEach((n) => n.remove());
    let coarse = false;
    try { coarse = window.matchMedia('(pointer: coarse)').matches; } catch (e) { coarse = false; }
    const t = el('div', 'ctl-hint', (UIT().ctlHint || {})[coarse ? 'touch' : 'keys'] || (coarse ? 'Drag or tap to move. Swipe sideways to dash. Swipe up to JUMP.' : 'Arrows / WASD, drag or click to move. Shift to dash. I to jump.'));
    t.setAttribute('role', 'status');
    hudEl.appendChild(t);
    setTimeout(() => { if (t.parentNode) t.parentNode.removeChild(t); }, 3500);
  }
  /** Core raised a run hook without the UI starting the run (a debug path): adopt it. */
  function ensureRun() {
    if (run.active) return;
    resetRun(null);
    const h = pollHud();
    const rid = h && h.runner && h.runner.id;
    if (rid) { run.chain = [rid]; run.segs = [{ id: rid, from: num(h.distance, 0), to: null }]; }
    show('run');
    startHudPoll();
  }
  function overlayBusy() { return curScreen === 'levelup' || curScreen === 'boss_intro' || curScreen === 'handoff'; }
  function enqueue(fn) { if (overlayBusy()) run.queue.push(fn); else fn(); }
  function nextOverlay() {
    const fn = run.queue.shift();
    if (fn) { fn(); return; }
    if (run.active) show('run');
  }
  function pauseFromUi() {
    if (!run.active || curScreen !== 'run' || hfx.playing) return;
    releaseAllButtons();
    if (!gameCall('isPaused')) gameCall('pause');
    // the core takes no pause while a hero falls, rises or wins: ask again when that scene is over (renderHud)
    run.pauseSoon = gameCall('isPaused') === false;
    if (!run.pauseSoon) show('pause');
  }
  function resumeFromPause() {
    if (curScreen !== 'pause' && curScreen !== 'settings') return;
    if (gameCall('isPaused') !== false) gameCall('resume');
    show('run');
  }
  function toggleAutopilot() {
    const on = !!gameCall('getAutopilot');
    gameCall('setAutopilot', !on);
    renderHud(pollHud());
  }

  /* ================================================================== */
  /* The prologue (TUTORIAL.md): core plays it, this shows it            */
  /* ================================================================== */
  const PRL = () => (D().PROLOGUE && D().PROLOGUE.labels) || {};
  // the same marks as the road's own warnings: stripes and sideways arrows, a wave and upward chevrons
  const PRO_IC = {
    red: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="var(--pc)" stroke="#1A1020" stroke-width="3"/><path d="M4 26 26 4M4 38 38 4M16 38 38 16M28 38 38 28" stroke="#FFFFFF" stroke-opacity=".38" stroke-width="4.5"/><path d="M4 20 14 10v6h12v-6l10 10-10 10v-6H14v6z" fill="#FFFFFF" stroke="#1A1020" stroke-width="2.6" stroke-linejoin="round"/><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="none" stroke="#1A1020" stroke-width="3"/></svg>',
    blue: '<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="1.5" y="1.5" width="37" height="37" rx="9" fill="var(--pc)" stroke="#1A1020" stroke-width="3"/><path d="M10 14.5 20 5.5l10 9M10 24.5l10-9 10 9" fill="none" stroke="#1A1020" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 14.5 20 5.5l10 9M10 24.5l10-9 10 9" fill="none" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M6 32q3.5-5 7 0t7 0 7 0 7 0" fill="none" stroke="#1A1020" stroke-width="3.4" stroke-linecap="round"/></svg>',
  };
  const PRO_TICK = '<svg viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="15" fill="#2FA84F" stroke="#1A1020" stroke-width="3"/><path d="M9.5 17.5l5.2 5.2L24.8 12" fill="none" stroke="#FFFFFF" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const PRO_ARROW = '<svg viewBox="0 0 48 32" aria-hidden="true"><path d="M3 11h24V3l18 13-18 13v-8H3z" fill="#FFC83D" stroke="#1A1020" stroke-width="3" stroke-linejoin="round"/></svg>';
  const PRO_KEY = { attack: 'J', special: 'K', ability: 'Space', drag: '\u2190 \u2192', side: 'Shift', up: 'I' };
  function buildPrologue() {
    const n = pro.node = el('div', 'pro-top');
    pro.card = el('div', 'pro-card');
    pro.card.setAttribute('role', 'status');
    pro.ic = el('span', 'pro-ic');
    const tx = el('div', 'pro-tx');
    pro.title = el('b', 'pro-title'); pro.line = el('span', 'pro-line');
    tx.appendChild(pro.title); tx.appendChild(pro.line);
    pro.tick = el('span', 'pro-tick'); pro.tick.innerHTML = PRO_TICK;
    pro.card.appendChild(pro.ic); pro.card.appendChild(tx); pro.card.appendChild(pro.tick);
    pro.dots = el('div', 'pro-dots'); pro.dots.setAttribute('aria-hidden', 'true');
    n.appendChild(pro.card); n.appendChild(pro.dots);
    hudEl.appendChild(n);
    const h = pro.hand = el('div', 'pro-hand');
    h.setAttribute('aria-hidden', 'true');
    h.innerHTML = '<span class="pro-arrow">' + PRO_ARROW + '</span><span class="pro-mv"><span class="pro-rings"><i></i><i></i></span><span class="pro-glove">' + HAND_SVG + '</span><span class="pro-key"></span></span>';
    pro.keyT = h.querySelector('.pro-key');
    hudEl.appendChild(h);
    pro.rings = el('div', 'pro-ring'); pro.rings.setAttribute('aria-hidden', 'true'); pro.rings.appendChild(el('i')); pro.rings.appendChild(el('i'));
    hudEl.appendChild(pro.rings);
    pro.skip = el('button', 'pro-skip hit', PRL().skip || 'Skip');
    pro.skip.type = 'button';
    pro.skip.setAttribute('data-action', 'skip-prologue');
    pro.skip.setAttribute('aria-label', PRL().skipFromPause || 'Skip prologue');
    pro.skip.addEventListener('click', () => { click(); skipPrologue(); });
    hudEl.insertBefore(pro.skip, hudEl.firstChild ? hudEl.firstChild.nextSibling : null);   // after the pause button in tab order
  }
  /** Keys or touch: which words and pointers to show. A fine pointer without touch starts with keys; the last thing used decides. */
  function proKeys() {
    if (pro.keys === null) { try { pro.keys = window.matchMedia('(hover: hover) and (pointer: fine)').matches && !(navigator.maxTouchPoints > 0); } catch (e) { pro.keys = false; } }
    return pro.keys;
  }
  window.addEventListener('keydown', (e) => { if (run.prologue && !/^(Tab|Enter|Escape)$/.test(e.key)) pro.keys = true; }, true);
  window.addEventListener('pointerdown', (e) => { if (run.prologue && e.pointerType === 'touch') pro.keys = false; }, true);
  function hidePrologue() {
    if (!pro.node) return;
    hudEl.classList.remove('pro', 'pro-scene');
    pro.node.classList.remove('on'); pro.hand.className = 'pro-hand'; pro.rings.className = 'pro-ring'; pro.skip.classList.remove('pulse');
    pro.key = pro.dotKey = pro.handKey = '';
    BTN_DEF.forEach(([name]) => { const B = hud.btn && hud.btn[name]; if (B) { B.node.classList.remove('pro-dim', 'pro-lit'); B.node.removeAttribute('aria-disabled'); } });
    hudEl.querySelectorAll('.ctl-hint, .hud-banner').forEach((n) => n.remove());
  }
  /** Restarts a one-shot CSS animation class. */
  function proAnim(n, cls) { if (!n) return; n.classList.remove(cls); void n.offsetWidth; n.classList.add(cls); }
  /** The card, the dots, the pointer and the locks, from getHud().prologue. Called on every poll and at each prologue event. */
  function renderPrologue(p) {
    if (!pro.node) return;
    if (!p) { if (!run.prologue && hudEl.classList.contains('pro')) hidePrologue(); return; }
    if (!hudEl.classList.contains('pro')) { hudEl.classList.add('pro'); dropBanners(); }
    hudEl.classList.toggle('pro-scene', !!p.scene);
    const c = p.card, keys = proKeys();
    pro.node.classList.toggle('on', !!c);
    if (c) {
      const line = String((keys ? c.keys : c.line) || c.line || ''), k = c.key + '|' + line;
      if (pro.key !== k) {
        const fresh = pro.key.split('|')[0] !== c.key;
        pro.key = k;
        pro.card.className = 'pro-card ' + (c.kind || 'plain') + (c.small ? ' small' : '') + (line ? '' : ' solo');
        const T = D().TELEGRAPH || {};
        pro.card.style.setProperty('--pc', c.kind === 'blue' ? ((T.low && T.low.color) || '#2FD4FF') : (T.color || '#FF3B3B'));
        pro.ic.innerHTML = PRO_IC[c.kind] || '';
        setText(pro.title, c.title); setText(pro.line, line);
        if (fresh) proAnim(pro.card, 'in');
      }
      pro.card.classList.toggle('done', !!c.tick);
      const lesson = p.i >= 1 && p.dot <= p.dots && !p.scene && p.beat !== 'practice' && p.beat !== 'storm', dk = lesson ? p.dot + '/' + p.dots : '';
      if (pro.dotKey !== dk) {
        pro.dotKey = dk;
        clear(pro.dots);
        if (lesson) for (let i = 0; i < p.dots; i++) pro.dots.appendChild(el('i', i < p.dot ? 'on' : i === p.dot ? 'now' : ''));
      }
    } else pro.key = '';
    // the buttons: a taught one is lit, the rest step back
    const h = p.scene || (c && c.tick) ? null : p.hint, tgt = h && h.kind === 'button' ? h.target : null, lk = p.locks || {};
    BTN_DEF.forEach(([name]) => {
      const B = hud.btn[name], id = name === 'ultimate' ? 'ability' : name;
      B.node.classList.toggle('pro-dim', !p.scene && (!!lk[id] || (!!tgt && tgt !== id)));
      B.node.classList.toggle('pro-lit', tgt === id);
      if (B.node.getAttribute('aria-disabled') !== String(!!lk[id])) B.node.setAttribute('aria-disabled', String(!!lk[id]));
    });
    proPointer(h, tgt, keys);
  }
  /** C.4: the hand (or a keycap) on the button being taught, or swiping where a thumb is free. */
  function proPointer(h, tgt, keys) {
    const box = tgt ? hud.btn[tgt === 'ability' ? 'ultimate' : tgt].node.getBoundingClientRect() : null, a = appBox();
    const k = !h ? '' : [h.kind, h.target || '', h.dir || '', keys ? 'k' : 't', a.w, a.h, box ? Math.round(box.left) + ',' + Math.round(box.top) : ''].join('|');
    if (pro.handKey === k) return;
    pro.handKey = k;
    const H = pro.hand;
    if (!h) { H.className = 'pro-hand'; pro.rings.className = 'pro-ring'; return; }
    const dir = h.dir || (h.kind === 'drag' ? 'right' : 'up');
    H.className = 'pro-hand on ' + h.kind + ' ' + dir + (keys ? ' keys' : '');
    pro.keyT.textContent = keys ? (tgt ? PRO_KEY[tgt] : h.kind === 'drag' ? PRO_KEY.drag : dir === 'up' ? PRO_KEY.up : PRO_KEY.side) : '';
    if (tgt && box && box.width > 0) {
      const o = hudEl.getBoundingClientRect(), cx = box.left - o.left + box.width / 2, cy = box.top - o.top + box.height / 2, q = box.width / 2 * 0.72;
      H.style.left = (cx - q).toFixed(1) + 'px'; H.style.top = (cy - q).toFixed(1) + 'px';   // it reaches in from the upper left: the label stays readable
      pro.rings.className = 'pro-ring on';
      pro.rings.style.left = cx.toFixed(1) + 'px'; pro.rings.style.top = cy.toFixed(1) + 'px';
      pro.rings.style.setProperty('--rs', box.width.toFixed(0) + 'px');
    } else { H.style.left = ''; H.style.top = ''; pro.rings.className = 'pro-ring'; }
  }
  function prologueEvent(evt) {
    if (evt.what === 'beat' && evt.beat === 'strike') markPrologueSeen();
    renderHud(pollHud());
    if (evt.what === 'wrong' || evt.what === 'fail') { if (!reducedMotion()) proAnim(pro.card, 'shake'); }
    else if (evt.what === 'idle') {
      if (!reducedMotion()) { proAnim(pro.card, 'pulse'); proAnim(pro.hand, 'pulse'); }
      if (evt.skip) proAnim(pro.skip, 'pulse');
    }
  }
  /** On a skip, when the strike begins, and at the end. */
  function markPrologueSeen() {
    if (!save || save.prologueSeen === true) return;
    save.prologueSeen = true;
    commit(false);
  }
  /** TUTORIAL D.6: {from: 'ride' | 'settings'}. Not a run: nothing is driven, banked or counted. */
  function startPrologue(o) {
    const from = o && o.from === 'settings' ? 'settings' : 'ride';
    if (!save || run.active || !G.Game || typeof G.Game.startPrologue !== 'function') return false;
    let cfg = null;
    try { cfg = D().prologueConfig(from); } catch (e) { cfg = null; }
    resetRun(cfg);
    run.prologue = true;
    pro.keys = null;
    show('run');
    let ok = false;
    try { ok = G.Game.startPrologue({ from }) === true; } catch (e) { warn('startPrologue failed', e); }
    if (!ok) {
      run.active = false; run.prologue = false; resetHud();
      if (from === 'ride') launchRun({}); else show('title');
      return false;
    }
    applyGameSettings();
    hud.occKey = '';
    applyLayout();
    renderHud(pollHud());
    startHudPoll();
    return true;
  }
  /** The second tap of a double tap on Skip must not press what stands there next (pause, or a title button). */
  document.addEventListener('click', (e) => { if (e.detail > 0 && performance.now() < pro.quietTill) { e.stopPropagation(); e.preventDefault(); } }, true);
  function skipPrologue() {
    if (!run.prologue) return;
    pro.quietTill = performance.now() + 600;
    if (gameCall('endPrologue', 'skip') !== true && run.prologue) prologueOver({ how: 'skip', from: run.cfg && run.cfg.prologue && run.cfg.prologue.from });
  }
  /** A.5: a first RUN goes on into the real run, a replay goes back to the title. */
  function prologueOver(info) {
    if (!run.prologue) return;
    markPrologueSeen();
    stopHudPoll();
    run.active = false; run.prologue = false; run.pauseSoon = false; run.queue = []; run.lastHud = null;
    removeSkip(); resetHud();
    if (info && info.from === 'settings') show('title');
    else launchRun({});
  }

  const hooks = {
    onPrologueEnd(info) { try { prologueOver(info || {}); } catch (e) { warn('prologue end', e); } },
    onLevelUp(choices) { ensureRun(); enqueue(() => openLevelUp(choices)); },
    onEvent(evt) { try { handleEvent(evt || {}); } catch (e) { warn('event', e); } },
    onHandoff(info) { ensureRun(); enqueue(() => openHandoff(info || {})); },
    onRunEnd(result) { try { finishRun(result || {}); } catch (e) { warn('run end', e); } },
  };

  function biomeName(id) {
    const b = (D().BIOMES || []).find((x) => x.id === id);
    return b ? b.name : '';
  }
  function chestText(reward) {
    if (!reward) return 'A burial urn, emptied.';
    if (typeof reward === 'string') return reward;
    if (reward.text) return reward.text;
    if (reward.kind === 'coins' || reward.coins) return 'Burial urn: +' + fmtInt(reward.amount || reward.coins) + ' drachmae';
    if (reward.kind === 'heal') return 'Burial urn: honey cakes';
    if (reward.id) { const w = weaponOf(reward.id) || blessingOf(reward.id); if (w) return 'Burial urn: ' + w.name; }
    return 'Burial urn opened';
  }
  function handleEvent(evt) {
    if (evt.type === 'prologue') { if (run.prologue) prologueEvent(evt); return; }
    if (run.prologue && !/^(special|ult_seq|ultimate|pause)$/.test(evt.type)) return;      // nothing else may write the save or put up a banner
    switch (evt.type) {
      case 'banner': {
        const t = String(evt.text || '');
        // GODS §4.3: the first fox's tip comes as a core banner too; it is shown once, as a tip (it wraps on phones)
        if (t && t === foxTipText()) { foxTip(); break; }
        hudBanner(t, /^RISE/i.test(t) ? 'rise' : /RIVAL|FINAL BOSS|THRALL/i.test(t) ? 'thrall' : /GRAVES|SURGE|HOOVES/i.test(t) || worldWarning(t) ? 'warn' : '');
        break;
      }
      // GODS §4.6: the Teumessian Fox
      case 'heart_runner_spawned':
        if (evt.firstTip) foxTip();
        break;
      case 'heart_gained':
        ensureRun();
        heartGained(evt);
        break;
      case 'fate_pickup':
        fatePickup(evt);
        break;
      case 'biome': {
        const n = evt.name || biomeName(evt.biomeId);
        if (n) hudBanner(n, 'small');
        break;
      }
      case 'pause':
        if (run.active && curScreen === 'run' && !hfx.playing) show('pause');
        break;
      case 'boss_intro':
        ensureRun();
        enqueue(() => openBossIntro(evt));
        break;
      case 'modal_cleared':
        // a debug jump closed the card or boss banner the player was looking at; drop it without answering
        if (run.active && curScreen === evt.modal && (evt.modal === 'levelup' || evt.modal === 'boss_intro')) {
          if (evt.modal === 'levelup') { lu.picked = true; clearTimeout(lu.autoTimer); } else clearTimeout(bi.timer);
          nextOverlay();
        }
        break;
      case 'boss_defeated': {
        dropBanners();
        if ((bossOf(evt.bossId) || {}).final) run.won = true;      // closed from here on, the run still counts as a clear (E.4)
        // the win plays on the road and the prize card follows: no hand-off, no turn of the music
        if (!settings().shortTurnings) skipPillAfter(num(HWIN().skipAfter, 1), num(HWIN().finishAt, 1.8) - num(HWIN().skipAfter, 1));
        break;
      }
      case 'boss_joined': {
        const rid = evt.runnerId || evt.bossId;
        if (rid && run.beaten.indexOf(rid) < 0) run.beaten.push(rid);
        run.turnings = run.beaten.length;
        if (!save || !rid) break;
        const firstEver = !everBeaten();
        if (save.met.indexOf(rid) < 0) save.met.push(rid);
        save.seenBetrayal[rid] = true;
        commit(false);
        if (firstEver) {
          setTimeout(() => { if (run.active) hudBanner(fmtD(UIT().firstJoin || '{NAME} fights beside you now.', { NAME: runnerName(rid) }), 'tip join', 2600); }, 900);
          setTimeout(() => healthTip(), 4200);
        }
        break;
      }
      case 'health_drop':
        healthTip();
        break;
      // PLAYTEST3 C1: the scenes of a lost fight; a tap or the pill skips them
      case 'boss_kill': {
        ensureRun(); releaseAllButtons(); dropBanners();
        const K = typeof D().bossKill === 'function' ? D().bossKill(evt.bossId) : null;
        skipPillAfter(num(K && K.skipAfter, 0.4), num(evt.sec, 2) - num(K && K.skipAfter, 0.4));
        break;
      }
      case 'final_defeat': {
        ensureRun(); releaseAllButtons(); dropBanners();
        const at = num(D().FINAL_DEFEAT && D().FINAL_DEFEAT.skipAfter, 1);
        skipPillAfter(at, num(evt.sec, 3.6) - at);
        break;
      }
      case 'takeover':
        ensureRun();
        skipPillAfter(0.3, 1);
        break;
      case 'hearts_shatter_all':
        ensureRun();
        shatterAll(evt);
        break;
      case 'world_cleared':
        ensureRun();
        if (save && evt.worldId && run.cleared.indexOf(evt.worldId) < 0) {
          run.cleared.push(evt.worldId);
          clearWorld(evt.worldId, num(run.lastHud && run.lastHud.timeSec, 0), num(run.lastHud && run.lastHud.stages, 0));
          commit(true);
        }
        break;
      case 'boss_order':
        if (save && typeof evt.opener === 'string') { save.lastOpener = evt.opener; commit(false); }
        break;
      case 'chest':
        toast(chestText(evt.reward));
        break;
      // DUEL §2.4: pre-render the stare-down faces during the quiet road part
      case 'boss_planned':
        cutinPlan(evt, false);
        break;
      case 'boss_warning':
        CI.warnAt = Math.round(performance.now());
        cutinPlan(evt, true);
        break;
      // DUEL §3.11: the first-duel tips (once per save)
      case 'duel_tip': {
        const T = (D().DUEL && D().DUEL.tips) || {};
        if (evt.tip === 'jump' && save && save.tips && save.tips.jump) break;
        hudBanner(String(evt.text || ''), 'tip', 1000 * num(T.sec, 1.6));
        { const n = hudEl.querySelector('.hud-banner.tip'); if (n) n.setAttribute('data-tip', String(evt.tip)); }
        if (save && evt.text && String(evt.text) === String(T.clash || 'Tap ATTACK on the GOLD RING to CLASH!') && !save.seenDuelTip) { save.seenDuelTip = true; commit(false); }
        break;
      }
      // the boss's next warning asks for the other answer: the line about the last one goes at once
      case 'duel_tip_off':
        hudEl.querySelectorAll('.hud-banner[data-tip="' + evt.tip + '"]').forEach((n) => n.remove());
        break;
      // DUEL §4.6: the offering is used up as the run starts
      case 'charm_used':
        if (save && evt.blessingId && G.GACHA && typeof G.GACHA.useCharm === 'function') {
          try { if (G.GACHA.useCharm(save, evt.blessingId)) commit(true); } catch (e) { warn('useCharm', e); }
        }
        break;
      // RESTYLE §6.5
      case 'heart_lost':
        ensureRun();
        // a boss-intro card (NEXT RUNNER) never stays over the shatter: drop it without resuming (the shatter resumes)
        if (curScreen === 'boss_intro') { clearTimeout(bi.timer); show('run'); }
        removeSkip();
        heartStart(evt);
        break;
      case 'special': {
        const B = hud.btn && hud.btn.special;
        if (B) { B.node.classList.remove('fired'); void B.node.offsetWidth; B.node.classList.add('fired'); }
        break;
      }
      case 'ult_seq':
        // PLAYTEST1 §5: core draws the ultimate's cut-in band on the canvas; remember it so the old DOM plate is not stacked on it
        if (evt.phase === 'start') hud.ultSeqAt = performance.now();
        // fixer (verify6): a DOM banner (the leg name) must not cover the cut-in band; hidden while the sequence plays
        hud.ultSeqOn = evt.phase !== 'end';
        if (hudEl) hudEl.querySelectorAll('.hud-banner').forEach((n) => n.classList.toggle('under-ult', hud.ultSeqOn));
        clearTimeout(hud.ultSeqT);
        if (hud.ultSeqOn) hud.ultSeqT = setTimeout(() => { hud.ultSeqOn = false; if (hudEl) hudEl.querySelectorAll('.hud-banner.under-ult').forEach((n) => n.classList.remove('under-ult')); }, 1200);
        break;
      case 'ultimate':
        if (run.active && curScreen === 'run' && !(performance.now() - num(hud.ultSeqAt, -1e9) < 1500)) ultCutIn(evt.runnerId);
        break;
      case 'boss_hit_big':
        if (hud.bBar && !reducedMotion()) { hud.bBar.classList.remove('big'); void hud.bBar.offsetWidth; hud.bBar.classList.add('big'); }
        break;
      case 'deny':
        if (run.active && curScreen === 'run') denyButton(evt.button || 'special');
        break;
      default: break;
    }
  }
  const HRD = () => D().HEART_RUNNER || {};
  function foxTipText() { return String(HRD().firstTip || 'A heart! Catch the Teumessian Fox before it escapes!'); }
  /** The first fox of a save: its tip as a banner, once (core's banner and its spawn event both ask for it). */
  function foxTip() {
    const t = performance.now();
    if (t - num(hud.foxTipAt, -1e9) < 4000) return;
    hud.foxTipAt = t;
    hudBanner(foxTipText(), 'tip fox', 3600);
  }
  const HWIN = () => (D().HANDOFF && D().HANDOFF.win) || {};
  function everBeaten() { return Object.keys(save.seenBetrayal).length > 0 || save.stats.mostTurnings > 0; }
  /** A one-time tip of the save (save.tips[key]); true when it was shown now. */
  function tipOnce(key, text, sec) {
    if (!save || !text || run.prologue) return false;
    if (!isObj(save.tips)) save.tips = {};
    if (save.tips[key] === true) return false;
    save.tips[key] = true;
    commit(false);
    if (sec) hudBanner(text, 'tip', sec * 1000);
    return true;
  }
  function healthTip() { if (run.active && curScreen === 'run') tipOnce('health', UIT().healthTip || 'Beating a boss restores health. Fallen enemies sometimes drop ambrosia.', 3.6); }
  /** PLAYTEST3 C2.4: a cleared world: its record, and the next row unlocked at once, shipped or not. */
  function clearWorld(id, sec, stages) {
    const first = !(num((save.worlds[id] || {}).cleared, 0) > 0);
    const w = save.worlds[id] = Object.assign({ cleared: 0, bestSec: 0, bestStage: 0, firstAt: 0 }, save.worlds[id]);
    w.cleared = num(w.cleared, 0) + 1;
    if (sec > 0) w.bestSec = w.bestSec > 0 ? Math.min(w.bestSec, sec) : sec;
    w.bestStage = Math.max(num(w.bestStage, 0), num(stages, 0));
    if (!(w.firstAt > 0)) w.firstAt = now();
    const nx = typeof D().nextWorld === 'function' ? D().nextWorld(id) : null;
    if (nx) save.worlds[nx.id] = Object.assign({}, save.worlds[nx.id], { unlocked: true });
    save.worlds[id].seen = true;
    // WORLDS A.6: the first clear chooses the next world; a repeat leaves the choice alone
    if (first && nx && mayStart(nx.id)) save.world = nx.id;
    run.firstClear = first;
    return first;
  }
  /** The skip pill `at` seconds from now, for `sec` seconds. */
  function skipPillAfter(at, sec) {
    clearTimeout(run.skipTimer);
    run.skipTimer = setTimeout(() => showSkipPill(sec), 1000 * at + 60);
  }
  function removeSkip() {
    clearTimeout(run.skipTimer);
    hudEl.querySelectorAll('.skip-pill').forEach((n) => n.remove());
  }
  function showSkipPill(sec) {
    if (!run.active || run.inCard) return;
    removeSkip();
    const b = button('Skip \u203A', 'small hit skip-pill', () => { skipTurning(); removeSkip(); });
    b.setAttribute('data-action', 'skip');
    hudEl.appendChild(b);
    run.skipTimer = setTimeout(removeSkip, 1000 * clamp(num(sec, 3), 0.4, 6));
  }
  function skipTurning() {
    for (const n of ['skip', 'skipTurning']) {
      if (G.Game && typeof G.Game[n] === 'function') { gameCall(n); return; }
    }
  }

  /* ---------------------------------------------------------------- boss intro: the stare-down (DUEL §2) */
  // A split-screen cut-in on #cutin inside #scr-boss_intro: the thrall boss's face slides in from the right (top
  // panel, glaring down), then the runner's (bottom panel, glaring up). The faces are drawn once into offscreen
  // canvases during the road (one per idle slot, at boss_planned); per frame there is one flat dim, two drawImage,
  // a few strokes and discs. Real time, not sim time. Tap or Enter skips to the exit; keys never reach core.
  const bi = { timer: 0 };
  const SD = () => D().STAREDOWN || {};
  const CI = {
    cv: null, ctx: null, raf: 0, playing: false, t0: 0, ms: 0, k: 1, final: false, escal: null, line: '', reduced: false, skipped: false, done: false,
    top: null, bot: null, W: 0, H: 0, ph: 0, sounds: {}, embers: null, lastTap: 0, swallow: new Set(), frames: 0,
    plan: null, panels: {}, queue: [], idle: 0, urgent: false, renders: [], evt: null,
  };
  /** The panel rects (GODS §5): the two panels fill the screen, each running off its own edge by `bleed`; the seam
   *  gap stays in the middle. A data block still carrying the old `phFrac` (and no `fill`) keeps the old layout. */
  function cutinGeom(W, H) {
    const g = SD().geometry || {};
    const gap = num(g.gap, 8), bleed = num(g.bleed, 16), slant = num(g.slantFrac, 0.02) * W;
    if (g.fill === false || (g.phFrac && g.fill !== true)) {
      const pf = g.phFrac || { portrait: 0.43, landscape: 0.46 };
      const ph0 = Math.round((H > W ? num(pf.portrait, 0.43) : num(pf.landscape, 0.46)) * H);
      return { W, H, ph: ph0, bleed, slant, gap, topY: Math.round(0.5 * H - ph0 - gap / 2), botY: Math.round(0.5 * H + gap / 2), fill: false };
    }
    const half = Math.round(H / 2 - gap / 2);
    const ph = half + bleed;
    // the lean never uncovers a corner: on a wide landscape screen slantFrac × W could outrun the bleed
    return { W, H, ph, bleed, slant: Math.min(slant, Math.max(0, bleed - 2)), gap, topY: -bleed, botY: Math.round(H / 2 + gap / 2), fill: true };
  }
  function cutinViewport() {
    const W = Math.max(1, appBox().w), H = Math.max(1, appBox().h);
    return { W, H };
  }
  const faceKey = (id, look, W, ph) => id + ':' + look + ':' + W + 'x' + ph;
  /** One face picture into an offscreen canvas ((W + 32) × ph CSS px at dpr ≤ 1.5). */
  function renderFace(id, look, W, ph) {
    const g = SD().geometry || {};
    const fd = Math.min(num(g.faceDpr, 1.5), Math.max(1, window.devicePixelRatio || 1));
    const w = W + 2 * num(g.bleed, 16);
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * fd)); c.height = Math.max(1, Math.round(ph * fd));
    const x = c.getContext('2d');
    if (!x) return null;
    x.setTransform(c.width / w, 0, 0, c.height / ph, 0, 0);
    const down = look === 'down';
    let ok = false;
    if (G.ART && typeof G.ART.drawFaceCloseup === 'function') {
      try { x.save(); G.ART.drawFaceCloseup(x, id, w, ph, { look, thrall: down, glare: 1, bg: true }); x.restore(); ok = true; } catch (e) { warn('drawFaceCloseup', e); ok = false; }
    }
    if (!ok) return null;
    CI.renders.push({ id, look, at: Math.round(performance.now()), stage: (run.lastHud && run.lastHud.stage) || null, frame: CI.frames });
    if (CI.renders.length > 20) CI.renders.shift();
    return c;
  }
  function bossStageOn() { return !!(run.active && run.lastHud && run.lastHud.stage === 'boss'); }
  /** boss_planned (urgent false) / boss_warning (urgent true): queue the two faces of the coming cut-in. */
  function cutinPlan(evt, urgent) {
    const top = evt.bossRunnerId || (bossOf(evt.bossId) && bossOf(evt.bossId).runner) || evt.bossId;
    const bot = evt.runnerId || (run.lastHud && run.lastHud.runner && run.lastHud.runner.id) || FIRST();
    if (!top) return;
    if (!CI.plan || CI.plan.top !== top || CI.plan.bot !== bot) { CI.plan = { top, bot }; CI.panels = {}; }
    cutinQueue(urgent);
  }
  function cutinQueue(urgent) {
    if (!CI.plan) return;
    const { W, H } = cutinViewport();
    const g = cutinGeom(W, H);
    // a resize leaves pictures of the old size behind: keep only this size's
    const tail = ':' + W + 'x' + g.ph;
    for (const key in CI.panels) if (key.slice(-tail.length) !== tail) delete CI.panels[key];
    CI.queue = [[CI.plan.top, 'down'], [CI.plan.bot, 'up']].filter(([id, look]) => !CI.panels[faceKey(id, look, W, g.ph)]).map(([id, look]) => ({ id, look, W, ph: g.ph }));
    if (urgent) CI.urgent = true;
    cutinPump();
  }
  function cutinPump() {
    if (CI.idle || !CI.queue.length) return;
    const step = () => {
      CI.idle = 0;
      if (!CI.queue.length) return;
      if (CI.playing || (bossStageOn() && !CI.urgent)) { CI.queue = []; return; }
      const j = CI.queue.shift();
      const c = renderFace(j.id, j.look, j.W, j.ph);
      if (c) { CI.panels[faceKey(j.id, j.look, j.W, j.ph)] = c; cutinWarm(c); }
      if (CI.queue.length) cutinPump();      // the next face in a later slot, never in the same frame
      else CI.urgent = false;
    };
    if (CI.urgent) CI.idle = requestAnimationFrame(() => { CI.idle = 0; setTimeout(step, 0); }) || 1;
    else if (typeof window.requestIdleCallback === 'function') CI.idle = window.requestIdleCallback(() => requestAnimationFrame(() => setTimeout(step, 0)), { timeout: 2000 }) || 1;
    else CI.idle = setTimeout(() => requestAnimationFrame(() => setTimeout(step, 0)), 200) || 1;
  }
  function cutinDropPanels() { CI.panels = {}; CI.queue = []; }
  /** The one #cutin canvas, kept between cut-ins (no new backing store at the boss's arrival). */
  function cutinCanvas() {
    if (!CI.cv) {
      const cv = el('canvas'); cv.id = 'cutin'; cv.setAttribute('aria-hidden', 'true');
      CI.cv = cv; CI.ctx = cv.getContext('2d');
    }
    return CI.cv;
  }
  function cutinSize(W, H) {
    const cv = cutinCanvas();
    const d = Math.min(num(SD().geometry && SD().geometry.canvasDpr, 2), dprOf());
    const w = Math.round(W * d), h = Math.round(H * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    CI.d = d;
  }
  /** In the face's idle slot: size the overlay and draw the new picture into it once (hidden), so the first frame
   *  of the cut-in pays no allocation or upload. */
  function cutinWarm(c) {
    try {
      const { W, H } = cutinViewport();
      cutinSize(W, H);
      const x = CI.ctx;
      if (!x || CI.playing) return;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.drawImage(c, 0, 0);
      x.clearRect(0, 0, CI.cv.width, CI.cv.height);
    } catch (e) { /* the first frame pays instead */ }
  }
  const easeOutBack = (t, s) => { const c1 = s, c3 = c1 + 1; const u = t - 1; return 1 + c3 * u * u * u + c1 * u * u; };
  const easeInCubic = (t) => t * t * t;
  const cl01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

  function openBossIntro(evt) {
    // a heart shatter is playing: no card over it (heartFinish resumes the game; the boss arrives without its banner)
    if (hfx.playing) { nextOverlay(); return; }
    const rid = evt.runnerId || evt.bossId;
    const bd = bossOf(rid) || bossOf(evt.bossId);
    const mountId = evt.mountId || (bd && bd.mountId);
    const first = !save.seenBossIntro;
    const me = (run.lastHud && run.lastHud.runner && run.lastHud.runner.id) || (CI.plan && CI.plan.bot) || run.chain[run.chain.length - 1] || FIRST();
    const fin = evt.final !== undefined ? !!evt.final : !!(bd && bd.final);
    const lh = run.lastHud && run.lastHud.boss;
    const escal = isObj(evt.escal) ? evt.escal : (lh && lh.escal) || { n: Math.max(1, num(evt.leg, num(run.lastHud && run.lastHud.leg, 1))), hpPct: 0, dmgPct: 0 };
    // the first final boss of a save: the line about the one chance, for the length of the cut-in
    const line = fin && tipOnce('final', UIT().finalTip || 'If he beats you, the run ends.') ? UIT().finalTip : '';
    show('boss_intro', { rid, mountId, first, me, final: fin, escal, line });
    music('boss');
    musicState({ bossId: rid });
    runnerStat(rid).met++;
    if (first) save.seenBossIntro = true;
    commit(false);
    cutinStart(rid, me, { final: fin, escal, line });
  }
  builders.boss_intro = (root, p) => {
    clear(root);
    const cv = cutinCanvas();
    root.appendChild(cv);
    // for screen readers (the cut-in itself is a picture): who stares you down
    const sr = el('div', 'sr-only', p && p.rid ? bossTitleOf(p.rid) + (p.final ? ', final boss, one chance' : p.escal ? ', boss ' + p.escal.n : '') + (p.line ? '. ' + p.line : '') + (p.me ? ' \u2014 ' + runnerName(p.me).toUpperCase() : '') : '');
    sr.setAttribute('role', 'status');
    root.appendChild(sr);
    root.onpointerdown = (e) => { CI.lastTap = performance.now(); if (e && e.cancelable) e.preventDefault(); cutinTap(); };
    root.onclick = () => { if (performance.now() - CI.lastTap < 600) return; cutinTap(); };
  };
  leavers.boss_intro = () => {
    clearTimeout(bi.timer);
    if (scr.boss_intro) { scr.boss_intro.onclick = null; scr.boss_intro.onpointerdown = null; }
    cutinStop();
  };
  /** The final boss's colours (WORLDS C.5: panel, embers and tag from his `stare`), over the shared final block. */
  const FIN = () => Object.assign({}, SD().final, CI.final && CI.top && typeof D().finalLook === 'function' ? D().finalLook(CI.top.id) : null);
  function cutinReduced() { return reducedMotion() || settings().shake === 'off'; }
  function cutinStart(topId, botId, o) {
    o = o || {};
    const { W, H } = cutinViewport();
    const g = cutinGeom(W, H);
    CI.W = W; CI.H = H; CI.ph = g.ph; CI.g = g;
    // a boss that came without its warning (no idle slot yet): the face is drawn now, before the clock starts
    const face = (id, look) => { const k = faceKey(id, look, W, g.ph); return CI.panels[k] || (CI.panels[k] = renderFace(id, look, W, g.ph)); };
    CI.top = { id: topId, img: face(topId, 'down') };
    CI.bot = { id: botId, img: face(botId, 'up') };
    CI.k = 1; CI.final = !!o.final; CI.escal = o.escal || null; CI.line = o.line || '';
    CI.reduced = cutinReduced();
    CI.playing = true; CI.done = false; CI.skipped = false; CI.sounds = {}; CI.frames = 0; CI.drawMax = 0; CI.drawSum = 0;
    CI.t0 = performance.now(); CI.ms = 0;
    CI.queue = [];
    // embers: a fixed scatter per panel (no allocation per frame)
    const n = num(SD().embersPerPanel, 24);
    CI.embers = [];
    for (let i = 0; i < n * 2; i++) CI.embers.push({ top: i < n, x: Math.random(), y: Math.random(), v: 0.25 + Math.random() * 0.5, r: 2 + Math.random() * 2, ph: Math.random() * 6.28 });
    cutinSize(W, H);
    CI.cv.style.display = 'block';
    CI.drawMs = [];
    clearTimeout(bi.timer);
    bi.timer = setTimeout(() => { if (CI.playing) cutinEnd(false); }, cutinTotal() + 1500);
    cancelAnimationFrame(CI.raf);
    cutinFrame();
  }
  const cutinT = (ms) => ms * CI.k;
  /** The final boss's stare-down holds longer (PLAYTEST3 C3.5): the same entrance and exit, a longer middle. */
  const cutinExtra = () => (CI.final ? Math.max(0, num(SD().finalTotalMs, 2200) - num(SD().totalMs, 1400)) : 0);
  function cutinTotal() { return cutinExtra() + (CI.reduced ? cutinT(num(SD().reduced && SD().reduced.totalMs, 1200)) : cutinT(num(SD().totalMs, 1400))); }
  function cutinExitAt() { return cutinExtra() + (CI.reduced ? cutinT(num(SD().reduced && SD().reduced.outAtMs, 1000)) : cutinT(num(SD().skipToMs, 1080))); }
  function cutinPhase(ms) {
    if (!CI.playing) return null;
    const k = CI.k;
    if (ms >= cutinExitAt()) return 'out';
    if (CI.reduced) return ms < 200 * k ? 'in1' : ms < 350 * k ? 'in2' : 'hold';
    return ms < 240 * k ? 'in1' : ms < 440 * k ? 'in2' : 'hold';
  }
  function cutinTap() {
    if (!CI.playing) return;
    const ms = performance.now() - CI.t0;
    const ex = cutinExitAt();
    if (CI.final && ms < num(SD().finalSkipAfterMs, 800)) return;
    CI.skipped = true;
    if (ms < ex) CI.t0 = performance.now() - ex;       // jump to the exit; it plays, then the run resumes
    else cutinEnd(false);                              // a second tap: at once
  }
  function cutinOnce(key, fn) { if (!CI.sounds[key]) { CI.sounds[key] = true; fn(); } }
  function cutinFrame() {
    CI.raf = 0;
    if (!CI.playing) return;
    const ms = performance.now() - CI.t0;
    CI.ms = ms; CI.frames++;
    const S = SD().sounds || {};
    const k = CI.k;
    cutinOnce('sting', () => sfx(S.sting || 'stare_sting'));
    if (!CI.reduced) {
      if (ms >= 240 * k) cutinOnce('slam1', () => sfx(S.slam || 'stare_slam', { pitch: 1 }));
      if (ms >= 440 * k) cutinOnce('slam2', () => sfx(S.slam || 'stare_slam', { pitch: 0.9 }));
      if (ms >= 520 * k && ms < cutinExitAt()) cutinOnce('glint', () => sfx(S.glint || 'stare_glint'));
      if (ms >= cutinExitAt()) cutinOnce('whoosh', () => sfx(S.whoosh || 'stare_whoosh'));
    } else {
      if (ms >= 200 * k) cutinOnce('slam1', () => sfx(S.slam || 'stare_slam', { pitch: 1 }));
      if (ms >= 350 * k) cutinOnce('slam2', () => sfx(S.slam || 'stare_slam', { pitch: 0.9 }));
      if (ms >= 520 * k && ms < cutinExitAt()) cutinOnce('glint', () => sfx(S.glint || 'stare_glint'));
    }
    if (ms >= num(SD().tags && SD().tags.atMs, 600) && ms < cutinExitAt() && (CI.final || num(CI.escal && CI.escal.n, 1) >= 2)) cutinOnce('escal', () => sfx('boss_escalate'));
    if (ms >= cutinTotal()) { cutinEnd(false); return; }
    const td = performance.now();
    try { cutinDraw(ms); } catch (e) { warn('cut-in', e); }
    const dd = performance.now() - td;
    CI.drawMax = Math.max(CI.drawMax || 0, dd); CI.drawSum = (CI.drawSum || 0) + dd;
    if (CI.drawMs && CI.drawMs.length < 200) CI.drawMs.push(dd);
    CI.raf = requestAnimationFrame(cutinFrame);
  }
  /** The panel's parallelogram: top edge shifted right by the slant (it leans right, almost square). */
  function panelPath(x, x0, y0, w, h, sl) {
    x.beginPath();
    x.moveTo(x0 + sl, y0); x.lineTo(x0 + w + sl, y0); x.lineTo(x0 + w, y0 + h); x.lineTo(x0, y0 + h); x.closePath();
  }
  function cutinDraw(ms) {
    const x = CI.ctx, g = CI.g, W = CI.W, H = CI.H, ph = g.ph, k = CI.k;
    if (!x) return;
    const ink = (SD().geometry && SD().geometry.ink) || '#1A1020';
    x.setTransform(CI.d, 0, 0, CI.d, 0, 0);
    x.clearRect(0, 0, W, H);
    const total = cutinTotal(), exitAt = cutinExitAt();
    // the flat dim: the world shows through (never a black bar)
    const dimA = num(SD().dim && SD().dim.alpha, 0.45);
    let a = ms < 120 * k ? dimA * ms / (120 * k) : dimA;
    if (ms > exitAt) a = dimA * (1 - cl01((ms - exitAt) / Math.max(1, total - exitAt)));
    x.fillStyle = 'rgba(26, 16, 32, ' + a.toFixed(3) + ')';
    x.fillRect(0, 0, W, H);
    // overlay-only shake on the two slams (never the game's own trauma)
    let shx = 0;
    if (!CI.reduced) {
      [240, 440].forEach((t) => { const p = (ms - t * k) / 120; if (p >= 0 && p < 1) shx += num(SD().slamShakePx, 8) * (1 - p) * Math.cos(p * Math.PI * 3); });
    }
    x.save();
    x.translate(shx, 0);
    const pw = W + 2 * g.bleed;
    const x0 = -g.bleed;
    // panel offsets and alphas
    let offT = 0, offB = 0, alT = 1, alB = 1;
    if (CI.reduced) {
      alT = cl01(ms / (150 * k)); alB = cl01((ms - 200 * k) / (150 * k));
      if (ms > exitAt) { const f = 1 - cl01((ms - exitAt) / (200 * k)); alT *= f; alB *= f; }
    } else {
      const ov = num(SD().ease && SD().ease.overshoot, 1.6);
      offT = ms < 240 * k ? 1.1 * W * (1 - easeOutBack(cl01(ms / (240 * k)), ov)) : 0;
      offB = ms < 200 * k ? -1.1 * W : ms < 440 * k ? -1.1 * W * (1 - easeOutBack(cl01((ms - 200 * k) / (240 * k)), ov)) : 0;
      if (ms > exitAt) {
        const e = easeInCubic(cl01((ms - exitAt) / (240 * k)));
        offT = -1.1 * W * e; offB = 1.1 * W * e;
      }
    }
    const push = CI.reduced ? 1 : 1 + 0.06 * cl01((ms - 440 * k) / Math.max(1, exitAt - 440 * k));
    const drawPanel = (P, y0, off, al, down) => {
      if (al <= 0.001 || off >= W + g.bleed || off <= -(W + g.bleed + g.slant)) return;
      x.save();
      x.globalAlpha = al;
      panelPath(x, x0 + off, y0, pw, ph, g.slant);
      x.save();
      x.clip();
      if (P.img) {
        const ex = x0 + off + pw * (down ? 0.56 : 0.44), ey = y0 + ph * (down ? 0.62 : 0.40);
        x.translate(ex, ey); x.scale(push, push); x.translate(-ex, -ey);
        x.drawImage(P.img, x0 + off, y0, pw, ph);
      } else {
        const r = runnerOf(P.id);
        x.fillStyle = down ? (CI.final ? FIN().panel || '#6E1420' : '#3B1F5C') : ((r && (r.color || (r.palette && r.palette.banner))) || '#E8873A');
        x.fillRect(x0 + off, y0, pw + g.slant, ph);
      }
      x.restore();
      // ink outline: full bleed strokes only the seam edge (top panel's bottom, bottom panel's top); the
      // off-screen edges are not stroked
      x.strokeStyle = ink; x.lineWidth = num(SD().geometry && SD().geometry.outline, 4);
      if (!g.fill || !down) { x.beginPath(); x.moveTo(x0 + off + g.slant, y0); x.lineTo(x0 + off + pw + g.slant, y0); x.stroke(); }
      if (!g.fill || down) { x.beginPath(); x.moveTo(x0 + off, y0 + ph); x.lineTo(x0 + off + pw, y0 + ph); x.stroke(); }
      x.restore();
    };
    // speed lines behind the sliding panels
    if (!CI.reduced) {
      const lines = num(SD().speedLines, 10);
      x.strokeStyle = 'rgba(255, 255, 255, 0.55)'; x.lineWidth = 2;
      if (ms < 300 * k) {
        x.beginPath();
        for (let i = 0; i < lines; i++) { const ly = g.topY + ph * (i + 0.5) / lines; const lx = (W + 40) * (1 - cl01(ms / (300 * k))) + ((i * 53) % 90); x.moveTo(lx + Math.max(0, offT), ly); x.lineTo(lx + Math.max(0, offT) + 60 + (i % 3) * 30, ly); }
        x.stroke();
      }
      if (ms > 200 * k && ms < 500 * k) {
        x.beginPath();
        for (let i = 0; i < lines; i++) { const ly = g.botY + ph * (i + 0.5) / lines; const lx = -(W + 40) * (1 - cl01((ms - 200 * k) / (300 * k))) + W - ((i * 53) % 90); x.moveTo(lx + Math.min(0, offB), ly); x.lineTo(lx + Math.min(0, offB) - 60 - (i % 3) * 30, ly); }
        x.stroke();
      }
    }
    CI.lastOff = [Math.round(offT * 10) / 10, Math.round(offB * 10) / 10, Math.round(shx * 10) / 10];
    drawPanel(CI.top, g.topY, offT, alT, true);
    drawPanel(CI.bot, g.botY, offB, alB, false);
    // the seam: a white slash with ink either side, once both panels are in
    if ((CI.reduced ? ms >= 350 * k : ms >= 440 * k) && ms < exitAt) {
      const ys = g.topY + ph, h2 = g.botY - ys;
      x.fillStyle = (SD().geometry && SD().geometry.seam) || '#FFFFFF';
      x.fillRect(0, ys + 2, W, Math.max(0, h2 - 4));
      x.fillStyle = ink;
      x.fillRect(0, ys, W, 2); x.fillRect(0, ys + h2 - 2, W, 2);
    }
    if (!CI.reduced) {
      // slam sparks at the leading edge
      [[240, g.topY + ph * 0.5, 10, 1], [440, g.botY + ph * 0.5, W - 10, -1]].forEach(([t, sy, sx, dir]) => {
        const p = (ms - t * k) / 200;
        if (p < 0 || p >= 1) return;
        x.fillStyle = 'rgba(255, 255, 255, ' + (1 - p).toFixed(3) + ')';
        for (let i = 0; i < num(SD().slamSparks, 6); i++) {
          const an = (i / 6 - 0.5) * 2.2 + (dir < 0 ? Math.PI : 0);
          const d = 10 + p * 46;
          x.beginPath(); x.arc(sx + Math.cos(an) * d, sy + Math.sin(an) * d, 3 * (1 - p) + 1, 0, TAU); x.fill();
        }
      });
      // embers in the hold
      if (ms > 440 * k && ms < exitAt + 120 * k) {
        const top = CI.final ? FIN().embers || '#FF5A2E' : (SD().top && SD().top.embers) || '#5CF2D6', bot = (SD().bottom && SD().bottom.embers) || '#FF9A3D';
        const tt = (ms - 440 * k) / 1000;
        x.globalAlpha = 0.85;
        for (let i = 0; i < CI.embers.length; i++) {
          const e = CI.embers[i];
          const y0 = e.top ? g.topY : g.botY;
          const yy = y0 + e.r + 6 + (ph - 2 * e.r - 12) * (1 - ((e.y + tt * e.v) % 1));   // inside the panel
          const xx = (e.x * W + Math.sin(tt * 3 + e.ph) * 8) + (e.top ? offT : offB);
          x.fillStyle = e.top ? top : bot;
          x.beginPath(); x.arc(xx, yy, e.r, 0, TAU); x.fill();
        }
        x.globalAlpha = 1;
      }
      // eye glints (a 4-point star on the near eye of each face)
      if (ms >= 520 * k && ms < 680 * k) {
        const p = (ms - 520 * k) / (160 * k), r = 12 * Math.sin(p * Math.PI);
        const star = (sx, sy) => { x.beginPath(); x.moveTo(sx, sy - r); x.lineTo(sx + r * 0.22, sy - r * 0.22); x.lineTo(sx + r, sy); x.lineTo(sx + r * 0.22, sy + r * 0.22); x.lineTo(sx, sy + r); x.lineTo(sx - r * 0.22, sy + r * 0.22); x.lineTo(sx - r, sy); x.lineTo(sx - r * 0.22, sy - r * 0.22); x.closePath(); x.fill(); };
        x.fillStyle = '#FFFFFF';
        star(x0 + pw * 0.56 - ph * 0.15 * push, g.topY + ph * 0.62 - 4);
        star(x0 + pw * 0.44 + ph * 0.15 * push, g.botY + ph * 0.40 - 4);
      }
    }
    // name tags
    const tagAt = CI.reduced ? 350 * k : 600 * k;
    if (ms >= tagAt) {
      const p = CI.reduced ? 1 : cl01((ms - tagAt) / (120 * k));
      const sc = CI.reduced ? 1 : (p < 0.6 ? 1.15 * p / 0.6 : 1.15 - 0.15 * (p - 0.6) / 0.4);
      const tagAl = CI.reduced ? (ms > exitAt ? alT : 1) : 1;
      const big = W < 600 ? 22 : 26;
      const tag = (text, tx, ty, align, color, size) => {
        x.save(); x.globalAlpha = tagAl; x.translate(tx, ty); x.scale(sc, sc);
        x.font = size + "px 'Lilita One', 'Arial Black', sans-serif"; x.textAlign = align; x.textBaseline = 'alphabetic';
        x.lineJoin = 'round'; x.lineWidth = num(SD().tags && SD().tags.stroke, 5) * 2; x.strokeStyle = ink; x.strokeText(text, 0, 0);
        x.fillStyle = color; x.fillText(text, 0, 0); x.restore();
      };
      const TT = SD().tags || {};
      const E = CI.escal || { n: 1 }, bottom = g.topY + ph - 12;
      // the pill under the boss's name: BOSS n with skulls and how much harder he is, or FINAL BOSS / ONE CHANCE
      const pillH = CI.final ? 52 : num(E.n, 1) >= 2 && (num(E.hpPct, 0) > 0 || num(E.dmgPct, 0) > 0) ? 43 : 25;
      if (typeof ART().drawBossTag === 'function') {
        x.save(); x.globalAlpha = tagAl; x.translate(16 + offT, bottom - pillH); x.scale(sc, sc);
        ART().drawBossTag(x, 0, 0, { n: E.n, hpPct: E.hpPct, dmgPct: E.dmgPct, final: CI.final, bossId: CI.top.id, align: 'left', scale: 1 });
        x.restore();
      }
      const nameY = bottom - pillH - 12;
      const title = (CI.final && typeof D().finalBossName === 'function' ? D().finalBossName(CI.top.id) : runnerName(CI.top.id)).toUpperCase();
      tag(title, 16 + offT, nameY, 'left', '#FFFFFF', title.length > 14 ? Math.min(big, 20) : big);
      if (!CI.final) tag(TT.thrallTag || 'RIVAL', 16 + offT, nameY - big - 2, 'left', TT.thrallColor || '#5CF2D6', 14);
      tag(runnerName(CI.bot.id).toUpperCase(), W - 16 + offB, g.botY + 14 + big, 'right', '#FFFFFF', big);
      if (CI.line && ms < exitAt) tag(CI.line, W / 2, H - insetPx('--sab') - 26, 'center', FIN().tag2Color || '#FFC83D', Math.min(20, W / 19));
    }
    x.restore();
  }
  /** End of the cut-in (or a tab hidden mid-way: `now`): hide the overlay, resume, drop the cached faces. */
  function cutinEnd() {
    if (!CI.playing) return;
    cutinStop();
    closeBossIntro();
  }
  function cutinStop() {
    CI.playing = false;
    if (CI.raf) cancelAnimationFrame(CI.raf);
    CI.raf = 0;
    if (CI.cv) { CI.cv.style.display = 'none'; try { CI.ctx.setTransform(1, 0, 0, 1, 0, 0); CI.ctx.clearRect(0, 0, CI.cv.width, CI.cv.height); } catch (e) { /* ignore */ } }
    if (CI.top || CI.bot) { CI.top = null; CI.bot = null; cutinDropPanels(); }
  }
  /** Keys during the cut-in never reach core (and their keyups neither); Enter skips; Space and Escape do nothing. */
  function cutinKeys(e) {
    if (e.type === 'keydown') {
      if (!CI.playing) return;
      CI.swallow.add(e.code || e.key);
      if ((e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter') && !e.repeat) cutinTap();
      e.preventDefault(); e.stopImmediatePropagation();
    } else if (e.type === 'keyup') {
      const c = e.code || e.key;
      if (CI.playing || CI.swallow.has(c)) { CI.swallow.delete(c); e.preventDefault(); e.stopImmediatePropagation(); }
    }
  }
  function insetPx(name) { const p = appEl && hud.btns ? parseFloat(getComputedStyle(hud.btns)[name === '--sab' ? 'bottom' : 'right']) : 0; return num(p, 0); }
  function closeBossIntro() {
    if (curScreen !== 'boss_intro') return;
    clearTimeout(bi.timer);
    if (CI.playing) cutinStop();
    gameCall('resume');
    gameCall('clearButtons');
    nextOverlay();
  }

  /* ---------------------------------------------------------------- level-up (§12.6) */
  const lu = { choices: [], openedAt: 0, autoTimer: 0, picked: false, due: false, downAt: 0 };
  /** A pointer click counts only if its press began after the cards appeared (a thumb held while steering does not pick); keys always count. */
  const freshPress = (ev) => !ev || ev.detail === 0 || lu.downAt > lu.openedAt;
  const LOCK_MS = () => 1000 * num(D().LEVELUP && D().LEVELUP.inputLockSec, 0.35);
  function openLevelUp(choices) {
    lu.choices = Array.isArray(choices) ? choices.slice() : [];
    if (Array.isArray(choices) && typeof choices.rerolls === 'number') run.rerolls = choices.rerolls;
    lu.picked = false;
    const tagged = !!(choices && (choices.due || choices.betrayersDue || choices.reason === 'due' || choices.source === 'due'));
    lu.due = tagged;
    if (!lu.choices.length) { gameCall('applyChoice', takeChoice()); nextOverlay(); return; }
    show('levelup');
  }
  builders.levelup = (root) => renderLevelUp(root, false);
  leavers.levelup = () => { clearTimeout(lu.autoTimer); };
  function ownedLevel(kind, id, h) {
    const list = h ? (kind === 'weapon' ? h.weapons : h.blessings) : null;
    if (!Array.isArray(list)) return 0;
    const base = kind === 'weapon' ? weaponBase(id) : id;
    const f = list.find((x) => x && (x.id === id || (kind === 'weapon' && weaponBase(x.id) === base)));
    return f ? Math.max(1, num(f.level, 1)) : 0;
  }
  function cardInfo(c, h) {
    const L = D().LEVELUP || {};
    const fill = L.fillers || {};
    const lvTxt = (from, to) => fmtD(L.levelText || 'Lv {from} \u2192 {to}', { from, to });
    const out = { kind: 'ui', id: 'star', name: c.title || '', lv: '', isNew: false, desc: c.desc || '' };
    const k = c.kind;
    if (k === 'weapon_new' || k === 'weapon_up' || k === 'evolve' || k === 'weapon') {
      const w = weaponOf(c.id);
      out.kind = 'weapon'; out.id = c.id;
      out.name = out.name || (w ? w.name : c.id);
      const cur = ownedLevel('weapon', c.id, h);
      if (k === 'evolve') { out.lv = 'APOTHEOSIS'; out.desc = out.desc || (w && w.desc) || ''; }
      else if (k === 'weapon_new' || !cur) { out.lv = L.newText || 'NEW'; out.isNew = true; out.desc = out.desc || (w && w.desc) || ''; }
      else {
        const to = Math.max(cur + 1, num(c.level, cur + 1));
        out.lv = lvTxt(cur, to);
        out.desc = out.desc || (w && Array.isArray(w.levelText) && w.levelText[to - 1]) || '';
      }
    } else if (k === 'blessing' || k === 'blessing_new' || k === 'blessing_up') {
      const b = blessingOf(c.id);
      out.kind = 'blessing'; out.id = c.id;
      out.name = out.name || (b ? b.name : c.id);
      const cur = ownedLevel('blessing', c.id, h);
      if (!cur) { out.lv = L.newText || 'NEW'; out.isNew = true; }
      else out.lv = lvTxt(cur, Math.max(cur + 1, num(c.level, cur + 1)));
      out.desc = out.desc || (b && b.desc) || '';
    } else if (k === 'heal') {
      out.kind = 'ui'; out.id = 'heart';
      out.name = out.name || (fill.heal && fill.heal.name) || 'Honey Cake';
      out.desc = out.desc || (fill.heal && fill.heal.desc) || 'Heal 30% of max HP';
    } else if (k === 'coins') {
      out.kind = 'ui'; out.id = 'coin';
      out.name = out.name || (fill.coins && fill.coins.name) || 'Drachma Pouch';
      let n = 25;
      try { n = D().pouchCoins ? D().pouchCoins(num(h && h.leg, 1)) : 25 * num(h && h.leg, 1); } catch (e) { /* default */ }
      out.desc = out.desc || fmtD((fill.coins && fill.coins.desc) || '+{n} drachmae', { n: fmtInt(n) });
    }
    return out;
  }
  /** Autopilot card priority (DESIGN §3.7): Apotheosis > slot A below L5 > owned weapon below L5 > new weapon > owned blessing > new blessing > filler. */
  function autoPick(choices, h) {
    const rank = (c) => {
      const k = c.kind;
      if (k === 'evolve') return 0;
      if (k === 'weapon_up' || k === 'weapon_new' || k === 'weapon') {
        const cur = ownedLevel('weapon', c.id, h);
        if (k === 'weapon_new' || !cur) return 3;
        if (slotLetter(c.id) === 'A' && cur < 5) return 1;
        return cur < 5 ? 2 : 6;
      }
      if (k === 'blessing' || k === 'blessing_up' || k === 'blessing_new') return ownedLevel('blessing', c.id, h) ? 4 : 5;
      return 6;
    };
    let best = 0, br = 99;
    choices.forEach((c, i) => { const r = rank(c); if (r < br) { br = r; best = i; } });
    return best;
  }
  function rerollsLeft() {
    const h = run.lastHud;
    if (h && typeof h.rerolls === 'number') return Math.max(0, h.rerolls);
    return Math.max(0, num(run.rerolls, 0));
  }
  function takeAmount() {
    const leg = Math.max(1, num(run.lastHud && run.lastHud.leg, 1));
    try { if (D().takeCoins) return D().takeCoins(leg); } catch (e) { /* fallback */ }
    return 20 * leg;
  }
  function takeChoice() {
    const n = takeAmount();
    return { kind: 'coins', id: 'take_drachmae', skip: true, amount: n, level: 0, rarity: 'common', title: 'Take drachmae', desc: '+' + n + ' drachmae' };
  }
  /** Cards side by side when they fit across the safe area; short landscape screens get the compact row. */
  function cardsWide(n) {
    let w = appEl.clientWidth;
    try { const cs = getComputedStyle(scr.levelup); w -= num(parseFloat(cs.paddingLeft), 12) + num(parseFloat(cs.paddingRight), 12) - 24; } catch (e) { /* the plain width */ }
    // phones on their side (short): the compact row's cards share the width down to 176 px each, so an
    // iPhone in Safari landscape (notch insets both sides) still gets the row instead of a scrolling column
    const per = appEl.clientHeight < 520 ? 176 : 232;
    return w >= n * per + 24;
  }
  function cardsClass(n) {
    if (!cardsWide(n)) return 'cards';
    return 'cards row' + (appEl.clientHeight < 520 ? ' compact' : '');
  }
  function renderLevelUp(root, keepLock) {
    clear(root);
    clearTimeout(lu.autoTimer);
    if (!keepLock) lu.openedAt = now();
    if (!root._downHook) { root._downHook = true; root.addEventListener('pointerdown', () => { lu.downAt = now(); }, true); }
    const h = pollHud();
    const head = el('div', 'lu-head');
    head.appendChild(el('h2', '', lu.due ? HWIN().dueTitle || 'VICTOR\u2019S PRIZE' : 'Level Up'));
    if (lu.due) head.appendChild(el('div', 'due', HWIN().dueLine || 'A free card, rare or better'));
    else head.appendChild(el('div', 'muted', 'Level ' + Math.max(1, Math.floor(num(h && h.level, 1))) + ': choose one'));
    root.appendChild(head);
    const cards = el('div', cardsClass(lu.choices.length));
    cards.setAttribute('role', 'list');
    const R = D().RARITY || {};
    const autoOn = !!gameCall('getAutopilot');
    const autoIdx = autoOn ? autoPick(lu.choices, h) : -1;
    const big = cards.classList.contains('row');
    lu.choices.forEach((c, i) => {
      const info = cardInfo(c, h);
      const rar = R[c.rarity] || R.common || { label: 'Common', border: '#C8C2B4' };
      const card = el('button', 'card' + (c.rarity === 'legendary' ? ' legendary' : '') + (c.kind === 'evolve' ? ' evolve' : ''));
      card.type = 'button';
      card.style.setProperty('--rc', rar.border || '#C8C2B4');
      card.setAttribute('data-choice', String(i));
      card.setAttribute('aria-label', info.name + ', ' + info.lv + ', ' + (rar.label || '') + ': ' + info.desc);
      const ic = el('div', 'ic');
      ic.appendChild(iconCanvas(info.kind, info.id, big && !cards.classList.contains('compact') ? 96 : 64));
      card.appendChild(ic);
      const tx = el('div', 'tx');
      tx.appendChild(el('div', 'nm', info.name));
      tx.appendChild(el('div', 'lv' + (info.isNew ? ' new' : ''), info.lv));
      tx.appendChild(el('div', 'ds', info.desc));
      card.appendChild(tx);
      card.appendChild(el('span', 'rr', rar.label || ''));
      card.appendChild(el('span', 'key', String(i + 1)));
      if (i === autoIdx) card.appendChild(ringSvg('cd'));
      card.addEventListener('click', (ev) => { if (freshPress(ev)) pickCard(i); });
      cards.appendChild(card);
    });
    root.appendChild(cards);
    const foot = el('div', 'lu-foot');
    const n = rerollsLeft();
    const rr = el('button', 'btn' + (n > 0 ? '' : ' is-off'), fmtD((D().LEVELUP && D().LEVELUP.rerollText) || 'Reroll ({n})', { n }));
    rr.type = 'button';
    rr.setAttribute('data-action', 'reroll');
    rr.addEventListener('click', (ev) => { if (freshPress(ev)) doReroll(); });
    foot.appendChild(rr);
    const tk = el('button', 'btn ghost', fmtD((D().LEVELUP && D().LEVELUP.takeCoinsText) || 'Take +{n} drachmae', { n: fmtInt(takeAmount()) }));
    tk.type = 'button';
    tk.setAttribute('data-action', 'take');
    tk.addEventListener('click', (ev) => { if (freshPress(ev)) doTake(); });
    foot.appendChild(tk);
    root.appendChild(foot);
    if (autoIdx >= 0) {
      const sec = num(D().LEVELUP && D().LEVELUP.autopilotPickSec, 2.5);
      lu.autoTimer = setTimeout(() => { if (curScreen === 'levelup' && gameCall('getAutopilot')) pickCard(autoIdx, true); }, sec * 1000);
    }
  }
  function locked() { return lu.picked || now() - lu.openedAt < LOCK_MS(); }
  function pickCard(i, auto) {
    if (curScreen !== 'levelup' || (!auto && locked()) || lu.picked) return;
    const c = lu.choices[i];
    if (!c) return;
    lu.picked = true;
    clearTimeout(lu.autoTimer);
    click();
    gameCall('applyChoice', c);
    nextOverlay();
  }
  function doReroll() {
    if (curScreen !== 'levelup' || locked()) return;
    if (rerollsLeft() <= 0) { sfx('ui_deny'); return; }
    let r = null;
    try { r = G.Game && typeof G.Game.reroll === 'function' ? G.Game.reroll() : null; } catch (e) { r = null; }
    if (Array.isArray(r) && r.length) {
      lu.choices = r.slice();
      run.rerolls = typeof r.rerolls === 'number' ? r.rerolls : Math.max(0, run.rerolls - 1);
      click();
      lu.openedAt = now() - LOCK_MS() + 300;      // the lock re-arms for 300 ms: a double-tap spends one reroll
    } else { run.rerolls = 0; sfx('ui_deny'); }
    renderLevelUp(scr.levelup, true);
  }
  function doTake() {
    if (curScreen !== 'levelup' || locked()) return;
    lu.picked = true;
    clearTimeout(lu.autoTimer);
    sfx('coin');
    gameCall('applyChoice', takeChoice());
    nextOverlay();
  }

  /* ---------------------------------------------------------------- hand-off card (§12.8) */
  const ho = { info: null, timer: 0, from: null, to: null, h: null };
  /** PLAYTEST3 C1.3: the boss that beat you takes the lead: you run on as them. */
  function openHandoff(info) {
    removeSkip();
    run.inCard = true;
    const h = pollHud() || {};
    const from = info.from || run.chain[run.chain.length - 1] || FIRST();
    const to = info.to || (h.runner && h.runner.id) || FIRST();
    const dist = num(h.distance, 0);
    const seg = run.segs[run.segs.length - 1];
    if (seg) { seg.to = dist; seg.kills1 = num(h.kills, NaN); }
    // the chain is who the player ran as; run.turnings (bosses beaten) does not move here
    run.chain.push(to);
    run.segs.push({ id: to, from: dist, to: null, kills0: num(h.kills, NaN) });
    if (save.met.indexOf(to) < 0) save.met.push(to);
    runnerStat(to).betrayals++;
    runnerStat(to).driven++;
    const fseg = run.segs[run.segs.length - 2];
    if (fseg) { const rs = runnerStat(fseg.id); rs.bestDist = Math.max(rs.bestDist, Math.round(dist - fseg.from)); }
    commit(false);
    ho.info = info; ho.from = from; ho.to = to; ho.h = h;
    show('handoff', {});
    sfx('card_slam', { runner: to });
    clearTimeout(ho.timer);
    if (gameCall('getAutopilot')) {
      const sec = num(D().HANDOFF && D().HANDOFF.autopilotConfirmSec, 2.5);
      ho.timer = setTimeout(() => { if (curScreen === 'handoff') confirmHandoff(); }, sec * 1000);
    }
  }
  builders.handoff = (root) => {
    clear(root);
    const { from, to, h, info } = ho;
    const HO = D().HANDOFF || {};
    const phone = appEl.clientWidth < 600;
    const card = panel('ho');
    card.setAttribute('role', 'dialog');
    const mid = el('div', 'mid');
    // two flows: who (portraits, title, hearts) and the kit; side by side on short landscape screens
    const colA = el('div', 'ho-col ho-story'), colB = el('div', 'ho-col ho-kit');
    mid.appendChild(colA); mid.appendChild(colB);
    const pors = el('div', 'pors');
    const big = portraitCanvas(to, phone ? 64 : 96, phone ? 64 : 96, null, 'big');
    if (phone) { big.style.width = '64px'; big.style.height = '64px'; }
    pors.appendChild(big);
    const fallen = el('div', 'fallen');
    const fc = portraitCanvas(from, phone ? 64 : 52, phone ? 64 : 52);
    fallen.appendChild(fc);
    if (phone) { fallen.style.width = '64px'; fallen.style.height = '64px'; fc.style.width = '64px'; fc.style.height = '64px'; }
    pors.appendChild(fallen);
    colA.appendChild(pors);
    const rTo = runnerOf(to);
    colA.appendChild(el('h2', 'ho-title', fmtD(HO.title || 'YOU ARE NOW {NAME}', { NAME: runnerName(to).toUpperCase() })));
    const hrow = el('div', 'ho-hearts');
    const hm = Math.max(1, Math.floor(num(info.heartsMax, num(h.heartsMax, HEARTS_MAX())))), hn = clamp(Math.floor(num(info.hearts, num(h.hearts, hm))), 0, hm);
    for (let i = 0; i < hm; i++) { const s = heartSvg(); if (i >= hn) { s.classList.remove('full'); s.classList.add('empty'); } hrow.appendChild(s); }
    hrow.setAttribute('role', 'img'); hrow.setAttribute('aria-label', hn + ' of ' + hm + ' hearts left');
    colA.appendChild(hrow);
    // ECONOMY §7.3: the new runner's training
    // a runner you take over fights at the training of the hero who started the run (track by track, or their own if higher)
    {
      const lead = (run && run.chain && run.chain[0]) || from, a = trainLevelsOf(to), b2 = lead && lead !== to ? trainLevelsOf(lead) : a;
      const ts = Math.max(a.atk, b2.atk) + Math.max(a.spc, b2.spc) + Math.max(a.ult, b2.ult);
      if (ts > 0) {
        const tt = el('div', 'ho-train', fmtD(TT().total || 'Training {n} / {max}', { n: ts, max: 3 * TRAIN_MAX() }));
        tt.setAttribute('data-total', String(ts)); colA.appendChild(tt);
      }
    }
    // the new kit, slot by slot (DESIGN §5.2)
    const kit = el('div', 'kit');
    (Array.isArray(info.kit) ? info.kit : []).forEach((k) => {
      const F = k.from, T = k.to;
      if (!T) return;
      const nm = (q) => { const w = weaponOf(q.id); return (q.evolved && w && w.evolution ? w.evolution.name : w ? w.name : q.id) + (q.evolved ? ' \u2605' : ''); };
      const tw = weaponOf(T.id), own = num(T.level, 0) > 0;
      const row = el('div', 'kitrow' + (own ? '' : ' none'));
      row.appendChild(el('span', 'sl', k.slot));
      row.appendChild(iconCanvas('weapon', T.evolved && tw && tw.evolution ? tw.evolution.id : T.id, 40));
      const t = el('div', 't');
      if (own) {
        if (F) { t.appendChild(el('s', '', nm(F) + (F.evolved ? '' : ' L' + F.level))); t.appendChild(document.createTextNode(' \u2192 ')); }
        t.appendChild(el('b', '', nm(T) + (T.evolved ? '' : ' L' + T.level)));
      } else { t.appendChild(el('b', '', nm(T))); t.appendChild(document.createTextNode(' (not owned yet)')); }
      row.appendChild(t);
      kit.appendChild(row);
    });
    colB.appendChild(kit);
    const tr = el('div', 'trait-row');
    const tcell = (k, name, desc) => {
      const c = el('button', 'tcell');
      c.type = 'button';
      c.appendChild(el('div', 'k', k));
      c.appendChild(el('div', 'v', name));
      c.appendChild(el('div', 'd', desc));
      c.setAttribute('aria-expanded', 'false');
      c.addEventListener('click', () => { click(); const o = !c.classList.contains('open'); c.classList.toggle('open', o); c.setAttribute('aria-expanded', String(o)); });
      tr.appendChild(c);
    };
    if (rTo && rTo.trait) tcell('TRAIT', rTo.trait.name, rTo.trait.desc);
    if (rTo && rTo.ability) tcell('ULTIMATE', rTo.ability.name, rTo.ability.desc);
    colB.appendChild(tr);
    let chain = 1 + 0.1 * run.turnings, mo = Math.min(0.5, 0.05 * run.turnings);
    try { if (D().chainBounty) chain = D().chainBounty(run.turnings); if (D().momentum) mo = D().momentum(run.turnings); } catch (e) { /* fallback */ }
    colB.appendChild(el('div', 'carry', fmtD(HO.summary || 'Lv {level} \u00b7 {blessings} blessings \u00b7 {coins} drachmae \u00b7 Chain \u00d7{chain} \u00b7 Momentum +{momentum}%', {
      level: Math.max(1, Math.floor(num(h && h.level, 1))),
      blessings: h && Array.isArray(h.blessings) ? h.blessings.length : 0,
      coins: fmtInt(h && h.coins),
      chain: (Math.round(chain * 10) / 10).toFixed(1),
      momentum: Math.round(mo * 100),
    }).replace(/(^|[^\d,.])1 blessings\b/, (m, pre) => pre + '1 blessing')));
    card.appendChild(mid);
    const pin = el('div', 'pin');
    const b = button(HO.button || 'RUN ON', 'primary', () => confirmHandoff());
    b.setAttribute('data-action', 'run-on');
    if (gameCall('getAutopilot')) b.appendChild(ringSvg('confirm-ring'));
    pin.appendChild(b);
    card.appendChild(pin);
    root.appendChild(card);
  };
  leavers.handoff = () => { clearTimeout(ho.timer); };
  function confirmHandoff() {
    if (curScreen !== 'handoff') return;
    clearTimeout(ho.timer);
    run.inCard = false;
    gameCall('resume');
    music('run');
    musicState({ runnerId: ho.to, leg: num(ho.h && ho.h.leg, 1) });
    nextOverlay();
    nameCard(ho.to);
  }
  /** The new runner's name card, briefly, as play resumes (DESIGN §8.5). */
  function nameCard(rid) {
    if (!hudEl || !rid) return;
    hudEl.querySelectorAll('.speech').forEach((n) => n.remove());
    const r = runnerOf(rid);
    const s = el('div', 'speech namecard');
    s.appendChild(portraitCanvas(rid, 40, 40));
    const t = el('span');
    t.appendChild(document.createTextNode(runnerName(rid)));
    if (r && r.epithet) t.appendChild(el('small', '', ' ' + r.epithet));
    s.appendChild(t);
    hudEl.appendChild(s);
    const sec = num(D().HANDOFF && D().HANDOFF.nameCardSec, 0.8);
    setTimeout(() => { if (s.parentNode) s.parentNode.removeChild(s); }, Math.max(1200, sec * 1000 + 700));
  }

  /* ---------------------------------------------------------------- pause (§12.9) */
  /** TUTORIAL A.8: nothing to list, nothing to lose: resume, settings, skip. */
  function prologuePause(root) {
    const w = wrapIn(root), card = panel('pz pro-pz');
    card.appendChild(el('h2', '', PRL().pauseTitle || 'PAUSED'));
    const acts = el('div', 'acts');
    const add = (label, cls, id, fn) => { const b = button(label, cls, fn); b.setAttribute('data-action', id); acts.appendChild(b); };
    add('Resume', 'primary', 'resume', () => resumeFromPause());
    add('Settings', '', 'settings', () => show('settings', { inRun: true }));
    add(PRL().skipFromPause || 'Skip prologue', 'ghost', 'skip-prologue', () => skipPrologue());
    card.appendChild(acts);
    w.appendChild(card);
  }
  builders.pause = (root) => {
    clear(root);
    if (run.prologue) { prologuePause(root); return; }
    const h = pollHud() || {};
    const w = wrapIn(root);
    const card = panel('pz');
    card.appendChild(el('h2', '', 'Paused'));
    const line = el('p', 'note');
    line.style.fontStyle = 'normal';
    line.textContent = [((h.runner && h.runner.name) || runnerName(run.chain[run.chain.length - 1])), capWord(fmtD(UIT().stageN || 'STAGE {n}', { n: Math.max(1, num(h.leg, 1)) }).toLowerCase()), fmtInt(h.distance) + ' m', fmtTime(h.timeSec)].join(' \u00b7 ');
    card.appendChild(line);
    // ECONOMY §1.4: the run's drachmae and Fate Threads so far
    const purse = el('p', 'pz-purse');
    purse.appendChild(coinIcon());
    purse.appendChild(document.createTextNode(' ' + fmtInt(h.coins) + ' drachmae'));
    card.appendChild(purse);
    const fl = el('p', 'pz-fate');
    fl.appendChild(threadIcon(15));
    fl.appendChild(document.createTextNode(' Fate Threads this run: ' + fmtInt(num(h.fate, 0))));
    fl.setAttribute('data-fate', String(Math.max(0, Math.floor(num(h.fate, 0)))));
    card.appendChild(fl);
    const item = (kind, id, name, lvl) => {
      const it = el('div', 'bitem');
      it.appendChild(iconCanvas(kind, id, 40));
      it.appendChild(el('div', 'n', name));
      if (lvl) it.appendChild(el('div', 'l', lvl));
      return it;
    };
    // every owned weapon, grouped ATTACK, SPECIAL, then Passive (RESTYLE §4.6: the HUD has no weapon strip any more)
    const wl = Array.isArray(h.weapons) ? h.weapons.filter((x) => x && x.id) : [];
    const rr = runnerOf((h.runner && h.runner.id) || run.chain[run.chain.length - 1]) || {};
    const map = rr.buttons || {};
    const bh = hudButtons(h) || {};
    const groupOf = (id) => {
      const sl = slotLetter(id) || slotLetter(weaponBase(id));
      const is = (bid) => bid && (id === bid || weaponBase(id) === bid || (sl && sl === slotLetter(bid)));
      if (is((bh.attack && bh.attack.id) || map.attack)) return 'ATTACK';
      if (is((bh.special && bh.special.id) || map.special)) return 'SPECIAL';
      return 'Passive';
    };
    card.appendChild(el('div', 'sect', 'Weapons'));
    if (wl.length) {
      ['ATTACK', 'SPECIAL', 'Passive'].forEach((grp) => {
        const list = wl.filter((x) => groupOf(x.id) === grp);
        if (!list.length) return;
        const sub = el('div', 'sub', grp);
        // ECONOMY §7.2: "Trained n" on the ATTACK and SPECIAL rows
        const tlv = grp === 'ATTACK' ? num(bh.attack && bh.attack.trainLv, num(h.train && h.train.atk, 0)) : grp === 'SPECIAL' ? num(bh.special && bh.special.trainLv, num(h.train && h.train.spc, 0)) : 0;
        if (tlv > 0) { const tg = el('span', 'tr-tag', fmtD(TT().pauseTag || 'Trained {n}', { n: Math.floor(tlv) })); tg.setAttribute('data-trained', String(Math.floor(tlv))); sub.appendChild(tg); }
        card.appendChild(sub);
        const g = el('div', 'build');
        list.forEach((x) => { const wd = weaponOf(x.id); const evo = x.evolved || isEvolvedId(x.id); g.appendChild(item('weapon', x.id, wd ? wd.name : x.id, evo ? '\u2605 Apotheosis' : 'Lv ' + num(x.level, 1))); });
        card.appendChild(g);
      });
    } else card.appendChild(el('p', 'empty-note', 'No weapons yet.'));
    card.appendChild(el('div', 'sect', 'Blessings'));
    const bl = Array.isArray(h.blessings) ? h.blessings : [];
    if (bl.length) {
      const g = el('div', 'build');
      bl.forEach((x) => { const bd = blessingOf(x.id); g.appendChild(item('blessing', x.id, bd ? bd.name : x.id, 'Lv ' + num(x.level, 1))); });
      card.appendChild(g);
    } else card.appendChild(el('p', 'empty-note', 'No blessings yet.'));
    card.appendChild(el('div', 'sect', 'Shades'));
    const shades = (Array.isArray(h.shades) ? h.shades : []).map((x) => (typeof x === 'string' ? x : x && x.runnerId)).filter(Boolean);
    if (shades.length) {
      const g = el('div', 'build');
      shades.forEach((rid) => {
        const it = el('div', 'bitem');
        const c = portraitCanvas(rid, 40, 40);
        c.style.borderRadius = '50%';
        c.style.opacity = '0.6';
        it.appendChild(c);
        it.appendChild(el('div', 'n', runnerName(rid)));
        g.appendChild(it);
      });
      card.appendChild(g);
    } else card.appendChild(el('p', 'empty-note', 'No Shades run with you yet.'));
    const acts = el('div', 'acts');
    const rb = button('Resume', 'primary', () => resumeFromPause());
    rb.setAttribute('data-action', 'resume');
    acts.appendChild(rb);
    const sb = button('Settings', '', () => show('settings', { inRun: true }));
    sb.setAttribute('data-action', 'settings');
    acts.appendChild(sb);
    const ab = el('button', 'btn danger', 'Abandon run');
    ab.type = 'button';
    ab.setAttribute('data-action', 'abandon');
    twoStep(ab, 'Abandon run', STORYT('abandonConfirm', 'Tap again to abandon'), abandonRun);
    acts.appendChild(ab);
    card.appendChild(acts);
    w.appendChild(card);
  };
  function abandonRun() {
    if (!run.active) return;
    if (run.prologue) { skipPrologue(); return; }
    run.abandoning = true;
    clearTimeout(run.abandonTimer);
    gameCall('endRun', 'quit');
    if (run.active) run.abandonTimer = setTimeout(() => { if (run.active) finishRun(resultFromHud()); }, 1500);
  }
  function resultFromHud() {
    const h = run.lastHud || {};
    return { distance: num(h.distance, 0), timeSec: num(h.timeSec, 0), coins: num(h.coins, 0), kills: num(h.kills, 0), legs: Math.max(1, num(h.leg, 1)), chain: run.chain.slice(), killedBy: 'quit', end: 'quit', beaten: run.beaten.slice(), worldId: h.worldId || null, stage: Math.max(1, num(h.leg, 1)), level: num(h.level, 1), best: {}, heartsLost: Math.max(0, Math.floor(num(h.heartsLost, 0))), fate: Math.max(0, Math.floor(num(h.fate, 0))) };
  }

  /* ---------------------------------------------------------------- run end and results (§12.10) */
  function finishRun(result) {
    if (run.prologue) return;
    if (run.ended && !run.active) return;
    if (!run.active) ensureRun();
    clearTimeout(run.abandonTimer); removeSkip();
    const h = pollHud() || {};
    run.active = false;
    run.ended = true;
    stopHudPoll();
    run.queue = [];
    const r = {
      distance: Math.max(0, num(result.distance, num(h.distance, 0))),
      timeSec: Math.max(0, num(result.timeSec, num(h.timeSec, 0))),
      coins: Math.max(0, Math.floor(num(result.coins, num(h.coins, 0)))),
      kills: Math.max(0, Math.floor(num(result.kills, num(h.kills, 0)))),
      legs: Math.max(1, Math.floor(num(result.legs, num(h.leg, 1)))),
      chain: Array.isArray(result.chain) && result.chain.length ? result.chain.filter((x) => typeof x === 'string') : run.chain.slice(),
      killedBy: result.killedBy || (run.abandoning ? 'quit' : null),
      level: Math.max(1, Math.floor(num(result.level, num(h.level, 1)))),
      breakdown: isObj(result.breakdown) ? result.breakdown : null,
      spans: Array.isArray(result.chainSpans) ? result.chainSpans : null,
      quit: run.abandoning || result.killedBy === 'quit' || result.reason === 'quit',
      id: run.id,
      heartsLost: Math.max(0, Math.floor(num(result.heartsLost, 0))),
      heartsGained: Math.max(0, Math.floor(num(result.heartsGained, 0))),
      // ECONOMY §1.5: the run's Fate Threads (core flushed any still on the ground into it)
      fate: Math.max(0, Math.floor(num(result.fate, num(h.fate, 0)))),
      fateBy: isObj(result.fateBy) ? { enemies: Math.max(0, Math.floor(num(result.fateBy.enemies, 0))), bosses: Math.max(0, Math.floor(num(result.fateBy.bosses, 0))) } : null,
    };
    r.end = result.end || (r.quit ? 'quit' : 'road_out');
    r.worldId = result.worldId || h.worldId || (save && save.world) || null;
    r.stage = Math.max(1, Math.floor(num(result.stage, r.legs)));
    r.beaten = Array.isArray(result.beaten) ? result.beaten.filter((x) => typeof x === 'string') : run.beaten.slice();
    r.hearts = Math.max(0, Math.floor(num(result.hearts, num(h.hearts, 0))));
    r.finalHpLeft = typeof result.finalHpLeft === 'number' ? clamp(result.finalHpLeft, 0, 1) : null;
    r.healed = isObj(result.healed) ? Math.round(num(result.healed.boss, 0) + num(result.healed.pickup, 0)) : 0;
    r.runsWon = r.beaten.length;
    if (save) save.pendingRun = null;      // every ending, abandon included, banks the run below
    const summary = applyRunToSave(r);
    resetHud();
    r.first = r.end === 'world_clear' && (result.first === true || run.firstClear);
    run.lastResults = { r, summary };
    // WORLDS D.6: the first clear of the last world shows the ending before the results
    if (r.first && typeof D().nextWorld === 'function' && !D().nextWorld(r.worldId)) startEnding(run.lastResults);
    else show('results', run.lastResults);
    pushBack();
  }
  /**
   * Banks a finished (or cut-short) run: drachmae, stats, a recentRuns entry with the run's id, bests, met.
   * A run already banked under the same id (cut short on another page, then finished here) adds only the rest.
   */
  function bankRun(r) {
    const st = save.stats;
    const id = r.id || newId();
    const minutes = Math.round(num(r.timeSec, 0) / 6) / 10;
    const prev = save.recentRuns.find((e) => e.id === id) || null;
    // ECONOMY §5: distance drachmae on top of the coins (never multiplied); recentRuns[].drachmae stays the coins only
    let distPay = 0;
    try { distPay = typeof D().distanceDrachmae === 'function' ? Math.max(0, Math.floor(num(D().distanceDrachmae(num(r.distance, 0)), 0))) : 0; } catch (e) { distPay = 0; }
    r.distPay = distPay;
    if (prev) {
      save.bank += Math.max(0, r.coins - prev.drachmae) + Math.max(0, distPay - num(prev.distPay, 0));
      prev.drachmae = Math.max(prev.drachmae, r.coins);
      prev.minutes = Math.max(prev.minutes, minutes);
      if (Math.max(num(prev.distPay, 0), distPay) > 0) prev.distPay = Math.max(num(prev.distPay, 0), distPay);
    } else {
      save.bank += r.coins + distPay;
      st.runs += 1;
      save.runsPlayed = Math.max(save.runsPlayed + 1, st.runs);
      st.kills += r.kills;
      const ent = { id, drachmae: r.coins, minutes };
      if (distPay > 0) ent.distPay = distPay;
      save.recentRuns.push(ent);
      save.recentRuns = save.recentRuns.slice(-num(OFF().recentRuns, 5));
    }
    st.bestDistance = Math.max(st.bestDistance, Math.round(r.distance));
    st.bestLegs = Math.max(st.bestLegs, r.legs);
    // PLAYTEST3 C2.4: the chain record counts bosses beaten (+1), since losing to a boss lengthens r.chain too
    const beaten = Array.isArray(r.beaten) ? r.beaten : [];
    st.longestChain = Math.max(st.longestChain, beaten.length + 1);
    st.mostTurnings = Math.max(st.mostTurnings, beaten.length);
    if (r.worldId && isObj(save.worlds)) {
      if (r.end === 'world_clear' && run.cleared.indexOf(r.worldId) < 0) { run.cleared.push(r.worldId); clearWorld(r.worldId, num(r.timeSec, 0), num(r.stage, r.legs)); }
      const w = save.worlds[r.worldId] = Object.assign({ cleared: 0, bestSec: 0, bestStage: 0, firstAt: 0 }, save.worlds[r.worldId]);
      w.bestStage = Math.max(num(w.bestStage, 0), num(r.stage, r.legs));
    }
    if (!save.bestRun || r.distance > save.bestRun.distance) save.bestRun = { distance: Math.round(r.distance), minutes, drachmae: r.coins, chain: r.chain.slice() };
    r.chain.concat(beaten).forEach((rid) => { if (save.met.indexOf(rid) < 0 && (!D().RUNNERS || D().RUNNERS[rid])) save.met.push(rid); });
    // ECONOMY §1.5: the Fate Threads picked up plus the one-off firsts; a re-bank of the same id pays only the difference
    r.threads = 0; r.threadsTotal = 0; r.threadsPicked = 0; r.threadsFirsts = 0;
    if (G.GACHA && typeof G.GACHA.earnFromRun === 'function') {
      try {
        const prevCopy = prev ? clone(prev) : null;
        const res = G.GACHA.earnFromRun(save, { id, fate: Math.max(0, Math.floor(num(r.fate, 0))), legs: r.legs, chain: r.chain, beaten, end: r.end, worldId: r.worldId }, prevCopy);
        r.threads = res ? num(res.granted, 0) : 0;
        r.threadsTotal = res ? num(res.total, 0) : 0;
        r.threadsPicked = res ? num(res.picked, 0) : 0;
        r.threadsFirsts = res ? num(res.firstThreads, 0) : 0;
      } catch (e) { warn('earnFromRun', e); }
    }
  }
  function applyRunToSave(r) {
    const st = save.stats;
    const best = { distance: r.distance > st.bestDistance && r.distance > 0, legs: r.legs > st.bestLegs, chain: r.beaten.length > st.mostTurnings && r.beaten.length > 0 };
    bankRun(r);
    noteWin(r);
    const seen = r.chain.concat(r.beaten);
    const newly = seen.filter((id, i) => run.startMet.indexOf(id) < 0 && seen.indexOf(id) === i);
    // segments: who drove which stretch
    let segs = run.segs.slice();
    const same = segs.length === r.chain.length && segs.every((s, i) => s.id === r.chain[i]);
    if (!same) {
      // core's own spans (RunResult.chainSpans, an extra) when the UI's record of the hand-offs does not match
      const sp = Array.isArray(r.spans) && r.spans.length === r.chain.length && r.spans.every((x, i) => x && x.id === r.chain[i]) ? r.spans : null;
      segs = r.chain.map((id, i) => ({ id, from: sp ? num(sp[i].from, null) : null, to: sp ? num(sp[i].to, null) : null }));
    }
    const last = segs[segs.length - 1];
    if (last && last.from !== null) last.to = r.distance;
    const total = Math.max(1, r.distance);
    segs.forEach((s, i) => {
      const rs = runnerStat(s.id);
      if (s.from !== null && s.to !== null) {
        const d = Math.max(0, s.to - s.from);
        rs.bestDist = Math.max(rs.bestDist, Math.round(d));
        const ks = isFinite(s.kills0) && isFinite(s.kills1) ? s.kills1 - s.kills0 : (i === segs.length - 1 && isFinite(s.kills0) ? r.kills - s.kills0 : Math.round(r.kills * d / total));
        rs.kills += Math.max(0, Math.round(ks));
      } else if (segs.length === 1) rs.kills += r.kills;
    });
    if (segs.length === 1 && segs[0].from === null) { const rs = runnerStat(segs[0].id); rs.bestDist = Math.max(rs.bestDist, Math.round(r.distance)); }
    commit(true);
    return { best, newly, segs };
  }
  const results = { raf: 0, timer: 0 };
  builders.results = (root, p) => {
    clear(root);
    const data = p && p.r ? p : run.lastResults;
    if (!data) { show('title'); return; }
    const { r, summary } = data;
    const w = wrapIn(root);
    const card = panel('rs');
    const RT = UIT().results || {}, end = r.end || (r.quit ? 'quit' : 'road_out'), T0 = RT[end] || {};
    const world = typeof D().worldOf === 'function' ? D().worldOf(r.worldId) : null, WT = (world && world.text) || {};
    card.classList.add('end-' + end);
    card.setAttribute('data-end', end);
    if (world && openWorlds().length > 1) { const wn = el('div', 'rs-world', worldTag(world) + ' \u00b7 ' + world.name); wn.setAttribute('data-world', world.id); card.appendChild(wn); }
    const lastId = r.chain[r.chain.length - 1] || FIRST();
    const kid = r.killedBy && bossOf(r.killedBy) ? r.killedBy : (world && world.final) || null;
    if (end === 'final_loss') {
      card.appendChild(el('h2', '', fmtD(T0.title || 'DEFEATED BY {NAME}', { NAME: String((bossOf(kid) && bossOf(kid).name) || runnerName(kid)).toUpperCase() })));
      const f = el('div', 'rs-foe'), LK = typeof D().finalLook === 'function' ? D().finalLook(kid) : null;
      if (LK) { f.style.setProperty('--foe-panel', LK.panel); f.style.setProperty('--foe-ray', LK.ray); }
      f.appendChild(portraitCanvas(bossRunner(kid), 116, 116, { final: true }));
      const fx = el('div');
      fx.appendChild(el('div', 'nm', typeof D().finalBossName === 'function' ? D().finalBossName(kid) : runnerName(kid)));
      if (typeof D().defeatCaption === 'function') fx.appendChild(el('div', 'cap', D().defeatCaption(r.worldId, kid)));
      if (r.finalHpLeft !== null) {
        const pc = Math.max(1, Math.ceil(r.finalHpLeft * 100));
        const b = el('div', 'rs-foehp'), i = el('i'); i.style.width = pc + '%'; b.appendChild(i); fx.appendChild(b);
        const q = el('div', 'hp', fmtD(T0.hpLeft || '{n}% health left', { n: pc })); q.setAttribute('data-hpleft', String(pc)); fx.appendChild(q);
      }
      f.appendChild(fx);
      card.appendChild(f);
      card.appendChild(el('p', 'fell', WT.loss || ''));
    } else if (end === 'world_clear') {
      card.appendChild(el('h2', '', WT.clearTitle || T0.title || 'WORLD CLEARED'));
      card.appendChild(el('p', 'fell', WT.clear || ''));
    } else {
      card.appendChild(el('h2', '', T0.title || STORYT('runOverTitle', 'THE RACE GOES ON')));
      card.appendChild(el('p', 'fell', end === 'quit'
        ? runnerName(lastId) + ' turned back at ' + fmtInt(r.distance) + '\u00a0m.'
        : fmtD(T0.line || STORYT('runOverLine', '{runner} fell to {killer} at {distance} m.'), { runner: runnerName(lastId), killer: (() => { try { return D().killerText ? D().killerText(r.killedBy) : 'the horde'; } catch (e) { return 'the horde'; } })(), distance: fmtInt(r.distance) }).replace(/ m\.$/, '\u00a0m.')));
    }
    const anyBest = summary.best.distance || summary.best.legs || summary.best.chain;
    if (anyBest) card.appendChild(el('div', 'best', STORYT('newBest', 'THE FATES TAKE NOTE.')));
    const stats = el('div', 'stats');
    const stat = (v, k, rib) => {
      const s = el('div', 'stat');
      if (rib) s.appendChild(el('span', 'rib', STORYT('newBestRibbon', 'New best!')));
      s.appendChild(el('div', 'v', v)); s.appendChild(el('div', 'k', k));
      stats.appendChild(s);
    };
    stat(fmtInt(r.distance) + ' m', 'Distance', summary.best.distance);
    stat(fmtTime(r.timeSec), 'Time');
    stat(fmtInt(num(r.stage, r.legs)), 'Stage', summary.best.legs);
    stat(fmtInt(num(r.runsWon, 0)), UIT().bossesBeaten || 'Bosses beaten', summary.best.chain);
    stat(fmtInt(r.kills), 'Kills');
    stat(fmtInt(r.level), 'Level');
    card.appendChild(stats);
    {
      const hl = [];
      if (end === 'world_clear') hl.push((RT.heartsLeft || 'Hearts left') + ': ' + fmtInt(num(r.hearts, 0)));
      if (!r.quit || r.heartsLost > 0) hl.push((RT.heartsLost || 'Hearts lost') + ': ' + fmtInt(num(r.heartsLost, 0)));
      if (num(r.heartsGained, 0) > 0) hl.push('Hearts restored: ' + fmtInt(num(r.heartsGained, 0)));
      if (num(r.healed, 0) > 0) hl.push(fmtD(UIT().healedLine || 'Health restored: {n}', { n: fmtInt(r.healed) }));
      if (hl.length) card.appendChild(el('p', 'hearts-line', hl.join(' \u00b7 ')));
    }
    // WORLDS D.4: the next world right under the stats, so that a phone shows it without scrolling
    const nx = end === 'world_clear' && typeof D().nextWorld === 'function' ? D().nextWorld(r.worldId) : null;
    if (nx) card.appendChild(teaserCard(nx, T0.soon || 'Coming soon'));
    card.appendChild(el('div', 'rs-k', RT.ranAs || 'You ran as'));
    // the chain
    const cb = el('div', 'chainbox' + (appEl.clientWidth >= 600 ? ' row' : ''));
    cb.setAttribute('aria-label', RT.ranAs || 'You ran as');
    summary.segs.forEach((s, i) => {
      if (i) cb.appendChild(el('span', 'carrow', '\u2192'));
      const dead = i === summary.segs.length - 1 && end !== 'world_clear' && end !== 'quit';
      const link = el('div', 'clink' + (dead ? ' dead' : ''));
      link.appendChild(portraitCanvas(s.id, 48, 48));
      const tx = el('div');
      tx.style.minWidth = '0';
      tx.appendChild(el('div', 'cn', runnerName(s.id) + (dead ? STORYT('chainFallen', ' \u271D') : '')));
      if (s.from !== null && s.to !== null) tx.appendChild(el('div', 'cd2', fmtInt(s.from) + '\u2013' + fmtInt(s.to) + ' m'));
      if (summary.newly.indexOf(s.id) >= 0) tx.appendChild(el('span', 'nis', STORYT('newInSky', 'NEW IN THE SKY')));
      link.appendChild(tx);
      cb.appendChild(link);
    });
    card.appendChild(cb);
    if (num(r.runsWon, 0) > 0 && Array.isArray(r.beaten)) {
      card.appendChild(el('div', 'rs-k', UIT().bossesBeaten || 'Bosses beaten'));
      const bl = el('div', 'rs-beaten');
      r.beaten.forEach((id) => { const q = el('div', 'bt'); q.appendChild(portraitCanvas(bossRunner(id), 44, 44, { final: (D().FINAL_BOSSES || []).indexOf(id) >= 0 })); q.appendChild(el('span', '', runnerName(bossRunner(id)))); if (summary.newly.indexOf(id) >= 0) q.appendChild(el('em', '', 'NEW')); bl.appendChild(q); });
      card.appendChild(bl);
    }
    const cs = el('div', 'coinsum');
    cs.appendChild(el('div', 'muted', 'Drachmae earned'));
    const big = el('div', 'big');
    big.appendChild(coinIcon());
    const num1 = el('span', '', '0');
    big.appendChild(document.createTextNode(' '));
    big.appendChild(num1);
    cs.appendChild(big);
    card.appendChild(cs);
    const distPay = Math.max(0, Math.floor(num(r.distPay, 0)));
    {
      const bd = el('div', 'breakdown');
      // ECONOMY §5: the distance bonus is the breakdown's first item
      const di = el('span', 'bd-dist', 'Distance');
      di.appendChild(el('b', '', fmtInt(distPay)));
      bd.appendChild(di);
      const names = { enemies: 'Enemies', bosses: 'Bosses', freeings: 'Rivals beaten', milestones: 'Milestones', events: 'Events', chain: 'Chain bonus', chainBonus: 'Chain bonus', other: end === 'world_clear' ? 'World prize' : 'Other' };
      for (const k in names) {
        if (!r.breakdown || typeof r.breakdown[k] !== 'number' || ((k === 'other' || k === 'freeings') && !r.breakdown[k])) continue;
        const s = el('span', '', names[k]);
        s.appendChild(el('b', '', fmtInt(r.breakdown[k])));
        bd.appendChild(s);
      }
      card.appendChild(bd);
    }
    const DPT = (D().DISTANCE_PAY && D().DISTANCE_PAY.text) || {};
    const dl = el('div', 'dist-line');
    dl.setAttribute('data-distpay', String(distPay));
    dl.appendChild(el('span', '', (DPT.line || 'Distance bonus') + ' '));
    dl.appendChild(el('b', '', '+' + fmtInt(distPay)));
    dl.appendChild(el('span', '', ' for ' + (Math.max(0, num(r.distance, 0)) / 1000).toFixed(1) + ' km'));
    card.appendChild(dl);
    if (GACHA_OK()) card.appendChild(threadsBlock(r));
    const foot = STORYT('runOver', []);
    if ((end === 'road_out' || end === 'boss_out') && Array.isArray(foot) && foot.length) card.appendChild(el('p', 'footer-line', foot[(save.stats.runs - 1 + foot.length) % foot.length]));
    // PLAYTEST1 §2.3: Run Again, then the title's three: CHARACTER, SUMMON, UPGRADE
    const acts = el('div', 'acts-row pt1');
    const T = UIT();
    // WORLDS D.4: after a clear the gold button is the way on (the next world, or the choice of roads after the last one)
    let gold = null;
    if (nx && mayStart(nx.id)) {
      gold = button((nx.text && nx.text.enter) || nx.name, 'primary portal', () => enterPortal(nx.id));
      gold.setAttribute('data-action', 'portal'); gold.setAttribute('data-world', nx.id);
    } else if (end === 'world_clear' && !nx && openWorlds().length > 1) {
      gold = button(WT_().chooseRoad || 'CHOOSE A ROAD', 'primary portal', () => openWorldSheet(gold));
      gold.setAttribute('data-action', 'choose-road'); gold.setAttribute('aria-haspopup', 'dialog');
    }
    if (gold) { acts.classList.add('has-gold'); acts.appendChild(gold); }
    // Run Again replays the world of this run, whichever one is chosen now (A.6)
    const ride = button(T.runAgain || 'Run Again', gold ? 'again' : 'primary', () => runOrPick('results', { worldId: r.worldId }));
    ride.setAttribute('data-action', 'ride');
    acts.appendChild(ride);
    // PLAYTEST2 §6: straight back to the title
    const hb = button([svgIcon('home'), el('span', '', T.home || 'HOME')], 'home', () => goHome());
    hb.setAttribute('data-action', 'home');
    acts.appendChild(hb);
    acts.appendChild(el('i', 'brk'));
    const chb = button(T.character || 'CHARACTER', '', () => openHub('character', 'results'));
    chb.setAttribute('data-action', 'character');
    acts.appendChild(chb);
    if (GACHA_OK()) {
      const lb = button(T.summon || 'SUMMON', '', () => show('loom', { from: 'results' }));
      lb.setAttribute('data-action', 'loom');
      acts.appendChild(lb);
    }
    const ub = button(T.upgrade || 'UPGRADE', '', () => openHub('upgrade', 'results'));
    ub.setAttribute('data-action', 'upgrade');
    if (trainDot(r.chain[0] || FIRST()) || templeDot()) ub.appendChild(el('i', 'dot'));
    acts.appendChild(ub);
    card.appendChild(acts);
    w.appendChild(card);
    countUp(num1, r.coins + distPay);
  };
  /** The next world's card after a clear: its open gate, name and blurb ("Coming soon" and a shut one for a world that does not ship). */
  function teaserCard(w, soon) {
    const box = el('div', 'rs-teaser');
    box.setAttribute('data-world', w.id);
    const cv = makeCanvas(420, 160, '', true);
    const x = cv.getContext('2d');
    if (x) { x.setTransform(cv.width / 420, 0, 0, cv.height / 160, 0, 0); try { if (typeof ART().drawTeaser === 'function') ART().drawTeaser(x, w.id, 420, 160, 1, { open: mayStart(w.id) }); } catch (e) { warn('teaser', e); } }
    box.appendChild(cv);
    const t = el('div', 'tt');
    const nm = el('div', 'tn');
    nm.appendChild(el('span', 'k', worldTag(w)));
    nm.appendChild(el('b', '', w.name));
    if (w.text && w.text.blurb) nm.appendChild(el('span', 'bl', w.text.blurb));
    t.appendChild(nm);
    if (!w.ships) { const s = el('span', 'soon'); s.appendChild(svgIcon('lock')); s.appendChild(document.createTextNode(' ' + soon)); t.appendChild(s); }
    box.appendChild(t);
    return box;
  }
  /** PLAYTEST2 §6: from the results (or a finished run) to the title. */
  function goHome() {
    if (run.active) return false;
    run.queue = []; run.lastResults = null; run.lastHud = null;
    removeSkip(); resetHud();
    show('title');
    return true;
  }
  /** The browser's back gesture on the results goes to the title (one history entry, reused). */
  function pushBack() { try { const s = window.history.state; if (!(s && s.brResults)) window.history.pushState({ brResults: true }, ''); } catch (e) { /* the sandboxed frame has no history */ } }
  window.addEventListener('popstate', () => { if (curScreen === 'ending' && save && lastWorld() && save.worlds[lastWorld().id]) { save.worlds[lastWorld().id].ended = true; commit(true); } if (curScreen === 'results' || curScreen === 'ending' || (curScreen === 'story' && story.own && run.lastResults)) goHome(); });
  /** ECONOMY §1.5 / §9.6: "+n Fate Threads", what they came from, and how near the next weave is. */
  function threadsBlock(r) {
    const GT = (D().GACHA && D().GACHA.text) || {};
    const box = el('div', 'threads-box');
    const granted = Math.max(0, Math.floor(num(r.threads, 0)));
    const picked = Math.max(0, Math.floor(num(r.threadsPicked, num(r.fate, 0))));
    const firsts = Math.max(0, Math.floor(num(r.threadsFirsts, 0)));
    const head = el('div', 'threads-line');
    head.appendChild(threadIcon(18));
    const earnedTx = fmtD(GT.threadsEarned || '+{n} Fate Threads', { n: fmtInt(granted) });
    head.appendChild(el('span', '', ' ' + (granted === 1 ? earnedTx.replace(/Fate Threads\b/, 'Fate Thread') : earnedTx)));
    head.setAttribute('data-threads', String(granted));
    box.appendChild(head);
    const sub = fmtD(GT.threadsPicked || '{n} picked up on the road', { n: fmtInt(picked) }) + (firsts > 0 ? ' \u00b7 ' + fmtD(GT.threadsFirsts || '+{n} for firsts', { n: fmtInt(firsts) }) : '');
    box.appendChild(el('div', 'threads-sub', sub));
    let have = 0;
    try { have = G.GACHA && typeof G.GACHA.fateOf === 'function' ? Math.max(0, Math.floor(num(G.GACHA.fateOf(save), 0))) : 0; } catch (e) { have = 0; }
    const w = Math.max(1, num(D().GACHA && D().GACHA.weaveCost, 50));
    const wl = el('div', 'weave-line' + (have >= w ? ' ready' : ''), have >= w
      ? fmtD(GT.weavesReady || '{n} weaves ready at the Loom', { n: fmtInt(Math.floor(have / w)) }).replace(Math.floor(have / w) === 1 ? /\bweaves\b/ : /^$/, 'weave')
      : fmtD(GT.nextWeave || '{n} / {w} to the next weave', { n: fmtInt(have), w: fmtInt(w) }));
    wl.setAttribute('data-fate', String(have));
    box.appendChild(wl);
    return box;
  }
  leavers.results = () => { if (results.raf) cancelAnimationFrame(results.raf); results.raf = 0; clearTimeout(results.timer); };
  function countUp(node, total) {
    if (results.raf) cancelAnimationFrame(results.raf);
    if (reducedMotion() || total <= 0) { node.textContent = fmtInt(total); if (total > 0) sfx('coin'); return; }
    const dur = Math.min(1800, 500 + total * 2);
    const t0 = performance.now();
    let lastTick = 0;
    const step = (ts) => {
      const f = clamp((ts - t0) / dur, 0, 1);
      const e = 1 - Math.pow(1 - f, 3);
      node.textContent = fmtInt(Math.round(total * e));
      if (ts - lastTick > 110 && f < 1) { lastTick = ts; sfx('coin'); }
      if (f < 1) results.raf = requestAnimationFrame(step);
      else { results.raf = 0; sfx('ui_buy'); }
    };
    results.raf = requestAnimationFrame(step);
  }

  /* ================================================================== */
  /* Layout (RESTYLE §4.3): always the full-bleed overlay; portrait or    */
  /* landscape only picks the sizes                                      */
  /* ================================================================== */
  let layoutMode = 'overlay';
  let layoutRaf = 0;
  function applyLayout() {
    if (!appEl) return;
    const w = appEl.clientWidth || window.innerWidth || 400;
    const h = appEl.clientHeight || window.innerHeight || 800;
    const portrait = h > w;
    const orient = portrait ? 'portrait' : 'landscape';
    const changed = orient !== applyLayout.orient;
    applyLayout.orient = orient;
    appEl.classList.toggle('portrait', portrait);
    appEl.classList.toggle('landscape', !portrait);
    appEl.classList.remove('strips', 'overlay-mode');
    layoutMode = 'overlay';
    if (hudEl && !hudEl.classList.contains('overlay')) hudEl.classList.add('overlay');
    // the button sizes have one source, G.DATA.CONTROLS.buttons ([portrait, landscape]); the CSS holds fallbacks only
    const bs = (D().CONTROLS && D().CONTROLS.buttons) || {};
    const pick = (k, d) => { const v = bs[k]; const n = Array.isArray(v) ? v[portrait ? 0 : 1] : v; return Math.max(44, Math.round(num(n, d))); };
    const A = pick('attack', portrait ? 96 : 112), S = pick('special', portrait ? 74 : 86), U = pick('ultimate', portrait ? 82 : 98);
    const gap = Math.round(num(bs.gap, 14));
    if (hud.btns) {
      setVar(hud.btns, '--btn-attack', A + 'px');
      setVar(hud.btns, '--btn-special', S + 'px');
      setVar(hud.btns, '--btn-ult', U + 'px');
      setVar(hud.btns, '--btn-gap', gap + 'px');
    }
    setVar(appEl, '--btn-cluster-h', (22 + A + gap + U) + 'px');
    setVar(appEl, '--btn-pause', Math.max(44, Math.round(num(bs.pause, 44))) + 'px');
    setVar(appEl, '--btn-auto', Math.max(44, Math.round(num(bs.auto, 44))) + 'px');
    if (curScreen === 'levelup') {
      const c = scr.levelup.querySelector('.cards');
      if (c && c.className !== cardsClass(lu.choices.length)) renderLevelUp(scr.levelup, true);
    }
    if (curScreen === 'train' && changed) renderTrain(true);
    if (scr[curScreen]) fitLine(scr[curScreen].querySelector('.hub-title'), 24, 17);
    if (curScreen === 'results') {
      const c = scr.results.querySelector('.chainbox');
      if (c) c.classList.toggle('row', w >= 600);
    }
    // core sizes the canvas from its CSS box (the whole window): tell it only when that box changed
    const box = canvasEl ? canvasEl.clientWidth + 'x' + canvasEl.clientHeight : '';
    if (box !== lastCanvasBox) { lastCanvasBox = box; gameCall('resize'); }
    if (changed) hud.occKey = '';
    reportOcclusion();
  }
  /** Tells core where the button cluster covers the road (RESTYLE §1.6): its bounding rect plus 10 px, CSS px. */
  function reportOcclusion() {
    if (!hud.btn || !appEl || !appEl.classList.contains('in-run')) return;
    let l = Infinity, t = Infinity, r = -Infinity, b = -Infinity;
    BTN_DEF.forEach(([name]) => {
      const B = hud.btn[name];
      if (!B) return;
      const rc = B.node.getBoundingClientRect();
      if (rc.width <= 0) return;
      l = Math.min(l, rc.left); t = Math.min(t, rc.top); r = Math.max(r, rc.right); b = Math.max(b, rc.bottom);
    });
    if (!isFinite(l)) return;
    const rect = { x: Math.round(l - 10), y: Math.round(t - 10), w: Math.round(r - l + 20), h: Math.round(b - t + 20) };
    const key = rect.x + ',' + rect.y + ',' + rect.w + ',' + rect.h;
    if (key === hud.occKey) return;
    hud.occKey = key;
    gameCall('setOcclusion', [rect]);
  }
  let lastCanvasBox = '';
  function onResize() {
    if (layoutRaf) return;
    layoutRaf = requestAnimationFrame(() => {
      layoutRaf = 0;
      applyLayout();
      if (curScreen === 'title') { titleArt.cw = 0; if (reducedMotion()) startTitleLoop(); }
      if (curScreen === 'sky') { drawSkyBg(); drawConstellations(); }
      if (CI.plan && !CI.playing && !bossStageOn()) cutinQueue(false);
    });
  }

  /* ================================================================== */
  /* Keyboard (card keys, pause and autopilot; core owns movement)       */
  /* ================================================================== */
  function onKey(e) {
    if (e.defaultPrevented && e.isTrusted === false) return;
    const k = e.key;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    switch (curScreen) {
      case 'levelup':
        if (/^[1-4]$/.test(k)) { e.preventDefault(); pickCard(Number(k) - 1); }
        else if (k === 'r' || k === 'R') { e.preventDefault(); doReroll(); }
        else if (k === 'x' || k === 'X') { e.preventDefault(); doTake(); }
        return;
      case 'boss_intro':
        if (k === 'Enter' || k === 'Escape') { e.preventDefault(); closeBossIntro(); }
        return;
      case 'handoff':
        if (k === 'Enter' && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); confirmHandoff(); }
        return;
      case 'pause':
        if (k === 'p' || k === 'P' || k === 'Escape') {
          if (e.defaultPrevented || e.repeat) return;      // core paused with this very press, or the key is still held
          setTimeout(() => { if (curScreen === 'pause') { if (gameCall('isPaused') !== false) gameCall('resume'); show('run'); } }, 0);
        }
        return;
      case 'run':
        if (!run.active) return;
        if (k === 't' || k === 'T') {
          if (e.repeat || run.prologue) return;
          const before = !!gameCall('getAutopilot');
          setTimeout(() => { if (!!gameCall('getAutopilot') === before) gameCall('setAutopilot', !before); renderHud(pollHud()); }, 0);
        } else if (k === 'p' || k === 'P' || k === 'Escape') {
          if (e.repeat) return;
          setTimeout(pauseFromUi, 0);      // as the pause button: while a hero falls, rises or wins it waits for the scene's end
        }
        return;
      case 'settings':
        if (k === 'Escape') settingsBack(curParams);
        return;
      case 'temple':
        if (k === 'Escape' && !tut.open) hubBack();
        return;
      case 'sky':
        if (k === 'Escape' && !tut.open) { if (skyCardOpen()) closeRunnerCard(); else hubBack(); }
        return;
      case 'train':
        if (k === 'Escape' && !tut.open) trainBack();
        return;
      case 'loom':
      case 'collection':
      case 'loadout':
        if (k === 'Escape') gachaBack();
        return;
      case 'title':
      case 'results':
        if (k === 'Escape' && ws.node) { e.preventDefault(); closeWorldSheet(); }
        return;
      case 'ending':
        if (k === 'Escape') endingDone();
        return;
      case 'story':
        if (k === 'Escape') storyFinish();
        else if ((k === ' ' || k === 'ArrowRight') && !(t && t.tagName === 'BUTTON')) { e.preventDefault(); storyStep(story.i + 1); }
        return;
      default:
        return;
    }
  }

  /* ================================================================== */
  /* Sound unlock on the first gesture                                   */
  /* ================================================================== */
  // iOS starts WebAudio only inside touchend or click, and a call, Siri or the lock screen can leave the context
  // 'interrupted' or 'suspended' later: every gesture tries again until it runs (unlock() is cheap once running).
  const UNLOCK_EVENTS = ['pointerdown', 'touchend', 'keydown', 'click'];
  function audioRunning() {
    try {
      if (!G.SFX || typeof G.SFX.isUnlocked !== 'function' || !G.SFX.isUnlocked()) return false;
      const st = typeof G.SFX._state === 'function' ? G.SFX._state() : null;
      return !st || st.state === undefined || st.state === 'running';
    } catch (e) { return true; }
  }
  function unlockAudio(e) {
    try {
      if (!G.SFX || typeof G.SFX.unlock !== 'function') return;
      if (document.visibilityState === 'hidden') return;
      const first = typeof G.SFX.isUnlocked === 'function' ? !G.SFX.isUnlocked() : false;
      // a finger going down is not an audio gesture on iOS: make the context on its touchend instead
      if (first && e && e.type === 'pointerdown' && e.pointerType && e.pointerType !== 'mouse') return;
      if (!first && audioRunning()) return;
      G.SFX.unlock();
      if (first) applyAudioSettings();
    } catch (err) { /* audio is optional */ }
  }

  /* ================================================================== */
  /* iPhone: viewport, touch guards, audio session, Home Screen app      */
  /* ================================================================== */
  // iOS reports the new size late after a rotation or a toolbar change: measure now and again a little later.
  let remeasureTimers = [];
  const vpTest = { on: false, sat: null, sab: null, standalone: null, inner: null, screen: null, ios: null };
  function isIOS() {
    if (vpTest.ios !== null) return vpTest.ios;
    try { return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); } catch (e) { return false; }
  }
  /**
   * PLAYTEST2 §7: --app-h is always set. On iOS a Home Screen app with the black-translucent status bar gets a layout
   * viewport (and 100dvh) short by that bar while the page starts at the very top of the glass; the app then takes the
   * screen's own height, so no band of page colour is left at the bottom.
   */
  function measureViewport() {
    try {
      const inner = Math.round(vpTest.inner !== null ? vpTest.inner : (window.innerHeight || document.documentElement.clientHeight || 0));
      if (!(inner > 0)) return;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName) && ae.type !== 'range' && inner < num(measureViewport.h, 0)) return;   // the keyboard
      const iw = window.innerWidth || 0, sc = vpTest.screen || window.screen || {};
      const portrait = inner >= iw;
      const sw = num(sc.width, 0), sh = num(sc.height, 0);
      const scrH = portrait ? Math.max(sw, sh) : Math.min(sw, sh), scrW = portrait ? Math.min(sw, sh) : Math.max(sw, sh);
      const alone = isStandalone(), gap = scrH - inner;
      const h = isIOS() && alone && Math.abs(iw - scrW) <= 2 && gap > 0 && gap <= 80 ? scrH : inner;
      measureViewport.h = h;
      const root = document.documentElement;
      root.style.setProperty('--app-h', h + 'px');
      root.style.setProperty('--vgap', (h - inner) + 'px');
      root.classList.toggle('ios', isIOS());
      if (alone) root.setAttribute('data-standalone', '1'); else root.removeAttribute('data-standalone');
      // the Home Screen app's status bar is blurred glass a little past the inset: menus and the HUD start below it,
      // but only where there is a notch or an island at all
      if (!measureViewport.probe && document.body) { const p = el('div'); p.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;visibility:hidden;padding-top:var(--sat)'; document.body.appendChild(p); measureViewport.probe = p; }
      const sat = measureViewport.probe ? parseFloat(getComputedStyle(measureViewport.probe).paddingTop) || 0 : 0;
      root.classList.toggle('has-sat', sat > 0);
    } catch (e) { /* the CSS fallbacks stand */ }
  }
  function remeasure() {
    measureViewport();
    onResize();
    remeasureTimers.forEach(clearTimeout);
    remeasureTimers = [120, 350, 800].map((ms) => setTimeout(() => { measureViewport(); onResize(); }, ms));
  }
  /** Where a touch began: true when it can scroll something (a screen, the hand-off story, a slider). */
  let touchScrolls = false, lastCanvasTouchEnd = 0, lastPointerTouch = false;
  function scrollableFrom(node) {
    for (let n = node; n && n !== document.body && n !== document.documentElement; n = n.parentNode) {
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (n === canvasEl) return false;
      if (n.scrollHeight > n.clientHeight + 1 || n.scrollWidth > n.clientWidth + 1) {
        let oy = '', ox = '';
        try { const cs = getComputedStyle(n); oy = cs.overflowY; ox = cs.overflowX; } catch (e) { /* ignore */ }
        if (/(auto|scroll)/.test(oy) || /(auto|scroll)/.test(ox)) return true;
      }
    }
    return false;
  }
  function installTouchGuards() {
    const opt = { passive: false };
    const stop = (e) => { try { if (e.cancelable) e.preventDefault(); } catch (x) { /* ignore */ } };
    // Safari's own pinch gestures (iOS ignores user-scalable=no)
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, stop, opt));
    document.addEventListener('touchstart', (e) => {
      touchScrolls = scrollableFrom(e.target);
      if (e.touches && e.touches.length > 1) touchScrolls = false;     // two fingers never zoom the page
    }, { passive: true });
    // no rubber-band scroll of the page: only a touch that began on something scrollable may move it
    document.addEventListener('touchmove', (e) => {
      if (!touchScrolls || (e.touches && e.touches.length > 1) || (typeof e.scale === 'number' && e.scale !== 1)) stop(e);
    }, opt);
    // a quick second tap on the road never zooms (taps on buttons are left alone)
    document.addEventListener('touchend', (e) => {
      if (e.target !== canvasEl) return;
      const t = Date.now();
      if (t - lastCanvasTouchEnd < 320) stop(e);
      lastCanvasTouchEnd = t;
    }, opt);
    document.addEventListener('dblclick', stop, opt);
    document.addEventListener('pointerdown', (e) => { lastPointerTouch = e.pointerType === 'touch' || e.pointerType === 'pen'; }, { capture: true, passive: true });
    // no long-press callout or menu on a phone (sliders keep theirs)
    document.addEventListener('contextmenu', (e) => {
      const t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      if (lastPointerTouch) stop(e);
    }, opt);
    document.addEventListener('selectstart', (e) => {
      const t = e.target;
      if (t && t.nodeType === 1 && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
      stop(e);
    }, opt);
  }
  /** iOS 17+: game sound mixes with the player's music and follows the ring/silent switch. */
  function setAudioSession() {
    try {
      const s = navigator.audioSession;
      if (s && (s.type === 'auto' || !s.type)) s.type = 'ambient';
    } catch (e) { /* not on this browser */ }
  }
  /** The offline service worker: only for the page served top-level from its own https site (or localhost). */
  const swUp = { reg: null, hadController: false, pending: false, bootAt: Date.now(), lastCheck: 0, reloading: false };
  function inFrame() { try { return window.top !== window.self; } catch (e) { return true; } }
  function registerServiceWorker() {
    try {
      if (inFrame()) return;                             // inside the claude.ai artifact frame: never
      const loc = window.location;
      // http only on this machine, and only when asked (?sw=1): a worker that has claimed a local test page
      // serves its reloads itself, so page.route() file swaps in the self-tests would never be seen
      const local = loc.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(loc.hostname) && /[?&]sw=1(&|$)/.test(loc.search || '');
      if (loc.protocol !== 'https:' && !local) return;
      if (!('serviceWorker' in navigator)) return;
      const sw = navigator.serviceWorker;
      swUp.hadController = !!sw.controller;
      // a new deploy: the new worker installs, takes over (skipWaiting + claim) and fires controllerchange here.
      // The page in front keeps running the version it loaded; it switches to the new one only at a safe moment
      // (the title screen, no run), never mid-run (see applyUpdateIfSafe).
      sw.addEventListener('controllerchange', () => {
        if (!swUp.hadController) { swUp.hadController = true; return; }     // the very first install: nothing to update
        swUp.pending = true;
        // straight after a launch (the update check a cold start makes): use the new version at once
        if (Date.now() - swUp.bootAt < 12000) applyUpdateIfSafe();
      });
      const go = () => {
        try {
          const p = sw.register('sw.js', { scope: './', updateViaCache: 'none' });
          if (p && p.then) p.then((r) => { swUp.reg = r; swUp.lastCheck = Date.now(); }, (e) => warn('service worker not registered', e && e.message));
        } catch (e) { /* storage blocked */ }
      };
      if (document.readyState === 'complete') setTimeout(go, 1200);
      else window.addEventListener('load', () => setTimeout(go, 1200), { once: true });
    } catch (e) { /* not available here */ }
  }
  /** Back in front: ask for a new deploy (a Home Screen app resumed from the background makes no navigation, so
   *  the browser would not look by itself), and use one that is already waiting if the title is showing. */
  function checkForUpdate() {
    try {
      if (swUp.pending) { applyUpdateIfSafe(); return; }
      if (!swUp.reg || Date.now() - swUp.lastCheck < 60000) return;
      swUp.lastCheck = Date.now();
      const p = swUp.reg.update();
      if (p && p.catch) p.catch(() => { /* offline: try again next time */ });
    } catch (e) { /* ignore */ }
  }
  function applyUpdateIfSafe() {
    if (!swUp.pending || swUp.reloading) return false;
    if (document.visibilityState === 'hidden') return false;
    if (run.active || curScreen !== 'title' || hfx.playing) return false;
    swUp.reloading = true;
    try { saveOnHide(); } catch (e) { /* the save is written on every commit anyway */ }
    try { window.location.reload(); } catch (e) { swUp.reloading = false; return false; }
    return true;
  }

  /** Home Screen app (iOS navigator.standalone, or the display-mode media query elsewhere). */
  function isStandalone() {
    if (vpTest.standalone !== null) return vpTest.standalone;
    try { if (window.navigator.standalone === true) return true; } catch (e) { /* ignore */ }
    try { return !!(window.matchMedia && (window.matchMedia('(display-mode: standalone)').matches || window.matchMedia('(display-mode: fullscreen)').matches)); } catch (e) { return false; }
  }
  function markStandalone() {
    try { document.documentElement.classList.toggle('standalone', isStandalone()); } catch (e) { /* ignore */ }
  }

  /** Screen Wake Lock: the screen stays on while a run is under way (not on menus or the pause screen). The lock
   *  is dropped by the browser whenever the page is hidden, so it is asked for again on return. */
  const wake = { lock: null, asking: false, failed: false, policy: undefined };
  function wakeWanted() { return run.active && curScreen !== 'pause' && document.visibilityState === 'visible'; }
  function wakeSync() {
    try {
      const wl = navigator.wakeLock;
      if (!wl || typeof wl.request !== 'function' || wake.failed) return;
      // a frame whose permissions policy leaves it out (the artifact frame): never ask (Chromium logs an error)
      if (wake.policy === undefined) {
        wake.policy = true;
        try {
          const pp = document.permissionsPolicy || document.featurePolicy;
          if (pp && typeof pp.allowsFeature === 'function' && !pp.allowsFeature('screen-wake-lock')) wake.policy = false;
        } catch (e) { /* unknown: ask, and stop on a refusal */ }
      }
      if (!wake.policy) { wake.failed = true; return; }
      if (wake.lock && wake.lock.released) wake.lock = null;
      if (wakeWanted()) {
        if (wake.lock || wake.asking) return;
        wake.asking = true;
        wl.request('screen').then((l) => {
          wake.asking = false;
          wake.lock = l;
          try { l.addEventListener('release', () => { if (wake.lock === l) wake.lock = null; }); } catch (e) { /* ignore */ }
          if (!wakeWanted()) wakeSync();
        }, (e) => {
          wake.asking = false;
          // blocked by the frame's permissions policy (the artifact frame): stop asking; other refusals retry later
          if (e && (e.name === 'NotAllowedError' && inFrame())) wake.failed = true;
        });
      } else if (wake.lock) {
        const l = wake.lock; wake.lock = null;
        try { const p = l.release(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
      }
    } catch (e) { /* not on this browser */ }
  }

  /** iOS Safari (the browser, not the Home Screen app): a quiet hint on the title, until dismissed. */
  const A2HS_KEY = 'betrayers-chariot-a2hs-dismissed';
  let a2hsDismissed = false;
  function a2hsWanted() {
    if (a2hsDismissed || isStandalone() || inFrame()) return false;
    try {
      const ua = navigator.userAgent || '';
      const ios = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
      if (!ios || !/Safari/.test(ua) || /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua)) return false;
    } catch (e) { return false; }
    try { if (window.localStorage.getItem(A2HS_KEY)) { a2hsDismissed = true; return false; } } catch (e) { /* storage blocked: memory only */ }
    return true;
  }
  function a2hsHint() {
    if (!a2hsWanted()) return null;
    const box = el('div', 'a2hs');
    box.setAttribute('role', 'note');
    const txt = el('span', 'a2hs-t');
    txt.appendChild(document.createTextNode('Play it like an app: tap '));
    const share = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    share.setAttribute('viewBox', '0 0 20 24'); share.setAttribute('class', 'a2hs-share'); share.setAttribute('aria-label', 'Share');
    share.innerHTML = '<path d="M10 2v13M5.5 6.5 10 2l4.5 4.5M6 10H3.5v11.5h13V10H14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>';
    txt.appendChild(share);
    txt.appendChild(document.createTextNode(' then Add to Home Screen'));
    box.appendChild(txt);
    const x = el('button', 'a2hs-x', '\u00D7');
    x.type = 'button';
    x.setAttribute('aria-label', 'Hide this tip');
    x.addEventListener('click', () => {
      a2hsDismissed = true;
      try { window.localStorage.setItem(A2HS_KEY, '1'); } catch (e) { /* memory only */ }
      if (box.parentNode) box.parentNode.removeChild(box);
    });
    box.appendChild(x);
    return box;
  }

  function onPageShow(e) {
    remeasure();
    markStandalone();
    // back from the bfcache (iOS app switcher, back/forward): come back to the pause screen, not a fight
    if (e && e.persisted && run.active && curScreen === 'run') pauseFromUi();
    if (e && e.persisted) checkForUpdate();
    wakeSync();
  }
  function setupPhone() {
    measureViewport();
    try { installTouchGuards(); } catch (e) { warn('touch guards', e); }
    setAudioSession();
    window.addEventListener('orientationchange', remeasure);
    window.addEventListener('resize', remeasure);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'hidden') remeasure(); });
    window.addEventListener('pageshow', onPageShow);
    try { if (window.visualViewport) window.visualViewport.addEventListener('resize', remeasure); } catch (e) { /* ignore */ }
    markStandalone();
    try {
      const mq = window.matchMedia && window.matchMedia('(display-mode: standalone)');
      if (mq && mq.addEventListener) mq.addEventListener('change', markStandalone);
    } catch (e) { /* ignore */ }
    registerServiceWorker();
  }

  /* ================================================================== */
  /* Clock: lastSeen every 10 s, live bowl on menus, visibility          */
  /* ================================================================== */
  const clock = { lastSeenAt: 0, lastLive: 0 };
  /** The away credit waits for the save to be known (CONTRACT: Offline earnings); `wait` covers a re-read on return. */
  const away = { done: false, wait: false, timer: 0 };
  function bowlTick(force) {
    if (!save) return;
    const t = now();
    if (document.visibilityState === 'hidden' || !away.done || away.wait) { clock.lastLive = t; return; }
    if (t < save.lastSeen) { save.lastSeen = t; clock.lastSeenAt = t; clock.lastLive = t; softCommit(); return; }
    // a long silent gap while "visible" (the machine slept): that was time away
    if (save.lastSeen && t - save.lastSeen > 30000) {
      const add = creditAway();
      clock.lastSeenAt = t; clock.lastLive = t;
      if (add > 0 && bowlWhole() >= 1) offerOfflineCard();
    }
    // the offline card shows a fixed amount, so the bowl does not fill under it
    const liveScreen = MENU[curScreen] && curScreen !== 'story' && curScreen !== 'ending' && curScreen !== 'offline' && !run.active;
    if (liveScreen && clock.lastLive && holdBowlLock()) {
      const dtMin = Math.min(2000, Math.max(0, t - clock.lastLive)) / 60000;
      const add = bowlCredit(dtMin, true);
      if (add > 0) save.bowl.pending += add;
    }
    clock.lastLive = t;
    if (force || t - clock.lastSeenAt >= 1000 * num(OFF().lastSeenEverySec, 10)) {
      clock.lastSeenAt = t;
      save.lastSeen = t;
      softCommit();
    }
    if (curScreen === 'title') updateTitleBits();
    else if (curScreen === 'temple') templeBowl();
    wakeSync();
  }
  function offerOfflineCard() {
    if (run.active || rideWait.on || !MENU[curScreen] || curScreen === 'offline' || curScreen === 'story' || curScreen === 'ending') return false;
    show('offline', { back: curScreen === 'results' && !run.lastResults ? 'title' : curScreen });
    return true;
  }
  /**
   * The boot credit, once the save is known: after the first hosted read answered, the store is off or keeps
   * failing, or 8 s passed with a local copy to credit from. Banks a run cut short first (CONTRACT pendingRun).
   */
  function bootCredit() {
    if (away.done || !save || !started) return;
    away.done = true;
    clearTimeout(away.timer);
    const cut = bankPendingRun();
    const add = creditAway();
    clock.lastSeenAt = now(); clock.lastLive = now();
    // an ending that was never seen comes first; the bowl keeps its drachmae for the title after it
    const card = endingCatchUp() || (add > 0 && bowlWhole() >= 1 && offerOfflineCard());
    if (!card) refreshMenus();
    if (cut) {
      const w = cut.won && D().worldOf(cut.won);
      const msg = (w ? runnerName(w.final) + ' is beaten and ' + w.name.replace(/^The /, 'the ') + ' is yours' : 'Your last run was cut short') + ': +' + fmtInt(cut.coins) + ' drachmae banked';
      if (card) offlineNote(msg); else toast(msg);
    }
  }
  /** While run.active, a hide or pagehide stores the run so far (CONTRACT pendingRun); finishRun clears it. */
  function storePendingRun() {
    if (!run.active || run.ended || !save || run.prologue) return false;
    pollHud();
    const r = resultFromHud();
    save.pendingRun = { id: run.id || (run.id = newId()), coins: Math.floor(r.coins), distance: r.distance, timeSec: r.timeSec, kills: r.kills, legs: r.legs, level: r.level, chain: r.chain, fate: r.fate, beaten: r.beaten, worldId: r.worldId, heartsLost: r.heartsLost, at: now(), startRunner: (run.cfg && run.cfg.startRunner) || r.chain[0] || FIRST() };
    if (run.won && r.worldId) save.pendingRun.won = true;
    save.savedAt = Math.max(now(), num(save.savedAt, 0) + 1);
    return true;
  }
  /** Banks a stored pendingRun as a quit, once (its id goes into recentRuns). Returns { coins } or null. */
  function bankPendingRun() {
    const p = save && save.pendingRun;
    if (!p) return null;
    if (run.active && p.id === run.id) return null;          // this page's own run, still going
    save.pendingRun = null;
    if (save.recentRuns.some((e) => e.id === p.id)) { commit(true); return null; }
    const coins = Math.max(0, Math.floor(num(p.coins, 0)));
    const cut = { id: p.id, coins, distance: p.distance, timeSec: p.timeSec, kills: p.kills, legs: p.legs, fate: num(p.fate, 0), chain: p.chain.length ? p.chain : [p.startRunner || FIRST()], beaten: p.beaten || [], worldId: p.worldId, heartsLost: num(p.heartsLost, 0), end: 'quit' };
    if (p.won === true && p.worldId) {
      // WORLDS E.4: the final boss was down and only the scene was cut off: the clear, its prize and its threads count
      const w = typeof D().worldOf === 'function' ? D().worldOf(p.worldId) : null;
      cut.end = 'world_clear'; cut.stage = w ? w.stages : cut.legs; cut.coins += Math.max(0, Math.floor(num(w && w.clear && w.clear.coins, 0)));
      if (w && cut.beaten.indexOf(w.final) < 0) cut.beaten = cut.beaten.concat(w.final);
      run.cleared = [];
    }
    bankRun(cut);
    noteWin(cut);
    commit(true);
    return { coins: cut.coins + num(cut.distPay, 0), won: cut.end === 'world_clear' ? cut.worldId : null };
  }
  /** The page is going away or into the background: keep what can be kept, at once. */
  function saveOnHide() {
    if (away.done && !away.wait) save.lastSeen = now();
    const pr = storePendingRun();
    writeLocal();
    hosted.soft = true;
    if (pr) hosted.dirty = true;
    // in the sandbox the hosted copy is the only one: a change still waiting out the 20 s gap goes now
    if (hosted.dirty || hosted.soft) { hosted.force = true; flushHosted(); }
    releaseBowlLock();
  }
  function onVisibility() {
    if (!save) return;
    if (document.visibilityState === 'hidden') {
      releaseAllButtons();
      // the stare-down mid-way: finish it at once (resume), then the pause below (DUEL §2.2)
      if (CI.playing) cutinEnd();
      // a heart shatter mid-play: finish it at once and let core retry (core refuses pause() while its modal is
      // open), then pause right away, so the retry waits paused for the player's return (RESTYLE §4.5)
      if (hfx.playing) {
        heartFinish(true);
        if (run.active && curScreen === 'run' && !gameCall('isPaused')) gameCall('pause');
      }
      saveOnHide();
      // come back to the pause screen, not to a fight already under way
      if (run.active && curScreen === 'run') {
        pauseFromUi();
      }
      wakeSync();
    } else {
      clock.lastSeenAt = now(); clock.lastLive = now();
      wakeSync();
      checkForUpdate();
      if (!away.done) return;                       // the boot credit still waits for the save
      if (syncTabs()) adopted();
      away.wait = true;
      // another device may have played meanwhile: read and merge before crediting the time away
      hostedPeek().then(() => {
        away.wait = false;
        const add = creditAway();
        clock.lastSeenAt = now(); clock.lastLive = now();
        if (!(add > 0 && bowlWhole() >= 1 && offerOfflineCard())) refreshMenus();
      });
    }
  }
  function onPageHide() {
    if (!save) return;
    releaseAllButtons();
    if (CI.playing) cutinEnd();
    if (hfx.playing) { heartFinish(true); if (run.active && curScreen === 'run' && !gameCall('isPaused')) gameCall('pause'); }
    saveOnHide();
    // iOS may freeze or kill the page from here: come back paused, never mid-fight
    if (run.active && curScreen === 'run') pauseFromUi();
  }
  function onStorage(e) {
    if (!e || !save) return;
    if (e.key !== null && e.key !== SAVE_KEY()) return;
    if (syncTabs()) adopted();
  }

  /* ================================================================== */
  /* Boot                                                                */
  /* ================================================================== */
  let booted = false, started = false;
  function boot() {
    if (booted) return;
    booted = true;
    try { buildDom(); } catch (e) { warn('could not build the interface', e); return; }
    save = normalize(readLocal());
    if (restoreGacha()) commit(false);
    else writeGachaBackup();
    try { if (G.ART && typeof G.ART.init === 'function') G.ART.init(); } catch (e) { warn('G.ART.init', e); }
    try { if (G.ART && typeof G.ART.initFx === 'function') G.ART.initFx(); } catch (e) { warn('G.ART.initFx', e); }
    try { if (G.Game && typeof G.Game.init === 'function') G.Game.init(canvasEl, hooks); } catch (e) { warn('G.Game.init', e); }
    applyAudioSettings();
    applyGameSettings();
    UNLOCK_EVENTS.forEach((ev) => window.addEventListener(ev, unlockAudio, true));
    setupPhone();
    window.addEventListener('keydown', cutinKeys, true);
    window.addEventListener('keyup', cutinKeys, true);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    window.addEventListener('blur', releaseAllButtons);
    window.addEventListener('orientationchange', onResize);
    try { if (typeof ResizeObserver === 'function') new ResizeObserver(onResize).observe(appEl); } catch (e) { /* resize event covers it */ }
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('storage', onStorage);
    try { if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { iconCache.clear(); try { if (hud && hud.pl) hud.pl._fitKey = null; } catch (e) { /* ignore */ } if (curScreen === 'title') titleArt.cw = 0; }); } catch (e) { /* ignore */ }
    applyLayout();
    show('title');
    // hot reload: snapshot the save, and merge the hot copy in at start
    const hot = window.claude && window.claude.hot;
    try { if (hot && typeof hot.snapshot === 'function') hot.snapshot(() => save); } catch (e) { /* optional */ }
    const go = (data) => { if (started) return; started = true; start(data); };
    try {
      if (hot && typeof hot.ready === 'function') {
        hot.ready(go);
        setTimeout(() => go(hot.data || {}), 3000);
      } else go((hot && hot.data) || {});
    } catch (e) { go({}); }
    setInterval(() => bowlTick(false), 1000 * num(OFF().liveTickSec, 1));
  }
  function start(hotData) {
    // the hot copy and ours share no known base: old data merges as a max, nothing is counted twice
    if (isObj(hotData) && num(hotData.savedAt, 0) > 0) adopt(merge3(floorBase(save, hotData), save, hotData));
    bootCopy = clone(save);
    clock.lastSeenAt = now(); clock.lastLive = now();
    if (curScreen === 'title') updateTitleBits();
    // the away credit waits for the hosted read; with a local copy to credit from, at most 8 s
    if (num(save.lastSeen, 0) > 0) away.timer = setTimeout(bootCredit, 8000);
    connectHosted();
  }

  /* ================================================================== */
  /* Public                                                              */
  /* ================================================================== */
  function fateNow() {
    try { return save && G.GACHA && typeof G.GACHA.fateOf === 'function' ? Math.floor(num(G.GACHA.fateOf(save), 0)) : 0; } catch (e) { return 0; }
  }
  function debugShow(id, p) {
    if (id === 'run' && !run.active) { startRun({}); return; }
    show(id, p || {});
  }
  function debugOpen(id, p) { debugShow(id, p); return curScreen; }
  G.UI = {
    boot,
    show: debugShow,
    screen: () => curScreen,
    hooks,
    startRun: (o) => startRun(o || {}),
    goHome: () => goHome(),
    getSave: () => clone(save),
    getSettings: () => clone(settings()),
    layout: () => layoutMode,
    // PLAYTEST1 §2.5
    tutorial: (id, steps, opts) => tutorial(id, Array.isArray(steps) ? steps : tutSteps(id), opts || {}),
    tutorialSeen: (id) => tutorialSeen(id),
    debug: {
      tutorial: () => ({ open: tut.open, id: tut.open ? tut.id : null, step: tut.open ? tut.step : -1, of: tut.open ? tut.steps.length : 0, text: tut.open && tut.txt ? tut.txt.textContent : '',
        geom: tut.open && tut.geom ? clone(tut.geom) : null }),
      tutorialNext: () => { if (tut.open) tutAdvance(); return tut.open; },
      tutorialSkip: () => { if (tut.open) tutClose('skipped', true); return true; },
      autoTutorials: (on) => { tutAuto.on = on === undefined ? null : !!on; return tutAutoOn(); },
      // TUTORIAL D.7
      prologue: {
        start: (from) => startPrologue({ from }),
        seen: (on) => { if (save && on !== undefined) { save.prologueSeen = !!on; commit(false); } return !!(save && save.prologueSeen); },
        due: () => prologueDue(),
        state: () => { const h = run.prologue ? pollHud() : null; return { active: !!run.prologue, hud: clone((h && h.prologue) || null), keys: pro.keys }; },
        auto: (on) => { pro.auto = on === undefined ? null : !!on; return prologueAutoOn(); },
      },
      hub: () => ({ from: hubState.from, upgradeTab: hubState.upgradeTab, back: shownNode(chrome.back), info: shownNode(chrome.info), settings: shownNode(chrome.set) }),
      aimTip: () => ({ shown: !!aimTip.node, tips: clone(save && save.tips) || {} }),
      /** PLAYTEST2 §10: emulates an iPhone's glass: {sat, sab, sal, sar, standalone, ios, inner, screen: {width, height}}; null resets. */
      viewport(o) {
        const st = document.documentElement.style;
        ['sat', 'sab', 'sal', 'sar'].forEach((k) => { if (o && typeof o[k] === 'number') st.setProperty('--' + k, o[k] + 'px'); else st.removeProperty('--' + k); });
        vpTest.standalone = o && o.standalone !== undefined ? !!o.standalone : null;
        vpTest.ios = o && o.ios !== undefined ? !!o.ios : null;
        vpTest.inner = o && typeof o.inner === 'number' ? o.inner : null;
        vpTest.screen = o && o.screen ? o.screen : null;
        measureViewport(); applyLayout();
        const cs = getComputedStyle(document.documentElement);
        return { appH: cs.getPropertyValue('--app-h').trim(), vgap: cs.getPropertyValue('--vgap').trim(), box: appBox(), canvas: canvasEl ? [canvasEl.clientWidth, canvasEl.clientHeight] : null };
      },
      openScreen: (id, params) => debugOpen(id, params || {}),
      showAimTip: () => { aimTip.show(); return !!aimTip.node; },
      // runs the real once-a-run check as if 99 s into the run (the foe count is core's own)
      aimTipCheck: () => { aimTip.lastCheck = 0; aimTip.check({ timeSec: 99, paused: false }); return !!aimTip.node; },
      addBank(n) {
        if (!save) return 0;
        save.bank = Math.max(0, Math.floor(save.bank + num(n, 0)));
        commit(false);
        refreshMenus();
        return save.bank;
      },
      clearSave() {
        if (!save) return;
        try { window.localStorage.removeItem(SAVE_KEY()); } catch (e) { /* ignore */ }
        dropGachaBackup();
        const fresh = normalize(null);
        fresh.savedAt = Math.max(now(), num(save.savedAt, 0) + 1);
        fresh.lastSeen = now();
        fresh.resetAt = now();
        tabBase = null; tabBaseRaw = null;
        save = fresh;
        writeLocal();
        hosted.dirty = true; hosted.force = true;
        pumpHosted();
        applyAudioSettings();
        applyGameSettings();
        if (!run.active) show('title');
      },
      getSave: () => clone(save),
      // the save rules themselves, for test/ui_save_test.js (pure: they never touch the live save)
      merge3: (b, l, r) => clone(merge3(clone(b), clone(l), clone(r))),
      // ECONOMY §9.1: the Training Grounds
      train: {
        levels: (rid) => trainLevelsOf(rid || FIRST()),
        set(rid, track, level) {
          if (!save || !runnerOf(rid) || TRACKS.indexOf(track) < 0) return null;
          const e = save.runnerUpgrades[rid] || (save.runnerUpgrades[rid] = {});
          const L = clamp(Math.floor(num(level, 0)), 0, TRAIN_MAX());
          if (L > 0) e[track] = L; else delete e[track];
          if (!Object.keys(e).length) delete save.runnerUpgrades[rid];
          commit(true);
          refreshMenus();
          return trainLevelsOf(rid);
        },
        give(n) { if (!save) return 0; save.bank = Math.max(0, Math.floor(save.bank + num(n, 0))); commit(false); refreshMenus(); return save.bank; },
        train: (rid, track) => { lastTrain.key = null; const ok = train(rid || FIRST(), track); if (ok) refreshMenus(); return ok; },
        cost: (level) => trainCostOf(Math.floor(num(level, 0))),
        dot: (rid) => trainDot(rid || titleRunner()),
        selected: () => (curScreen === 'train' ? trs.rid : null),
        from: () => (curScreen === 'train' ? trs.from : null),
      },
      // WORLDS E.6: unlock worlds 1..n (0 resets them all), choose one, record a clear as a real one would
      worlds: {
        unlock(n) {
          if (!save) return null;
          n = Math.floor(num(n, 0));
          (D().WORLDS || []).forEach((w, i) => {
            if (n < 1) delete save.worlds[w.id];
            else if (i < n) save.worlds[w.id] = Object.assign({ cleared: 0, bestSec: 0, bestStage: 0, firstAt: 0 }, save.worlds[w.id], i ? { unlocked: true } : null);
            else save.worlds[w.id] = { unlocked: false };
            if (n >= 1 && i === n - 1 && save.worlds[w.id].cleared) save.worlds[w.id].cleared = 0;
          });
          save.worlds = normalize({ worlds: save.worlds }).worlds;
          if (typeof D().startWorld === 'function') save.world = D().startWorld(save);
          commit(true); refreshMenus();
          return clone(save.worlds);
        },
        set(id) { if (!save || !mayStart(id)) return save ? save.world : null; chooseWorld(id); refreshMenus(); return save.world; },
        clear(id, sec) {
          const w = (D().WORLDS || []).find((x) => x.id === id);
          if (!save || !w) return null;
          G.UI.debug.bank({ timeSec: num(sec, 900), legs: w.stages, stage: w.stages, beaten: [w.final], end: 'world_clear', worldId: id });
          refreshMenus();
          return clone(save.worlds);
        },
        view: () => clone(worldRows()),
        sheet: () => { if (!ws.node) openWorldSheet(null); return !!ws.node; },
      },
      // banks a run result through the real bankRun (+ earnFromRun) and commits; returns the threads it granted
      bank(r) {
        if (!save || !isObj(r)) return 0;
        const x = Object.assign({ coins: 0, distance: 0, timeSec: 0, kills: 0, legs: 1, chain: [FIRST()], beaten: [], end: 'road_out' }, clone(r));
        run.cleared = [];
        bankRun(x);
        commit(true);
        return num(x.threads, 0);
      },
      normalize: (raw) => clone(normalize(clone(raw))),
      floorBase: (b, r) => clone(floorBase(clone(b), clone(r))),
      simulateOffline(minutes) {
        if (!save) return 0;
        save.lastSeen = now() - Math.max(0, num(minutes, 60)) * 60000;
        const add = creditAway();
        clock.lastSeenAt = now(); clock.lastLive = now();
        if (bowlWhole() >= 1 && add > 0 && !run.active) show('offline', { back: MENU[curScreen] && curScreen !== 'offline' && curScreen !== 'story' ? curScreen : 'title' });
        else refreshMenus();
        return Math.floor(add);
      },
      show: debugShow,
      hosted: () => ({ state: hosted.state, readAnswered: hosted.readAnswered, lastWrite: hosted.lastWrite, dirty: hosted.dirty }),
      run: () => ({ active: run.active, chain: run.chain.slice(), turnings: run.turnings, queue: run.queue.length }),
      heartAnim: () => ({ playing: hfx.playing, frame: hfx.playing ? Math.floor(hfx.f) : 0 }),
      /** GODS §4.6: plays the fly-up to heart slot n (1-based) from a mock point (opts.sx/sy in game-canvas px), as a
       *  heart_gained event would (queued behind a playing shatter). */
      heartGainAnim(n, opts) {
        const o = opts || {};
        const max = Math.max(1, Math.floor(num(o.heartsMax, HEARTS_MAX())));
        const W = appBox().w, H = appBox().h;
        heartGained({ hearts: clamp(Math.floor(num(n, max)), 1, max), heartsMax: max, sx: num(o.sx, W * 0.35), sy: num(o.sy, H * 0.6), mock: true });
        return true;
      },
      heartGain: () => ({ playing: hga.playing, ms: hga.playing ? Math.round(performance.now() - hga.t0) : 0, queued: hga.queue.length, lock: hud.heartLock,
        arrived: !!hga.cues.arrive, flew: !!hga.cues.fly, A: hga.A ? { x: Math.round(hga.A.x), y: Math.round(hga.A.y) } : null, B: hga.B ? { x: Math.round(hga.B.x), y: Math.round(hga.B.y) } : null, log: hga.log.slice() }),
      held: () => Object.assign({}, held),
      sfxLog: (n) => uiSfxLog.slice(-(n || 20)),
      // DUEL §2.2: the stare-down's state; renders: the face pictures drawn (when, in which frame, on which stage)
      cutIn: () => ({ playing: CI.playing, ms: CI.playing ? Math.round(performance.now() - CI.t0) : 0, phase: CI.playing ? cutinPhase(performance.now() - CI.t0) : null, skipped: CI.skipped, final: CI.final, escal: clone(CI.escal), line: CI.line, reduced: CI.reduced, frames: CI.frames,
        drawMaxMs: Math.round(num(CI.drawMax, 0) * 100) / 100, drawAvgMs: CI.frames ? Math.round(num(CI.drawSum, 0) / CI.frames * 100) / 100 : 0,
        drawMedMs: CI.drawMs && CI.drawMs.length ? Math.round(CI.drawMs.slice().sort((a, b) => a - b)[CI.drawMs.length >> 1] * 100) / 100 : 0 }),
      cutInInfo: () => ({ warnAt: CI.warnAt || 0, off: CI.lastOff ? CI.lastOff.slice() : null, dpr: CI.d || 1, plan: CI.plan ? Object.assign({}, CI.plan) : null, panels: Object.keys(CI.panels), renders: CI.renders.slice(), queue: CI.queue.length, geom: (() => { const v = cutinViewport(); return cutinGeom(v.W, v.H); })() }),
      // DUEL §4.10
      gacha: {
        state: () => clone({ gacha: save && save.gacha, loadout: save && save.loadout, fateOf: fateNow() }),
        // ECONOMY §9.1: adds Fate Threads (new units) to gacha.fate; returns fateOf(save)
        addThreads(n) {
          if (!save) return 0;
          gachaMutate((sv) => {
            try { if (G.GACHA && typeof G.GACHA.resolveEcon === 'function') G.GACHA.resolveEcon(sv); } catch (e) { /* plain add below */ }
            sv.gacha.fate = Math.max(0, Math.floor(num(sv.gacha.fate, 0) + num(n, 0)));
            sv.gacha.rev = num(sv.gacha.rev, 0) + 1;
          }, true);
          refreshMenus();
          return fateNow();
        },
        addFleece(n) { if (!save) return 0; gachaMutate((sv) => { sv.gacha.fleece = Math.max(0, Math.floor(num(sv.gacha.fleece, 0) + num(n, 0))); sv.gacha.rev = num(sv.gacha.rev, 0) + 1; }, true); refreshMenus(); return save.gacha.fleece; },
        grant(itemId, copies) {
          if (!save || !G.GACHA || typeof G.GACHA.grant !== 'function') return null;
          let res = null;
          gachaMutate((sv) => { for (let i = 0; i < Math.max(1, Math.floor(num(copies, 1))); i++) res = G.GACHA.grant(sv, itemId); sv.gacha.rev = num(sv.gacha.rev, 0) + 1; }, true);
          refreshMenus();
          return res;
        },
        pull(n, seed) {
          if (!save || !G.GACHA || typeof G.GACHA.pull !== 'function') return [];
          const rng = typeof G.GACHA.makeRng === 'function' && seed !== undefined ? G.GACHA.makeRng(seed) : Math.random;
          let out = [];
          gachaMutate((sv) => { out = G.GACHA.pull(sv, Math.max(1, Math.floor(num(n, 1))), rng) || []; }, true);
          refreshMenus();
          return clone(out);
        },
        setPity(epic, leg) { if (!save) return; gachaMutate((sv) => { sv.gacha.pityEpic = Math.floor(num(epic, 0)); sv.gacha.pityLeg = Math.floor(num(leg, 0)); sv.gacha.rev = num(sv.gacha.rev, 0) + 1; }, true); },
        anim: () => (G.GACHA && typeof G.GACHA.anim === 'function' ? G.GACHA.anim() : { playing: false, kind: null, ms: 0 }),
        reset() {
          if (!save) return;
          const ns = typeof D().newSave === 'function' ? D().newSave() : {};
          save.gacha = clone(ns.gacha) || {};
          save.gacha.migratedAt = Math.max(1, now());
          save.loadout = clone(ns.loadout) || null;
          gachaMutate(() => {}, true);
          refreshMenus();
        },
      },
    },
    ext,
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
