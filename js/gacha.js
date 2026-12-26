/* Betrayer's Road: G.GACHA, the Loom of the Fates. Owner: gacha builder (DUEL.md package D2).
 * Pure pool, odds, pity, duplicate, currency and save maths (normalize, merge, floor, migration, the local backup)
 * plus the three DOM screens `loom`, `collection` and `loadout`, built only through G.UI.ext, G.ART and G.SFX (guarded).
 * In-game currency only (Fate Threads, Golden Fleece, Fates' Favour, drachmae): no real money and no purchase UI.
 * ECONOMY.md (package E2) wins on the Loom's currency and prices: Fate Threads are held in gacha.fate (50 a weave,
 * 200 a Weave ×5); a legacy gacha.threads count (1 = one weave) is folded ×50 once; fateOf(save) is the only balance read.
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
  /** RIVALS (U1): a Summon hero who is a rival of a later world counts as beaten for the first time like the eight (a final boss does not, as before). */
  const neverFreed = (id) => { const B = (D().BOSSES || {})[id]; return isGachaOnlyRunner(id) && !(B && B.world); };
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
  /* ECONOMY §4: units of the balance. */
  const ECON = () => (GD() && GD().econ) || { version: 1, legacyThreadValue: 50, mark: 'x:econ' };
  const MARK = () => ECON().mark || 'x:econ';
  const LEGACY = () => num(ECON().legacyThreadValue, 50);
  /** Does this gacha object carry the ECONOMY marker (copies._unknown['x:econ'])? */
  function hasMark(g) { return isObj(g) && isObj(g.copies) && isObj(g.copies._unknown) && int0(g.copies._unknown[MARK()]) >= 1; }
  function setMark(g) {
    if (!isObj(g.copies)) g.copies = {};
    if (!isObj(g.copies._unknown)) g.copies._unknown = {};
    g.copies._unknown[MARK()] = 1;
  }
  /** 'known' (ECONOMY units), 'stale' (an old build wrote it after an ECONOMY build: marker, no econ), 'pre' (no marker). */
  function econKind(g) {
    if (!isObj(g)) return 'pre';
    if (!hasMark(g)) return 'pre';
    return int0(g.econ) >= 1 ? 'known' : 'stale';
  }
  /** fateOf(save): the Fate Threads the player holds (the only balance read every screen uses). */
  function fateOf(save) {
    const g = save && isObj(save.gacha) ? save.gacha : (isObj(save) && ('fate' in save || 'threads' in save) ? save : null);
    if (!g) return 0;
    return int0(g.econ) >= 1 ? int0(g.fate) : int0(g.fate) + LEGACY() * int0(g.threads);
  }
  /** Folds a legacy old-unit count into fate (in place), marks the copy ECONOMY. */
  function foldLegacy(g) {
    g.fate = int0(g.fate) + LEGACY() * int0(g.threads);
    g.threads = 0;
    g.econ = Math.max(1, num(ECON().version, 1));
    setMark(g);
    return g;
  }
  /** The key of the second backup that only ECONOMY builds write (an old build cannot overwrite it): backupKey + ':econ'. */
  function econBackupKey() { return GD() && GD().backupKey ? GD().backupKey + ':econ' : null; }
  function readKey(k) {
    try {
      if (typeof localStorage === 'undefined' || !k) return null;
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }
  /** The local backup; when an old build has rewritten it (not in ECONOMY units), the ECONOMY-only copy instead. */
  function readLocalBackup() {
    const b = readKey(GD() && GD().backupKey);
    if (b && econKind(gacOf(b)) === 'known') return b;
    const e = readKey(econBackupKey());
    return e && econKind(gacOf(e)) === 'known' ? e : b;
  }
  /**
   * resolveEcon(save, bk?): every spend and grant calls this first. A known copy only has any stray legacy count folded;
   * a stale copy is resolved from the local backup when that backup is in ECONOMY units (restoreFromBackup), else folded
   * (fate += 50 × threads). A copy with no marker is folded the same way. Returns the save's gacha object.
   */
  function resolveEcon(save, bk) {
    if (!save) return null;
    if (!isObj(save.gacha)) save.gacha = freshGacha();
    let g = save.gacha;
    const kind = econKind(g);
    if (kind === 'known') { if (int0(g.threads) > 0) foldLegacy(g); return g; }
    if (kind === 'stale') {
      const b = bk === undefined ? readLocalBackup() : bk;
      const bg = gacOf(b);
      if (bg && econKind(bg) === 'known') {
        try { restoreFromBackup(save, b); } catch (e) { warn('resolveEcon restore', e); }
        g = save.gacha;
        if (econKind(g) === 'known') { if (int0(g.threads) > 0) foldLegacy(g); return g; }
      }
    }
    foldLegacy(g);
    g.rev = int0(g.rev) + 1;
    return g;
  }
  function freshGacha() {
    const ns = typeof D().newSave === 'function' ? D().newSave() : null;
    const g = (ns && clone(ns.gacha)) || { fate: 0, econ: 1, threads: 0, fleece: 0, favour: 0, pulls: 0, exch: 0, rev: 0, pityEpic: 0, pityLeg: 0, freeUsed: false, copies: {}, firsts: { freed: [], legs: [], worlds: [] }, history: [], migratedAt: 0 };
    // ECONOMY §4.5: a fresh copy is in ECONOMY units (even when an older data.js's newSave lacks the fields)
    if (!(int0(g.econ) >= 1)) g.econ = 1;
    g.fate = int0(g.fate) + LEGACY() * int0(g.threads); g.threads = 0;
    setMark(g);
    return g;
  }
  function freshLoadout() { return { runner: FIRST(), variants: {}, charm: null, at: 0 }; }
  /** The live gacha object of a save, created (fresh) when missing. */
  function gOf(save) {
    if (!isObj(save.gacha)) save.gacha = freshGacha();
    const g = save.gacha;
    if (!isObj(g.copies)) g.copies = {};
    if (!isObj(g.firsts)) g.firsts = { freed: [], legs: [], worlds: [] };
    if (!Array.isArray(g.firsts.freed)) g.firsts.freed = [];
    if (!Array.isArray(g.firsts.legs)) g.firsts.legs = [];
    if (!Array.isArray(g.history)) g.history = [];
    for (const k of ['fate', 'econ', 'threads', 'fleece', 'favour', 'pulls', 'exch', 'rev', 'pityEpic', 'pityLeg', 'migratedAt']) g[k] = int0(g[k]);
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
  /** The level a player sees: 1 for the first copy, then 1 more for each refine. */
  const relicLevel = (save, vid) => 1 + refine(save, vid);
  /** What a relic does, in plain words, worked out from the numbers the run uses (core applyVariant). A change nobody could
   *  feel is left out: a shorter wait under a SPECIAL's shortest one, more enemies for a throw that goes through them all, and what the
   *  game does not do (test/b2_numbers.js plays every relic): SWING weapons measure their reach by `range`, which a relic leaves alone;
   *  NO_LUCK weapons never read critAdd; a hit of a cloud or puddle (its stats have dps) starts no extra fire, poison or slow. */
  const RELIC_SWING = { bident_strike: 1, ares_sword: 1 }, RELIC_NO_LUCK = { silver_arrows: 1 };
  function relicText(vid, rf) {
    const gd = GD(), v = gd && gd.variants[vid], W = G.DATA;
    if (!v || typeof W.weaponStats !== 'function') return '';
    const m = v.mods || {}, st = W.weaponStats(v.weapon, 1) || {}, oh = v.onHit || {}, T = TEXT.relic, out = [];
    const pc = (x) => Math.round((x - 1) * 100), secs = (x) => fmt(num(x, 1) === 1 ? T.sec : T.secs, { n: num(x, 1) }), add = (k, n, t, l) => out.push(fmt(T[k], { n, t, l }));
    const hit = num(m.damageMult, 1) * (1 + num(gd.dupes.refineDmg, 0) * int0(rf));
    if (pc(hit) > 0 && (num(st.damage, 0) > 0 || num(st.dps, 0) > 0)) add('damage', pc(hit));
    if (num(m.countAdd, 0) > 0) add('count', m.countAdd, (T.things[v.weapon] || T.things.other) + (m.countAdd > 1 ? 's' : ''));
    const least = v.button === 'special' ? num(W.CONTROLS && W.CONTROLS.actions && W.CONTROLS.actions.specialMinCd, 3.5) : 0, cd = num(st.cooldown, 0);
    const sooner = cd > 0 ? Math.round((1 - Math.max(least, cd * num(m.cooldownMult, 1)) / Math.max(least, cd)) * 100) : 0;
    if (sooner > 0) add('cooldown', sooner);
    if (pc(num(m.speedMult, 1)) > 0 && num(st.speed, 0) > 0) add('speed', pc(m.speedMult));
    if (pc(num(m.areaMult, 1)) > 0 && !RELIC_SWING[v.weapon]) add(/^(lob|special)$/.test((W.WEAPONS[v.weapon] || {}).archetype) ? 'area' : 'reach', pc(m.areaMult));
    if (num(m.pierceAdd, 0) > 0 && num(st.pierce, 0) < num(W.PIERCE_ALL, 999)) add(m.pierceAdd === 1 ? 'pierce1' : 'pierce', m.pierceAdd);
    if (num(m.critAdd, 0) > 0 && !RELIC_NO_LUCK[v.weapon]) add('crit', Math.round(m.critAdd * 100));
    if (!(num(st.dps, 0) > 0)) {
      // fire and poison do not add up on an enemy: the stronger one counts, so a weapon that burns as hard by itself gains nothing
      if (oh.burn && num(oh.burn.dps, 0) > num(st.burnDps, 0)) add('burn', 0, secs(oh.burn.sec));
      if (oh.poison && !(num(st.poisonDps, 0) > 0)) add('poison', 0, secs(oh.poison.sec));
      else if (oh.poison && num(oh.poison.dps, 0) > st.poisonDps) {
        let l = 2; while (l <= 5 && num((W.weaponStats(v.weapon, l) || {}).poisonDps, 0) < oh.poison.dps) l++;
        add('poisonMore', pc(oh.poison.dps / st.poisonDps), '', l);
      }
      // core applyStatus: `mult` without `frac` is the speed that is left, so 0.2 slows by 80%
      if (oh.slow) add('slow', Math.round((oh.slow.frac != null ? num(oh.slow.frac, 0) : 1 - num(oh.slow.mult, 0.7)) * 100), secs(oh.slow.sec));
      if (oh.petrify) add('petrify', Math.max(1, Math.round(1 / num(oh.petrify.chance, 1))), secs(oh.petrify.sec));
    }
    if (pc(num(v.poiseMult, 1)) > 0) add('poise', pc(v.poiseMult));
    const steps = (((W.RUNNERS[v.runner] || {}).duel || {}).steps || []).length;
    if (v.finisherExtra && steps) add('finisher', steps);
    return out.join(' ');
  }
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
  const FIVE = () => int0(GD().fiveSize) || 5;
  /** The weave sizes the Loom offers (ECONOMY §2): a single and the ×5; anything else (the old ×10 included) is refused. */
  const validN = (n) => n === 1 || n === FIVE();
  /** weaveCost(save, n): Fate Threads a weave of n takes: 0 for the unused free first single, weaveCost (50), fiveCost (200). */
  function weaveCost(save, n) {
    const gd = GD();
    if (!gd || !validN(n)) return Infinity;
    if (n === 1) {
      const freeLeft = !!save && !(isObj(save.gacha) && save.gacha.freeUsed === true);
      return freeLeft ? 0 : num(gd.weaveCost, 50);
    }
    return num(gd.fiveCost, 200);
  }
  /** canPull(save, n): n ∈ {1, 5}; the free weave or enough Fate Threads. */
  function canPull(save, n) {
    if (!save || !GD() || !validN(n)) return false;
    return fateOf(save) >= weaveCost(save, n);
  }
  function pushHistory(g, item, rarity) {
    g.history.push({ id: pullId(), at: Date.now(), item, rarity });
    const max = GD().historyMax;
    while (g.history.length > max) g.history.shift();
  }
  /**
   * pull(save, n, rng = Math.random, opts): mutates save.gacha (and bank / fleece); returns
   * [{item, rarity, isNew, star, refine, charges, fleece, bank, name, kind}], or [] when it cannot weave.
   * n = 1 (the free first weave when unused, else 50 Fate Threads) or GACHA.fiveSize (Weave ×5, 200 Fate Threads: at
   * least one Rare-or-better). Any other n returns [] (the ×10 is gone).
   * opts.noPity (tests only): pity off, plain table odds.
   */
  function pull(save, n, rng, opts) {
    const gd = GD();
    if (!save || !gd || !validN(n)) return [];
    rng = typeof rng === 'function' ? rng : Math.random;
    opts = opts || {};
    if (!canPull(save, n)) return [];
    resolveEcon(save);
    const g = gOf(save);
    if (g.fate < weaveCost(save, n)) return [];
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
      g.fate -= weaveCost(save, n);
      let allCommon = true;
      for (let i = 0; i < n; i++) {
        // ECONOMY §2: a Weave ×5 whose first four are all Common re-rolls the fifth among Rare+ (normal ratios)
        const minRare = n === FIVE() && i === n - 1 && allCommon;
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
  /* Offerings: Fleece for threads, Fleece and Favour picks              */
  /* ================================================================== */
  /**
   * exchange(save, what): 'fleece' (fleeceCost 25 Fleece for fleeceThreads 50 Fate Threads, one weave) -> {ok, threads, spent}.
   * ECONOMY §3: 'drachmae' is gone (drachmae train heroes now) and always returns {ok: false}; gacha.exch never grows.
   */
  function exchange(save, what) {
    const gd = GD();
    if (!save || !gd) return { ok: false };
    if (what === 'fleece') {
      const x = gd.exchange || {};
      const c = int0(x.fleeceCost) || 25, t = int0(x.fleeceThreads) || 50;
      if (int0(save.gacha && save.gacha.fleece) < c) return { ok: false, need: c };
      resolveEcon(save);
      const g = gOf(save);
      g.fleece -= c; g.fate += t; g.rev += 1;
      return { ok: true, threads: t, spent: c, what };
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
   * earnFromRun(save, result, prevEntry): ECONOMY §1.5 / §3. The run's Fate Threads = the threads picked up on the road
   * (result.fate, core's RunResult after flushFate) + first-time frees (firstFree each) + first-time RUN n milestones
   * (legMilestone each, n = 2..5) + the first clear of each world (worldClearThreads). Turnings no longer pay (the boss skein replaces it). One-off grants are guarded by
   * gacha.firsts; repeat calls for the same run id (a pendingRun re-bank, ui's `prev` path) grant only the difference over
   * prevEntry.fate (the old `threads` field of old entries is ignored). The run's recentRuns entry (found by result.id, else
   * prevEntry) stores `fate` and `fateFirsts`.
   * -> {granted, total, picked, firsts: {freed: [], legs: []}, firstThreads}
   */
  function earnFromRun(save, result, prevEntry) {
    const gd = GD();
    const out = { granted: 0, total: 0, picked: 0, firsts: { freed: [], legs: [], worlds: [] }, firstThreads: 0 };
    if (!save || !gd || !result) return out;
    resolveEcon(save);
    const g = gOf(save), E = gd.earn;
    const chain = Array.isArray(result.chain) ? result.chain : [];
    const picked = int0(result.fate);
    out.picked = picked;
    // PLAYTEST3: the beaten bosses (the chain is who the player ran AS now, so a lost boss is never a first)
    const freedList = Array.isArray(result.beaten) ? result.beaten : Array.isArray(result.freed) ? result.freed : chain.slice(1);
    let firstThreads = 0;
    for (const rid of freedList) {
      if (rid === FIRST() || !runnerOf(rid) || neverFreed(rid) || g.firsts.freed.indexOf(rid) >= 0) continue;
      g.firsts.freed.push(rid); out.firsts.freed.push(rid); firstThreads += E.firstFree;
    }
    const legs = int0(result.legs);
    for (const n of E.legMilestones) {
      if (n > legs || g.firsts.legs.indexOf(n) >= 0) continue;
      g.firsts.legs.push(n); out.firsts.legs.push(n); firstThreads += E.legMilestone;
    }
    g.firsts.legs.sort((a, b) => a - b);
    if (!Array.isArray(g.firsts.worlds)) g.firsts.worlds = [];
    if (result.end === 'world_clear' && typeof result.worldId === 'string' && result.worldId && g.firsts.worlds.indexOf(result.worldId) < 0) {
      g.firsts.worlds.push(result.worldId); out.firsts.worlds.push(result.worldId); firstThreads += int0(typeof G.DATA.worldClearThreads === 'function' ? G.DATA.worldClearThreads(result.worldId) : E.worldClear);
    }
    const entry = (result.id && Array.isArray(save.recentRuns) ? save.recentRuns.find((e) => e && e.id === result.id) : null) || (isObj(prevEntry) ? prevEntry : null);
    const prevFate = int0(prevEntry && prevEntry.fate);
    const prevFirsts = int0(prevEntry && prevEntry.fateFirsts);
    const total = picked + firstThreads + prevFirsts;
    const granted = Math.max(0, total - prevFate);
    out.total = Math.max(total, prevFate);
    out.granted = granted;
    out.firstThreads = firstThreads;
    if (granted > 0) { g.fate += granted; g.rev += 1; }
    if (entry) { entry.fate = Math.max(prevFate, total); entry.fateFirsts = prevFirsts + firstThreads; }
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
  /** The title's small gold dot: the free weave is unused, or fateOf ≥ GACHA.titleDotThreads (200: a Weave ×5 is ready;
   *  never for a single weave). */
  function titleDot(save) {
    if (!save || !GD()) return false;
    const g = isObj(save.gacha) ? save.gacha : {};
    return !g.freeUsed || fateOf(save) >= num(GD().titleDotThreads, 200);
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
    // ECONOMY §4.1: the marker stays parked, clamped to 1 (never promoted, never counted in the collection)
    if (unk[MARK()]) unk[MARK()] = 1;
    if (Object.keys(unk).length) out._unknown = unk;
    return out;
  }
  function normFirsts(f) {
    const freed = [], legs = [], worlds = [];
    if (isObj(f)) {
      // GODS §1.1: only a relay runner can be freed from the thrall (a gacha-only runner never is)
      if (Array.isArray(f.freed)) for (const r of f.freed) if (typeof r === 'string' && runnerOf(r) && r !== FIRST() && !neverFreed(r) && freed.indexOf(r) < 0) freed.push(r);
      if (Array.isArray(f.legs)) for (const n of f.legs) { const v = Math.floor(Number(n)); if (v >= 2 && v <= 10 && legs.indexOf(v) < 0) legs.push(v); }
      // PLAYTEST3 C2.4: the first clear of each world, paid once
      if (Array.isArray(f.worlds)) for (const w of f.worlds) if (typeof w === 'string' && w && worlds.indexOf(w) < 0) worlds.push(w);
    }
    legs.sort((a, b) => a - b);
    return { freed, legs, worlds };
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
  /** RIVALS (U2): the updates whose news line this save has seen (world ids of GACHA.text.news). The field is only there once one was seen, so older saves stay as they are. */
  function setNews(g, list) {
    const o = []; if (Array.isArray(list)) for (const w of list) if (typeof w === 'string' && w && w.length < 40 && o.indexOf(w) < 0 && o.length < 20) o.push(w);
    if (o.length) g.newsSeen = o; else delete g.newsSeen;
  }
  function normGacha(src) {
    const gd = GD();
    const s = isObj(src) ? src : {};
    const g = freshGacha();
    for (const k of ['fate', 'econ', 'threads', 'fleece', 'favour', 'pulls', 'exch', 'rev', 'migratedAt']) g[k] = int0(s[k]);
    g.pityEpic = clamp(int0(s.pityEpic), 0, gd.pityEpicMax);
    g.pityLeg = clamp(int0(s.pityLeg), 0, gd.pityLegMax);
    g.freeUsed = s.freeUsed === true;
    g.copies = normCopies(s.copies);
    g.firsts = normFirsts(s.firsts);
    g.history = normHistory(s.history);
    g.seenPoolNews = s.seenPoolNews === true;   // GODS §3.4 (normalize like seenDuelTip)
    setNews(g, s.newsSeen);
    // ECONOMY §4.2: the three kinds of copy with a gacha (the copy with none is normalize's migration)
    const kind = econKind(s);
    if (kind === 'pre') {
      // a DUEL/GODS-era copy: the one-off ×50 (fate = fate + 50 × threads, threads 0, econ 1, the marker)
      foldLegacy(g);
      g.rev += 1;
    } else if (kind === 'known') {
      g.econ = Math.max(1, g.econ);
      if (g.threads > 0) foldLegacy(g);           // a stray legacy count, folded the same way
    } else {
      // stale (an old build wrote it after an ECONOMY build): fate 0, econ 0, its own old-unit threads kept unfolded;
      // fateOf reads 50 × threads meanwhile; merge / restoreFromBackup / resolveEcon settle it
      g.fate = 0; g.econ = 0;
      setMark(g);
    }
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
   * stats.bestLegs, a capped welcome of Fate Threads, migratedAt set. ECONOMY §4.2: a DUEL/GODS-era gacha (no marker)
   * has its threads ×50 into fate once; a stale copy is kept unfolded (see normGacha). Idempotent. Returns out.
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
      const firsts = normFirsts({ freed: met.filter((r) => !isGachaOnlyRunner(r)), legs: [] });   // a save this old knows only the eight as rivals
      const best = Math.min(10, int0(stats.bestLegs));
      for (let n = 2; n <= best; n++) if (gd.earn.legMilestones.indexOf(n) >= 0) firsts.legs.push(n);
      g.firsts = firsts;
      // ECONOMY §3: the welcome in new units at once (the same firsts a new player gets, capped), never ×50
      g.fate = Math.min(gd.earn.welcomeCap, gd.earn.firstFree * firsts.freed.length + gd.earn.legMilestone * firsts.legs.length);
      g.threads = 0;
      g.econ = Math.max(1, num(ECON().version, 1));
      setMark(g);
      g.migratedAt = Date.now();
      g.rev = 1;
      out.gacha = g;
    }
    out.loadout = normLoadout(out, src.loadout);
    out.seenDuelTip = src.seenDuelTip === true || out.seenDuelTip === true;
    return out;
  }

  const ADDITIVE = ['fate', 'threads', 'fleece', 'favour', 'pulls', 'exch'];
  const MAXED = ['pityEpic', 'pityLeg', 'rev', 'migratedAt'];
  /** The gacha object inside a save-like argument (a save, a backup {gacha, loadout, ...}, or a bare gacha state). */
  function gacOf(x) {
    if (!isObj(x)) return null;
    if (isObj(x.gacha)) return x.gacha;
    if ('copies' in x || 'pulls' in x || 'threads' in x || 'fate' in x) return x;
    return null;
  }
  function addMerge(r, l, b) { return Math.max(0, int0(r) + int0(l) - int0(b)); }
  /**
   * ECONOMY §4.3 step 1: lifts clones of the gacha copies of a merge to ECONOMY units. A copy with no marker (it cannot
   * normally reach merge unnormalized) is folded ×50 and counts as known; when any copy is known, a stale copy gets
   * fate := (the base's fate when the base is known, else the highest known fate) + 50 × its threads, threads 0.
   * When no copy is known every stale copy is left as it is. -> {sides: [clones or null], anyKnown, anyStale}
   */
  function liftSides(list, baseIdx) {
    const sides = list.map((s) => (isObj(s) ? clone(s) : null));
    const kinds = sides.map((s) => (s ? econKind(s) : null));
    sides.forEach((s, i) => { if (s && kinds[i] === 'pre') { foldLegacy(s); kinds[i] = 'known'; } });
    const anyKnown = kinds.indexOf('known') >= 0, anyStale = kinds.indexOf('stale') >= 0;
    if (anyKnown && anyStale) {
      let ref = 0;
      if (baseIdx >= 0 && kinds[baseIdx] === 'known') ref = int0(sides[baseIdx].fate);
      else sides.forEach((s, i) => { if (kinds[i] === 'known') ref = Math.max(ref, int0(s.fate)); });
      sides.forEach((s, i) => {
        if (kinds[i] !== 'stale') return;
        s.fate = ref + LEGACY() * int0(s.threads); s.threads = 0; s.econ = Math.max(1, num(ECON().version, 1));
        kinds[i] = 'known';
      });
    }
    return { sides, anyKnown, anyStale: !anyKnown && anyStale };
  }
  /**
   * merge(O, B, L, R): ui's merge3 calls this after its own rules (O the output save; B base, L local, R remote).
   * Additive counters and copies: max(0, r + l − b); pity, rev, migratedAt: max; freeUsed, seenDuelTip: OR;
   * firsts: union; history: remote plus local entries whose id is not in base, last 30; loadout: the later `at`
   * (local on a tie). ECONOMY §4.3: the copies are lifted first (liftSides); fate is additive, econ max, the marker
   * kept at 1; when no copy is known the output stays stale (econ 0) for resolveEcon to settle later. Returns O.
   */
  function merge(O, B, L, R) {
    const gd = GD();
    if (!O || !gd) return O;
    const lifted = liftSides([gacOf(B), gacOf(L), gacOf(R)], 0);
    const b = lifted.sides[0] || {}, l = lifted.sides[1] || {}, r = lifted.sides[2] || {};
    const g = freshGacha();
    for (const k of ADDITIVE) g[k] = addMerge(r[k], l[k], b[k]);
    for (const k of MAXED) g[k] = Math.max(int0(r[k]), int0(l[k]));
    g.econ = lifted.anyStale ? 0 : Math.max(1, int0(l.econ), int0(r.econ));
    g.pityEpic = clamp(g.pityEpic, 0, gd.pityEpicMax);
    g.pityLeg = clamp(g.pityLeg, 0, gd.pityLegMax);
    g.freeUsed = r.freeUsed === true || l.freeUsed === true;
    g.seenPoolNews = r.seenPoolNews === true || l.seenPoolNews === true;   // GODS §3.4: OR
    setNews(g, (Array.isArray(r.newsSeen) ? r.newsSeen : []).concat(Array.isArray(l.newsSeen) ? l.newsSeen : []));   // RIVALS (U2): union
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
    setMark(g);                                  // ECONOMY §4.3: the marker, clamped to 1
    // firsts: union
    const fr = normFirsts(r.firsts), fl = normFirsts(l.firsts);
    g.firsts = normFirsts({ freed: fr.freed.concat(fl.freed), legs: fr.legs.concat(fl.legs), worlds: fr.worlds.concat(fl.worlds) });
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
    const gb = gacOf(b);
    if (!gb) return b;
    // ECONOMY §4.3: lift both like merge's step 1 first (the base's units follow the lift)
    const lifted = liftSides([gb, gacOf(r)], 0);
    const lb = lifted.sides[0], gr = lifted.sides[1] || {};
    for (const k of ['fate', 'threads', 'econ']) gb[k] = lb[k];
    if (hasMark(lb)) setMark(gb);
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
    if (hasMark(lb)) setMark(gb);                // the marker is a unit flag, not a counter
    return b;
  }
  /** backup(save) -> {gacha, loadout, seenDuelTip, savedAt}: ui writes it to GACHA.backupKey after every gacha commit. */
  function backup(save) {
    if (!save) return null;
    return { gacha: clone(isObj(save.gacha) ? save.gacha : freshGacha()), loadout: clone(isObj(save.loadout) ? save.loadout : freshLoadout()), seenDuelTip: save.seenDuelTip === true, savedAt: int0(save.savedAt) || Date.now() };
  }
  /**
   * restoreFromBackup(save, backup): the stale-client guard. When the adopted save has no gacha, or fewer pulls or a lower
   * rev than the backup, or (ECONOMY §4.4) the adopted save is stale (marker, econ < 1) and the backup is in ECONOMY units,
   * re-merges with merge(save, base = the adopted gacha, L = backup, R = save) (stale sides take the backup's fate).
   * seenDuelTip is OR-ed. Returns true when the save changed (ui then commits).
   */
  function restoreFromBackup(save, bk) {
    if (!save || !isObj(bk) || !GD()) return false;
    const bg = gacOf(bk);
    let changed = false;
    if (bk.seenDuelTip === true && save.seenDuelTip !== true) { save.seenDuelTip = true; changed = true; }
    if (!bg) return changed;
    const sg = isObj(save.gacha) ? save.gacha : null;
    const staleFix = !!sg && econKind(sg) === 'stale' && econKind(bg) === 'known';
    if (staleFix) {
      // ECONOMY §4.4: an old build wrote the adopted copy after this device's ECONOMY backup. The common base is the
      // backup floored to the adopted copy (min of each counter), so the old build's own gains (old-unit threads ×50,
      // pulls, copies) are added on top of the backup's fate and nothing is counted twice.
      const base = { gacha: clone(bg), loadout: isObj(bk.loadout) ? clone(bk.loadout) : null };
      floor(base, { gacha: clone(sg) });
      const R = { gacha: clone(sg) || {}, loadout: isObj(save.loadout) ? clone(save.loadout) : null, seenDuelTip: save.seenDuelTip === true };
      merge(save, base, bk, R);
      save.loadout = normLoadout(save, save.loadout);
      return true;
    }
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
      save.gacha.fate = weaves * num(gd.weaveCost, 50);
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

  /**
   * paceTable(seed, {runs = 20, perRun = GACHA.pace.perRunThreads, players = 5000, firsts, ramp}): ECONOMY §3.2 / §9.3.
   * Monte Carlo of players who weave a single whenever they hold a weave's worth (the free weave after run 1), with
   * per-run pickups ~ Poisson(perRun × ramp[run]) (early runs reach fewer bosses: ramp 0.5, 0.5, 0.75, then 1) plus the
   * one-off firsts of a typical progression (`firsts[run]` threads, §3.2: freed + RUN 2 after run 1, freed + RUN 3 after
   * run 3, then a first most runs until all 17 one-offs are paid). -> {players, runs, perRun, weavesBy: {3, 10, 20},
   * threadsBy10, epicPlus, legendaryChance, rows}
   */
  function paceTable(seed, opts) {
    const gd = GD();
    opts = opts || {};
    const runs = Math.max(1, Math.floor(num(opts.runs, 20)));
    const perRun = Math.max(0, num(opts.perRun, num(gd.pace && gd.pace.perRunThreads, 20)));
    const players = Math.max(1, Math.floor(num(opts.players, 5000)));
    const E = gd.earn, ff = num(E.firstFree, 10), lm = num(E.legMilestone, 10);
    // threads from one-offs after run i (index 0 = run 1): 17 one-offs in all (8 frees, 9 RUN milestones)
    const firsts = Array.isArray(opts.firsts) ? opts.firsts : [ff + lm, 0, ff + lm, lm, ff, lm, ff, lm, 0, ff, 0, lm, ff, 0, lm, ff, 0, lm, ff, lm];
    const ramp = Array.isArray(opts.ramp) ? opts.ramp : [0.5, 0.5, 0.75];
    const rng = makeRng(num(seed, 1));
    const poisson = (lam) => { if (lam <= 0) return 0; const L = Math.exp(-lam); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; };
    const marks = [3, 10, 20].filter((n) => n <= runs);
    const by = {}; for (const m of marks) by[m] = 0;
    let threads10 = 0, epicSum = 0, legPlayers = 0;
    const cost = num(gd.weaveCost, 50);
    for (let p = 0; p < players; p++) {
      const save = { bank: 0, runsPlayed: 1, gacha: freshGacha(), loadout: freshLoadout() };
      let weaves = 0, ep = 0, leg = false, earned = 0;
      for (let i = 0; i < runs; i++) {
        const k = i < ramp.length ? num(ramp[i], 1) : 1;
        const got = poisson(perRun * k) + int0(firsts[i]);
        save.gacha.fate += got; earned += got;
        if (i === 0) { pull(save, 1, rng); weaves++; }
        while (save.gacha.fate >= cost) {
          const r = pull(save, 1, rng)[0];
          if (!r) break;
          weaves++;
          if (r.rarity === 'epic' || r.rarity === 'legendary') ep++;
          if (r.rarity === 'legendary') leg = true;
        }
        if (by[i + 1] !== undefined) by[i + 1] += weaves;
        if (i + 1 === 10) threads10 += earned;
      }
      epicSum += ep; if (leg) legPlayers++;
    }
    const t = { players, runs, perRun, weavesBy: {}, threadsBy10: threads10 / players, epicPlus: epicSum / players, legendaryChance: legPlayers / players };
    for (const m of marks) t.weavesBy[m] = by[m] / players;
    t.rows = [['Threads picked up a run (mean, from run 4)', perRun.toFixed(1)]];
    for (const m of marks) t.rows.push(['Weaves by run ' + m + ' (free one included)', t.weavesBy[m].toFixed(2)]);
    if (runs >= 10) t.rows.push(['Fate Threads earned by run 10', t.threadsBy10.toFixed(0)]);
    t.rows.push(['Epic or better by run ' + runs + ' (mean)', t.epicPlus.toFixed(2)]);
    t.rows.push(['P(a Legendary by run ' + runs + ')', t.legendaryChance.toFixed(3)]);
    return t;
  }

  /* ================================================================== */
  /* Wording (§4.1): every Loom, collection and loadout string           */
  /* ================================================================== */
  const TEXT = {
    loomTitle: 'The Loom of the Fates',
    collectionTitle: 'Collection',
    loadoutTitle: 'Choose your hero',
    oddsTitle: 'Odds',
    offeringsTitle: 'OFFERINGS',
    offerSpend: 'SPEND {n} {CUR}', offerNeed: 'NEED {n} {CUR}', offerNeedMore: 'NEED {n} MORE {CUR}', offerAll: 'YOU OWN THEM ALL',
    pickTitle: 'Choose a gift of the Fates',
    close: 'Close',
    attackSlot: 'ATTACK relic', specialSlot: 'SPECIAL relic', charmSlot: 'Offering',
    attack: 'ATTACK', special: 'SPECIAL', ultimate: 'ULTIMATE',
    youHold: 'You hold',
    notEnough: 'Not enough yet',
    nothingLeft: 'You already hold every gift of that kind.',
    pityNow: 'Weaves since an Epic or better: {e} \u00b7 since a Legendary: {l}',
    pityRule: 'An Epic or better comes within {n} weaves; a Legendary within {m}. A Weave \u00d7{f} always holds a Rare or better.',
    pityFive: 'Every weave counts towards both: a Weave \u00d7{f} counts as {f}.',
    freeRule: 'Your first weave is free and unlocks a new hero.',
    dupeRule: 'Copies of a hero add hero stars (\u2605 up to 5). Copies of a relic raise its level (up to 5). Any more become Golden Fleece.',
    noMoney: 'Fate Threads are earned on the road.',
    fiveCount: '{n} results',
    fleeceThreadsSmall: 'One weave\u2019s worth of Fate Threads',
    train: 'Train', trainTotal: 'Training {n} / {max}', lvBadge: 'Trained {n}',
    kinds: { runner: 'Hero', variant: 'Relic', charm: 'Offering', pack: 'Gift' },
    fleeceTag: '+{n} Fleece', bankTag: '+{n} drachmae', chargeTag: 'You have {n}',
    starTag: '\u2605 {n}', refineTag: 'Level {n}',
    // what a relic does (relicText), one short sentence for each thing it changes
    relic: { damage: 'Hits {n}% harder.', cooldown: 'Ready {n}% sooner.', speed: 'Flies {n}% faster.', area: '{n}% wider.', reach: 'Reaches {n}% farther.', count: '{n} more {t} each time.', things: { calydonian_bow: 'arrow', sun_arrows: 'arrow', amazon_riders: 'rider', jar_of_ills: 'spirit', other: 'shot' }, pierce: 'Goes through {n} more enemies.', pierce1: 'Goes through 1 more enemy.',
      crit: '{n} more hits in 100 are lucky double hits.', burn: 'Burns enemies for {t}.', poison: 'Poisons enemies for {t}.', poisonMore: 'Its poison is {n}% stronger until level {l}.',
      slow: 'Slows enemies by {n}% for {t}.', petrify: 'Turns 1 small enemy in {n} to stone for {t}.', poise: 'Hits a boss\u2019s guard {n}% harder.', finisher: 'Every {n}th hit on a boss bursts.', sec: '1 second', secs: '{n} seconds' },
    relicStandard: 'No relic.',
    unknown: '???',
    lockedShort: 'Locked', use: 'Use',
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
  /** The state class of a button that cannot be used now (never the bare word `off`: PLAYTEST3 C8.1). */
  function setOff(b) { b.classList.add('is-off'); b.setAttribute('aria-disabled', 'true'); }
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
.g-link{display:inline-flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;padding:0 6px;border:0;background:transparent;color:#2E6FD8;font-family:'Lilita One','Arial Black',sans-serif;font-size:15px;text-decoration:underline;cursor:pointer;touch-action:manipulation}
.g-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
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
.g-reveal{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;cursor:pointer;pointer-events:auto;touch-action:manipulation;z-index:2;
 padding:calc(12px + var(--sat-ui,0px)) calc(12px + var(--sar,0px)) calc(12px + var(--sab,0px)) calc(12px + var(--sal,0px));background:linear-gradient(180deg,#33296E 0%,#4A3A96 45%,#8A5AB8 100%)}
.g-reveal.land{flex-direction:row;gap:18px}
.g-model{display:block;flex:0 0 auto}
.g-rv-text{display:flex;flex-direction:column;align-items:center;gap:6px;max-width:360px;min-width:0;text-align:center;color:#fff}
.g-rv-text>*{transition:opacity .2s ease-out}
.g-rv-h{opacity:0}
.g-reveal{font-family:'Lilita One','Arial Black',sans-serif}
.g-rv-name{font-size:34px;line-height:1.05;letter-spacing:.02em;text-shadow:-2px -2px 0 ${INK},2px -2px 0 ${INK},-2px 2px 0 ${INK},2px 2px 0 ${INK},0 4px 0 ${INK}}
.g-rv-rar{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;font-size:18px;color:var(--rc);text-shadow:-1.5px -1.5px 0 ${INK},1.5px -1.5px 0 ${INK},-1.5px 1.5px 0 ${INK},1.5px 1.5px 0 ${INK}}
.g-rv-stars i{display:inline-block;font-style:normal;font-size:24px;line-height:1;transition:transform .16s ease-out;transform:scale(1)}
.g-rv-stars i.g-rv-h{transform:scale(2.2)}
.g-rv-tag{background:var(--rc);color:${INK};text-shadow:none;border:2px solid ${INK};border-radius:9px;padding:0 8px;font-size:16px;line-height:24px}
.g-rv-tag.is-new{background:#FF2E88;color:#fff}
.g-rv-quote{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-style:italic;font-size:19px;line-height:1.25;color:#FFF4D6;text-shadow:0 2px 0 ${INK}}
.g-rv-line{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-size:17px;line-height:1.25;color:#FFF4D6;text-shadow:0 2px 0 ${INK}}
.g-reveal .g-tap{margin-top:8px}
.g-reveal .g-rv-skip{position:absolute;right:calc(12px + var(--sar,0px));top:calc(12px + var(--sat-ui,0px))}
.g-card{--rc:#FFF4D6;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;background:linear-gradient(170deg,#fff 0%,#FFF4D6 100%);border:3px solid ${INK};border-radius:16px;box-shadow:0 0 0 3px var(--rc),0 6px 0 3px ${INK};padding:10px 10px 8px;color:${INK};text-align:center;min-width:0}
.g-card .nm{font-size:17px;line-height:1.1}
.g-card .st{color:#E0A020;font-size:15px;letter-spacing:2px;text-shadow:0 1px 0 ${INK}}
.g-card .kd{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-size:12px;color:#6B5A72;text-transform:uppercase;letter-spacing:.06em}
.g-card .tag{position:absolute;top:-12px;right:-8px;background:var(--rc);border:2px solid ${INK};border-radius:9px;padding:0 7px;font-size:14px;line-height:22px;white-space:nowrap}
.g-card .tag.is-new{background:#FF2E88;color:#fff}
.g-card canvas{display:block}
.g-big{width:min(78%,250px)}
.g-big .nm{font-size:22px}
.g-tap{color:#fff;font-size:16px;text-shadow:-1.5px -1.5px 0 ${INK},1.5px -1.5px 0 ${INK},-1.5px 1.5px 0 ${INK},1.5px 1.5px 0 ${INK}}
.g-sum{display:grid;grid-template-columns:repeat(auto-fill,minmax(74px,1fr));gap:12px 6px;width:100%;padding:12px 8px 0;max-width:100%}
.g-sum .g-card{padding:6px 3px 5px}
.g-sum .g-card .nm{font-size:11px;word-break:break-word;hyphens:auto}
.g-sum .g-card .st{font-size:10px;letter-spacing:0}
.g-sum .g-card .tag{font-size:11px;line-height:17px;top:-9px;right:-4px;padding:0 4px}
.g-five{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 8px;width:100%;padding:12px 2px 0;cursor:pointer}
.g-five .g-card canvas{max-width:100%;height:auto!important}
.g-five .g-card{cursor:pointer;flex:0 0 calc((100% - 16px) / 3);min-width:0;padding:6px 3px 5px}
.g-five.in-row .g-card{flex-basis:calc((100% - 32px) / 5)}
.g-five .g-card .nm{font-size:12px;word-break:break-word;hyphens:auto}
.g-five .g-card .st{font-size:11px;letter-spacing:0}
.g-five .g-card .tag{font-size:11px;line-height:17px;top:-9px;right:-4px;padding:0 4px}
.g-five-line{text-align:center;font-size:16px;margin-top:10px}
.g-tapk{border:0;background:transparent;width:100%;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-size:14px;color:#6B5A72;cursor:pointer;min-height:44px;display:flex;align-items:center;justify-content:center;margin-top:2px}
.g-panel.g-wide{width:min(700px,100%)}
.g-train-line{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:800;font-size:13px;color:#6B5A72}
.g-lv{position:absolute;top:-10px;left:-6px;background:#FF7A2E;color:#fff;border:2px solid ${INK};border-radius:9px;padding:0 6px;font-size:12px;line-height:18px;text-shadow:0 1px 0 ${INK}}
.g-train-row{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:4px;width:100%;flex-wrap:wrap}
.g-carrow .g-card .g-train-b,.g-train-b{flex:0 0 auto;min-height:44px;min-width:44px;font-size:14px;padding:0 16px}
.g-sheet{position:absolute;inset:0;z-index:1;display:flex;align-items:center;justify-content:center;pointer-events:auto;background:rgba(26,16,32,.55);padding:calc(12px + var(--sat-ui,0px)) calc(12px + var(--sar,0px)) calc(14px + var(--sab,0px)) calc(12px + var(--sal,0px))}
.g-panel{position:relative;display:flex;flex-direction:column;background:#FFF4D6;border:4px solid ${INK};border-radius:18px;box-shadow:0 0 0 3px #FFC83D,0 8px 0 3px ${INK};width:min(560px,100%);max-height:100%;overflow:hidden;padding:12px 0 0;color:${INK};font-family:'Lilita One','Arial Black',sans-serif}
.g-panel *{box-sizing:border-box}
.g-panel h3{flex:0 0 auto;margin:0 14px 8px;font-size:22px;line-height:1.1;font-weight:400;text-align:center;font-family:'Lilita One','Arial Black',sans-serif}
.g-pbody{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;touch-action:pan-y;padding:2px 14px 12px}
.g-pfoot{flex:0 0 auto;padding:10px 14px 14px;border-top:3px solid ${INK};background:#FFF1D2}
.g-pfoot .btn{width:100%}
.g-panel p{margin:4px 0;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:15px;line-height:1.35}
.g-panel .btn{min-height:44px}
.g-hold{flex:0 0 auto;order:0;display:flex;align-items:center;justify-content:center;gap:10px;flex-wrap:wrap;padding:0 14px 10px}
.g-hold-k{font-size:15px;color:#6B5A72}
.g-offer{background:#fff;border:3px solid ${INK};border-radius:14px;padding:10px;display:flex;flex-direction:column;gap:10px;min-width:0}
.g-offer-top{display:grid;grid-template-columns:40px minmax(0,1fr);gap:12px;align-items:center}
.g-offer-top canvas{display:block;width:40px;height:40px}
.g-offer-lb{min-width:0}
.g-offer-title{font-size:18px;line-height:1.15}
.g-offer-cost{font-size:15px;line-height:1.25;color:#8A4A06;margin-top:2px}
.g-offer-text{font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:14px;line-height:1.25;color:#5A4A62}
.g-offer .btn{width:100%;min-height:48px;font-size:16px}
.g-land-offers .g-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
.btn.is-off.g-offer-b{filter:none;background:#D9D0DE;color:#40304A;box-shadow:none;cursor:default}
.g-odds{width:100%;border-collapse:collapse;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:14px}
.g-odds td{padding:3px 4px;border-bottom:1px dashed rgba(26,16,32,.2)}
.g-odds td.c{text-align:right;white-space:nowrap}
.g-odds tr.r td{font-family:'Lilita One','Arial Black',sans-serif;font-weight:400;font-size:16px;padding-top:9px;border-bottom:3px solid var(--rc)}
.g-opts{display:flex;flex-direction:column;gap:8px}
.g-opt{display:flex;align-items:center;gap:8px;justify-content:space-between;background:#fff;border:3px solid ${INK};border-radius:12px;padding:6px 8px}
.g-opt .lb{flex:1;min-width:0;font-size:15px}
.g-opt .lb small{display:block;font-family:'Alegreya Sans',Arial,sans-serif;font-weight:700;font-size:12px;color:#6B5A72}
.g-opt .btn{flex:0 0 auto}
.g-choose{display:grid;grid-template-columns:repeat(auto-fill,minmax(124px,1fr));gap:12px 8px;margin-top:6px}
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
    // PLAYTEST1 §2.3: the shared hub header from ui.js (settings and Back circles, tabs, (i)); the currencies on its second line
    const e0 = X();
    if (opts && opts.screen && typeof e0.hubHeader === 'function') {
      const extra = opts.currencies === false ? null : currencyRow();
      const onBack = () => { const e = X(); if (opts.onBack) opts.onBack(); else if (e.back) e.back(); else if (e.show) e.show('title'); };
      return e0.hubHeader(opts.screen, { hub: opts.hub, active: opts.active, title: opts.hubTitle || title, onBack, info: opts.info, extra });
    }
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
    // ECONOMY §2: threads (fateOf), Fleece and Favour; drachmae left the Loom header (nothing here takes them any more)
    pill('thread', fateOf(s), C.threads.name);
    pill('fleece', int0(g.fleece), C.fleece.name);
    if (int0(g.favour) > 0) pill('favour', int0(g.favour), C.favour.name);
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
    } else if (opts.node) c.appendChild(opts.node);
    else c.appendChild(itemCanvas(itemId, opts.size || 72, { silhouette: !!opts.silhouette }));
    c.appendChild(el('div', 'nm', opts.silhouette && opts.hideName ? tx('unknown') : it.name));
    c.appendChild(el('div', 'st', '\u2605'.repeat(rar.stars || 1)));
    if (opts.kind !== false) c.appendChild(el('div', 'kd', (opts.kindText || TEXT.kinds[it.kind] || '') + (opts.kindExtra ? ' \u00b7 ' + opts.kindExtra : '')));
    if (opts.tag) { const t = el('span', 'tag' + (opts.tagNew ? ' is-new' : ''), opts.tag); c.appendChild(t); }
    if (opts.badge) { const b = el('span', 'g-badge' + (opts.badgeCls ? ' ' + opts.badgeCls : ''), opts.badge); c.appendChild(b); }
    return c;
  }
  function resultTag(r) {
    if (r.isNew) return { tag: tx('isNew'), isNew: true };
    if (r.bank) return { tag: fmt(TEXT.bankTag, { n: r.bank }) };
    if (r.fleece) return { tag: fmt(TEXT.fleeceTag, { n: r.fleece }) };
    if (r.kind === 'runner') return { tag: fmt(TEXT.starTag, { n: r.star }) };
    if (r.kind === 'variant') return { tag: fmt(TEXT.refineTag, { n: 1 + int0(r.refine) }) };
    if (r.kind === 'charm') return { tag: fmt(TEXT.chargeTag, { n: r.charges }) };
    return { tag: '' };
  }

  /* Sheets (in-page overlays; never alert/confirm) */
  let openSheetEl = null;
  /** PLAYTEST3 C8.2: sheets live in #sheets (ui.js), over the menu chrome; the screen itself when there is no such layer. */
  function sheetHost(root) {
    const l = typeof document !== 'undefined' ? document.getElementById('sheets') : null;
    return l || root;
  }
  function closeSheet() { if (openSheetEl && openSheetEl.parentNode) openSheetEl.parentNode.removeChild(openSheetEl); openSheetEl = null; }
  function sheet(root, title, fill, action) {
    // re-opening the same sheet keeps the place in its list
    const same = openSheetEl && action && openSheetEl.getAttribute('data-sheet') === action ? openSheetEl.querySelector('.g-pbody') : null;
    const keep = same ? same.scrollTop : 0;
    closeSheet();
    const s = el('div', 'g-sheet');
    if (action) s.setAttribute('data-sheet', action);
    const p = el('div', 'g-panel');
    p.setAttribute('role', 'dialog');
    p.setAttribute('aria-modal', 'true');
    p.setAttribute('aria-label', title);
    p.appendChild(el('h3', '', title));
    const body = el('div', 'g-pbody');
    fill(body, p);
    p.appendChild(body);
    const foot = el('div', 'g-pfoot');
    foot.appendChild(btn(TEXT.close, '', closeSheet, 'close'));
    p.appendChild(foot);
    s.appendChild(p);
    s.addEventListener('click', (e) => { if (e.target === s) closeSheet(); });
    sheetHost(root).appendChild(s);
    if (keep) body.scrollTop = keep;
    openSheetEl = s;
    return p;
  }

  /* ================================================================== */
  /* The Loom screen                                                     */
  /* ================================================================== */
  const loom = { root: null, cv: null, g: null, S: 0, bg: null, raf: 0, anim: null, results: null, reveal: null, onResize: null, idleT: 0, stagebox: null, body: null, summary: null, rv: null, models: [], modelRaf: 0 };
  const ANIM = { playing: false, kind: null, ms: 0, skipped: false };

  function stageSize() {
    const bx = X().appBox ? X().appBox() : { w: window.innerWidth, h: window.innerHeight };
    const W = Math.max(1, bx.w || 400), H = Math.max(1, bx.h || 800);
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
  /** ECONOMY §2: the ×5 timeline: pop-in 0-600 ms (120 ms apart), all wobble 600-1100 ms, then bursts 180 ms apart
   *  (an Epic+ burst holds the sequence 400 ms for its own flash). */
  const T5 = { pop: 120, wobFrom: 600, wobTo: 1100, gap: 180, hold: 400, flip: 350 };
  function fiveTimes(res) {
    const times = [];
    let t = T5.wobTo;
    for (let i = 0; i < res.length; i++) { times.push(t); t += T5.gap; if (res[i].rarity === 'epic' || res[i].rarity === 'legendary') t += T5.hold; }
    return { bursts: times, end: t + 250 };
  }
  /** Five amphorae in one row (portrait and landscape alike), centred, each min(72, stage / 6) px tall. */
  function fiveCell(i, n) {
    const S = loom.S;
    const s = Math.min(72, S / 6), gap = S / 5.4;
    return { x: S / 2 + (i - (n - 1) / 2) * gap, y: S * 0.6, s };
  }
  function drawFive(t, res) {
    const g = loom.g, S = loom.S;
    g.setTransform(loom.cv._r, 0, 0, loom.cv._r, 0, 0);
    g.clearRect(0, 0, S, S);
    if (loom.bg) g.drawImage(loom.bg, 0, 0, S, S);
    const ts = t / 1000;
    drawSpindle(g, S / 2, S * 0.2, S * 0.2, ts * 4);
    const tm = loom.fiveT;
    for (let i = 0; i < res.length; i++) {
      const c = fiveCell(i, res.length), r = res[i];
      const t0 = i * T5.pop;
      if (t < t0) continue;
      const bt = tm.bursts[i];
      if (t < bt) {
        const pop = clamp((t - t0) / 160, 0, 1);
        const sc = pop < 1 ? 1.15 * Math.sin(pop * Math.PI / 2) : 1;
        let wob = 0;
        if (t >= T5.wobFrom) wob = Math.sin((t - T5.wobFrom) / (T5.wobTo - T5.wobFrom) * TAU * 2.5) * 8 * Math.PI / 180;
        drawUrn(g, c.x, c.y, c.s * sc, { rarity: r.rarity, wobble: wob, crack: t >= T5.wobFrom ? clamp((t - T5.wobFrom) / (T5.wobTo - T5.wobFrom), 0, 1) : 0, seed: 11 + i });
      } else {
        const p = clamp((t - bt) / T5.flip, 0, 1);
        if (r.rarity === 'epic' || r.rarity === 'legendary') {
          const rays = raysSprite(r.rarity, S * 0.25);
          g.save(); g.translate(c.x, c.y); g.rotate(ts); g.globalAlpha = 1 - p * 0.5; g.drawImage(rays, -c.s * 1.2, -c.s * 1.2, c.s * 2.4, c.s * 2.4); g.restore();
        }
        if (p < 0.6) { g.globalAlpha = 1 - p / 0.6; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(c.x, c.y, c.s * (0.3 + p * 0.5), 0, TAU); g.fill(); g.globalAlpha = 1; }
        if (p < 1) drawShards(g, c.x, c.y, c.s, loom.shards, p, r.rarity);
        drawCardCanvas(g, c.x, c.y, c.s * 0.66, c.s * 0.9, -1 + 2 * clamp(p * 1.6, 0, 1), r);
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
    } else if (kind === 'five') {
      if (prev < 0 && t >= 0) sfx('loom_spin');
      for (let i = 0; i < res.length; i++) if (hit(i * T5.pop)) sfx('thread_drop', { pitch: 1 + i * 0.08 });
      if (hit(T5.wobFrom)) sfx('urn_shake');
      const tm = loom.fiveT;
      for (let i = 0; i < res.length; i++) if (hit(tm.bursts[i])) { if (i === 0 || res[i].rarity !== 'common') sfx('urn_burst'); if (res[i].rarity === 'epic' || res[i].rarity === 'legendary') sfx('reveal_' + res[i].rarity); }
    }
  }

  function startAnim(kind, res) {
    stopRaf();
    closeReveal(true); closeSummary();
    loom.results = res;
    warmReveal(res);
    loom.shards = shardsFor(res.length + int0(res[0] && res[0].item.length));
    if (kind === 'five') loom.fiveT = fiveTimes(res);
    const rm = reduced();
    const end = rm ? 200 : kind === 'five' ? loom.fiveT.end : T1.end;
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
      else if (kind === 'five') drawFive(t, res);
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
  /* ------------------------------------------------------------------ the reveal (PLAYTEST2 §3): the character itself, attacking */
  const RV = () => D().REVEAL || {};
  const SEQ = () => Object.assign({ flash: 180, rise: [80, 420], anim: 420, name: 520, rarity: 700, quote: 1050, hint: 1400 }, RV().seqMs || {});
  const nowMs = () => performance.now();
  /** Stops the one model loop and frees the canvases (and the figures' sprite cache). */
  function stopModels(free) {
    if (loom.modelRaf) cancelAnimationFrame(loom.modelRaf);
    loom.modelRaf = 0;
    for (const m of loom.models) { m.cv.width = 0; m.cv.height = 0; }
    const had = loom.models.length;
    loom.models = [];
    if (free && had && typeof ART().trimCharsCaches === 'function') { try { ART().trimCharsCaches(0); } catch (e) { /* freed later */ } }
  }
  function modelCanvas(w, h, itemId, o) {
    const c = canvas(w, h, num(RV().dprMax, 2));
    c.className = 'g-model';
    const m = Object.assign({ cv: c, g: c.getContext('2d'), w, h, id: itemId, it: itemDef(itemId), t0: nowMs(), last: -1e9 }, o);
    loom.models.push(m);
    return c;
  }
  function drawModel(m, t) {
    const g = m.g, A = ART();
    if (!g || !m.cv.width) return;
    g.setTransform(m.cv._r, 0, 0, m.cv._r, 0, 0);
    g.clearRect(0, 0, m.w, m.h);
    const S = SEQ(), still = reduced();
    let tm = m.mini ? t / 1000 : Math.max(0, t - S.anim) / 1000;
    let sc = 1;
    if (!m.mini) {
      // the rays in the rarity colour, slowly turning behind the figure
      const R = Math.min(m.w, m.h) / 2;
      g.save(); g.translate(m.w / 2, m.h * 0.5); if (!still) g.rotate(t / 1000 * 0.35);
      g.globalAlpha = 0.8; g.drawImage(raysSprite(m.rarity, R), -R, -R, R * 2, R * 2); g.restore();
      if (!still) {
        const p = clamp((t - S.rise[0]) / Math.max(1, S.rise[1] - S.rise[0]), 0, 1), q = p - 1, f = num(RV().riseFrom, 0.55);
        sc = f + (1 - f) * (1 + 2.70158 * q * q * q + 1.70158 * q * q);      // easeOutBack
        if (t < S.rise[0]) sc = 0;
        if (p > 0 && t < S.rise[1] + 260) {                                  // the dust ring at the feet
          const u = clamp((t - S.rise[0]) / (S.rise[1] + 260 - S.rise[0]), 0, 1);
          g.save(); g.globalAlpha = (1 - u) * 0.8; g.strokeStyle = '#FFF4D6'; g.lineWidth = 8 * (1 - u) + 1;
          g.beginPath(); g.ellipse(m.w / 2, m.h * 0.9, m.h * (0.1 + 0.35 * u), m.h * (0.025 + 0.085 * u), 0, 0, TAU); g.stroke(); g.restore();
        }
      }
    }
    if (sc > 0) {
      g.save();
      if (sc !== 1) { g.translate(m.w / 2, m.h * 0.9); g.scale(sc, sc); g.translate(-m.w / 2, -m.h * 0.9); }
      const runner = m.it && m.it.kind === 'runner', fn = runner ? A.drawRevealModel : A.drawRevealItem;
      if (typeof fn === 'function') {
        try { fn(g, runner ? m.it.ref : m.id, m.w, m.h, tm, { still, mini: !!m.mini }); } catch (e) { warn('reveal ' + m.id, e); }
      } else { const s = Math.min(m.w, m.h) * 0.72; paintItemArt(g, m.id, (m.w - s) / 2, (m.h - s) / 2, s); }
      g.restore();
    }
    if (!m.mini && !still && t < S.flash) { g.globalAlpha = 1 - t / S.flash; g.fillStyle = '#FFFFFF'; g.beginPath(); g.arc(m.w / 2, m.h * 0.5, m.h * 0.48, 0, TAU); g.fill(); g.globalAlpha = 1; }
  }
  /** The one loop that drives every model on show: 60 fps for the big one, REVEAL.gridFps for the grid. */
  function modelLoop() {
    loom.modelRaf = 0;
    if (!loom.models.length || (typeof document !== 'undefined' && document.hidden)) return;
    const n = nowMs(), gap = 1000 / Math.max(1, num(RV().gridFps, 30)) - 3;
    let live = false;
    for (const m of loom.models) {
      if (!m.cv.isConnected) continue;
      if (m.mini && n - m.last < gap) { live = true; continue; }
      m.last = n;
      drawModel(m, n - m.t0);
      live = true;
    }
    if (loom.reveal && loom.rv) revealTexts(loom.rv);
    if (live && !(reduced() && loom.models.every((m) => m.last > m.t0 + 1500))) loom.modelRaf = requestAnimationFrame(modelLoop);
  }
  function startModels() { if (!loom.modelRaf && loom.models.length) loom.modelRaf = requestAnimationFrame(modelLoop); }
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (!document.hidden) startModels(); });

  /** One effect line for a relic (rf: its refines), an offering or a gift. */
  function itemLine(id, rf) {
    const it = itemDef(id) || {}, gd = GD();
    if (it.kind === 'charm') return (gd.charms[it.ref] || {}).desc || '';
    if (it.kind !== 'variant') return '';
    const v = gd.variants[it.ref] || {};
    return runnerName(v.runner) + ' \u00b7 ' + (v.button === 'attack' ? TEXT.attack : TEXT.special) + ': ' + relicText(it.ref, rf);   // the same words as in the collection
  }
  /** Shows the texts whose time has come (rv.t0 moves back when a tap jumps to the finished state). */
  function revealTexts(rv) {
    const t = rv.done ? 1e9 : nowMs() - rv.t0;
    for (const x of rv.steps) if (!x.on && t >= x.at) { x.on = true; x.fn(rv.done); }
  }
  /** The full reveal of one result. o = {onDone, skipAll}; a new one replaces the one on show. */
  function openReveal(r, o) {
    o = o || {};
    closeReveal(true);
    const S = SEQ(), it = itemDef(r.item) || { name: r.item, kind: 'pack', rarity: 'common' }, rar = RAR(r.rarity || it.rarity), still = reduced();
    const land = layoutOf() === 'landscape', box = X().appBox ? X().appBox() : { w: window.innerWidth, h: window.innerHeight };
    const h = Math.round(Math.max(120, land ? Math.min(300, box.h * 0.72) : Math.min(300, box.h * 0.45)));
    const w = Math.round(land ? Math.min(h * 1.25, box.w * 0.46) : Math.min(420, box.w - 24));
    const n = el('div', 'g-reveal' + (land ? ' land' : ''));
    n.setAttribute('data-reveal', 'single');
    n.setAttribute('data-item', r.item);
    n.setAttribute('role', 'dialog');
    n.setAttribute('aria-label', it.name + ', ' + rar.label);
    n.style.setProperty('--rc', rar.color);
    const cv = modelCanvas(w, h, r.item, { rarity: r.rarity || it.rarity });
    n.appendChild(cv);
    const tx0 = el('div', 'g-rv-text');
    const rv = { r, node: n, t0: nowMs(), born: nowMs(), done: still, steps: [], onDone: o.onDone || null };
    const add = (at, node, fn) => { node.classList.add('g-rv-h'); tx0.appendChild(node); rv.steps.push({ at, on: false, node, fn: (jump) => { node.classList.remove('g-rv-h'); node.setAttribute('data-shown', '1'); if (fn) fn(jump); } }); return node; };
    add(S.name, el('div', 'g-rv-name', it.name));
    const line = el('div', 'g-rv-rar'), st = el('span', 'g-rv-stars');
    const total = rar.stars || 1;
    for (let i = 0; i < total; i++) st.appendChild(el('i', 'g-rv-h', '\u2605'));
    line.appendChild(st); line.appendChild(el('span', 'g-rv-label', rar.label));
    const tag = resultTag(r);
    if (tag.tag) line.appendChild(el('span', 'g-rv-tag' + (tag.isNew ? ' is-new' : ''), tag.tag));
    add(S.rarity, line);
    for (let i = 0; i < total; i++) rv.steps.push({ at: S.rarity + i * num(RV().starGapMs, 90), on: false, fn: (jump) => { st.children[i].classList.remove('g-rv-h'); if (!jump) sfx('reveal_star', { pitch: 1 + i * 0.12 }); } });
    const ro = it.kind === 'runner' ? runnerOf(it.ref) : null;
    if (ro) {
      const q = ro.lines && ro.lines.opening;
      if (q) add(S.quote, el('div', 'g-rv-quote', '\u201C' + q + '\u201D'));
    } else { const d = itemLine(r.item, r.refine); if (d) add(S.quote, el('div', 'g-rv-line', d)); }
    add(S.hint, el('div', 'g-tap', ((D().UI_TEXT || {}).revealTap) || tx('tapToContinue')));
    n.appendChild(tx0);
    if (o.skipAll) {
      const sk = btn(((D().UI_TEXT || {}).revealSkip) || 'Skip all', 'small ghost g-rv-skip', (e) => { if (e && e.stopPropagation) e.stopPropagation(); closeReveal(); o.skipAll(); }, 'reveal-skip');
      n.appendChild(sk);
    }
    if (!still) rv.steps.push({ at: S.rise[0], on: false, fn: (jump) => { if (!jump) sfx('reveal_rise'); } });
    n.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('[data-action="reveal-skip"]')) return;
      const age = nowMs() - rv.born;
      if (age < num(RV().tapGuardMs, 250)) return;
      if (!rv.done && nowMs() - rv.t0 < S.hint) {      // a first tap finishes the texts; the model keeps moving
        rv.done = true;
        const m = loom.models.find((q) => q.cv === cv); if (m) m.t0 = Math.min(m.t0, nowMs() - S.anim);
        revealTexts(rv);
        return;
      }
      sfx('ui_click');
      closeReveal();
      if (rv.onDone) rv.onDone(); else refreshLoom();
    });
    sheetHost(loom.root || document.body).appendChild(n);
    loom.reveal = n; loom.rv = rv;
    if (still) revealTexts(rv);
    startModels();
    return n;
  }
  /** Where and when a tap took a reveal down (loom.shut). */
  let tapped = null;
  if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('click', (e) => { tapped = { x: e.clientX, y: e.clientY, t: nowMs() }; }, true);
  function shutByTap() { loom.shut = tapped && nowMs() - tapped.t < 100 ? tapped : null; }
  /** Takes the single reveal down (keep: another one follows at once, so the sprite cache stays). */
  function closeReveal(keep) {
    const n = loom.reveal;
    loom.reveal = null; loom.rv = null;
    if (!n) return;
    shutByTap();
    const gone = loom.models.filter((m) => n.contains(m.cv));
    loom.models = loom.models.filter((m) => gone.indexOf(m) < 0);
    gone.forEach((m) => { m.cv.width = 0; m.cv.height = 0; });
    if (n.parentNode) n.parentNode.removeChild(n);
    if (!loom.models.length) stopModels(false);
    if (!keep && typeof ART().trimCharsCaches === 'function' && !loom.models.length) { try { ART().trimCharsCaches(0); } catch (e) { /* freed later */ } }
  }
  function closeSummary() {
    const n = loom.summary;
    loom.summary = null;
    if (n) { shutByTap(); if (openSheetEl === n) closeSheet(); else if (n.parentNode) n.parentNode.removeChild(n); stopModels(true); }
  }
  /** Warms the figure's sprites while the pot wobbles (one sprite a frame), so the reveal starts smooth. */
  function warmReveal(res) {
    if (typeof ART().warmRunner !== 'function') return;
    const box = X().appBox ? X().appBox() : { w: window.innerWidth, h: window.innerHeight }, h = Math.min(300, box.h * 0.45), r = dprCap(num(RV().dprMax, 2));
    for (const x of res) {
      const it = itemDef(x.item);
      if (!it || it.kind !== 'runner' || (res.length > 1 && !x.isNew)) continue;
      try { ART().warmRunner(it.ref, 'reveal', 0.72 * h / 86 * r, 'front'); } catch (e) { /* drawn on first use */ }
    }
  }
  function showReveal(res) {
    closeReveal(true); closeSummary();
    if (!res.length || !loom.stagebox) return;
    if (res.some((r) => r.fleece > 0 && r.kind !== 'pack')) sfx('dupe_convert');
    if (res.length === 1) { openReveal(res[0]); return; }
    // PLAYTEST2 §3.3: every new runner first, one full reveal each; then the five cards
    const news = res.filter((r) => r.isNew && itemDef(r.item) && itemDef(r.item).kind === 'runner');
    const next = (i) => { if (i >= news.length) { showFive(res); return; } openReveal(news[i], { onDone: () => next(i + 1), skipAll: () => showFive(res) }); };
    next(0);
  }
  /** The five cards in a sheet: moving minis; a card opens its own reveal and comes back; Close or the hint line leave. */
  function showFive(res) {
    closeReveal(true); closeSummary();
    if (!loom.root) return;
    const box = X().appBox ? X().appBox() : { w: window.innerWidth, h: window.innerHeight };
    const wide = box.w - 24 >= 560, best = bestRarity(res);
    const done = () => { closeSummary(); refreshLoom(); };
    const p = sheet(loom.root, tx('weaveFive'), (body, panel) => {
      if (wide) panel.classList.add('g-wide');
      const grid = el('div', 'g-five' + (wide ? ' in-row' : ''));
      grid.setAttribute('data-reveal', 'five');
      res.forEach((r) => {
        const t = resultTag(r);
        const c = itemCard(r.item, { rarity: r.rarity, button: true, tag: t.tag, tagNew: t.isNew, kind: false, node: modelCanvas(84, 100, r.item, { mini: true, rarity: r.rarity }) });
        c.setAttribute('data-action', 'reveal-card');
        c.setAttribute('aria-label', (itemDef(r.item) || {}).name + ', ' + RAR(r.rarity).label);
        c.addEventListener('click', () => { sfx('ui_click'); openReveal(r, { onDone: () => startModels() }); });
        grid.appendChild(c);
      });
      body.appendChild(grid);
      const line = el('div', 'g-five-line', fmt(tx('fiveSummary'), { rarity: RAR(best).label, n: res.length }));
      line.setAttribute('data-best', best);
      body.appendChild(line);
      const hint = el('button', 'g-tapk', tx('tapToContinue'));
      hint.type = 'button';
      hint.addEventListener('click', done);
      body.appendChild(hint);
    }, 'summary');
    loom.summary = openSheetEl;
    const closeB = p.querySelector('[data-action=close]');
    if (closeB) closeB.addEventListener('click', done);
    loom.summary.addEventListener('click', (e) => { if (e.target === loom.summary) done(); });
    startModels();
  }

  /** Re-renders the header and buttons only (after a weave or an offering), keeping the stage. */
  function refreshLoom() {
    if (!loom.root || ANIM.playing) return;
    const head = (loom.screen && loom.screen.querySelector('.hub-head .g-cur')) || loom.root.querySelector('.g-head .g-cur');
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
    startAnim(res.length > 1 ? 'five' : 'single', res);
  }
  function loomSide() {
    const save = getSave() || {};
    const g = isObj(save.gacha) ? save.gacha : {};
    const side = el('div', 'g-side');
    // "Tap to continue" lies on these buttons: the second tap of a double tap must not buy the next weave
    side.addEventListener('click', (e) => { const q = loom.shut; if (q && nowMs() - q.t < 600 && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 60) { q.t = nowMs(); e.stopPropagation(); e.preventDefault(); } }, true);      // each one starts the wait again: hammering on buys nothing
    const row = el('div', 'g-btns');
    const free = !g.freeUsed;
    // ECONOMY §2: "Weave" (FREE or 50 threads) and "Weave ×5" (200 threads); .off when fateOf is below the need
    const gd = GD(), n5 = FIVE();
    const b1 = btn([tx('weave'), el('span', 'g-sub', free ? tx('free') : fmt(tx('threadsN'), { n: num(gd.weaveCost, 50) }))], 'primary', () => doWeave(1), 'pull1');
    const b5 = btn([tx('weaveFive'), el('span', 'g-sub', fmt(tx('threadsN'), { n: num(gd.fiveCost, 200) }))], '', () => doWeave(n5), 'pull5');
    if (!canPull(save, 1)) setOff(b1);
    if (!canPull(save, n5)) setOff(b5);
    row.appendChild(b1); row.appendChild(b5);
    side.appendChild(row);
    const r2 = el('div', 'g-row');
    r2.appendChild(btn(tx('odds'), '', () => openOdds(), 'odds'));
    r2.appendChild(btn(tx('offerings'), '', () => openOfferings(), 'exchange'));
    side.appendChild(r2);
    // PLAYTEST1 §2.3: the Collection is a CHARACTER tab now; a small text link keeps one-tap access from a pull result
    const UT = D().UI_TEXT || {};
    const link = el('button', 'g-link', UT.collectionLink || (tx('collection') + ' \u203A'));
    link.type = 'button';
    link.setAttribute('data-action', 'collection');
    link.addEventListener('click', () => { sfx('ui_click'); const e = X(); if (e.show) e.show('collection', { from: 'loom', hub: 'character' }); });
    // the visible guarantee: "Legendary guaranteed in N weaves" (counts down from GACHA.pity.hard; resets on a Legendary)
    {
      const P = gd.pity || {}, left = Math.max(1, num(P.hard, 50) - int0(save && save.gacha && save.gacha.pityLeg));
      const pc = el('div', 'g-row g-pity');
      const pl = el('div', 'g-note g-pity-line', fmt(TEXT.pityCount || 'Legendary guaranteed in {n} {w}', { n: left, w: left === 1 ? 'weave' : 'weaves' }));
      pl.setAttribute('data-pity-left', String(left));
      pl.style.cssText = 'font-weight:700;text-align:center;width:100%';
      pc.appendChild(pl);
      side.appendChild(pc);
    }
    // one footer line: the free first weave, else where Fate Threads come from (the pity count is on the Odds sheet)
    const foot = el('div', 'g-row g-foot');
    foot.appendChild(el('div', 'g-note', free ? TEXT.freeRule : fmt(UT.loomFooter || 'Fate Threads drop on the road: {n} a weave', { n: num(gd.weaveCost, 50) }).replace(/\b50\b/, String(num(gd.weaveCost, 50)))));
    foot.appendChild(link);
    side.appendChild(foot);
    return side;
  }
  /** ECONOMY §2: "A weave takes 50 Fate Threads. Weave ×5 takes 200 and holds at least one Rare or better." (from data) */
  function oddsPricesText() {
    const gd = GD();
    return fmt(tx('oddsPrices'), { w: num(gd.weaveCost, 50), f: num(gd.fiveCost, 200) });
  }
  /** ECONOMY §2: where threads come from (GACHA.drops / GACHA.earn), numbers rounded to whole numbers. */
  function oddsSourcesText() {
    const gd = GD(), dr = gd.drops || {}, E = gd.earn || {};
    const inv = (c) => (num(c, 0) > 0 ? Math.round(1 / c) : 0);
    return fmt(tx('oddsSources'), { foes: inv(dr.enemyChance), elites: inv(dr.eliteChance), cap: Math.round(num(dr.perLegCap, 0)), dryKills: Math.round(num(dr.dryKills, 0)), boss: Math.round(num(dr.bossValue, 0)), firstFree: Math.round(num(E.firstFree, 0)), legMilestone: Math.round(num(E.legMilestone, 0)) });
  }
  function openOdds() {
    const save = getSave() || {};
    const g = isObj(save.gacha) ? save.gacha : {};
    sheet(loom.root || document.body, TEXT.oddsTitle, (p) => {
      const P = GD().pity;
      // ECONOMY §2: the prices and where threads come from, derived from data (never hard-coded)
      const pr = el('p', '', oddsPricesText()); pr.setAttribute('data-odds', 'prices'); p.appendChild(pr);
      const so = el('p', '', oddsSourcesText()); so.setAttribute('data-odds', 'sources'); p.appendChild(so);
      p.appendChild(el('p', '', fmt(TEXT.pityRule, { n: P.epic, m: P.hard, f: FIVE() })));
      p.appendChild(el('p', '', fmt(TEXT.pityFive, { f: FIVE() })));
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
  /** The cards of the Offerings sheet: GACHA.offers (ids, titles and lines from data; the numbers from the exchange rules). */
  function offerList() {
    const gd = GD();
    if (Array.isArray(gd.offers)) return gd.offers;
    const x = gd.exchange || {}, f = gd.favour || {};
    return [
      { id: 'fleece-thread', cur: 'fleece', n: int0(x.fleeceCost) || 25, rarities: null, title: (int0(x.fleeceThreads) || 50) + ' Fate Threads', line: '', text: '' },
      { id: 'fleece-epic', cur: 'fleece', n: x.epicPick, rarities: ['epic'], title: 'An Epic you don\u2019t own', line: '', text: '' },
      { id: 'fleece-legendary', cur: 'fleece', n: x.legendaryPick, rarities: ['legendary'], title: 'A Legendary you don\u2019t own', line: '', text: '' },
      { id: 'favour-rare', cur: 'favour', n: f.rareEpicPick, rarities: ['rare', 'epic'], title: 'A Rare or Epic you don\u2019t own', line: '', text: '' },
      { id: 'favour-legendary', cur: 'favour', n: f.legendaryPick, rarities: ['legendary'], title: 'A Legendary you don\u2019t own', line: '', text: '' },
    ];
  }
  /** PLAYTEST3 C8.2: one card a row: icon, title, what it takes, one line of text; below them one full-width button. */
  function openOfferings() {
    const root = loom.root || document.body;
    const gd = GD(), C = gd.currency;
    const render = () => sheet(root, tx('offeringsTitle'), (p, panel) => {
      panel.classList.add('g-offers'); if (layoutOf() === 'landscape') panel.classList.add('g-land-offers');
      const save = getSave() || {};
      const g = isObj(save.gacha) ? save.gacha : {};
      const have = { fleece: int0(g.fleece), favour: int0(g.favour) };
      const hold = el('div', 'g-hold');
      hold.appendChild(el('span', 'g-hold-k', tx('youHold')));
      const chips = el('div', 'g-cur');
      [['thread', fateOf(save), C.threads.name], ['fleece', have.fleece, C.fleece.name], ['favour', have.favour, C.favour.name]].forEach(([k, v, name]) => {
        const c = el('span', 'g-pill');
        c.setAttribute('data-cur', k); c.setAttribute('aria-label', name + ': ' + v); c.title = name;
        c.appendChild(currencyIcon(k, 24)); c.appendChild(el('span', 'v', String(v)));
        chips.appendChild(c);
      });
      hold.appendChild(chips);
      panel.appendChild(hold);
      const opts = el('div', 'g-opts');
      for (const o of offerList()) {
        const cur = C[o.cur], n = int0(o.n), mine = have[o.cur], CUR = String(cur.short || cur.name).toUpperCase();
        const left = o.rarities ? pickable(save, o.cur).filter((x) => o.rarities.indexOf(x.rarity) >= 0).length : 1;
        const can = left > 0 && mine >= n;
        const card = el('div', 'g-offer');
        card.setAttribute('data-offer', o.id);
        const top = el('div', 'g-offer-top');
        top.appendChild(currencyIcon(o.rarities ? cur.icon || o.cur : 'thread', 40));
        const lb = el('div', 'g-offer-lb');
        lb.appendChild(el('div', 'g-offer-title', o.title));
        lb.appendChild(el('div', 'g-offer-cost', o.line || (n + ' ' + cur.name)));
        if (o.text) lb.appendChild(el('div', 'g-offer-text', o.text));
        top.appendChild(lb);
        card.appendChild(top);
        const label = !left ? fmt(tx('offerAll'), {}) : can ? fmt(tx('offerSpend'), { n, CUR }) : mine > 0 ? fmt(tx('offerNeedMore'), { n: n - mine, CUR }) : fmt(tx('offerNeed'), { n, CUR });
        const b = btn(label, can ? 'primary g-offer-b' : 'g-offer-b', () => {
          if (!can) { sfx('ui_deny'); return; }
          if (!o.rarities) { mutate((s) => exchange(s, 'fleece'), true); refreshLoom(); render(); }
          else openPick(o.cur, o.rarities);
        }, 'offer-' + o.id);
        if (!can) setOff(b);
        card.appendChild(b);
        opts.appendChild(card);
      }
      p.appendChild(opts);
    }, 'exchange');
    render();
  }
  function openPick(using, band) {
    const root = loom.root || document.body;
    const save = getSave() || {};
    const list = pickable(save, using).filter((x) => (Array.isArray(band) ? band.indexOf(x.rarity) >= 0 : band === 'legendary' ? x.rarity === 'legendary' : band === 'epic' ? x.rarity === 'epic' : x.rarity !== 'legendary'));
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
    loom.shut = null;
    if (ext) EXT = ext;
    injectCss();
    leaveLoom();
    clear(root);
    const land = layoutOf() === 'landscape';
    const wrap = el('div', 'g-root g-loom' + (land ? ' g-land' : ''));
    loom.root = wrap;
    loom.screen = root;
    const UT = D().UI_TEXT || {};
    header(wrap, GD().title || TEXT.loomTitle, { screen: root, hub: 'loom', active: 'loom', hubTitle: (UT.hubTitles && UT.hubTitles.loom) || UT.summon || 'Summon',
      info: () => { const e = X(); if (e.tutorial) e.tutorial('loom', null, { force: true }); } });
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
    // RIVALS (U2): one line for a world whose own rivals came with an update, shown once
    const news = GD().text.news || {}, saw = sv0 && isObj(sv0.gacha) && Array.isArray(sv0.gacha.newsSeen) ? sv0.gacha.newsSeen : [], fresh = sv0 ? Object.keys(news).filter((w) => saw.indexOf(w) < 0) : [];
    // never more than one box, the newest: two of them push WEAVE, ODDS and OFFERINGS off a small screen. All that were due count as seen
    const old = !!(sv0 && GD().text.poolNews && !(isObj(sv0.gacha) && sv0.gacha.seenPoolNews === true)), w1 = fresh[fresh.length - 1];
    if (w1 || old) {
      // PLAYTEST1 §2.3: one line ("New: Zeus, Poseidon + 9 more"); the details are on the Odds sheet
      const nw = el('div', 'g-note g-news', w1 ? news[w1] : newsLine());
      nw.setAttribute('data-news', w1 || 'pool');
      wrap.insertBefore(nw, body);
    }
    if (old) mutate((s2) => { gOf(s2).seenPoolNews = true; }, false);
    if (fresh.length) mutate((s2) => { const g2 = gOf(s2); setNews(g2, (Array.isArray(g2.newsSeen) ? g2.newsSeen : []).concat(fresh)); }, false);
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
    else { const e = X(); if (e.tutorialFirst) e.tutorialFirst('loom', 'loom'); }
  }
  /** "New: Zeus, Poseidon + 9 more": the Loom-only runners, legendary first (from data). */
  function newsLine() {
    const UT = D().UI_TEXT || {};
    const ids = RUNNER_IDS().filter((r) => isGachaOnlyRunner(r));
    if (!ids.length) return GD().text.poolNews;
    const rk = { legendary: 0, epic: 1, rare: 2 };
    ids.sort((a, b) => (rk[(runnerOf(a) || {}).rarity] == null ? 3 : rk[(runnerOf(a) || {}).rarity]) - (rk[(runnerOf(b) || {}).rarity] == null ? 3 : rk[(runnerOf(b) || {}).rarity]));
    const names = ids.slice(0, 2).map((r) => runnerName(r)).join(', ');
    const more = ids.length - Math.min(2, ids.length);
    return more > 0 ? fmt(UT.loomNews || 'New: {names} + {n} more', { names, n: more }) : 'New: ' + names;
  }
  function leaveLoom() {
    stopRaf();
    ANIM.playing = false;
    closeReveal(true); closeSummary();
    closeSheet();
    stopModels(true);
    if (loom.onResize) window.removeEventListener('resize', loom.onResize);
    loom.onResize = null;
    loom.root = null; loom.screen = null; loom.cv = null; loom.g = null; loom.bg = null; loom.stagebox = null; loom.summary = null;
    RAYS.clear();
  }

  /* ECONOMY §6 / §7.2: a runner's training (save.runnerUpgrades[rid].atk/spc/ult, data helpers when present). */
  const HT = () => D().HERO_TRAINING || null;
  function trainMax() { const h = HT(); return 3 * (h ? int0(h.maxLevel) || 10 : 10); }
  function trainSum(save, rid) {
    const e = save && isObj(save.runnerUpgrades) && isObj(save.runnerUpgrades[rid]) ? save.runnerUpgrades[rid] : {};
    let L;
    if (typeof D().trainLevels === 'function') L = D().trainLevels(e);
    else { const m = HT() ? int0(HT().maxLevel) || 10 : 10; L = { atk: clamp(int0(e.atk), 0, m), spc: clamp(int0(e.spc), 0, m), ult: clamp(int0(e.ult), 0, m) }; }
    return int0(L.atk) + int0(L.spc) + int0(L.ult);
  }
  function trainTotalText(save, rid) {
    const h = HT();
    return fmt((h && h.text && h.text.total) || TEXT.trainTotal, { n: trainSum(save, rid), max: trainMax() });
  }
  const trainLabel = () => { const h = HT(); return (h && h.text && (h.text.short || h.text.train)) || TEXT.train; };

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
      screen: root, hub: 'character', active: 'collection', hubTitle: ((D().UI_TEXT || {}).hubTitles || {}).character, currencies: false,
      onBack: () => { const e = X(); if (params && params.from === 'loom' && e.show) e.show('loom', { from: 'title' }); else if (e.hubBack) e.hubBack(); else if (e.back) e.back(); else if (e.show) e.show('title'); },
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
        if (own) {
          // ECONOMY §7.2: the runner's training sum (0..30) as a small "Trained n" badge
          const ts = trainSum(save, rid);
          const lv = el('span', 'g-lv', fmt(TEXT.lvBadge, { n: ts }));
          lv.setAttribute('data-train', String(ts));
          lv.setAttribute('aria-label', trainTotalText(save, rid));
          c.appendChild(lv);
        }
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
        const c = itemCard('w:' + vid, { size: 64, button: true, silhouette: !own, cls: own ? '' : 'lock', kindExtra: v.button === 'attack' ? TEXT.attack : TEXT.special, tag: own ? fmt(TEXT.refineTag, { n: relicLevel(save, vid) }) : '', badge: eq ? tx('equipped') : '', badgeCls: 'eq' });
        if (own) c.title = relicText(vid, refine(save, vid));
        c.addEventListener('click', () => { sfx(own ? 'ui_click' : 'ui_deny'); const e = X(); if (own && e.toast) e.toast(v.name + ': ' + relicText(vid, refine(save, vid))); });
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
    if (!(lo.idx >= 0 && lo.idx < ids.length) || lo.fresh !== false) {
      // ECONOMY §7.2: params.runner (back from the Training Grounds) re-selects that runner
      const want = lo.params && typeof lo.params.runner === 'string' && ids.indexOf(lo.params.runner) >= 0 ? lo.params.runner : null;
      lo.idx = Math.max(0, ids.indexOf(want || (runnerOwned(save, l.runner) ? l.runner : FIRST())));
    }
    lo.fresh = false;
    const land = layoutOf() === 'landscape';
    const wrap = el('div', 'g-root g-loadout' + (land ? ' g-land' : ''));
    header(wrap, TEXT.loadoutTitle, { screen: root, hub: 'character', active: 'loadout', hubTitle: ((D().UI_TEXT || {}).hubTitles || {}).character, currencies: false,
      onBack: () => { lo.fresh = true; const e = X(); if (e.hubBack) e.hubBack(); else if (e.back) e.back(); else if (e.show) e.show('title'); } });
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
      { const t = X().recipeLine && X().recipeLine(rid); if (t) line(((D().ROAD_MEMORY || {}).text || {}).formLine || 'BEST FORM', t); }
      card.appendChild(kit);
    } else card.appendChild(el('span', 'g-badge', TEXT.lockedShort));
    // ECONOMY §7.2: "Training n / 30" and a Train button that opens the Training Grounds on this runner
    const trow = el('div', 'g-train-row');
    const tl = el('div', 'g-train-line', trainTotalText(save, rid));
    tl.setAttribute('data-train', String(trainSum(save, rid)));
    trow.appendChild(tl);
    const trB = btn(trainLabel(), 'small g-train-b', () => {
      const e = X();
      if (e.show) e.show('train', { runner: rid, from: 'loadout' });
    }, 'train');
    trB.setAttribute('aria-label', trainLabel() + ' ' + runnerName(rid));
    trow.appendChild(trB);
    card.appendChild(trow);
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
    { const gt = X().guestTile && X().guestTile(); if (gt) { strip.appendChild(gt); strip.appendChild(el('span', 'g-div')); } }      // today's guest comes first and stays in view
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
      const centre = () => { strip.scrollLeft += (() => { const a = onB.getBoundingClientRect(), q = strip.getBoundingClientRect(); return a.left + a.width / 2 - q.left - q.width / 2; })(); };      // the row only: the page stays at its top
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(centre); else setTimeout(centre, 0);
    }
    box.appendChild(car);
    // slots
    const slots = el('div', 'g-slots');
    const lv = isObj(l.variants) && isObj(l.variants[rid]) ? l.variants[rid] : {};
    // the standard weapon's own picture where no relic is worn; an empty offering slot shows the offerings mark
    const plain = (weapon, s) => { const c = canvas(s, s, 2), q = c.getContext('2d'); if (q) { q.setTransform(c._r || 1, 0, 0, c._r || 1, 0, 0); try { if (weapon) ART().drawIcon(q, 'weapon', weapon, s); else { q.globalAlpha = 0.45; ART().drawIcon(q, 'ui', 'favour', s); } } catch (e) { /* the text alone */ } } return c; };
    const slot = (label, itemId, valueText, action, onTap, enabled, weapon) => {
      const b = el('button', 'g-slot');
      b.type = 'button';
      b.setAttribute('data-action', action);
      if (!enabled) b.disabled = true;
      if (itemId) b.appendChild(itemCanvas(itemId, 48));
      else b.appendChild(plain(weapon, 48));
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
      const val = vid ? gd.variants[vid].name + ' \u00b7 ' + fmt(TEXT.refineTag, { n: relicLevel(save, vid) }) : tx('standard') + ' \u00b7 ' + weaponName(r && r.buttons ? r.buttons[bt] : '');
      slot(bt === 'attack' ? TEXT.attackSlot : TEXT.specialSlot, vid ? 'w:' + vid : null, val, 'slot-' + bt, () => {
        sheet(root, bt === 'attack' ? TEXT.attackSlot : TEXT.specialSlot, (p) => {
          const grid = el('div', 'g-opts');
          const choice = (label, id) => {
            const o = el('div', 'g-opt'), lb = el('div', 'lb', label);
            o.appendChild(id ? itemCanvas('w:' + id, 40) : plain(r && r.buttons ? r.buttons[bt] : null, 40));
            lb.appendChild(el('small', '', id ? relicText(id, refine(save, id)) : TEXT.relicStandard));
            o.appendChild(lb);
            o.appendChild(btn(vid === id ? tx('equipped') : TEXT.use, vid === id ? 'small primary' : 'small', () => {
              setLoadout((L) => { const cur = isObj(L.variants[rid]) ? L.variants[rid] : { attack: null, special: null }; cur[bt] = id; L.variants[rid] = cur; });
              closeSheet(); buildLoadout(root, lo.params);
            }, 'use-' + (id || 'standard')));
            grid.appendChild(o);
          };
          choice(tx('standard') + ' \u00b7 ' + weaponName(r && r.buttons ? r.buttons[bt] : ''), null);
          mine.forEach((v) => choice(gd.variants[v].name + ' \u00b7 ' + fmt(TEXT.refineTag, { n: relicLevel(save, v) }), v));
          p.appendChild(grid);
        }, 'slot');
      }, own, r && r.buttons ? r.buttons[bt] : null);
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
    if (!own) setOff(goB);
    // PLAYTEST1 §2.3: Back is the hub header's circle; without it (old ui.js) the row keeps its own Back
    if (typeof X().hubHeader !== 'function') gor.appendChild(btn(tx('back'), '', () => { lo.fresh = true; const e = X(); if (e.back) e.back(); else if (e.show) e.show('title'); }, 'back'));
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
    odds, roll, pull, canPull, weaveCost, exchange, pick, pickable, useCharm,
    fateOf, resolveEcon, econKind, econBackupKey, oddsPricesText, oddsSourcesText, paceTable,
    earnFromRun, backup, restoreFromBackup, firstHourTable, exactLegendaryChance, exactFirstHour,
    owned, stars, refine, relicText, itemLine, charges, runConfig, pickerNeeded, titleDot,
    normalize, merge, floor,
    rarityProbs, makeRng, grant, strings, TEXT,
    anim: () => ({ playing: ANIM.playing, kind: ANIM.playing ? ANIM.kind : null, ms: Math.round(ANIM.ms), skipped: ANIM.skipped }),
    skip: skipAnim,
    /** Tests: what the reveal is doing. */
    reveal: () => ({ open: !!loom.reveal, five: !!loom.summary, item: loom.rv ? loom.rv.r.item : null, done: !!(loom.rv && loom.rv.done), ms: loom.rv ? Math.round(nowMs() - loom.rv.t0) : 0, raf: !!loom.modelRaf, models: loom.models.length, px: loom.models.reduce((a, m) => a + m.cv.width * m.cv.height, 0) }),
    showResults: (res) => { if (loom.root) { loom.results = res; showReveal(res); } },
    openSheet: (id, a, b) => { if (id === 'odds') openOdds(); else if (id === 'offerings') openOfferings(); else if (id === 'pick') openPick(a || 'fleece', b || 'legendary'); },
    closeSheets: () => { closeReveal(); closeSummary(); closeSheet(); },
    screens: {
      loom: { build: buildLoom, leave: leaveLoom },
      collection: { build: buildCollection, leave: leaveCollection },
      loadout: { build: buildLoadout, leave: leaveLoadout },
    },
  };
})();
