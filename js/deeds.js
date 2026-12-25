/* Road to Olympus: G.DEEDS. How the deeds (GOALS to the player) look: the list on pause and on the results, and the note on the road when one is done.
 * What a deed asks, what it pays and when is js/road.js (G.ROAD); nothing here writes the save. ui.js calls every entry point through a guard. */
window.G = window.G || {};
(() => {
  'use strict';
  const X = () => (G.UI && G.UI.ext) || {};
  const RM = () => (G.DATA && G.DATA.ROAD_MEMORY) || {};
  const T = () => RM().text || {};
  const el = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x !== undefined) n.textContent = x; return n; };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const say = (t, v) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => (v[k] !== undefined ? String(v[k]) : m));
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.6 4.6L19 7.4" fill="none" stroke="currentColor" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const mark = (on) => { const m = el('span', 'gl-m'); if (on) m.innerHTML = CHECK; return m; };

  /** One deed for a list: what it asks (the long text, then the shorter ones; `short` is the shortest), how far it is, what it pays. */
  function info(id, n) {
    const d = G.ROAD.defOf(id), text = say(d.text, { n: fmt(d.n) }), S = [].concat(d.short || []).map((x) => say(x, { n: fmt(d.n) }));
    return { id, text, shorts: S, short: S[S.length - 1] || text, n, of: d.n, coins: d.coins };
  }
  /** The three open deeds with their stored progress. */
  function open(sv) {
    const p = (sv.deeds && sv.deeds.prog) || {};
    return G.ROAD.active(sv).map((id) => info(id, Math.min(G.ROAD.defOf(id).n, p[id] || 0)));
  }

  /* ---------------------------------------------------------------- the wreath: a leaf for every deed, twelve to a wreath; green, bronze, silver, gold */
  const LEAF = ['#6FAE3E', '#C9803C', '#C9CED6', '#FFC83D'], INK = '#1A1020', TAU = Math.PI * 2;
  const leaves = () => Math.max(2, Math.floor((RM().wreath && RM().wreath.leaves) || 12));
  function wreath(px, k, tier) {
    const c = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), n = leaves();
    c.width = c.height = Math.round(px * dpr);
    c.style.width = c.style.height = px + 'px';
    c.className = 'dd-w';
    c.setAttribute('aria-hidden', 'true');
    const x = c.getContext('2d');
    if (!x) return c;
    x.setTransform(c.width / 100, 0, 0, c.height / 100, 0, 0);
    x.lineJoin = 'round'; x.lineCap = 'round';
    [[INK, 7], ['#8A5A2E', 2.6]].forEach((s) => {
      x.strokeStyle = s[0]; x.lineWidth = s[1];
      x.beginPath(); x.arc(50, 50, 33, TAU * 0.31, TAU * 0.68); x.stroke();
      x.beginPath(); x.arc(50, 50, 33, -TAU * 0.18, TAU * 0.19); x.stroke();
    });
    for (let i = 0; i < n; i++) {
      const right = i % 2 === 1, a = TAU / 4 + (right ? 1 : -1) * (0.42 + Math.floor(i / 2) * 4.8 / n), on = i < k;
      x.save();
      x.translate(50 + Math.cos(a) * 34, 50 + Math.sin(a) * 34);
      x.rotate(right ? a + Math.PI - 1 : a + 1);
      x.beginPath(); x.moveTo(-3, 0); x.quadraticCurveTo(6, -11, 19, 0); x.quadraticCurveTo(6, 11, -3, 0); x.closePath();
      x.fillStyle = on ? LEAF[Math.min(LEAF.length - 1, tier)] : '#F4E7C8'; x.fill();
      x.strokeStyle = on ? INK : '#A08F78'; x.lineWidth = 3.4; x.stroke();
      x.restore();
    }
    return c;
  }

  /* ---------------------------------------------------------------- the list */
  function head(sv, right) {
    const k = G.ROAD.deedCount(sv), n = leaves(), at = k > 0 && k % n === 0 ? n : k % n, h = el('span', 'dd-h');
    h.appendChild(wreath(30, at, Math.max(0, Math.ceil(k / n) - 1)));
    h.appendChild(el('b', '', T().deeds));
    h.appendChild(el('span', 'dd-k', at + ' / ' + n));
    if (right) h.appendChild(el('span', 'dd-r', right));
    return h;
  }
  function row(g) {
    const done = g.n >= g.of, r = el('div', 'gl-row' + (done ? ' done' : '') + (g.fresh ? ' fresh' : '')), t = el('span', 'gl-t'), b = el('span', 'gl-b'), i = el('i');
    r.setAttribute('data-deed', g.id);
    r._try = [g.text].concat(g.shorts);
    r.appendChild(mark(done));
    t.appendChild(el('span', 'gl-x', r._try[0]));
    i.style.width = Math.min(100, Math.round(g.n / g.of * 100)) + '%';
    b.appendChild(i); t.appendChild(b);
    r.appendChild(t);
    r.appendChild(el('span', 'gl-n', done ? T().done : g.fresh && !g.n ? T().fresh || 'New' : fmt(g.n) + ' / ' + fmt(g.of)));      // it opened when the run ended: it has not failed yet
    { const p = el('span', 'gl-p', '+' + fmt(g.coins)); p.appendChild(el('span', 'coin-i')); r.appendChild(p); }
    r.setAttribute('aria-label', say(done ? T().deedSaidDone : T().deedSaid, { text: g.text, n: fmt(g.n), of: fmt(g.of), coins: fmt(g.coins) }));
    return r;
  }
  /** where: 'pause' | 'results'. o.rows: the deeds to list (else the open ones), the nearest to its end first; o.right: a word at the head's end;
   *  o.fold: only the head shows until it is tapped, then the rows and o.why. */
  function list(where, sv, o) {
    const c = el('div', 'gl gl-' + where), R = (o && o.rows) || open(sv), h = head(sv, o && o.right);
    if (o && o.fold) {
      const b = el('button', 'gl-fold');
      b.type = 'button'; b.setAttribute('data-action', 'goals'); b.setAttribute('aria-expanded', 'false');
      b.appendChild(h); c.appendChild(b); c.classList.add('shut');
      b.addEventListener('click', () => { if (X().sfx) X().sfx('ui_click'); const on = c.classList.toggle('shut'); b.setAttribute('aria-expanded', String(!on)); fit(c); if (!on && c.scrollIntoView) c.scrollIntoView({ block: 'start' }); });
      if (o.why) c.appendChild(el('div', 'dd-why', o.why));
    } else c.appendChild(h);
    R.slice().sort((a, b) => b.n / b.of - a.n / a.of).forEach((g) => c.appendChild(row(g)));
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (c.isConnected) fit(c); else ro.disconnect(); }); ro.observe(c); } else requestAnimationFrame(() => fit(c));
    return c;
  }
  /** The full text where it fits its row, the short one where it does not. */
  function fit(c) {
    c.querySelectorAll('.gl-row').forEach((r) => {
      const t = r.querySelector('.gl-x');
      for (const x of r._try) {
        t.textContent = x;
        const q = document.createRange();      // scrollWidth is rounded: a text that lacks half a pixel would pass and be cut
        q.selectNodeContents(t);
        if (q.getBoundingClientRect().width <= t.getBoundingClientRect().width) break;
      }
    });
  }

  /* ---------------------------------------------------------------- on the road: "DEED DONE" beside the HUD, one note at a time, only while the road is on screen */
  const SHOW = 2200, GAP = 250;
  const Q = [], P = { node: null, seen: 0, last: 0, free: 0, told: {}, ready: false, mute: false };
  const onRoad = () => { const a = document.getElementById('app'); return !!a && a.getAttribute('data-screen') === 'run'; };
  /** The road has something to say itself (a rival, a scene, a banner, a tip): the note waits. */
  const busy = (h) => !onRoad() || !h || h.stage === 'boss' || h.stage === 'turning' || h.warned || h.ultSeq || h.paused || h.death || h.victory || h.inHandoff
    || !!document.querySelector('#hud .hud-banner, #hud .ctl-hint, #hud .aim-tip, #hud .skip-pill');
  function drop() { if (P.node && P.node.parentNode) P.node.parentNode.removeChild(P.node); P.node = null; }
  /** Called with every HUD poll: rows = the open deeds as this run leaves them, h = the HUD state. */
  function tick(rows, h) {
    const t = performance.now(), ready = !!(X().apoReady && X().apoReady(h));
    rows = rows || [];
    if (P.mute) {      // a run picked up again: what was told is told
      P.mute = false; P.ready = ready;
      rows.forEach((g) => { if (g.n >= g.of) P.told[g.id] = true; });
      return;
    }
    rows.forEach((g) => { if (g.n >= g.of && !P.told[g.id]) { P.told[g.id] = true; Q.push([T().deedDone, g.short]); } });
    if (ready && !P.ready) { P.ready = true; Q.push([T().ready, T().readyAt]); }
    if (P.node) {
      if (onRoad()) P.seen += Math.min(200, t - P.last);
      P.last = t;
      if (P.seen >= SHOW) { drop(); P.free = t + GAP; }
      return;
    }
    const hud = document.getElementById('hud');
    if (!Q.length || !hud || t < P.free || busy(h)) return;
    const g = Q.shift(), p = el('div', 'goal-pill'), x = el('span', 'gp-t');
    p.setAttribute('role', 'status');
    p.appendChild(mark(true));
    x.appendChild(el('b', '', g[0])); x.appendChild(el('span', '', g[1]));
    p.appendChild(x);
    hud.appendChild(p);
    P.node = p; P.seen = 0; P.last = t;
    if (X().sfx) X().sfx('coin');
  }
  /** A run begins (mute: one that is picked up again). */
  function reset(mute) { drop(); Q.length = 0; P.free = 0; P.told = {}; P.ready = false; P.mute = !!mute; }

  G.DEEDS = { open, info, list, tick, reset };
})();
