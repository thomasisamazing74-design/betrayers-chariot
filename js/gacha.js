/* Betrayer's Road: G.GACHA, the Loom of the Fates. Owner: gacha builder (DUEL.md package D2).
 * Pure pool, odds, pity, duplicate, currency and save maths (normalize, merge, floor, migration, the local backup)
 * plus the three DOM screens `loom`, `collection` and `loadout`, built only through G.UI.ext, G.ART and G.SFX (guarded).
 * In-game currency only (Fate Threads, Golden Fleece, Fates' Favour, drachmae): no real money and no purchase UI.
 * Plain browser JS, one IIFE, no modules. Loads after core.js and before ui.js; the maths also runs in Node (vm) for
 * test/gacha_selftest.js, so nothing here touches the DOM until a screen is built.
 */
window.G = window.G || {};
(() => {
  'use strict';

  /* ================================================================== */
  /* Small utilities                                                    */
  /* ================================================================== */
  const D = () => (G.DATA || {});
  const GD = () => D().GACHA || null;
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const int0 = (v) => {
    if (typeof v === 'number') return v > 0 && v !== Infinity ? Math.floor(v) : 0;
    if (typeof v === 'string' && v.trim() !== '') { const n = Number(v); return n > 0 && isFinite(n) ? Math.floor(n) : 0; }
    return 0;
  };
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const clone = (o) => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return null; } };
  const TAU = Math.PI * 2;
  const FIRST = () => D().FIRST_RUNNER || 'alkaios';
  const RUNNER_IDS = () => (Array.isArray(D().RUNNER_ORDER) ? D().RUNNER_ORDER : Object.keys(D().RUNNERS || {}));
  const runnerOf = (id) => (D().RUNNERS || {})[id] || null;
  /** GODS §1.1: one of the 11 runners only the Loom gives (never freed, never a boss). */
  const isGachaOnlyRunner = (id) => (typeof D().isGachaOnly === 'function' ? D().isGachaOnly(id) : !!(runnerOf(id) && runnerOf(id).gachaOnly));
  const warn = (m, e) => { try { console.warn('[gacha] ' + m, e || ''); } catch (x) { /* ignore */ } };

  /** mulberry32: a small seeded generator in [0, 1). */
  function makeRng(seed) {
    let a = (Math.floor(num(seed, 1)) >>> 0) || 0x9E3779B9;
    return function rng() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ================================================================== */
  /* Pool and odds                                                      */
  /* ================================================================== */
  function rarityOrder() { const g = GD(); return g ? g.rarities.order : ['common', 'rare', 'epic', 'legendary']; }
  function baseChance(r) { const g = GD(); return g && g.rarities[r] ? num(g.rarities[r].chance, 0) : 0; }
  function itemDef(id) { const g = GD(); return g && g.items ? g.items[id] || null : null; }
  function itemRarity(id) { const it = itemDef(id); return it ? it.rarity : null; }
  function isPack(id) { return typeof id === 'string' && id.slice(0, 2) === 'p:'; }
  function isKnownItem(id) { return !!itemDef(id) && !isPack(id); }
  /** Legendary chance for pull n since the last Legendary (data helper; a local copy when data.js is older). */
  function legChance(n) {
    if (typeof D().legendaryChance === 'function') return D().legendaryChance(n);
    const g = GD(), p = g.pity, base = baseChance('legendary');
    if (n < p.softFrom) return base;
    if (n >= p.hard) return 1;
    return base + (n - (p.softFrom - 1)) * (1 - base) / (p.hard - (p.softFrom - 1));
  }

  /** odds() -> [{rarity, chance, color, label, items: [{id, chance, name, kind}]}] from G.DATA.GACHA (never hard-coded). */
  function odds() {
    const g = GD();
    if (!g) return [];
    return rarityOrder().map((r) => {
      const ch = baseChance(r);
      const items = [];
      for (const sub of g.pools[r] || []) {
        const n = Math.max(1, sub.items.length);
        for (const id of sub.items) {
          const it = itemDef(id) || { name: id, kind: sub.kind };
          items.push({ id, chance: ch * num(sub.share, 1) / n, name: it.name, kind: it.kind });
        }
      }
      return { rarity: r, chance: ch, color: g.rarities[r].color, label: g.rarities[r].label, stars: g.rarities[r].stars, items };
    });
  }
  /** The flat pool: [{id, rarity, kind, chance}] (G.GACHA.POOL; rebuilt on first use so a late data.js still works). */
  let POOL_CACHE = null;
  function pool() {
    if (POOL_CACHE && POOL_CACHE.length) return POOL_CACHE;
    const out = [];
    for (const r of odds()) for (const it of r.items) out.push({ id: it.id, rarity: r.rarity, kind: it.kind, chance: it.chance });
    POOL_CACHE = out;
    return out;
  }

  /** The rarity probabilities of the next pull for a pity state. opts: {noPity, minRare}. */
  function rarityProbs(st, opts) {
    opts = opts || {};
    const g = GD(), P = g.pity;
    const n = int0(st && st.pityLeg) + 1;
    const pl = opts.noPity ? baseChance('legendary') : legChance(n);
    if (!opts.noPity && int0(st && st.pityEpic) >= P.epic - 1) {
      const l = clamp(Math.max(P.epicLegShare, pl), 0, 1);
      return { common: 0, rare: 0, epic: 1 - l, legendary: l };
    }
    const sc = (1 - pl) / Math.max(1e-9, 1 - baseChance('legendary'));
    let p = { common: baseChance('common') * sc, rare: baseChance('rare') * sc, epic: baseChance('epic') * sc, legendary: pl };
    if (opts.minRare) {
      const s = p.rare + p.epic + p.legendary;
      p = { common: 0, rare: p.rare / s, epic: p.epic / s, legendary: p.legendary / s };
    }
    return p;
  }
  function pickRarity(p, x) {
    let acc = 0;
    for (const r of rarityOrder()) { acc += p[r]; if (x < acc) return r; }
    for (const r of rarityOrder().slice().reverse()) if (p[r] > 0) return r;
    return 'common';
  }
  function pickItem(rarity, rng) {
    const subs = GD().pools[rarity] || [];
    let x = rng(), sub = subs[subs.length - 1];
    let acc = 0;
    for (const s of subs) { acc += num(s.share, 0); if (x < acc) { sub = s; break; } }
    const items = sub ? sub.items : [];
    return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
  }
  /** Moves the pity counters after a pull of `rarity` (in place). */
  function advancePity(st, rarity) {
    const g = GD();
    if (rarity === 'legendary') { st.pityEpic = 0; st.pityLeg = 0; return; }
    st.pityLeg = Math.min(g.pityLegMax, int0(st.pityLeg) + 1);
    if (rarity === 'epic') st.pityEpic = 0;
    else st.pityEpic = Math.min(g.pityEpicMax, int0(st.pityEpic) + 1);
  }
  /** roll(state, rng, opts): pure; one paid pull on a copy of a gacha state -> {item, rarity, state}. */
  function roll(state, rng, opts) {
    rng = typeof rng === 'function' ? rng : Math.random;
    const st = { pityEpic: int0(state && state.pityEpic), pityLeg: int0(state && state.pityLeg) };
    const rarity = pickRarity(rarityProbs(st, opts), rng());
    const item = pickItem(rarity, rng);
    if (!(opts && opts.noPity)) advancePity(st, rarity);
    return { item, rarity, state: st };
  }

  /* ================================================================== */
  /* Save helpers: ownership, stars, refines                             */
  /* ================================================================== */
  function freshGacha() {
    const ns = typeof D().newSave === 'function' ? D().newSave() : null;
    return (ns && clone(ns.gacha)) || { threads: 0, fleece: 0, favour: 0, pulls: 0, exch: 0, rev: 0, pityEpic: 0, pityLeg: 0, freeUsed: false, copies: {}, firsts: { freed: [], legs: [] }, history: [], migratedAt: 0 };
  }
  function freshLoadout() { return { runner: FIRST(), variants: {}, charm: null, at: 0 }; }
  /** The live gacha object of a save, created (fresh) when missing. */
  function gOf(save) {
    if (!isObj(save.gacha)) save.gacha = freshGacha();
    const g = save.gacha;
    if (!isObj(g.copies)) g.copies = {};
    if (!isObj(g.firsts)) g.firsts = { freed: [], legs: [] };
    if (!Array.isArray(g.firsts.freed)) g.firsts.freed = [];
    if (!Array.isArray(g.firsts.legs)) g.firsts.legs = [];
    if (!Array.isArray(g.history)) g.history = [];
    for (const k of ['threads', 'fleece', 'favour', 'pulls', 'exch', 'rev', 'pityEpic', 'pityLeg', 'migratedAt']) g[k] = int0(g[k]);
    return g;
  }
  function loadoutOf(save) {
    if (!isObj(save.loadout)) save.loadout = freshLoadout();
    const l = save.loadout;
    if (!isObj(l.variants)) l.variants = {};
    return l;
  }
  const copiesOf = (save, id) => int0(save && isObj(save.gacha) && isObj(save.gacha.copies) ? save.gacha.copies[id] : 0);
  /** owned(save, itemId): runners and relics with a copy (Alkaios always); charms with a charge; packs never. */
  function owned(save, itemId) {
    if (itemId === 'r:' + FIRST()) return true;
    if (isPack(itemId)) return false;
    return copiesOf(save, itemId) >= 1;
  }
  const runnerOwned = (save, rid) => owned(save, 'r:' + rid);
  /** Hero stars of a runner: clamp(copies − 1, 0, starCap); Alkaios counts as one copy already. */
  function stars(save, rid) {
    let c = copiesOf(save, 'r:' + rid);
    if (rid === FIRST()) c = Math.max(1, c);
    return clamp(c - 1, 0, GD().dupes.starCap);
  }
  /** Refine of a relic: clamp(copies − 1, 0, refineCap). */
  function refine(save, vid) { return clamp(copiesOf(save, 'w:' + vid) - 1, 0, GD().dupes.refineCap); }
  function charges(save, bid) { return clamp(copiesOf(save, 'c:' + bid), 0, GD().dupes.chargeCap); }
  /** The highest copy count an item keeps before further copies convert to Golden Fleece. */
  function copyCap(id) {
    const d = GD().dupes, k = id.slice(0, 2);
    if (k === 'r:') return 1 + d.starCap;
    if (k === 'w:') return 1 + d.refineCap;
    if (k === 'c:') return d.chargeCap;
    return Infinity;
  }

  /** Gives one copy of an item (pull or pick). Returns {item, rarity, kind, name, isNew, star, refine, charges, fleece, bank}. */
  function grant(save, itemId, rarity) {
    const gd = GD(), g = gOf(save);
    const it = itemDef(itemId) || { kind: 'pack', name: itemId, rarity };
    rarity = rarity || it.rarity;
    const res = { item: itemId, rarity, kind: it.kind, name: it.name, isNew: false, star: 0, refine: 0, charges: 0, fleece: 0, bank: 0 };
    if (itemId === 'p:pouch') { save.bank = int0(save.bank) + gd.pouch; res.bank = gd.pouch; return res; }
    if (itemId === 'p:fleece') { g.fleece += gd.fleeceItem; res.fleece = gd.fleeceItem; return res; }
    const isFirst = itemId === 'r:' + FIRST();
    let c = int0(g.copies[itemId]);
    if (isFirst) c = Math.max(1, c);
    const cap = copyCap(itemId);
    res.isNew = c === 0;
    if (c >= cap) {
      const f = it.kind === 'charm' ? gd.dupes.chargeFleece : num(gd.dupes.fleece[rarity], 0);
      g.fleece += f; res.fleece = f;
      g.copies[itemId] = cap;
    } else {
      g.copies[itemId] = c + 1;
    }
    const nc = g.copies[itemId];
    if (it.kind === 'runner') res.star = clamp(nc - 1, 0, gd.dupes.starCap);
    else if (it.kind === 'variant') res.refine = clamp(nc - 1, 0, gd.dupes.refineCap);
    else if (it.kind === 'charm') res.charges = nc;
    return res;
  }

  /* ================================================================== */
  /* Pulls                                                              */
  /* ================================================================== */
  let idSeq = 0;
  function pullId() {
    idSeq = (idSeq + 1) % 1296;
    return 'p' + Date.now().toString(36) + Math.floor(Math.random() * 1679616).toString(36).padStart(4, '0') + idSeq.toString(36);
  }
  function weaveCost(save, n) {
    const gd = GD();
    if (n === 1 && !gOf(save).freeUsed) return 0;
    return n >= gd.tenSize ? gd.tenCost : gd.weaveCost * n;
  }
  /** canPull(save, n): the free weave or enough threads. */
  function canPull(save, n) {
    if (!save || !GD()) return false;
    n = n === GD().tenSize ? n : Math.max(1, Math.floor(num(n, 1)));
    return gOf(save).threads >= weaveCost(save, n);
  }
  function pushHistory(g, item, rarity) {
    g.history.push({ id: pullId(), at: Date.now(), item, rarity });
    const max = GD().historyMax;
    while (g.history.length > max) g.history.shift();
  }
  /**
   * pull(save, n, rng = Math.random, opts): mutates save.gacha (and bank / fleece); returns
   * [{item, rarity, isNew, star, refine, charges, fleece, bank, name, kind}], or [] when it cannot weave.
   * n = 1 (the free first weave when unused) or GACHA.tenSize (×10: at least one Rare-or-better).
   * opts.noPity (tests only): pity off, plain table odds.
   */
  function pull(save, n, rng, opts) {
    const gd = GD();
    if (!save || !gd) return [];
    rng = typeof rng === 'function' ? rng : Math.random;
    opts = opts || {};
    n = Math.max(1, Math.floor(num(n, 1)));
    if (!canPull(save, n)) return [];
    const g = gOf(save);
    const out = [];
    const favourBefore = Math.floor(g.pulls / gd.favour.every);
    if (n === 1 && !g.freeUsed) {
      // the free first weave: a Rare runner you do not own; it does not count toward pity
      g.freeUsed = true;
      const list = gd.firstPull.items.filter((id) => !owned(save, id));
      const from = list.length ? list : gd.firstPull.items;
      const item = from[Math.min(from.length - 1, Math.floor(rng() * from.length))];
      const res = grant(save, item, gd.firstPull.rarity);
      res.free = true;
      out.push(res);
      g.pulls += 1;
      pushHistory(g, item, res.rarity);
    } else {
      g.threads -= weaveCost(save, n);
      let allCommon = true;
      for (let i = 0; i < n; i++) {
        const minRare = n >= gd.tenSize && i === n - 1 && allCommon;
        const r = roll(g, rng, { noPity: !!opts.noPity, minRare });
        g.pityEpic = r.state.pityEpic; g.pityLeg = r.state.pityLeg;
        if (r.rarity !== 'common') allCommon = false;
        const res = grant(save, r.item, r.rarity);
        out.push(res);
        g.pulls += 1;
        pushHistory(g, r.item, r.rarity);
      }
    }
    const favourAfter = Math.floor(g.pulls / gd.favour.every);
    if (favourAfter > favourBefore) g.favour += favourAfter - favourBefore;
    g.rev += 1;
    return out;
  }

  /* ================================================================== */
  /* Offerings: drachmae for threads, Fleece and Favour picks            */
  /* ================================================================== */
  /** threadsForOffer(save): the drachmae the next "Offer drachmae" thread takes. */
  function threadsForOffer(save) {
    const e = int0(save && isObj(save.gacha) ? save.gacha.exch : 0);
    if (typeof D().threadOffer === 'function') return D().threadOffer(e);
    const x = GD().exchange;
    return Math.min(x.cap, x.base + x.step * e);
  }
  /** exchange(save, what): 'drachmae' (offer drachmae for a thread) or 'fleece' (25 Fleece for a thread). -> {ok, threads, spent} */
  function exchange(save, what) {
    const gd = GD();
    if (!save || !gd) return { ok: false };
    const g = gOf(save);
    if (what === 'drachmae') {
      const c = threadsForOffer(save);
      if (int0(save.bank) < c) return { ok: false, need: c };
      save.bank = int0(save.bank) - c; g.threads += 1; g.exch += 1; g.rev += 1;
      return { ok: true, threads: 1, spent: c, what };
    }
    if (what === 'fleece') {
      const c = gd.exchange.fleecePerThread;
      if (g.fleece < c) return { ok: false, need: c };
      g.fleece -= c; g.threads += 1; g.rev += 1;
      return { ok: true, threads: 1, spent: c, what };
    }
    return { ok: false };
  }
  /** What a pick takes: {fleece: n} or {favour: n}, or null when that item cannot be picked that way. */
  function pickNeed(itemId, using) {
    const gd = GD(), it = itemDef(itemId);
    if (!it || (it.kind !== 'runner' && it.kind !== 'variant')) return null;
    if (using === 'fleece') {
      if (it.rarity === 'epic') return gd.exchange.epicPick;
      if (it.rarity === 'legendary') return gd.exchange.legendaryPick;
      return null;
    }
    if (using === 'favour') {
      if (it.rarity === 'rare' || it.rarity === 'epic') return gd.favour.rareEpicPick;
      if (it.rarity === 'legendary') return gd.favour.legendaryPick;
      return null;
    }
    return null;
  }
  /** Items a pick can give: unowned runners and relics of the matching rarities. */
  function pickable(save, using) {
    return pool().filter((p) => pickNeed(p.id, using) !== null && !owned(save, p.id)).map((p) => ({ id: p.id, rarity: p.rarity, need: pickNeed(p.id, using) }));
  }
  /** pick(save, itemId, using 'fleece'|'favour'): a chosen unowned item of the right rarity. -> result or null */
  function pick(save, itemId, using) {
    if (!save || !GD()) return null;
    const need = pickNeed(itemId, using);
    if (need === null || owned(save, itemId)) return null;
    const g = gOf(save);
    if (using === 'fleece') { if (g.fleece < need) return null; g.fleece -= need; }
    else { if (g.favour < need) return null; g.favour -= need; }
    const res = grant(save, itemId, itemRarity(itemId));
    pushHistory(g, itemId, res.rarity);
    g.rev += 1;
    return res;
  }
  /** useCharm(save, blessingId): one charge used (on core's charm_used). -> true when a charge was there */
  function useCharm(save, bid) {
    if (!save) return false;
    const g = gOf(save), k = 'c:' + bid;
    if (int0(g.copies[k]) < 1) return false;
    g.copies[k] = int0(g.copies[k]) - 1;
    if (g.copies[k] === 0) delete g.copies[k];
    g.rev += 1;
    const l = loadoutOf(save);
    if (l.charm === bid && int0(g.copies[k]) < 1) l.charm = null;
    return true;
  }

  /* ================================================================== */
  /* Earning (§4.1)                                                      */
  /* ================================================================== */
  /**
   * earnFromRun(save, result, prevEntry): the run's threads = Turnings × perTurning + first-time frees (firstFree each)
   * + first-time RUN n milestones (legMilestone each, n = 2..10). One-off grants are guarded by gacha.firsts; repeat calls
   * for the same run id (a pendingRun re-bank, ui's `prev` path) grant only the difference over prevEntry.threads.
   * The run's recentRuns entry (found by result.id, else prevEntry) stores `threads` and `threadFirsts`.
   * -> {granted, total, turnings, firsts: {freed: [], legs: []}}
   */
  function earnFromRun(save, result, prevEntry) {
    const gd = GD();
    const out = { granted: 0, total: 0, turnings: 0, firsts: { freed: [], legs: [] } };
    if (!save || !gd || !result) return out;
    const g = gOf(save), E = gd.earn;
    const chain = Array.isArray(result.chain) ? result.chain : [];
    const turnings = Math.max(0, int0(result.runsWon), int0(result.turnings), chain.length - 1);
    out.turnings = turnings;
    const freedList = Array.isArray(result.freed) ? result.freed : chain.slice(1);
    let firstThreads = 0;
    for (const rid of freedList) {
      if (rid === FIRST() || !runnerOf(rid) || isGachaOnlyRunner(rid) || g.firsts.freed.indexOf(rid) >= 0) continue;
      g.firsts.freed.push(rid); out.firsts.freed.push(rid); firstThreads += E.firstFree;
    }
    const legs = int0(result.legs);
    for (const n of E.legMilestones) {
      if (n > legs || g.firsts.legs.indexOf(n) >= 0) continue;
      g.firsts.legs.push(n); out.firsts.legs.push(n); firstThreads += E.legMilestone;
    }
    g.firsts.legs.sort((a, b) => a - b);
    const entry = (result.id && Array.isArray(save.recentRuns) ? save.recentRuns.find((e) => e && e.id === result.id) : null) || (isObj(prevEntry) ? prevEntry : null);
    const prevThreads = int0(prevEntry && prevEntry.threads);
    const prevFirsts = int0(prevEntry && prevEntry.threadFirsts);
    const total = turnings * E.perTurning + firstThreads + prevFirsts;
    const granted = Math.max(0, total - prevThreads);
    out.total = Math.max(total, prevThreads);
    out.granted = granted;
    if (granted > 0) { g.threads += granted; g.rev += 1; }
    if (entry) { entry.threads = Math.max(prevThreads, total); entry.threadFirsts = prevFirsts + firstThreads; }
    return out;
  }

  /* ================================================================== */
  /* Run config, picker gate, title dot                                  */
  /* ================================================================== */
  /** runConfig(save) -> {startRunner, variants: {rid: {attack, special}}, stars: {rid: n}, charm, starterBossDmgFloor} (§4.6). */
  function runConfig(save) {
    const gd = GD();
    const cfg = { startRunner: FIRST(), variants: {}, stars: {}, charm: null, starterBossDmgFloor: gd ? gd.starterBossDmgFloor : 1.4 };
    if (!save || !gd) return cfg;
    const l = isObj(save.loadout) ? save.loadout : freshLoadout();
    if (int0(save.runsPlayed) >= 1 && runnerOf(l.runner) && runnerOwned(save, l.runner)) cfg.startRunner = l.runner;
    for (const rid of RUNNER_IDS()) {
      cfg.stars[rid] = stars(save, rid);
      const pickV = isObj(l.variants) && isObj(l.variants[rid]) ? l.variants[rid] : {};
      const v = { attack: null, special: null };
      for (const b of ['attack', 'special']) {
        const vid = pickV[b];
        const def = vid && gd.variants[vid];
        if (def && def.runner === rid && def.button === b && owned(save, 'w:' + vid)) v[b] = Object.assign(clone(def), { refine: refine(save, vid) });
      }
      if (v.attack || v.special) cfg.variants[rid] = v;
    }
    if (l.charm && gd.charms[l.charm] && charges(save, l.charm) >= 1) cfg.charm = l.charm;
    return cfg;
  }
  /** The loadout picker shows before a run when runsPlayed ≥ 1 and the player owns more than Alkaios or any relic or offering. */
  function pickerNeeded(save) {
    if (!save || !GD() || int0(save.runsPlayed) < 1) return false;
    const c = isObj(save.gacha) && isObj(save.gacha.copies) ? save.gacha.copies : {};
    for (const k in c) {
      if (k === '_unknown' || int0(c[k]) < 1 || !isKnownItem(k)) continue;
      if (k === 'r:' + FIRST()) continue;
      return true;
    }
    return false;
  }
  /** The title's small gold dot: the free weave is unused, or threads ≥ GACHA.titleDotThreads (never for a single weave). */
  function titleDot(save) {
    if (!save || !GD()) return false;
    const g = isObj(save.gacha) ? save.gacha : {};
    return !g.freeUsed || int0(g.threads) >= GD().titleDotThreads;
  }

  /* ================================================================== */
  /* normalize, merge, floor, backup (§4.9)                              */
  /* ================================================================== */
  function normCopies(src) {
    const out = {}, unk = {}, promote = {};
    if (!isObj(src)) return out;
    for (const k in src) {
      if (k === '_unknown') {
        if (isObj(src._unknown)) for (const u in src._unknown) {
          const v = int0(src._unknown[u]);
          if (!(v > 0)) continue;
          // GODS §3.4: an id an older client did not know (it parked it under _unknown) that this client knows comes back
          if (isKnownItem(u)) promote[u] = Math.max(promote[u] || 0, v);
          else unk[u] = (unk[u] || 0) + v;
        }
        continue;
      }
      const v = int0(src[k]);
      if (isKnownItem(k)) { const c = Math.min(v, copyCap(k)); if (c > 0) out[k] = c; }
      else if (!isPack(k) && v > 0) unk[k] = (unk[k] || 0) + v;
    }
    // promoted copies merge with the main map by Math.max (the merge() rule: stars and refines follow the copies)
    for (const k in promote) { const c = Math.min(Math.max(int0(out[k]), promote[k]), copyCap(k)); if (c > 0) out[k] = c; }
    if (Object.keys(unk).length) out._unknown = unk;
    return out;
  }
  function normFirsts(f) {
    const freed = [], legs = [];
    if (isObj(f)) {
      // GODS §1.1: only a relay runner can be freed from the thrall (a gacha-only runner never is)
      if (Array.isArray(f.freed)) for (const r of f.freed) if (typeof r === 'string' && runnerOf(r) && r !== FIRST() && !isGachaOnlyRunner(r) && freed.indexOf(r) < 0) freed.push(r);
      if (Array.isArray(f.legs)) for (const n of f.legs) { const v = Math.floor(Number(n)); if (v >= 2 && v <= 10 && legs.indexOf(v) < 0) legs.push(v); }
    }
    legs.sort((a, b) => a - b);
    return { freed, legs };
  }
  function normHistory(h) {
    if (!Array.isArray(h)) return [];
    const seen = {}, out = [];
    for (const e of h) {
      if (!isObj(e) || typeof e.id !== 'string' || !e.id || seen[e.id] || typeof e.item !== 'string') continue;
      seen[e.id] = 1;
      out.push({ id: e.id, at: int0(e.at), item: e.item, rarity: typeof e.rarity === 'string' ? e.rarity : (itemRarity(e.item) || 'common') });
    }
    out.sort((a, b) => a.at - b.at);
    return out.slice(-GD().historyMax);
  }
  function normGacha(src) {
    const gd = GD();
    const s = isObj(src) ? src : {};
    const g = freshGacha();
    for (const k of ['threads', 'fleece', 'favour', 'pulls', 'exch', 'rev', 'migratedAt']) g[k] = int0(s[k]);
    g.pityEpic = clamp(int0(s.pityEpic), 0, gd.pityEpicMax);
    g.pityLeg = clamp(int0(s.pityLeg), 0, gd.pityLegMax);
    g.freeUsed = s.freeUsed === true;
    g.copies = normCopies(s.copies);
    g.firsts = normFirsts(s.firsts);
    g.history = normHistory(s.history);
    g.seenPoolNews = s.seenPoolNews === true;   // GODS §3.4 (normalize like seenDuelTip)
    return g;
  }
  function normLoadout(save, src) {
    const gd = GD(), l = freshLoadout();
    const s = isObj(src) ? src : {};
    if (typeof s.runner === 'string' && runnerOf(s.runner) && runnerOwned(save, s.runner)) l.runner = s.runner;
    if (isObj(s.variants)) {
      for (const rid in s.variants) {
        if (!runnerOf(rid) || !isObj(s.variants[rid])) continue;
        const v = { attack: null, special: null };
        for (const b of ['attack', 'special']) {
          const vid = s.variants[rid][b];
          const def = typeof vid === 'string' ? gd.variants[vid] : null;
          if (def && def.runner === rid && def.button === b && owned(save, 'w:' + vid)) v[b] = vid;
        }
        if (v.attack || v.special) l.variants[rid] = v;
      }
    }
    if (typeof s.charm === 'string' && gd.charms[s.charm] && charges(save, s.charm) >= 1) l.charm = s.charm;
    l.at = int0(s.at);
    return l;
  }
  /**
   * normalize(out, src): ui's normalize calls this with its output save and the raw source. Coerces the gacha state,
   * loadout and seenDuelTip, and migrates an old save (src without `gacha`) once: firsts seeded from met and
   * stats.bestLegs, a capped welcome of threads, migratedAt set. Returns out.
   */
  function normalize(out, src) {
    const gd = GD();
    if (!out || !gd) return out;
    src = isObj(src) ? src : {};
    if (isObj(src.gacha)) {
      out.gacha = normGacha(src.gacha);
    } else {
      // §4.9 migration of an old save (no gacha): seed the firsts so they are never paid again, a capped welcome
      const g = freshGacha();
      const met = Array.isArray(src.met) ? src.met : (Array.isArray(out.met) ? out.met : []);
      const stats = isObj(src.stats) ? src.stats : (isObj(out.stats) ? out.stats : {});
      const firsts = normFirsts({ freed: met, legs: [] });
      const best = Math.min(10, int0(stats.bestLegs));
      for (let n = 2; n <= best; n++) if (gd.earn.legMilestones.indexOf(n) >= 0) firsts.legs.push(n);
      g.firsts = firsts;
      g.threads = Math.min(gd.earn.welcomeCap, gd.earn.firstFree * firsts.freed.length + gd.earn.legMilestone * firsts.legs.length);
      g.migratedAt = Date.now();
      g.rev = 1;
      out.gacha = g;
    }
    out.loadout = normLoadout(out, src.loadout);
    out.seenDuelTip = src.seenDuelTip === true || out.seenDuelTip === true;
    return out;
  }

  const ADDITIVE = ['threads', 'fleece', 'favour', 'pulls', 'exch'];
  const MAXED = ['pityEpic', 'pityLeg', 'rev', 'migratedAt'];
  /** The gacha object inside a save-like argument (a save, a backup {gacha, loadout, ...}, or a bare gacha state). */
  function gacOf(x) {
    if (!isObj(x)) return null;
    if (isObj(x.gacha)) return x.gacha;
    if ('copies' in x || 'pulls' in x || 'threads' in x) return x;
    return null;
  }
  function addMerge(r, l, b) { return Math.max(0, int0(r) + int0(l) - int0(b)); }
  /**
   * merge(O, B, L, R): ui's merge3 calls this after its own rules (O the output save; B base, L local, R remote).
   * Additive counters and copies: max(0, r + l − b); pity, rev, migratedAt: max; freeUsed, seenDuelTip: OR;
   * firsts: union; history: remote plus local entries whose id is not in base, last 30; loadout: the later `at`
   * (local on a tie). Returns O.
   */
  function merge(O, B, L, R) {
    const gd = GD();
    if (!O || !gd) return O;
    const b = gacOf(B) || {}, l = gacOf(L) || {}, r = gacOf(R) || {};
    const g = freshGacha();
    for (const k of ADDITIVE) g[k] = addMerge(r[k], l[k], b[k]);
    for (const k of MAXED) g[k] = Math.max(int0(r[k]), int0(l[k]));
    g.pityEpic = clamp(g.pityEpic, 0, gd.pityEpicMax);
    g.pityLeg = clamp(g.pityLeg, 0, gd.pityLegMax);
    g.freeUsed = r.freeUsed === true || l.freeUsed === true;
    g.seenPoolNews = r.seenPoolNews === true || l.seenPoolNews === true;   // GODS §3.4: OR
    // copies, the _unknown sub-object too
    const cb = isObj(b.copies) ? b.copies : {}, cl = isObj(l.copies) ? l.copies : {}, cr = isObj(r.copies) ? r.copies : {};
    const keys = {};
    for (const o of [cb, cl, cr]) for (const k in o) if (k !== '_unknown') keys[k] = 1;
    for (const k in keys) { const v = addMerge(cr[k], cl[k], cb[k]); if (v > 0) g.copies[k] = v; }
    const ub = isObj(cb._unknown) ? cb._unknown : {}, ul = isObj(cl._unknown) ? cl._unknown : {}, ur = isObj(cr._unknown) ? cr._unknown : {};
    const ukeys = {};
    for (const o of [ub, ul, ur]) for (const k in o) ukeys[k] = 1;
    const unk = {};
    for (const k in ukeys) { const v = addMerge(ur[k], ul[k], ub[k]); if (v > 0) unk[k] = v; }
    if (Object.keys(unk).length) g.copies._unknown = unk;
    // firsts: union
    const fr = normFirsts(r.firsts), fl = normFirsts(l.firsts);
    g.firsts = normFirsts({ freed: fr.freed.concat(fl.freed), legs: fr.legs.concat(fl.legs) });
    // history: remote + local entries not in base
    const baseIds = {};
    if (Array.isArray(b.history)) for (const e of b.history) if (isObj(e)) baseIds[e.id] = 1;
    const hist = (Array.isArray(r.history) ? r.history : []).concat((Array.isArray(l.history) ? l.history : []).filter((e) => isObj(e) && !baseIds[e.id]));
    g.history = normHistory(hist);
    O.gacha = g;
    // loadout: the copy with the later `at` (local on a tie)
    const lo = isObj(L) && isObj(L.loadout) ? L.loadout : null, ro = isObj(R) && isObj(R.loadout) ? R.loadout : null;
    let pickL = lo;
    if (lo && ro) pickL = int0(ro.at) > int0(lo.at) ? ro : lo;
    else if (!lo) pickL = ro;
    O.loadout = clone(pickL) || (isObj(O.loadout) ? O.loadout : freshLoadout());
    O.seenDuelTip = (isObj(L) && L.seenDuelTip === true) || (isObj(R) && R.seenDuelTip === true) || O.seenDuelTip === true;
    return O;
  }
  /** floor(b, r): ui's floorBase calls this: each additive gacha counter of the base = min(boot, remote). Returns b. */
  function floor(b, r) {
    const gb = gacOf(b), gr = gacOf(r) || {};
    if (!gb) return b;
    for (const k of ADDITIVE) gb[k] = Math.min(int0(gb[k]), int0(gr[k]));
    const cb = isObj(gb.copies) ? gb.copies : (gb.copies = {}), cr = isObj(gr.copies) ? gr.copies : {};
    for (const k in cb) {
      if (k === '_unknown') {
        const ur = isObj(cr._unknown) ? cr._unknown : {};
        if (isObj(cb._unknown)) for (const u in cb._unknown) cb._unknown[u] = Math.min(int0(cb._unknown[u]), int0(ur[u]));
        continue;
      }
      cb[k] = Math.min(int0(cb[k]), int0(cr[k]));
    }
    return b;
  }
  /** backup(save) -> {gacha, loadout, seenDuelTip, savedAt}: ui writes it to GACHA.backupKey after every gacha commit. */
  function backup(save) {
    if (!save) return null;
    return { gacha: clone(isObj(save.gacha) ? save.gacha : freshGacha()), loadout: clone(isObj(save.loadout) ? save.loadout : freshLoadout()), seenDuelTip: save.seenDuelTip === true, savedAt: int0(save.savedAt) || Date.now() };
  }
  /**
   * restoreFromBackup(save, backup): the stale-client guard. When the adopted save has no gacha, or fewer pulls or a lower
   * rev than the backup, re-merges with merge(save, base = the adopted gacha, L = backup, R = save). seenDuelTip is OR-ed.
   * Returns true when the save changed (ui then commits).
   */
  function restoreFromBackup(save, bk) {
    if (!save || !isObj(bk) || !GD()) return false;
    const bg = gacOf(bk);
    let changed = false;
    if (bk.seenDuelTip === true && save.seenDuelTip !== true) { save.seenDuelTip = true; changed = true; }
    if (!bg) return changed;
    const sg = isObj(save.gacha) ? save.gacha : null;
    if (!sg || int0(sg.pulls) < int0(bg.pulls) || int0(sg.rev) < int0(bg.rev)) {
      const base = { gacha: clone(sg) || {}, loadout: isObj(save.loadout) ? clone(save.loadout) : null };
      const R = { gacha: clone(sg) || {}, loadout: isObj(save.loadout) ? clone(save.loadout) : null, seenDuelTip: save.seenDuelTip === true };
      merge(save, base, bk, R);
      // keep only picks the merged copies still own
      save.loadout = normLoadout(save, save.loadout);
      changed = true;
    }
    return changed;
  }

  /* ================================================================== */
  /* The first hour, recomputed (§4.8)                                   */
  /* ================================================================== */
  /** Exact P(at least one Legendary) in `weaves` paid singles from fresh pity (a Markov chain over the pity counters). */
  function exactLegendaryChance(weaves) { return exactFirstHour(weaves).legendaryChance; }
  /** Exact {legendaryChance, epicPlus (expected count)} for `weaves` paid singles from fresh pity (Markov chain). */
  function exactFirstHour(weaves) {
    const gd = GD(), E = gd.pity.epic;
    // dist over (pityEpic, pityLeg, hadLegendary)
    let dist = new Map([['0,0,0', 1]]);
    let epicPlus = 0;
    const add = (m, key, q) => { if (q > 0) m.set(key, (m.get(key) || 0) + q); };
    for (let i = 0; i < weaves; i++) {
      const nx = new Map();
      for (const [k, p] of dist) {
        const [pe, pl, had] = k.split(',').map(Number);
        const pr = rarityProbs({ pityEpic: pe, pityLeg: pl });
        epicPlus += p * (pr.epic + pr.legendary);
        add(nx, '0,0,1', p * pr.legendary);
        add(nx, '0,' + Math.min(gd.pityLegMax, pl + 1) + ',' + had, p * pr.epic);
        add(nx, Math.min(E - 1, pe + 1) + ',' + Math.min(gd.pityLegMax, pl + 1) + ',' + had, p * (pr.common + pr.rare));
      }
      dist = nx;
    }
    let pLeg = 0;
    for (const [k, p] of dist) if (k.slice(-1) === '1') pLeg += p;
    return { legendaryChance: pLeg, epicPlus };
  }
  /**
   * firstHourTable(seed, players = 20000, weaves = 42): Monte Carlo of new players weaving the free weave then `weaves`
   * paid weaves on the live odds. -> {players, weaves, epicPlus, minEpicPlus, legendaryChance, exactLegendaryChance,
   * runnersUnlocked, relics, favourAtWeave, rows: [[label, value]]}
   */
  function firstHourTable(seed, players, weaves) {
    const gd = GD();
    players = Math.max(1, Math.floor(num(players, 20000)));
    weaves = Math.max(1, Math.floor(num(weaves, 42)));
    const rng = makeRng(num(seed, 1));
    let epicSum = 0, epicMin = Infinity, legPlayers = 0, runnerSum = 0, relicSum = 0;
    for (let p = 0; p < players; p++) {
      const save = { bank: 0, runsPlayed: 1, gacha: freshGacha(), loadout: freshLoadout() };
      save.gacha.threads = weaves;
      pull(save, 1, rng);                         // the free weave
      let ep = 0, leg = false;
      for (let i = 0; i < weaves; i++) {
        const r = pull(save, 1, rng)[0];
        if (r.rarity === 'epic' || r.rarity === 'legendary') ep++;
        if (r.rarity === 'legendary') leg = true;
      }
      epicSum += ep; epicMin = Math.min(epicMin, ep); if (leg) legPlayers++;
      const c = save.gacha.copies;
      runnerSum += Object.keys(c).filter((k) => k.slice(0, 2) === 'r:' && k !== 'r:' + FIRST()).length;
      relicSum += Object.keys(c).filter((k) => k.slice(0, 2) === 'w:').length;
    }
    const t = {
      players, weaves,
      epicPlus: epicSum / players, minEpicPlus: epicMin,
      legendaryChance: legPlayers / players, exactLegendaryChance: exactFirstHour(weaves).legendaryChance, exactEpicPlus: exactFirstHour(weaves).epicPlus,
      runnersUnlocked: runnerSum / players, relics: relicSum / players,
      favourAtWeave: gd.favour.every, epicPlusEvery: (1 - Math.pow(1 - (baseChance('epic') + baseChance('legendary')), gd.pity.epic)) / (baseChance('epic') + baseChance('legendary')),
    };
    t.rows = [
      ['Weaves (after the free one)', String(weaves)],
      ['Epic or better (mean)', t.epicPlus.toFixed(2) + ' (exact ' + t.exactEpicPlus.toFixed(2) + ')'],
      ['Epic or better (fewest)', String(t.minEpicPlus)],
      ['Epic or better every (weaves)', t.epicPlusEvery.toFixed(2)],
      ['P(a Legendary)', t.legendaryChance.toFixed(3) + ' (exact ' + t.exactLegendaryChance.toFixed(3) + ')'],
      ['Runners unlocked (mean, free one included)', t.runnersUnlocked.toFixed(2)],
      ['Relics owned (mean)', t.relics.toFixed(2)],
      ["Fates' Favour at weave", String(t.favourAtWeave)],
    ];
    return t;
  }

  /* ================================================================== */
  /* Wording (§4.1): every Loom, collection and loadout string           */
  /* ================================================================== */
  const TEXT = {
    loomTitle: 'The Loom of the Fates',
    collectionTitle: 'Collection',
    loadoutTitle: 'Choose your runner',
    oddsTitle: 'Odds of the Loom',
    offeringsTitle: 'Offerings to the Fates',
    pickTitle: 'Choose a gift of the Fates',
    close: 'Close',
    attackSlot: 'ATTACK relic', specialSlot: 'SPECIAL relic', charmSlot: 'Offering',
    attack: 'ATTACK', special: 'SPECIAL', ultimate: 'ULTIMATE',
    offerLine: 'Offer {d} drachmae for 1 Fate Thread',
    fleeceThread: '{n} Fleece for 1 Fate Thread',
    fleeceEpic: '{n} Fleece: an Epic gift you do not own',
    fleeceLegendary: '{n} Fleece: a Legendary gift you do not own',
    favourRareEpic: '{n} Favour: a Rare or Epic gift you do not own',
    favourLegendary: '{n} Favour: a Legendary gift you do not own',
    youHold: 'You hold',
    notEnough: 'Not enough yet',
    nothingLeft: 'You already hold every gift of that kind.',
    pityNow: 'Weaves since an Epic or better: {e} \u00b7 since a Legendary: {l}',
    pityRule: 'An Epic or better comes within {n} weaves; a Legendary within {m}. A \u00d710 always holds a Rare or better.',
    freeRule: 'Your first weave is free and unlocks a new runner.',
    dupeRule: 'Copies of a runner add hero stars (\u2605 up to 5), copies of a relic refine it (up to R4); beyond that they become Golden Fleece.',
    noMoney: 'Fate Threads are earned on the road.',
    kinds: { runner: 'Runner', variant: 'Relic', charm: 'Offering', pack: 'Gift' },
    fleeceTag: '+{n} Fleece', bankTag: '+{n} drachmae', chargeTag: '\u00d7{n}',
    starTag: '\u2605 {n}', refineTag: 'R {n}',
    unknown: '???',
    lockedShort: 'Locked', use: 'Use', offerShort: 'Offer', spendShort: 'Spend', callShort: 'Call',
    threadsShort: '{n} threads',
  };
  function tx(key) {
    const g = GD() && GD().text ? GD().text : {};
    if (g[key] !== undefined) return g[key];
    return TEXT[key] !== undefined ? TEXT[key] : key;
  }
  function fmt(t, vars) { return String(t).replace(/\{(\w+)\}/g, (m, k) => (vars && vars[k] !== undefined ? String(vars[k]) : m)); }
  /** strings(): every player-facing string of the Loom (data GACHA.text and this file's table), for the money-word grep. */
  function strings() {
    const out = [];
    const walk = (o) => { if (typeof o === 'string') out.push(o); else if (isObj(o)) for (const k in o) walk(o[k]); else if (Array.isArray(o)) o.forEach(walk); };
    walk(GD() ? GD().text : null); walk(TEXT);
    return out;
  }

  /* ================================================================== */
  /* Screens: shared bits                                                */
  /* ================================================================== */
  const INK = '#1A1020';
  const RAR = (r) => (GD() && GD().rarities[r]) || { color: '#FFF4D6', label: r, stars: 1 };
  const ART = () => G.ART || {};
  let EXT = null;
  const X = () => EXT || (G.UI && G.UI.ext) || {};
  function sfx(name, opts) { try { const e = X(); if (e.sfx) e.sfx(name, opts); else if (G.SFX && G.SFX.play) G.SFX.play(name, opts); } catch (e) { /* audio optional */ } }
  const reduced = () => { try { const e = X(); if (e.reducedMotion) return !!e.reducedMotion(); return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } };
  const layoutOf = () => { try { const e = X(); if (e.layout) return e.layout(); } catch (e) { /* fall through */ } return window.innerWidth > window.innerHeight ? 'landscape' : 'portrait'; };
  const getSave = () => { try { return X().getSave ? X().getSave() : null; } catch (e) { return null; } };
  function mutate(fn, hosted) {
    const e = X();
    let ret;
    if (e.mutate) e.mutate((s) => { ret = fn(s); }, !!hosted);
    else { const s = getSave(); if (s) ret = fn(s); }
    return ret;
  }
  function el(tag, cls, text) {
    const e = X();
    if (e.el) return e.el(tag, cls, text);
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }
  function btn(label, cls, onClick, action) {
    const e = X();
    let b;
    if (e.button) b = e.button(label, cls, onClick);
    else {
      b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (cls ? ' ' + cls : '');
      if (typeof label === 'string') b.textContent = label; else if (label) b.appendChild(label);
      b.addEventListener('click', (ev) => { sfx('ui_click'); if (onClick) onClick(ev, b); });
    }
    if (action) b.setAttribute('data-action', action);
    return b;
  }
  const dprCap = (c) => Math.min(c, Math.max(1, (typeof window !== 'undefined' && window.devicePixelRatio) || 1));
  function canvas(w, h, cap) {
    const c = document.createElement('canvas');
    const r = dprCap(cap || 2);
    c.width = Math.max(1, Math.round(w * r)); c.height = Math.max(1, Math.round(h * r));
    c.style.width = w + 'px'; c.style.height = h + 'px';
    c._r = r;
    return c;
  }
  function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }

  /** Did D6's gacha art land? (drawUrn and the icon kinds of §4.7 come together.) */
  const hasGachaArt = () => typeof ART().drawUrn === 'function';

  function rrect(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }
  function star(g, x, y, r, inner, n) {
    n = n || 5; inner = inner || r * 0.45;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = -Math.PI / 2 + i * Math.PI / n, rr = i % 2 ? inner : r;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath();
  }

  /** A relic's decal (fallback art, s = size of the mark), centred on (x, y). */
  function drawDecal(g, decal, x, y, s, col) {
    g.save();
    g.translate(x, y);
    g.fillStyle = col || '#FFF4D6'; g.strokeStyle = INK; g.lineWidth = Math.max(1, s * 0.09); g.lineJoin = 'round'; g.lineCap = 'round';
    const h = s / 2;
    g.beginPath();
    switch (decal) {
      case 'oak_leaf':
        g.moveTo(0, -h); for (let i = 0; i < 3; i++) { g.quadraticCurveTo(h * 0.9, -h + (i + 0.5) * s / 3.2, h * 0.25, -h + (i + 1) * s / 3.2); }
        g.lineTo(0, h); for (let i = 2; i >= 0; i--) { g.lineTo(-h * 0.25, -h + (i + 1) * s / 3.2); g.quadraticCurveTo(-h * 0.9, -h + (i + 0.5) * s / 3.2, 0, -h + i * s / 3.2); }
        g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, -h * 0.7); g.lineTo(0, h); g.stroke(); break;
      case 'wing':
        g.moveTo(-h, h * 0.4); g.quadraticCurveTo(-h * 0.2, -h * 1.1, h, -h * 0.6); g.quadraticCurveTo(h * 0.5, -h * 0.1, h * 0.7, h * 0.05);
        g.quadraticCurveTo(h * 0.2, h * 0.2, h * 0.35, h * 0.55); g.quadraticCurveTo(-h * 0.3, h * 0.4, -h, h * 0.4); g.closePath(); g.fill(); g.stroke(); break;
      case 'serpent_coil':
        g.lineWidth = Math.max(1.5, s * 0.16); g.strokeStyle = col || '#7CFF6B';
        for (let a = 0; a < TAU * 1.7; a += 0.2) { const r = h * (0.15 + a / (TAU * 1.9)); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
        g.stroke(); g.lineWidth = Math.max(1, s * 0.06); g.strokeStyle = INK; g.stroke(); break;
      case 'star': star(g, 0, 0, h, h * 0.45); g.fill(); g.stroke(); break;
      case 'flame':
        g.moveTo(0, -h); g.bezierCurveTo(h * 0.9, -h * 0.1, h * 0.8, h, 0, h); g.bezierCurveTo(-h * 0.8, h, -h * 0.9, -h * 0.1, 0, -h); g.closePath(); g.fill(); g.stroke(); break;
      case 'moon':
        g.arc(0, 0, h, Math.PI * 0.3, Math.PI * 1.7); g.arc(h * 0.45, 0, h * 0.78, Math.PI * 1.55, Math.PI * 0.45, true); g.closePath(); g.fill(); g.stroke(); break;
      case 'bull_head':
        g.arc(0, h * 0.15, h * 0.55, 0, TAU); g.fill(); g.stroke(); g.beginPath();
        g.moveTo(-h * 0.45, -h * 0.15); g.quadraticCurveTo(-h * 1.1, -h * 0.4, -h * 0.8, -h); g.moveTo(h * 0.45, -h * 0.15); g.quadraticCurveTo(h * 1.1, -h * 0.4, h * 0.8, -h); g.stroke(); break;
      case 'lyre_string':
        g.moveTo(-h * 0.7, -h); g.quadraticCurveTo(-h * 0.9, h * 0.6, 0, h * 0.8); g.quadraticCurveTo(h * 0.9, h * 0.6, h * 0.7, -h); g.stroke();
        g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(i * h * 0.3, -h * 0.6); g.lineTo(i * h * 0.3, h * 0.6); } g.stroke(); break;
      case 'jar_spout':
      default:
        g.moveTo(-h * 0.3, -h); g.lineTo(h * 0.3, -h); g.lineTo(h * 0.2, -h * 0.6); g.quadraticCurveTo(h, -h * 0.3, h * 0.5, h); g.lineTo(-h * 0.5, h);
        g.quadraticCurveTo(-h, -h * 0.3, -h * 0.2, -h * 0.6); g.closePath(); g.fill(); g.stroke(); break;
    }
    g.restore();
  }

  /** Currency icons (D6's ui icons when present, else small cartoon fallbacks), into a w×w canvas. */
  function currencyIcon(kind, size) {
    const c = canvas(size, size, 2), g = c.getContext('2d');
    if (!g) return c;
    g.setTransform(c._r, 0, 0, c._r, 0, 0);
    const s = size;
    if (hasGachaArt() && kind !== 'coin' && ART().drawIcon) { try { ART().drawIcon(g, 'ui', kind, s); return c; } catch (e) { /* fallback */ } }
    g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, s * 0.09);
    if (kind === 'thread') {
      g.fillStyle = '#8B5A2B'; rrect(g, s * 0.3, s * 0.1, s * 0.4, s * 0.12, 3); g.fill(); g.stroke(); rrect(g, s * 0.3, s * 0.78, s * 0.4, s * 0.12, 3); g.fill(); g.stroke();
      g.fillStyle = '#FFC83D'; rrect(g, s * 0.34, s * 0.22, s * 0.32, s * 0.56, 4); g.fill(); g.stroke();
      g.strokeStyle = '#B4620A'; g.lineWidth = Math.max(1, s * 0.04);
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(s * 0.35, s * (0.22 + i * 0.11)); g.lineTo(s * 0.65, s * (0.2 + i * 0.11)); g.stroke(); }
    } else if (kind === 'fleece') {
      g.fillStyle = '#FFD54A';
      g.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.moveTo(s / 2 + Math.cos(a) * s * 0.22 + s * 0.16, s / 2 + Math.sin(a) * s * 0.18); g.arc(s / 2 + Math.cos(a) * s * 0.22, s / 2 + Math.sin(a) * s * 0.18, s * 0.16, 0, TAU); }
      g.stroke(); g.fill(); g.beginPath(); g.arc(s / 2, s / 2, s * 0.2, 0, TAU); g.fill();
    } else if (kind === 'favour') {
      g.fillStyle = '#FFC83D'; star(g, s / 2, s / 2 + s * 0.03, s * 0.42, s * 0.19); g.fill(); g.stroke();
    } else {
      g.fillStyle = '#FFD54A'; g.beginPath(); g.arc(s / 2, s / 2, s * 0.38, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = '#B87800'; g.lineWidth = Math.max(1, s * 0.06); g.beginPath(); g.arc(s / 2, s / 2, s * 0.22, 0, TAU); g.stroke();
    }
    return c;
  }

  /** Paints an item's art into g at (x, y) size s (no transform assumptions beyond the current one). */
  function paintItemArt(g, itemId, x, y, s, opts) {
    const it = itemDef(itemId) || { kind: 'pack', ref: itemId.slice(2) };
    const A = ART();
    opts = opts || {};
    g.save();
    try {
      if (it.kind === 'runner') {
        if (A.drawPortrait) { g.translate(x, y); A.drawPortrait(g, it.ref, s, s, { thrall: false }); }
        else { g.fillStyle = (runnerOf(it.ref) && runnerOf(it.ref).palette && runnerOf(it.ref).palette.banner) || '#C9862B'; g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.45, 0, TAU); g.fill(); }
        if (opts.silhouette) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(42,22,64,0.92)'; g.fillRect(-s, -s, s * 3, s * 3); }
      } else if (it.kind === 'variant') {
        const v = GD().variants[it.ref];
        if (hasGachaArt() && A.drawIcon) { g.translate(x, y); A.drawIcon(g, 'variant', it.ref, s); }
        else {
          // fallback: the base weapon's icon on a disc in the relic's tint, the decal stamped on it
          g.fillStyle = v ? v.tint.main : '#C9862B'; g.strokeStyle = INK; g.lineWidth = Math.max(2, s * 0.05);
          g.beginPath(); g.arc(x + s / 2, y + s / 2, s * 0.46, 0, TAU); g.fill(); g.stroke();
          if (A.drawIcon && v) { g.save(); g.translate(x + s * 0.12, y + s * 0.12); A.drawIcon(g, 'weapon', v.weapon, s * 0.76); g.restore(); }
          if (v) drawDecal(g, v.decal, x + s * 0.76, y + s * 0.76, s * 0.3, v.tint.glow);
        }
        if (opts.silhouette) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(42,22,64,0.88)'; g.fillRect(x - 2, y - 2, s + 4, s + 4); }
      } else if (it.kind === 'charm') {
        const ch = GD().charms[it.ref];
        if (hasGachaArt() && A.drawIcon) { g.translate(x, y); A.drawIcon(g, 'charm', it.ref, s); }
        else {
          // fallback: a votive tablet in the god's colour with the blessing's icon
          g.fillStyle = '#F1E3C0'; g.strokeStyle = INK; g.lineWidth = Math.max(2, s * 0.05);
          rrect(g, x + s * 0.14, y + s * 0.06, s * 0.72, s * 0.88, s * 0.14); g.fill(); g.stroke();
          g.fillStyle = ch ? ch.color : '#C9862B'; rrect(g, x + s * 0.2, y + s * 0.12, s * 0.6, s * 0.1, 3); g.fill();
          if (A.drawIcon) { g.save(); g.translate(x + s * 0.22, y + s * 0.28); A.drawIcon(g, 'blessing', it.ref, s * 0.56); g.restore(); }
        }
        if (opts.silhouette) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(42,22,64,0.85)'; g.fillRect(x - 2, y - 2, s + 4, s + 4); }
      } else {
        const ic = currencyIcon(itemId === 'p:fleece' ? 'fleece' : 'coin', s);
        g.drawImage(ic, x, y, s, s);
      }
    } catch (e) { warn('art ' + itemId, e); }
    g.restore();
  }
  function itemCanvas(itemId, size, opts) {
    const c = canvas(size, size, 2), g = c.getContext('2d');
    if (g) { g.setTransform(c._r, 0, 0, c._r, 0, 0); paintItemArt(g, itemId, 0, 0, size, opts); }
    return c;
  }

  /* ================================================================== */
  /* Screens: CSS (injected once; every class is g-* so nothing else changes) */
  /* ================================================================== */
  const CSS = `
.g-root{width:100%;max-width:980px;margin:0 auto;display:flex;flex-direction:column;gap:10px;color:${INK};font-family:'Lilita One','Arial Black',sans-serif;min-width:0;box-sizing:border-box}
.g-root *{box-sizing:border-box}
.g-head{display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}
.g-head .g-title{flex:1 1 160px;min-width:0;font-size:22px;line-height:1.05;color:#FFD84A;letter-spacing:.02em;text-shadow:-2px -2px 0 ${INK},2px -2px 0 ${INK},-2px 2px 0 ${INK},2px 2px 0 ${INK},0 3px 0 ${INK}}
.g-cur{display:flex;gap:6px;flex-wrap:wrap}
.g-pill{display:inline-flex;align-items:center;gap:4px;background:#FFF4D6;border:3px solid ${INK};border-radius:999px;padding:1px 10px 1px 3px;font-size:15px;min-height:32px;white-space:nowrap}
.g-pill canvas{width:24px;height:24px;display:block}
.g-body{display:flex;flex-direction:column;align-items:center;gap:12px;min-width:0}
.g-land .g-body{flex-direction:row;align-items:center;justify-content:center}
.g-stagebox{position:relative;flex:0 0 auto}
.g-stage{display:block;border:4px solid ${INK};border-radius:22px;box-shadow:0 0 0 3px #FFC83D,0 7px 0 3px ${INK};background:#3B2A55;touch-action:manipulation;cursor:pointer}
.g-side{display:flex;flex-direction:column;gap:10px;align-items:stretch;min-width:0;width:100%;max-width:420px}
.g-btns{display:flex;gap:10px}
.g-btns .btn{flex:1 1 0;min-height:64px;flex-direction:column;gap:0;font-size:19px;line-height:1.1}
.g-btns .btn .g-sub{font-size:13px;opacity:.9}
.g-row{display:flex;gap:10px}
.g-row .btn{flex:1 1 0}
.g-note{font-size:14px;color:#fff;text-align:center;word-spacing:0.28em;letter-spacing:0.01em;text-shadow:-1.2px -1.2px 0 ${INK},1.2px -1.2px 0 ${INK},-1.2px 1.2px 0 ${INK},1.2px 1.2px 0 ${INK},0 1.6px 0 ${INK};font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800}
.g-reveal{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:rgba(26,16,32,.35);border-radius:22px;cursor:pointer}
.g-card{--rc:#FFF4D6;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;background:linear-gradient(170deg,#fff 0%,#FFF4D6 100%);border:3px solid ${INK};border-radius:16px;box-shadow:0 0 0 3px var(--rc),0 6px 0 3px ${INK};padding:10px 10px 8px;color:${INK};text-align:center;min-width:0}
.g-card .nm{font-size:17px;line-height:1.1}
.g-card .st{color:#E0A020;font-size:15px;letter-spacing:2px;text-shadow:0 1px 0 ${INK}}
.g-card .kd{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-size:12px;color:#6B5A72;text-transform:uppercase;letter-spacing:.06em}
.g-card .tag{position:absolute;top:-12px;right:-8px;background:var(--rc);border:2px solid ${INK};border-radius:9px;padding:0 7px;font-size:14px;line-height:22px;white-space:nowrap}
.g-card .tag.new{background:#FF2E88;color:#fff}
.g-card canvas{display:block}
.g-big{width:min(78%,250px)}
.g-big .nm{font-size:22px}
.g-tap{color:#fff;font-size:16px;text-shadow:-1.5px -1.5px 0 ${INK},1.5px -1.5px 0 ${INK},-1.5px 1.5px 0 ${INK},1.5px 1.5px 0 ${INK}}
.g-sum{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:12px 6px;width:100%;padding:12px 8px 0;max-width:100%}
.g-sum .g-card{padding:6px 3px 5px}
.g-sum .g-card .nm{font-size:11px;word-break:break-word;hyphens:auto}
.g-sum .g-card .st{font-size:10px;letter-spacing:0}
.g-sum .g-card .tag{font-size:11px;line-height:17px;top:-9px;right:-4px;padding:0 4px}
.g-sheet{position:fixed;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;background:rgba(26,16,32,.55);padding:calc(12px + var(--sat,0px)) calc(12px + var(--sar,0px)) calc(12px + var(--sab,0px)) calc(12px + var(--sal,0px))}
.g-panel{position:relative;background:#FFF4D6;border:4px solid ${INK};border-radius:18px;box-shadow:0 0 0 3px #FFC83D,0 8px 0 3px ${INK};width:min(560px,100%);max-height:100%;overflow-y:auto;overflow-x:hidden;padding:14px 14px 12px;color:${INK}}
.g-panel h3{margin:0 0 8px;font-size:21px;font-weight:400;text-align:center}
.g-panel p{margin:4px 0;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:14px;line-height:1.3}
.g-panel .btn{min-height:44px}
.g-odds{width:100%;border-collapse:collapse;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:14px}
.g-odds td{padding:3px 4px;border-bottom:1px dashed rgba(26,16,32,.2)}
.g-odds td.c{text-align:right;white-space:nowrap}
.g-odds tr.r td{font-family:'Lilita One','Arial Black',sans-serif;font-weight:400;font-size:16px;padding-top:9px;border-bottom:3px solid var(--rc)}
.g-opts{display:flex;flex-direction:column;gap:8px}
.g-opt{display:flex;align-items:center;gap:8px;justify-content:space-between;background:#fff;border:3px solid ${INK};border-radius:12px;padding:6px 8px}
.g-opt .lb{flex:1;min-width:0;font-size:15px}
.g-opt .lb small{display:block;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:12px;color:#6B5A72}
.g-opt .btn{flex:0 0 auto}
.g-choose{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:12px 8px;margin-top:6px}
.g-choose .g-card{cursor:pointer;min-height:44px}
.g-tabs{display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.g-tabs .btn.on{background:linear-gradient(180deg,#FFE48A 0%,#FFC83D 55%,#F0A21E 100%);color:${INK}}
.g-count{font-size:16px;color:#fff;text-shadow:-1.5px -1.5px 0 ${INK},1.5px -1.5px 0 ${INK},-1.5px 1.5px 0 ${INK},1.5px 1.5px 0 ${INK}}
.g-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(102px,1fr));gap:16px 10px;width:100%;padding-top:10px}
.g-grid .g-card{cursor:pointer;min-height:44px}
.g-grid .g-card.lock{filter:saturate(.35);opacity:.85}
.g-grid .g-card.lock .nm{color:#6B5A72}
.g-groups{display:flex;flex-wrap:wrap;gap:6px 18px;justify-content:center;width:100%;padding-top:10px}
.g-rgroup{display:flex;flex-direction:column;gap:14px}
.g-sections{display:flex;flex-direction:column;gap:6px;width:100%}
.g-sechead{margin:10px 0 -4px}
.g-rgrid{grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:14px 8px}
.g-rgrid .g-card canvas{width:96px;height:96px}
.g-rempty{font-size:14px;opacity:.85;margin:2px 0}
.g-news{background:rgba(26,16,32,.55);border:3px solid #FFC83D;border-radius:14px;padding:6px 10px}
.g-heads{display:flex;gap:6px;overflow-x:auto;overflow-y:hidden;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;height:56px;align-items:center;padding:0 6px;max-width:100%;width:100%;scrollbar-width:none}
.g-heads::-webkit-scrollbar{display:none}
.g-head-b{flex:0 0 44px;width:44px;height:44px;padding:0;border:3px solid ${INK};border-radius:12px;background:#FFF4D6;scroll-snap-align:center;position:relative;cursor:pointer;touch-action:manipulation}
.g-head-b canvas{display:block;width:38px;height:38px}
.g-head-b.on{box-shadow:0 0 0 3px #FFC83D}
.g-head-b.lock{background:#B8AEC0}
.g-head-b.lock canvas{opacity:.45;filter:grayscale(1)}
.g-head-b.lock::after{content:'\u{1F512}';position:absolute;right:-4px;bottom:-6px;font-size:13px}
.g-heads .g-div{flex:0 0 2px;width:2px;height:40px;background:${INK};opacity:.6;margin:0 2px}
.g-rgroup .g-grid{grid-template-columns:repeat(2,112px);padding-top:4px}
.g-group{font-size:16px;color:#fff;text-shadow:-1.5px -1.5px 0 ${INK},1.5px -1.5px 0 ${INK},-1.5px 1.5px 0 ${INK},1.5px 1.5px 0 ${INK};margin:4px 0 -8px}
.g-badge{display:inline-block;background:#5CF2D6;border:2px solid ${INK};border-radius:8px;padding:0 6px;font-size:12px;line-height:18px}
.g-badge.eq{background:#FFC83D}
.g-lo{display:flex;flex-direction:column;gap:12px;align-items:stretch;width:100%;max-width:520px;margin:0 auto}
.g-land .g-lo{flex-direction:row;max-width:900px;align-items:flex-start}
.g-land .g-lo .g-carousel{flex:0 0 45%}
.g-land .g-lo .g-slots{flex:1 1 55%}
.g-carousel{display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0}
.g-carrow{display:flex;align-items:center;gap:6px;width:100%;justify-content:center}
.g-carrow .btn{flex:0 0 auto;min-width:48px;min-height:48px;font-size:22px;padding:0}
.g-carrow .g-card{flex:1 1 auto;max-width:300px}
.g-carrow .g-card.lock canvas{filter:grayscale(1) brightness(.5)}
.g-kit{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:13px;line-height:1.35;text-align:left;width:100%}
.g-kit b{font-family:'Lilita One','Arial Black',sans-serif;font-weight:400}
.g-dots{display:flex;gap:6px;justify-content:center}
.g-dots i{width:10px;height:10px;border-radius:50%;background:rgba(26,16,32,.35);border:2px solid ${INK}}
.g-dots i.on{background:#FFC83D}
.g-dots i.lock{background:#8A7A90}
.g-slots{display:flex;flex-direction:column;gap:10px;min-width:0}
.g-slot{display:flex;align-items:center;gap:10px;background:#FFF4D6;border:3px solid ${INK};border-radius:14px;padding:6px 10px;min-height:64px;cursor:pointer;text-align:left;font:inherit;color:${INK};width:100%;box-shadow:0 4px 0 ${INK}}
.g-slot .lb{flex:1;min-width:0;font-size:16px}
.g-slot .lb small{display:block;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-size:12px;color:#6B5A72;text-transform:uppercase;letter-spacing:.05em}
.g-slot[disabled]{opacity:.6;cursor:default}
.g-go{display:flex;gap:10px}
.g-go .btn{flex:1 1 0;min-height:56px;font-size:20px}
.g-go .btn.primary{flex:2 1 0;font-size:24px;background:linear-gradient(180deg,#FFB070 0%,#FF7A2E 60%,#E0561A 100%);color:#fff;text-shadow:0 2px 0 ${INK}}
`;
  function injectCss() {
    if (typeof document === 'undefined' || document.getElementById('gacha-css')) return;
    const s = document.createElement('style');
    s.id = 'gacha-css';
    s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }

  function header(root, title, opts) {
    const h = el('div', 'g-head');
    const b = btn(tx('back'), 'small ghost', () => { const e = X(); if (opts && opts.onBack) opts.onBack(); else if (e.back) e.back(); else if (e.show) e.show('title'); }, 'back');
    h.appendChild(b);
    h.appendChild(el('div', 'g-title', title));
    if (opts && opts.extra) h.appendChild(opts.extra);
    if (!opts || opts.currencies !== false) h.appendChild(currencyRow());
    root.appendChild(h);
    return h;
  }
  function currencyRow() {
    const row = el('div', 'g-cur');
    const s = getSave() || {};
    const g = isObj(s.gacha) ? s.gacha : {};
    const pill = (kind, v, label) => {
      const p = el('span', 'g-pill');
      p.setAttribute('data-cur', kind);
      p.setAttribute('aria-label', label + ': ' + v);
      p.title = label;
      p.appendChild(currencyIcon(kind, 24));
      p.appendChild(el('span', 'v', String(v)));
      row.appendChild(p);
    };
    const C = GD().currency;
    pill('thread', int0(g.threads), C.threads.name);
    pill('fleece', int0(g.fleece), C.fleece.name);
    if (int0(g.favour) > 0) pill('favour', int0(g.favour), C.favour.name);
    pill('coin', int0(s.bank), C.drachmae.name);
    return row;
  }

  function starsText(n) { return n > 0 ? '\u2605'.repeat(n) : ''; }
  /** A DOM card for an item (pull results, the collection, picks). */
  function itemCard(itemId, opts) {
    opts = opts || {};
    const it = itemDef(itemId) || { name: itemId, kind: 'pack', rarity: 'common' };
    const rar = RAR(opts.rarity || it.rarity);
    const c = el(opts.button ? 'button' : 'div', 'g-card' + (opts.cls ? ' ' + opts.cls : ''));
    if (opts.button) c.type = 'button';
    c.style.setProperty('--rc', rar.color);
    c.setAttribute('data-item', itemId);
    c.setAttribute('data-rarity', opts.rarity || it.rarity);
    if (opts.lazy) {
      // painted later by collStartLazy (GODS §6: at most dpr 2, released on close)
      const sz = opts.size || 72, cv = canvas(sz, sz, 2);
      LAZY.q.push({ c: cv, id: itemId, size: sz, opts: { silhouette: !!opts.silhouette }, pw: cv.width, ph: cv.height });
      LAZY.all.push(cv);
      cv.width = 0; cv.height = 0;
      c.appendChild(cv);
    } else c.appendChild(itemCanvas(itemId, opts.size || 72, { silhouette: !!opts.silhouette }));
    c.appendChild(el('div', 'nm', opts.silhouette && opts.hideName ? tx('unknown') : it.name));
    c.appendChild(el('div', 'st', '\u2605'.repeat(rar.stars || 1)));
    if (opts.kind !== false) c.appendChild(el('div', 'kd', (opts.kindText || TEXT.kinds[it.kind] || '') + (opts.kindExtra ? ' \u00b7 ' + opts.kindExtra : '')));
    if (opts.tag) { const t = el('span', 'tag' + (opts.tagNew ? ' new' : ''), opts.tag); c.appendChild(t); }
    if (opts.badge) { const b = el('span', 'g-badge' + (opts.badgeCls ? ' ' + opts.badgeCls : ''), opts.badge); c.appendChild(b); }
    return c;
  }
  function resultTag(r) {
    if (r.isNew) return { tag: tx('isNew'), isNew: true };
    if (r.bank) return { tag: fmt(TEXT.bankTag, { n: r.bank }) };
    if (r.fleece) return { tag: fmt(TEXT.fleeceTag, { n: r.fleece }) };
    if (r.kind === 'runner') return { tag: fmt(TEXT.starTag, { n: r.star }) };
    if (r.kind === 'variant') return { tag: fmt(TEXT.refineTag, { n: r.refine }) };
    if (r.kind === 'charm') return { tag: fmt(TEXT.chargeTag, { n: r.charges }) };
    return { tag: '' };
  }
  function resultCard(r, big) {
    const t = resultTag(r);
    return itemCard(r.item, { rarity: r.rarity, size: big ? 150 : 56, cls: big ? 'g-big' : '', tag: t.tag, tagNew: t.isNew, kind: !!big });
  }

  /* Sheets (in-page overlays; never alert/confirm) */
  let openSheetEl = null;
  function closeSheet() { if (openSheetEl && openSheetEl.parentNode) openSheetEl.parentNode.removeChild(openSheetEl); openSheetEl = null; }
  function sheet(root, title, fill, action) {
    closeSheet();
    const s = el('div', 'g-sheet');
    if (action) s.setAttribute('data-sheet', action);
    const p = el('div', 'g-panel');
    p.setAttribute('role', 'dialog');
    p.appendChild(el('h3', '', title));
    fill(p);
    const row = el('div', 'g-row');
    row.style.marginTop = '10px';
    row.appendChild(btn(TEXT.close, '', closeSheet, 'close'));
    p.appendChild(row);
    s.appendChild(p);
    s.addEventListener('click', (e) => { if (e.target === s) closeSheet(); });
    root.appendChild(s);
    openSheetEl = s;
    return p;
  }

  /* ================================================================== */
  /* The Loom screen                                                     */
  /* ================================================================== */
  const loom = { root: null, cv: null, g: null, S: 0, bg: null, raf: 0, anim: null, results: null, reveal: null, onResize: null, idleT: 0, stagebox: null, body: null };
  const ANIM = { playing: false, kind: null, ms: 0, skipped: false };

  function stageSize() {
    const W = Math.max(1, window.innerWidth || 400), H = Math.max(1, window.innerHeight || 800);
    if (layoutOf() === 'landscape') return Math.max(160, Math.floor(Math.min(H - 120, 520, W * 0.5 - 24)));
    return Math.max(160, Math.floor(Math.min(W - 24 - 8, 420, H - 330)));
  }
  /** The stage background (baked once per size): a dusky violet sky, the loom frame and a floor. */
  function bakeBg(S) {
    const c = canvas(S, S, 2), g = c.getContext('2d');
    if (!g) return c;
    g.setTransform(c._r, 0, 0, c._r, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, S);
    sky.addColorStop(0, '#3A4FC4'); sky.addColorStop(0.55, '#6B55D0'); sky.addColorStop(1, '#C77BD0');
    g.fillStyle = sky; g.fillRect(0, 0, S, S);
    // a few stars
    const rng = makeRng(7);
    g.fillStyle = 'rgba(255,244,214,0.85)';
    for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(rng() * S, rng() * S * 0.55, 0.6 + rng() * 1.4, 0, TAU); g.fill(); }
    // the loom beam across the top: two posts and a crossbeam
    g.strokeStyle = INK; g.lineWidth = Math.max(2, S * 0.012); g.lineJoin = 'round';
    g.fillStyle = '#8B5A2B';
    rrect(g, S * 0.1, S * 0.05, S * 0.8, S * 0.05, S * 0.02); g.fill(); g.stroke();
    rrect(g, S * 0.08, S * 0.03, S * 0.05, S * 0.5, S * 0.02); g.fill(); g.stroke();
    rrect(g, S * 0.87, S * 0.03, S * 0.05, S * 0.5, S * 0.02); g.fill(); g.stroke();
    // warp threads hanging from the beam
    g.strokeStyle = 'rgba(255,244,214,0.35)'; g.lineWidth = 1;
    for (let i = 0; i < 14; i++) { const x = S * (0.16 + i * 0.05); if (Math.abs(x - S / 2) < S * 0.07) continue; g.beginPath(); g.moveTo(x, S * 0.1); g.lineTo(x, S * 0.42); g.stroke(); }
    // the floor: a stone dais with a meander band
    g.fillStyle = '#4B3470'; g.strokeStyle = INK; g.lineWidth = Math.max(2, S * 0.012);
    g.beginPath(); g.ellipse(S / 2, S * 0.88, S * 0.36, S * 0.075, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#34245A'; g.beginPath(); g.ellipse(S / 2, S * 0.875, S * 0.26, S * 0.045, 0, 0, TAU); g.fill();
    return c;
  }
  /** Baked rays per rarity (glows and rays are never rebuilt per frame). */
  const RAYS = new Map();
  function raysSprite(rarity, R) {
    const key = rarity + '|' + Math.round(R);
    if (RAYS.has(key)) return RAYS.get(key);
    const c = canvas(R * 2, R * 2, 1.5), g = c.getContext('2d');
    if (g) {
      g.setTransform(c._r, 0, 0, c._r, 0, 0);
      const col = RAR(rarity).color;
      const gr = g.createRadialGradient(R, R, R * 0.1, R, R, R);
      gr.addColorStop(0, col); gr.addColorStop(0.35, col + 'AA'); gr.addColorStop(1, col + '00');
      g.fillStyle = gr;
      const n = rarity === 'legendary' ? 16 : 12;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU, w = TAU / n * 0.32;
        g.beginPath(); g.moveTo(R, R); g.arc(R, R, R, a - w, a + w); g.closePath(); g.fill();
      }
      g.beginPath(); g.arc(R, R, R * 0.35, 0, TAU); g.fill();
    }
    RAYS.set(key, c);
    return c;
  }
  function auraSprite(R) {
    const key = 'aura|' + Math.round(R);
    if (RAYS.has(key)) return RAYS.get(key);
    const c = canvas(R * 2, R * 2, 1.5), g = c.getContext('2d');
    if (g) {
      g.setTransform(c._r, 0, 0, c._r, 0, 0);
      const gr = g.createRadialGradient(R, R, R * 0.2, R, R, R);
      gr.addColorStop(0, 'rgba(255,200,61,0.85)'); gr.addColorStop(1, 'rgba(255,200,61,0)');
      g.fillStyle = gr; g.fillRect(0, 0, R * 2, R * 2);
    }
    RAYS.set(key, c);
    return c;
  }

  /** The amphora (D6's drawUrn when present; else a cartoon black-figure amphora). (x, y) = centre, size = height. */
  function urnPath(g, s) {
    g.beginPath();
    g.moveTo(-0.15 * s, -0.5 * s); g.lineTo(0.15 * s, -0.5 * s);
    g.quadraticCurveTo(0.08 * s, -0.44 * s, 0.1 * s, -0.32 * s);
    g.bezierCurveTo(0.44 * s, -0.22 * s, 0.44 * s, 0.14 * s, 0.19 * s, 0.36 * s);
    g.lineTo(0.13 * s, 0.42 * s); g.lineTo(0.18 * s, 0.5 * s); g.lineTo(-0.18 * s, 0.5 * s); g.lineTo(-0.13 * s, 0.42 * s); g.lineTo(-0.19 * s, 0.36 * s);
    g.bezierCurveTo(-0.44 * s, 0.14 * s, -0.44 * s, -0.22 * s, -0.1 * s, -0.32 * s);
    g.quadraticCurveTo(-0.08 * s, -0.44 * s, -0.15 * s, -0.5 * s);
    g.closePath();
  }
  function drawUrn(g, x, y, s, o) {
    o = o || {};
    if (hasGachaArt()) { try { ART().drawUrn(g, x, y, s, o); return; } catch (e) { warn('drawUrn', e); } }
    const col = RAR(o.rarity || 'common').color;
    g.save();
    g.translate(x, y + s * 0.5); g.rotate(num(o.wobble, 0)); g.translate(0, -s * 0.5);
    g.lineJoin = 'round'; g.lineCap = 'round';
    // handles
    g.strokeStyle = INK; g.lineWidth = s * 0.07;
    g.beginPath(); g.moveTo(-0.11 * s, -0.4 * s); g.bezierCurveTo(-0.36 * s, -0.42 * s, -0.36 * s, -0.22 * s, -0.27 * s, -0.17 * s); g.stroke();
    g.beginPath(); g.moveTo(0.11 * s, -0.4 * s); g.bezierCurveTo(0.36 * s, -0.42 * s, 0.36 * s, -0.22 * s, 0.27 * s, -0.17 * s); g.stroke();
    g.strokeStyle = col; g.lineWidth = s * 0.035;
    g.beginPath(); g.moveTo(-0.11 * s, -0.4 * s); g.bezierCurveTo(-0.36 * s, -0.42 * s, -0.36 * s, -0.22 * s, -0.27 * s, -0.17 * s); g.stroke();
    g.beginPath(); g.moveTo(0.11 * s, -0.4 * s); g.bezierCurveTo(0.36 * s, -0.42 * s, 0.36 * s, -0.22 * s, 0.27 * s, -0.17 * s); g.stroke();
    // body
    urnPath(g, s);
    g.fillStyle = col; g.fill();
    g.save(); urnPath(g, s); g.clip();
    // a cel shadow down the right, a highlight on the left
    g.fillStyle = 'rgba(26,16,32,0.22)'; g.beginPath(); g.ellipse(0.26 * s, 0.05 * s, 0.2 * s, 0.5 * s, 0, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.ellipse(-0.2 * s, -0.08 * s, 0.05 * s, 0.17 * s, 0.25, 0, TAU); g.fill();
    // the black-figure meander band
    g.fillStyle = INK; g.fillRect(-0.5 * s, -0.04 * s, s, 0.1 * s);
    g.strokeStyle = col; g.lineWidth = Math.max(1, s * 0.014);
    g.beginPath();
    for (let i = -6; i < 6; i++) {
      const x0 = i * 0.07 * s, y0 = 0.035 * s, w = 0.05 * s;
      g.moveTo(x0, y0); g.lineTo(x0, -0.015 * s); g.lineTo(x0 + w, -0.015 * s); g.lineTo(x0 + w, y0 - 0.02 * s); g.lineTo(x0 + w * 0.45, y0 - 0.02 * s);
    }
    g.stroke();
    // cracks
    const cr = clamp(num(o.crack, 0), 0, 1);
    if (cr > 0) {
      const rng = makeRng(num(o.seed, 3));
      g.strokeStyle = INK; g.lineWidth = Math.max(1.2, s * 0.016);
      const n = Math.ceil(cr * 5);
      for (let i = 0; i < n; i++) {
        let cx = (rng() - 0.5) * 0.5 * s, cy = -0.3 * s + rng() * 0.15 * s;
        g.beginPath(); g.moveTo(cx, cy);
        const steps = 2 + Math.floor(cr * 4);
        for (let k = 0; k < steps; k++) { cx += (rng() - 0.5) * 0.16 * s; cy += 0.07 * s + rng() * 0.06 * s; g.lineTo(cx, cy); }
        g.stroke();
      }
    }
    g.restore();
    // glow over the cracks before the burst
    if (num(o.glow, 0) > 0) { g.globalAlpha = clamp(o.glow, 0, 1) * 0.6; g.fillStyle = '#FFFFFF'; urnPath(g, s); g.fill(); g.globalAlpha = 1; }
    g.strokeStyle = INK; g.lineWidth = Math.max(2, s * 0.03);
    urnPath(g, s); g.stroke();
    g.restore();
  }
  /** The spindle at the top of the loom (D6's drawSpindle when present). */
  function drawSpindle(g, x, y, s, spin) {
    if (hasGachaArt() && ART().drawSpindle) { try { ART().drawSpindle(g, x, y, s, spin); return; } catch (e) { warn('drawSpindle', e); } }
    g.save(); g.translate(x, y);
    g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = Math.max(2, s * 0.05);
    g.fillStyle = '#C9862B'; rrect(g, -s * 0.06, -s * 0.5, s * 0.12, s, s * 0.05); g.fill(); g.stroke();
    // the wound thread (stripes scroll with the spin)
    g.fillStyle = '#FFC83D'; g.beginPath(); g.ellipse(0, -s * 0.08, s * 0.2, s * 0.26, 0, 0, TAU); g.fill(); g.stroke();
    g.save(); g.beginPath(); g.ellipse(0, -s * 0.08, s * 0.2, s * 0.26, 0, 0, TAU); g.clip();
    g.strokeStyle = '#B4620A'; g.lineWidth = Math.max(1, s * 0.025);
    const off = ((spin % 1) + 1) % 1;
    for (let i = -6; i < 7; i++) { const yy = -s * 0.34 + (i + off) * s * 0.07; g.beginPath(); g.moveTo(-s * 0.22, yy + s * 0.05); g.lineTo(s * 0.22, yy - s * 0.05); g.stroke(); }
    g.restore();
    // the whorl, a flat disc turning
    g.fillStyle = '#8B5A2B'; g.beginPath(); g.ellipse(0, s * 0.3, s * 0.26, s * 0.07, 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = '#FFF4D6';
    const a = spin * TAU;
    g.beginPath(); g.arc(Math.cos(a) * s * 0.18, s * 0.3 + Math.sin(a) * s * 0.035, s * 0.03, 0, TAU); g.fill();
    g.restore();
  }
  /** The thread from (x0, y0) to (x1, y1) in a rarity colour (D6's drawThread when present). */
  function drawThread(g, x0, y0, x1, y1, rarity, t) {
    if (hasGachaArt() && ART().drawThread) { try { ART().drawThread(g, x0, y0, x1, y1, rarity, t); return; } catch (e) { warn('drawThread', e); } }
    const mx = (x0 + x1) / 2 + Math.sin(num(t, 0) * 9) * 8, my = (y0 + y1) / 2;
    g.save(); g.lineCap = 'round';
    g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
    g.strokeStyle = RAR(rarity).color; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke();
    g.restore();
  }
  /** One of the three Fates' hands (a simple silhouette), at (x, y), size s, angle a. */
  function drawHand(g, x, y, s, a, col) {
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = col; g.strokeStyle = INK; g.lineWidth = Math.max(1.5, s * 0.08); g.lineJoin = 'round';
    g.beginPath(); g.ellipse(0, 0, s * 0.32, s * 0.4, 0, 0, TAU); g.fill(); g.stroke();
    for (let i = 0; i < 4; i++) { g.beginPath(); rrect(g, -s * 0.3 + i * s * 0.16, -s * 0.85, s * 0.13, s * 0.55, s * 0.06); g.fill(); g.stroke(); }
    g.beginPath(); g.ellipse(-s * 0.38, -s * 0.1, s * 0.09, s * 0.25, -0.7, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = col; g.fillRect(-s * 0.26, s * 0.25, s * 0.52, s * 0.5); g.strokeRect(-s * 0.26, s * 0.25, s * 0.52, s * 0.5);
    g.restore();
  }
  /** 14 triangular shards of the urn (deterministic per seed): [{x, y, pts, vx, vy, va}] in urn units. */
  function shardsFor(seed) {
    const rng = makeRng(seed), out = [];
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * TAU + rng() * 0.3, r = 0.12 + rng() * 0.18;
      const cx = Math.cos(a) * r * 0.8, cy = Math.sin(a) * r;
      const pts = [];
      for (let k = 0; k < 3; k++) { const b = k / 3 * TAU + rng(); pts.push([Math.cos(b) * (0.06 + rng() * 0.05), Math.sin(b) * (0.06 + rng() * 0.05)]); }
      out.push({ x: cx, y: cy, pts, vx: Math.cos(a) * (0.9 + rng()), vy: Math.sin(a) * (0.9 + rng()) - 0.5, va: (rng() - 0.5) * 12 });
    }
    return out;
  }
  function drawShards(g, x, y, s, shards, p, rarity) {
    const col = RAR(rarity).color;
    g.save(); g.lineJoin = 'round';
    g.globalAlpha = clamp(1 - p, 0, 1);
    for (const sh of shards) {
      const px = x + (sh.x + sh.vx * p) * s, py = y + (sh.y + sh.vy * p + 1.4 * p * p) * s;
      g.save(); g.translate(px, py); g.rotate(sh.va * p);
      g.beginPath(); sh.pts.forEach((q, i) => (i ? g.lineTo(q[0] * s, q[1] * s) : g.moveTo(q[0] * s, q[1] * s))); g.closePath();
      g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = Math.max(1.5, s * 0.015); g.stroke();
      g.restore();
    }
    g.restore();
  }
  /** A card face or back on the canvas (the flip between the burst and the DOM card). */
  function drawCardCanvas(g, cx, cy, w, h, scaleX, r) {
    const col = RAR(r.rarity).color;
    g.save(); g.translate(cx, cy); g.scale(Math.max(0.02, Math.abs(scaleX)), 1);
    g.lineJoin = 'round';
    rrect(g, -w / 2, -h / 2, w, h, w * 0.1);
    if (scaleX < 0) {
      g.fillStyle = col; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke();
      g.fillStyle = 'rgba(26,16,32,0.25)'; star(g, 0, 0, w * 0.28, w * 0.12, 8); g.fill();
    } else {
      g.fillStyle = '#FFF4D6'; g.fill(); g.strokeStyle = col; g.lineWidth = 8; g.stroke(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
      const s = w * 0.7;
      paintItemArt(g, r.item, -s / 2, -h / 2 + w * 0.12, s);
    }
    g.restore();
  }

  function stopRaf() { if (loom.raf) cancelAnimationFrame(loom.raf); loom.raf = 0; }
  function drawIdle() {
    const g = loom.g, S = loom.S;
    if (!g) return;
    g.setTransform(loom.cv._r, 0, 0, loom.cv._r, 0, 0);
    g.clearRect(0, 0, S, S);
    if (loom.bg) g.drawImage(loom.bg, 0, 0, S, S);
    drawSpindle(g, S / 2, S * 0.2, S * 0.2, 0);
    drawHand(g, S * 0.3, S * 0.3, S * 0.07, -0.5, '#E9D8FF');
    drawHand(g, S * 0.7, S * 0.3, S * 0.07, 0.5, '#E9D8FF');
    drawHand(g, S * 0.5, S * 0.38, S * 0.07, 3.14, '#E9D8FF');
    drawUrn(g, S / 2, S * 0.64, S * 0.4, { rarity: 'common', crack: 0, wobble: 0, seed: 1 });
  }

  /** The single-weave timeline (ms). */
  const T1 = { spin: 300, drop: 700, wob: 1300, burst: 1300, fly: 1800, end: 1800 };
  function drawSingle(t, r) {
    const g = loom.g, S = loom.S;
    g.setTransform(loom.cv._r, 0, 0, loom.cv._r, 0, 0);
    g.clearRect(0, 0, S, S);
    if (loom.bg) g.drawImage(loom.bg, 0, 0, S, S);
    const ux = S / 2, uy = S * 0.64, us = S * 0.4;
    // the spindle spins up 8 -> 30 rad/s over 300 ms, then keeps 30
    const ts = t / 1000, tu = Math.min(ts, 0.3);
    const ang = 8 * tu + (22 / 0.3) * tu * tu / 2 + Math.max(0, ts - 0.3) * 30;
    drawSpindle(g, S / 2, S * 0.2, S * 0.2, ang / TAU);
    const sway = Math.sin(ts * 14) * 0.25;
    drawHand(g, S * 0.3 + Math.sin(ts * 12) * 6, S * 0.3, S * 0.07, -0.5 + sway, '#E9D8FF');
    drawHand(g, S * 0.7 - Math.sin(ts * 12) * 6, S * 0.3, S * 0.07, 0.5 - sway, '#E9D8FF');
    drawHand(g, S * 0.5, S * 0.38 + Math.sin(ts * 10) * 4, S * 0.07, 3.14 + sway * 0.5, '#E9D8FF');
    const rar = r.rarity;
    if (t < T1.burst) {
      // the urn takes the rarity colour as the thread drops into it
      const urnRar = t < T1.spin ? 'common' : rar;
      if (rar === 'legendary' && t >= T1.spin) {
        const a = auraSprite(us * 0.9);
        g.globalAlpha = clamp((t - T1.spin) / 400, 0, 1) * (0.7 + 0.3 * Math.sin(ts * 10));
        g.drawImage(a, ux - us * 0.9, uy - us * 0.9, us * 1.8, us * 1.8);
        g.globalAlpha = 1;
      }
      let wob = 0, crack = 0;
      if (t >= T1.drop) {
        const k = Math.min(2, Math.floor((t - T1.drop) / 200)), p = ((t - T1.drop) % 200) / 200;
        wob = Math.sin(p * TAU) * [4, 7, 10][k] * Math.PI / 180;
        crack = (k + p) / 3;
      }
      drawUrn(g, ux, uy, us, { rarity: urnRar, wobble: wob, crack, glow: t >= T1.drop ? crack * 0.5 : 0, seed: 5 });
      if (t >= T1.spin && t < T1.drop + 100) {
        const p = clamp((t - T1.spin) / 400, 0, 1);
        const y1 = S * 0.27 + (uy - us * 0.5 - S * 0.27) * p;
        drawThread(g, S / 2, S * 0.27, S / 2, y1, rar, ts);
      }
    } else {
      const p = clamp((t - T1.burst) / 500, 0, 1);
      const rays = raysSprite(rar, S * 0.5);
      g.save(); g.translate(ux, uy); g.rotate(ts * 0.8); g.globalAlpha = 1 - p * 0.4;
      g.drawImage(rays, -S * 0.5, -S * 0.5, S, S); g.restore();
      if (p < 0.5) { g.globalAlpha = 1 - p * 2; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(ux, uy, us * (0.4 + p), 0, TAU); g.fill(); g.globalAlpha = 1; }
      if (p < 1) drawShards(g, ux, uy, us, loom.shards, p, rar);
      // the card flies up and flips: scaleX −1 -> 1
      const cx = ux, cy = uy + (S * 0.5 - uy) * p, sc = 0.35 + 0.65 * p;
      drawCardCanvas(g, cx, cy, S * 0.42 * sc, S * 0.56 * sc, -1 + 2 * p, r);
    }
  }
  /** The ×10 timeline: pop-in 120 ms apart, wobble together, bursts 150 ms apart (+400 ms after an Epic+). */
  function tenTimes(res) {
    const times = [];
    let t = 1700;
    for (let i = 0; i < res.length; i++) { times.push(t); t += 150; if (res[i].rarity === 'epic' || res[i].rarity === 'legendary') t += 400; }
    return { bursts: times, end: t + 250 };
  }
  function tenCell(i, n) {
    const S = loom.S, land = layoutOf() === 'landscape';
    const cols = land ? 2 : 5, rows = land ? 5 : 2;
    const cx = i % cols, cy = Math.floor(i / cols);
    const cw = S / cols, ch = (S * 0.84) / rows;
    return { x: cw * (cx + 0.5), y: S * 0.1 + ch * (cy + 0.5), s: Math.min(cw, ch) * 0.78 };
  }
  function drawTen(t, res) {
    const g = loom.g, S = loom.S;
    g.setTransform(loom.cv._r, 0, 0, loom.cv._r, 0, 0);
    g.clearRect(0, 0, S, S);
    if (loom.bg) g.drawImage(loom.bg, 0, 0, S, S);
    const ts = t / 1000;
    const tm = loom.tenT;
    for (let i = 0; i < res.length; i++) {
      const c = tenCell(i, res.length), r = res[i];
      const t0 = i * 120;
      if (t < t0) continue;
      const bt = tm.bursts[i];
      if (t < bt) {
        const pop = clamp((t - t0) / 160, 0, 1);
        const sc = pop < 1 ? 1.15 * Math.sin(pop * Math.PI / 2) : 1;
        let wob = 0;
        if (t >= 1200 && t < 1700) wob = Math.sin((t - 1200) / 500 * TAU * 2.5) * 8 * Math.PI / 180;
        drawUrn(g, c.x, c.y, c.s * sc, { rarity: r.rarity, wobble: wob, crack: t >= 1200 ? clamp((t - 1200) / 500, 0, 1) : 0, seed: 11 + i });
      } else {
        const p = clamp((t - bt) / 350, 0, 1);
        if (r.rarity === 'epic' || r.rarity === 'legendary') {
          const rays = raysSprite(r.rarity, S * 0.25);
          g.save(); g.translate(c.x, c.y); g.rotate(ts); g.globalAlpha = 1 - p * 0.5; g.drawImage(rays, -c.s, -c.s, c.s * 2, c.s * 2); g.restore();
        }
        if (p < 0.6) { g.globalAlpha = 1 - p / 0.6; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(c.x, c.y, c.s * (0.3 + p * 0.5), 0, TAU); g.fill(); g.globalAlpha = 1; }
        if (p < 1) drawShards(g, c.x, c.y, c.s, loom.shards, p, r.rarity);
        drawCardCanvas(g, c.x, c.y, c.s * 0.62, c.s * 0.84, -1 + 2 * clamp(p * 1.6, 0, 1), r);
      }
    }
  }
  /** The reduced-motion version: the amphora, then a 200 ms fade to the card(s). */
  function drawFade(t, res) {
    const g = loom.g, S = loom.S;
    g.setTransform(loom.cv._r, 0, 0, loom.cv._r, 0, 0);
    g.clearRect(0, 0, S, S);
    if (loom.bg) g.drawImage(loom.bg, 0, 0, S, S);
    const p = clamp(t / 200, 0, 1);
    g.globalAlpha = 1 - p;
    drawUrn(g, S / 2, S * 0.64, S * 0.4, { rarity: res[0].rarity, crack: 0, seed: 1 });
    g.globalAlpha = 1;
  }

  function soundsAt(prev, t, kind, res) {
    const hit = (ms) => prev < ms && t >= ms;
    if (kind === 'single') {
      if (hit(0.001) || (prev < 0 && t >= 0)) sfx('loom_spin');
      if (hit(T1.spin)) sfx('thread_drop');
      for (const ms of [700, 900, 1100]) if (hit(ms)) sfx('urn_shake');
      if (hit(T1.burst)) { sfx('urn_burst'); sfx('reveal_' + res[0].rarity); }
    } else if (kind === 'ten') {
      if (prev < 0 && t >= 0) sfx('loom_spin');
      for (let i = 0; i < res.length; i++) if (hit(i * 120)) sfx('thread_drop', { pitch: 1 + i * 0.06 });
      if (hit(1200)) sfx('urn_shake');
      const tm = loom.tenT;
      for (let i = 0; i < res.length; i++) if (hit(tm.bursts[i])) { if (i === 0 || res[i].rarity !== 'common') sfx('urn_burst'); if (res[i].rarity === 'epic' || res[i].rarity === 'legendary') sfx('reveal_' + res[i].rarity); }
    }
  }

  function startAnim(kind, res) {
    stopRaf();
    closeReveal();
    loom.results = res;
    loom.shards = shardsFor(res.length + int0(res[0] && res[0].item.length));
    if (kind === 'ten') loom.tenT = tenTimes(res);
    const rm = reduced();
    const end = rm ? 200 : kind === 'ten' ? loom.tenT.end : T1.end;
    ANIM.playing = true; ANIM.kind = kind; ANIM.ms = 0; ANIM.skipped = false;
    if (rm) { sfx('loom_spin'); sfx('thread_drop'); sfx('urn_shake'); sfx('urn_burst'); const top = bestRarity(res); sfx('reveal_' + top); }
    const t0 = performance.now();
    let prev = -1;
    const step = () => {
      loom.raf = 0;
      if (!ANIM.playing || !loom.g) return;
      const t = performance.now() - t0;
      ANIM.ms = t;
      if (!rm) soundsAt(prev, t, kind, res);
      prev = t;
      if (t >= end) { finishAnim(); return; }
      if (rm) drawFade(t, res);
      else if (kind === 'ten') drawTen(t, res);
      else drawSingle(t, res[0]);
      loom.raf = requestAnimationFrame(step);
    };
    step();
  }
  function bestRarity(res) {
    const o = rarityOrder();
    let b = 0;
    for (const r of res) b = Math.max(b, o.indexOf(r.rarity));
    return o[b];
  }
  /** A tap during the animation: straight to the card or the ×10 summary (the result was saved before it began). */
  function skipAnim() {
    if (!ANIM.playing) return;
    ANIM.skipped = true;
    finishAnim();
  }
  function finishAnim() {
    stopRaf();
    const res = loom.results || [];
    ANIM.playing = false;
    drawIdle();
    showReveal(res);
  }
  function closeReveal() {
    if (loom.reveal && loom.reveal.parentNode) loom.reveal.parentNode.removeChild(loom.reveal);
    loom.reveal = null;
    if (!loom.summary) return;
    if (loom.summary.parentNode) loom.summary.parentNode.removeChild(loom.summary);
    loom.summary = null;
  }
  function showReveal(res) {
    closeReveal();
    if (!res.length || !loom.stagebox) return;
    if (res.some((r) => r.fleece > 0 && r.kind !== 'pack')) sfx('dupe_convert');
    if (res.length === 1) {
      const rv = el('div', 'g-reveal');
      rv.setAttribute('data-reveal', 'single');
      rv.appendChild(resultCard(res[0], true));
      rv.appendChild(el('div', 'g-tap', tx('tapToContinue')));
      rv.addEventListener('click', () => { closeReveal(); refreshLoom(); });
      loom.stagebox.appendChild(rv);
      loom.reveal = rv;
    } else {
      // the ×10 summary is DOM, in a sheet over the Loom
      const p = sheet(loom.root, tx('weaveTen'), (panel) => {
        const grid = el('div', 'g-sum');
        grid.setAttribute('data-reveal', 'ten');
        res.forEach((r) => grid.appendChild(resultCard(r, false)));
        panel.appendChild(grid);
      }, 'summary');
      loom.summary = openSheetEl;
      const closeB = p.querySelector('[data-action=close]');
      if (closeB) closeB.addEventListener('click', () => { loom.summary = null; refreshLoom(); });
    }
  }

  /** Re-renders the header and buttons only (after a weave or an offering), keeping the stage. */
  function refreshLoom() {
    if (!loom.root || ANIM.playing) return;
    const head = loom.root.querySelector('.g-head .g-cur');
    if (head) head.parentNode.replaceChild(currencyRow(), head);
    const side = loom.root.querySelector('.g-side');
    if (side) { const n = loomSide(); side.parentNode.replaceChild(n, side); }
  }
  function doWeave(n) {
    if (ANIM.playing) return;
    const save = getSave();
    if (!save || !canPull(save, n)) { sfx('ui_deny'); const e = X(); if (e.toast) e.toast(tx('notEnough')); return; }
    sfx('ui_pull');
    let res = [];
    // results are rolled and committed (hosted) before the animation starts; the skip never changes them
    mutate((s) => { res = pull(s, n); }, true);
    if (!res.length) return;
    refreshLoom();
    startAnim(res.length > 1 ? 'ten' : 'single', res);
  }
  function loomSide() {
    const save = getSave() || {};
    const g = isObj(save.gacha) ? save.gacha : {};
    const side = el('div', 'g-side');
    const row = el('div', 'g-btns');
    const free = !g.freeUsed;
    const b1 = btn([tx('weave'), el('span', 'g-sub', free ? tx('free') : tx('oneThread'))], 'primary', () => doWeave(1), 'pull1');
    const b10 = btn([tx('weaveTen'), el('span', 'g-sub', tx('tenThreads'))], '', () => doWeave(GD().tenSize), 'pull10');
    if (!canPull(save, 1)) b1.classList.add('off');
    if (!canPull(save, GD().tenSize)) b10.classList.add('off');
    row.appendChild(b1); row.appendChild(b10);
    side.appendChild(row);
    const r2 = el('div', 'g-row');
    r2.appendChild(btn(tx('odds'), '', () => openOdds(), 'odds'));
    r2.appendChild(btn(tx('offerings'), '', () => openOfferings(), 'exchange'));
    side.appendChild(r2);
    const r3 = el('div', 'g-row');
    r3.appendChild(btn(tx('collection'), '', () => { const e = X(); if (e.show) e.show('collection', { from: 'loom' }); }, 'collection'));
    side.appendChild(r3);
    side.appendChild(el('div', 'g-note', free ? TEXT.freeRule : fmt(TEXT.pityNow, { e: int0(g.pityEpic), l: int0(g.pityLeg) })));
    side.appendChild(el('div', 'g-note', TEXT.noMoney));
    return side;
  }
  function openOdds() {
    const save = getSave() || {};
    const g = isObj(save.gacha) ? save.gacha : {};
    sheet(loom.root || document.body, TEXT.oddsTitle, (p) => {
      const P = GD().pity;
      p.appendChild(el('p', '', fmt(TEXT.pityRule, { n: P.epic, m: P.hard })));
      p.appendChild(el('p', '', fmt(TEXT.pityNow, { e: int0(g.pityEpic), l: int0(g.pityLeg) })));
      p.appendChild(el('p', '', TEXT.dupeRule));
      const tb = el('table', 'g-odds');
      for (const r of odds()) {
        const tr = el('tr', 'r');
        tr.style.setProperty('--rc', r.color);
        tr.appendChild(el('td', '', r.label + ' ' + '\u2605'.repeat(r.stars)));
        const c = el('td', 'c', (r.chance * 100).toFixed(1) + '%');
        tr.appendChild(c);
        tb.appendChild(tr);
        for (const it of r.items) {
          const row = el('tr', 'i');
          row.setAttribute('data-odds-item', it.id);
          row.appendChild(el('td', '', it.name + ' \u00b7 ' + (TEXT.kinds[it.kind] || '')));
          const cc = el('td', 'c', (it.chance * 100).toFixed(2) + '%');
          cc.setAttribute('data-chance', String(it.chance));
          row.appendChild(cc);
          tb.appendChild(row);
        }
      }
      p.appendChild(tb);
    }, 'odds');
  }
  function openOfferings() {
    const root = loom.root || document.body;
    const render = () => sheet(root, TEXT.offeringsTitle, (p) => {
      const save = getSave() || {};
      const g = isObj(save.gacha) ? save.gacha : {};
      const gd = GD();
      p.appendChild(el('p', '', TEXT.youHold + ': ' + int0(g.threads) + ' ' + gd.currency.threads.name + ', ' + int0(g.fleece) + ' ' + gd.currency.fleece.name + ', ' + int0(g.favour) + ' ' + gd.currency.favour.name + ', ' + int0(save.bank) + ' ' + gd.currency.drachmae.name + '.'));
      const opts = el('div', 'g-opts');
      const opt = (label, small, bLabel, enabled, action, fn) => {
        const o = el('div', 'g-opt');
        const lb = el('div', 'lb', label);
        if (small) lb.appendChild(el('small', '', small));
        o.appendChild(lb);
        const b = btn(bLabel, enabled ? 'primary small' : 'small off', () => { if (!enabled) { sfx('ui_deny'); return; } fn(); }, action);
        o.appendChild(b);
        opts.appendChild(o);
      };
      const offer = threadsForOffer(save);
      opt(tx('offerDrachmae'), fmt(TEXT.offerLine, { d: offer }), TEXT.offerShort, int0(save.bank) >= offer, 'offer', () => {
        mutate((s) => exchange(s, 'drachmae'), true); sfx('coin'); refreshLoom(); render();
      });
      opt(tx('spendFleece'), fmt(TEXT.fleeceThread, { n: gd.exchange.fleecePerThread }), TEXT.spendShort, int0(g.fleece) >= gd.exchange.fleecePerThread, 'fleece-thread', () => {
        mutate((s) => exchange(s, 'fleece'), true); refreshLoom(); render();
      });
      opt(tx('spendFleece'), fmt(TEXT.fleeceEpic, { n: gd.exchange.epicPick }), TEXT.spendShort, int0(g.fleece) >= gd.exchange.epicPick, 'fleece-epic', () => openPick('fleece', 'epic'));
      opt(tx('spendFleece'), fmt(TEXT.fleeceLegendary, { n: gd.exchange.legendaryPick }), TEXT.spendShort, int0(g.fleece) >= gd.exchange.legendaryPick, 'fleece-legendary', () => openPick('fleece', 'legendary'));
      opt(tx('favour'), fmt(TEXT.favourRareEpic, { n: gd.favour.rareEpicPick }), TEXT.callShort, int0(g.favour) >= gd.favour.rareEpicPick, 'favour-rare', () => openPick('favour', 'rareEpic'));
      opt(tx('favour'), fmt(TEXT.favourLegendary, { n: gd.favour.legendaryPick }), TEXT.callShort, int0(g.favour) >= gd.favour.legendaryPick, 'favour-legendary', () => openPick('favour', 'legendary'));
      p.appendChild(opts);
    }, 'exchange');
    render();
  }
  function openPick(using, band) {
    const root = loom.root || document.body;
    const save = getSave() || {};
    const list = pickable(save, using).filter((x) => (band === 'legendary' ? x.rarity === 'legendary' : band === 'epic' ? x.rarity === 'epic' : x.rarity !== 'legendary'));
    sheet(root, TEXT.pickTitle, (p) => {
      if (!list.length) { p.appendChild(el('p', '', TEXT.nothingLeft)); return; }
      const grid = el('div', 'g-choose');
      for (const x of list) {
        const c = itemCard(x.id, { size: 64, button: true });
        c.addEventListener('click', () => {
          let res = null;
          mutate((s) => { res = pick(s, x.id, using); }, true);
          closeSheet();
          if (res) { refreshLoom(); startAnim('single', [res]); }
        });
        grid.appendChild(c);
      }
      p.appendChild(grid);
    }, 'pick');
  }

  function buildLoom(root, params, ext) {
    if (ext) EXT = ext;
    injectCss();
    leaveLoom();
    clear(root);
    const land = layoutOf() === 'landscape';
    const wrap = el('div', 'g-root g-loom' + (land ? ' g-land' : ''));
    loom.root = wrap;
    header(wrap, GD().title || TEXT.loomTitle);
    const body = el('div', 'g-body');
    const S = stageSize();
    loom.S = S;
    const box = el('div', 'g-stagebox');
    const cv = canvas(S, S, 2);
    cv.id = 'loom-stage';
    cv.className = 'g-stage';
    cv.setAttribute('aria-label', GD().title);
    cv.addEventListener('click', () => { if (ANIM.playing) skipAnim(); });
    box.appendChild(cv);
    body.appendChild(box);
    body.appendChild(loomSide());
    wrap.appendChild(body);
    // GODS §3.1: the pool-news line, shown once after this update (gacha.seenPoolNews)
    const sv0 = getSave();
    if (sv0 && GD().text.poolNews && !(isObj(sv0.gacha) && sv0.gacha.seenPoolNews === true)) {
      const nw = el('div', 'g-note g-news', GD().text.poolNews);
      nw.setAttribute('data-news', 'pool');
      wrap.insertBefore(nw, body);
      mutate((s2) => { gOf(s2).seenPoolNews = true; }, false);
    }
    root.appendChild(wrap);
    loom.cv = cv; loom.g = cv.getContext('2d'); loom.stagebox = box; loom.body = body;
    loom.bg = bakeBg(S);
    drawIdle();
    let rt = 0;
    loom.onResize = () => {
      clearTimeout(rt);
      rt = setTimeout(() => { if (!ANIM.playing && loom.root && root.isConnected !== false && !openSheetEl) buildLoom(root, params); }, 150);
    };
    window.addEventListener('resize', loom.onResize);
    if (params && params.auto === 'pull1') setTimeout(() => doWeave(1), 0);
  }
  function leaveLoom() {
    stopRaf();
    ANIM.playing = false;
    closeSheet();
    closeReveal();
    if (loom.onResize) window.removeEventListener('resize', loom.onResize);
    loom.onResize = null;
    loom.root = null; loom.cv = null; loom.g = null; loom.bg = null; loom.stagebox = null; loom.summary = null;
    RAYS.clear();
  }

  /* ================================================================== */
  /* The collection screen                                               */
  /* ================================================================== */
  const coll = { tab: 'runners', root: null };
  function buildCollection(root, params, ext) {
    if (ext) EXT = ext;
    injectCss();
    closeSheet();
    clear(root);
    const save = getSave() || {};
    const gd = GD();
    const lo = isObj(save.loadout) ? save.loadout : freshLoadout();
    const wrap = el('div', 'g-root g-coll' + (layoutOf() === 'landscape' ? ' g-land' : ''));
    coll.root = wrap;
    if (params && params.tab) coll.tab = params.tab;
    header(wrap, tx('collection'), {
      onBack: () => { const e = X(); if (params && params.from === 'loom' && e.show) e.show('loom'); else if (e.back) e.back(); else if (e.show) e.show('title'); },
    });
    // counts
    let have = 0;
    for (const rid of gd.collection.runners) if (runnerOwned(save, rid)) have++;
    for (const vid of gd.collection.relics) if (owned(save, 'w:' + vid)) have++;
    for (const bid of gd.collection.offerings) if (charges(save, bid) >= 1) have++;
    const cnt = el('div', 'g-count', fmt(gd.text.collectedOf ? gd.text.collectedOf : tx('collected'), { n: have, total: gd.collection.total }));
    cnt.setAttribute('data-collected', String(have));
    wrap.appendChild(cnt);
    const tabs = el('div', 'g-tabs');
    const panes = {};
    const setTab = (id) => {
      coll.tab = id;
      for (const k in panes) panes[k].style.display = k === id ? '' : 'none';
      tabs.querySelectorAll('.btn').forEach((b) => b.classList.toggle('on', b.getAttribute('data-tab') === id));
    };
    for (const id of ['runners', 'relics', 'offerings']) {
      const b = btn(gd.text.tabs[id], 'small', () => setTab(id), 'tab-' + id);
      b.setAttribute('data-tab', id);
      tabs.appendChild(b);
    }
    wrap.appendChild(tabs);
    // runners: GODS §6 two headed sections (the road heroes, then the Olympians and heroes, legendary first); each card's
    // portrait is painted lazily (idle time) into a 96 px canvas and released when the screen closes
    const pr = el('div', 'g-sections'); pr.setAttribute('data-pane', 'runners');
    collStopLazy();
    for (const sec of runnerSections()) {
      const head = el('div', 'g-group g-sechead', fmt(sec.id === 'road' ? (gd.text.sectionRoad || '{title} ({n})') : (gd.text.sectionOlympians || '{title} ({n})'), { n: sec.runners.length, title: sec.title || '' }));
      head.setAttribute('data-section', sec.id);
      pr.appendChild(head);
      const grid = el('div', 'g-grid g-rgrid'); grid.setAttribute('data-section', sec.id);
      pr.appendChild(grid);
      for (const rid of sec.runners) {
        const own = runnerOwned(save, rid);
        const iid = 'r:' + rid;
        const it = itemDef(iid);
        const st = stars(save, rid);
        const c = itemCard(iid, { size: 96, lazy: true, button: true, silhouette: !own, cls: own ? '' : 'lock', kindText: runnerStyle(rid), tag: own && st ? fmt(TEXT.starTag, { n: st }) : '', badge: own ? tx('startWith') : TEXT.lockedShort });
        c.setAttribute('aria-label', (own ? runnerName(rid) : TEXT.lockedShort) + ', ' + RAR(it ? it.rarity : 'rare').label);
        c.setAttribute('data-runner', rid);
        c.addEventListener('click', () => {
          if (!own) { sfx('ui_deny'); const e = X(); if (e.toast) e.toast(tx('locked')); return; }
          sfx('ui_click');
          const e = X();
          if (e.openRunnerCard) e.openRunnerCard(rid);
          else if (e.show) e.show('sky', { runner: rid });
        });
        grid.appendChild(c);
      }
    }
    panes.runners = pr; wrap.appendChild(pr);
    // relics, grouped by runner
    const pv = el('div', 'g-groups'); pv.setAttribute('data-pane', 'relics');
    for (const rid of RUNNER_IDS()) {
      const vids = gd.collection.relics.filter((v) => gd.variants[v].runner === rid);
      if (!vids.length) continue;
      // GODS §6: a runner with no relic owned collapses to one row "Name · 0 / n relics"
      if (!vids.some((v) => owned(save, 'w:' + v))) {
        const row = el('div', 'g-group g-rempty', fmt(gd.text.relicGroupEmpty || '{name} \u00b7 0 / {n}', { name: runnerName(rid), n: vids.length }));
        row.setAttribute('data-runner', rid);
        row.setAttribute('data-empty-relics', String(vids.length));
        pv.appendChild(row);
        continue;
      }
      const grp = el('div', 'g-rgroup');
      grp.appendChild(el('div', 'g-group', runnerName(rid)));
      const gg = el('div', 'g-grid');
      grp.appendChild(gg);
      pv.appendChild(grp);
      for (const vid of vids) {
        const own = owned(save, 'w:' + vid);
        const v = gd.variants[vid];
        const eq = isObj(lo.variants) && isObj(lo.variants[rid]) && lo.variants[rid][v.button] === vid;
        const c = itemCard('w:' + vid, { size: 64, button: true, silhouette: !own, cls: own ? '' : 'lock', kindExtra: v.button === 'attack' ? TEXT.attack : TEXT.special, tag: own ? fmt(TEXT.refineTag, { n: refine(save, vid) }) : '', badge: eq ? tx('equipped') : '', badgeCls: 'eq' });
        c.addEventListener('click', () => { sfx(own ? 'ui_click' : 'ui_deny'); });
        gg.appendChild(c);
      }
    }
    panes.relics = pv; wrap.appendChild(pv);
    // offerings
    const po = el('div', 'g-grid'); po.setAttribute('data-pane', 'offerings');
    for (const bid of gd.collection.offerings) {
      const ch = charges(save, bid);
      const c = itemCard('c:' + bid, { size: 64, button: true, silhouette: ch < 1, cls: ch < 1 ? 'lock' : '', tag: fmt(TEXT.chargeTag, { n: ch }), badge: lo.charm === bid ? tx('equipped') : '', badgeCls: 'eq' });
      c.title = gd.charms[bid].desc;
      c.addEventListener('click', () => { sfx(ch ? 'ui_click' : 'ui_deny'); const e = X(); if (e.toast) e.toast(gd.charms[bid].desc); });
      po.appendChild(c);
    }
    panes.offerings = po; wrap.appendChild(po);
    root.appendChild(wrap);
    setTab(coll.tab);
    collStartLazy();
  }
  /** GODS §6: the sections of the collection's runner pane (data, else road = RELAY_ORDER and the rest, legendary first). */
  function runnerSections() {
    const gd = GD(), sec = gd.collection && gd.collection.sections;
    if (Array.isArray(sec) && sec.length) return sec.map((q) => ({ id: q.id, title: q.title, runners: (q.runners || []).filter((r) => runnerOf(r)) }));
    const ids = RUNNER_IDS();
    const road = Array.isArray(D().RELAY_ORDER) ? D().RELAY_ORDER.slice() : ids.filter((r) => !isGachaOnlyRunner(r));
    const rk = { legendary: 0, epic: 1, rare: 2 };
    const rest = ids.filter((r) => road.indexOf(r) < 0).sort((a, b) => (rk[runnerOf(a).rarity] == null ? 3 : rk[runnerOf(a).rarity]) - (rk[runnerOf(b).rarity] == null ? 3 : rk[runnerOf(b).rarity]) || ids.indexOf(b) - ids.indexOf(a));
    return [{ id: 'road', title: '', runners: road }, { id: 'olympians', title: '', runners: rest }];
  }
  /** Lazily painted card canvases (itemCard opts.lazy): painted in idle time, released (width 0) when the screen closes. */
  const LAZY = { q: [], all: [], h: 0 };
  function collStopLazy() {
    if (LAZY.h) { if (typeof cancelIdleCallback === 'function' && LAZY.idle) cancelIdleCallback(LAZY.h); else clearTimeout(LAZY.h); }
    LAZY.h = 0; LAZY.q.length = 0;
    for (const c of LAZY.all) { c.width = 0; c.height = 0; }
    LAZY.all.length = 0;
  }
  function collStartLazy() {
    const tick = (dl) => {
      LAZY.h = 0;
      const until = Date.now() + 12;
      while (LAZY.q.length && (dl && typeof dl.timeRemaining === 'function' ? dl.timeRemaining() > 2 : Date.now() < until)) {
        const job = LAZY.q.shift();
        const c = job.c;
        if (!c.isConnected && c.width === 0) continue;
        c.width = job.pw; c.height = job.ph;
        const g = c.getContext('2d');
        if (g) { g.setTransform(c._r, 0, 0, c._r, 0, 0); paintItemArt(g, job.id, 0, 0, job.size, job.opts); }
        c.setAttribute('data-painted', '1');
      }
      if (LAZY.q.length) schedule();
    };
    const schedule = () => {
      LAZY.idle = typeof requestIdleCallback === 'function';
      LAZY.h = LAZY.idle ? requestIdleCallback(tick, { timeout: 200 }) : setTimeout(tick, 0);
    };
    if (LAZY.q.length && !LAZY.h) schedule();
  }
  function leaveCollection() { closeSheet(); collStopLazy(); coll.root = null; }
  const runnerName = (rid) => (runnerOf(rid) ? runnerOf(rid).name : rid);
  function runnerStyle(rid) {
    const r = runnerOf(rid), st = r && r.duel && r.duel.style;
    return (GD().text.styles && GD().text.styles[st]) || TEXT.kinds.runner;
  }

  /* ================================================================== */
  /* The loadout picker                                                  */
  /* ================================================================== */
  const lo = { idx: 0, root: null, params: null };
  function setLoadout(fn) {
    mutate((s) => { const l = loadoutOf(s); fn(l, s); l.at = Date.now(); }, false);
  }
  function weaponName(id) {
    const W = D().WEAPONS || {}, E = D().EVOLUTIONS || {};
    return (W[id] && W[id].name) || (E[id] && E[id].name) || id;
  }
  function buildLoadout(root, params, ext) {
    if (ext) EXT = ext;
    injectCss();
    closeSheet();
    clear(root);
    lo.root = root; lo.params = params || {};
    const save = getSave() || {};
    const gd = GD();
    // GODS §6: the carousel and the head strip share one order: road heroes, then the Olympians (legendary first)
    const secs = runnerSections();
    const ids = [];
    for (const q of secs) for (const id of q.runners) if (ids.indexOf(id) < 0) ids.push(id);
    for (const id of RUNNER_IDS()) if (ids.indexOf(id) < 0) ids.push(id);
    const l = isObj(save.loadout) ? save.loadout : freshLoadout();
    if (!(lo.idx >= 0 && lo.idx < ids.length) || lo.fresh !== false) lo.idx = Math.max(0, ids.indexOf(runnerOwned(save, l.runner) ? l.runner : FIRST()));
    lo.fresh = false;
    const land = layoutOf() === 'landscape';
    const wrap = el('div', 'g-root g-loadout' + (land ? ' g-land' : ''));
    header(wrap, TEXT.loadoutTitle, { currencies: false, onBack: () => { lo.fresh = true; const e = X(); if (e.back) e.back(); else if (e.show) e.show('title'); } });
    const box = el('div', 'g-lo');
    const rid = ids[lo.idx];
    const own = runnerOwned(save, rid);
    // carousel
    const car = el('div', 'g-carousel');
    const rowc = el('div', 'g-carrow');
    const go = (d) => {
      lo.idx = (lo.idx + d + ids.length) % ids.length;
      const nid = ids[lo.idx];
      const s2 = getSave();
      if (s2 && runnerOwned(s2, nid)) setLoadout((L) => { L.runner = nid; });
      buildLoadout(root, lo.params);
    };
    rowc.appendChild(btn('\u2039', '', () => go(-1), 'prev'));
    const card = el('div', 'g-card' + (own ? '' : ' lock'));
    card.style.setProperty('--rc', RAR(itemRarity('r:' + rid) || 'rare').color);
    card.setAttribute('data-runner', rid);
    const pc = canvas(140, 140, 2);
    const pg = pc.getContext('2d');
    if (pg) { pg.setTransform(pc._r, 0, 0, pc._r, 0, 0); paintItemArt(pg, 'r:' + rid, 0, 0, 140, { silhouette: !own }); }
    card.appendChild(pc);
    card.appendChild(el('div', 'nm', runnerName(rid)));
    card.appendChild(el('div', 'st', own ? (starsText(stars(save, rid)) || '\u2606') : ''));
    card.appendChild(el('div', 'kd', runnerStyle(rid)));
    const r = runnerOf(rid);
    if (own && r) {
      const kit = el('div', 'g-kit');
      const line = (k, v) => { const d = el('div'); d.appendChild(el('b', '', k + ' ')); d.appendChild(document.createTextNode(v)); kit.appendChild(d); };
      line(TEXT.attack, weaponName(r.buttons && r.buttons.attack));
      line(TEXT.special, weaponName(r.buttons && r.buttons.special));
      line(TEXT.ultimate, (r.ability && r.ability.name) || '');
      card.appendChild(kit);
    } else card.appendChild(el('span', 'g-badge', TEXT.lockedShort));
    rowc.appendChild(card);
    rowc.appendChild(btn('\u203A', '', () => go(1), 'next'));
    car.appendChild(rowc);
    if (!own) car.appendChild(el('div', 'g-note', gd.text.locked));
    // GODS §6: the head strip (replaces the dots): 44 px heads, a divider between the road heroes and the Olympians,
    // a gold ring on the chosen head; locked heads are greyed with a lock but still tappable
    const strip = el('div', 'g-heads');
    strip.setAttribute('role', 'listbox');
    const roadN = secs.length ? secs[0].runners.length : 0;
    let onB = null;
    ids.forEach((id, i) => {
      if (i === roadN && roadN > 0 && roadN < ids.length) strip.appendChild(el('span', 'g-div'));
      const mine = runnerOwned(save, id);
      const hb = el('button', 'g-head-b' + (i === lo.idx ? ' on' : '') + (mine ? '' : ' lock'));
      hb.type = 'button';
      hb.setAttribute('data-runner', id);
      hb.setAttribute('role', 'option');
      hb.setAttribute('aria-selected', i === lo.idx ? 'true' : 'false');
      hb.setAttribute('aria-label', mine ? runnerName(id) : (runnerName(id) + ', ' + (gd.text.lockedHead || TEXT.lockedShort)));
      const hc = canvas(38, 38, 2), hg = hc.getContext('2d');
      if (hg) {
        hg.setTransform(hc._r, 0, 0, hc._r, 0, 0);
        const A = G.ART;
        let drew = false;
        if (A && typeof A.drawHeadKey === 'function') drew = paintHeadFit(hg, id, 38);
        if (!drew) paintItemArt(hg, 'r:' + id, 0, 0, 38, { silhouette: !mine });
      }
      hb.appendChild(hc);
      hb.addEventListener('click', () => {
        if (!mine) { sfx('ui_deny'); const e = X(); if (e.toast) e.toast(gd.text.lockedHead || tx('locked')); }
        else sfx('ui_click');
        if (i === lo.idx) return;
        go(i - lo.idx);
      });
      if (i === lo.idx) onB = hb;
      strip.appendChild(hb);
    });
    car.appendChild(strip);
    if (onB) {
      const centre = () => { try { onB.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { /* old browsers */ } };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(centre); else setTimeout(centre, 0);
    }
    box.appendChild(car);
    // slots
    const slots = el('div', 'g-slots');
    const lv = isObj(l.variants) && isObj(l.variants[rid]) ? l.variants[rid] : {};
    const slot = (label, itemId, valueText, action, onTap, enabled) => {
      const b = el('button', 'g-slot');
      b.type = 'button';
      b.setAttribute('data-action', action);
      if (!enabled) b.disabled = true;
      if (itemId) b.appendChild(itemCanvas(itemId, 48));
      else { const blank = canvas(48, 48, 1); b.appendChild(blank); }
      const lb = el('div', 'lb');
      lb.appendChild(el('small', '', label));
      lb.appendChild(document.createTextNode(valueText));
      b.appendChild(lb);
      b.addEventListener('click', () => { sfx('ui_click'); onTap(); });
      slots.appendChild(b);
    };
    for (const bt of ['attack', 'special']) {
      const vid = lv[bt] && owned(save, 'w:' + lv[bt]) ? lv[bt] : null;
      const mine = gd.variantOrder.filter((v) => gd.variants[v].runner === rid && gd.variants[v].button === bt && owned(save, 'w:' + v));
      const val = vid ? gd.variants[vid].name + ' \u00b7 ' + fmt(TEXT.refineTag, { n: refine(save, vid) }) : tx('standard') + ' \u00b7 ' + weaponName(r && r.buttons ? r.buttons[bt] : '');
      slot(bt === 'attack' ? TEXT.attackSlot : TEXT.specialSlot, vid ? 'w:' + vid : null, val, 'slot-' + bt, () => {
        sheet(root, bt === 'attack' ? TEXT.attackSlot : TEXT.specialSlot, (p) => {
          const grid = el('div', 'g-opts');
          const choice = (label, id) => {
            const o = el('div', 'g-opt');
            if (id) o.appendChild(itemCanvas('w:' + id, 40));
            o.appendChild(el('div', 'lb', label));
            o.appendChild(btn(vid === id ? tx('equipped') : TEXT.use, vid === id ? 'small primary' : 'small', () => {
              setLoadout((L) => { const cur = isObj(L.variants[rid]) ? L.variants[rid] : { attack: null, special: null }; cur[bt] = id; L.variants[rid] = cur; });
              closeSheet(); buildLoadout(root, lo.params);
            }, 'use-' + (id || 'standard')));
            grid.appendChild(o);
          };
          choice(tx('standard') + ' \u00b7 ' + weaponName(r && r.buttons ? r.buttons[bt] : ''), null);
          mine.forEach((v) => choice(gd.variants[v].name + ' \u00b7 ' + fmt(TEXT.refineTag, { n: refine(save, v) }), v));
          p.appendChild(grid);
        }, 'slot');
      }, own);
    }
    const charmOk = l.charm && charges(save, l.charm) >= 1 ? l.charm : null;
    const myCharms = gd.collection.offerings.filter((b) => charges(save, b) >= 1);
    slot(TEXT.charmSlot, charmOk ? 'c:' + charmOk : null, charmOk ? gd.charms[charmOk].name + ' \u00b7 ' + fmt(TEXT.chargeTag, { n: charges(save, charmOk) }) : tx('none'), 'slot-charm', () => {
      sheet(root, TEXT.charmSlot, (p) => {
        const grid = el('div', 'g-opts');
        const choice = (label, id, small) => {
          const o = el('div', 'g-opt');
          if (id) o.appendChild(itemCanvas('c:' + id, 40));
          const lb = el('div', 'lb', label);
          if (small) lb.appendChild(el('small', '', small));
          o.appendChild(lb);
          o.appendChild(btn(charmOk === id ? tx('equipped') : TEXT.use, charmOk === id ? 'small primary' : 'small', () => {
            setLoadout((L) => { L.charm = id; });
            closeSheet(); buildLoadout(root, lo.params);
          }, 'use-' + (id || 'none')));
          grid.appendChild(o);
        };
        choice(tx('none'), null);
        myCharms.forEach((b) => choice(gd.charms[b].name + ' \u00b7 ' + fmt(TEXT.chargeTag, { n: charges(save, b) }), b, gd.charms[b].desc));
        p.appendChild(grid);
      }, 'slot');
    }, true);
    const gor = el('div', 'g-go');
    const goB = btn(tx('run'), 'primary', () => {
      const s2 = getSave();
      if (!s2 || !runnerOwned(s2, ids[lo.idx])) { sfx('ui_deny'); return; }
      setLoadout((L) => { L.runner = ids[lo.idx]; });
      lo.fresh = true;
      const e = X();
      if (e.startRun) e.startRun(lo.params || {});
    }, 'go');
    if (!own) goB.classList.add('off');
    gor.appendChild(btn(tx('back'), '', () => { lo.fresh = true; const e = X(); if (e.back) e.back(); else if (e.show) e.show('title'); }, 'back'));
    gor.appendChild(goB);
    slots.appendChild(gor);
    box.appendChild(slots);
    wrap.appendChild(box);
    root.appendChild(wrap);
  }
  /** Draws a runner's head key fitted into a size x size box: the key is drawn once at a known scale on a scratch canvas,
   *  its painted bounds are measured, and that crop is scaled into the box (head keys differ a lot in shape). */
  const HEAD_FIT = {};
  function paintHeadFit(g, id, size) {
    try {
      let e = HEAD_FIT[id];
      if (!e) {
        const n = 160, sc = document.createElement('canvas');
        sc.width = n; sc.height = n;
        const c = sc.getContext('2d');
        if (!c) return false;
        G.ART.drawHeadKey(c, id, n / 2, n * 0.72, 3);
        const px = c.getImageData(0, 0, n, n).data;
        let x0 = n, y0 = n, x1 = -1, y1 = -1;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (px[(y * n + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        if (x1 < 0) return false;
        e = HEAD_FIT[id] = { c: sc, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
      }
      const k = Math.min(size / e.w, size / e.h) * 0.94;
      const w = e.w * k, h = e.h * k;
      g.drawImage(e.c, e.x, e.y, e.w, e.h, (size - w) / 2, (size - h) / 2, w, h);
      return true;
    } catch (err) { return false; }
  }
  function leaveLoadout() { closeSheet(); lo.root = null; lo.fresh = true; }

  /* ================================================================== */
  /* Export                                                              */
  /* ================================================================== */
  G.GACHA = {
    get POOL() { return pool(); },
    odds, roll, pull, canPull, threadsForOffer, exchange, pick, pickable, useCharm,
    earnFromRun, backup, restoreFromBackup, firstHourTable, exactLegendaryChance, exactFirstHour,
    owned, stars, refine, charges, runConfig, pickerNeeded, titleDot,
    normalize, merge, floor,
    rarityProbs, makeRng, grant, strings, TEXT,
    anim: () => ({ playing: ANIM.playing, kind: ANIM.playing ? ANIM.kind : null, ms: Math.round(ANIM.ms), skipped: ANIM.skipped }),
    skip: skipAnim,
    screens: {
      loom: { build: buildLoom, leave: leaveLoom },
      collection: { build: buildCollection, leave: leaveCollection },
      loadout: { build: buildLoadout, leave: leaveLoadout },
    },
  };
})();
