/* Road to Olympus: G.ROAD. What the road remembers between two runs:
 *   DEEDS   three open goals, paid once each, twelve to a wreath
 *   FORMS   the Apotheoses this player has reached
 *   HOLDS   the rivals who beat the runner: each holds that stage of that world with the health he or she had left
 *   TODAY   the hero the road lends on a date, and the gift of that date
 * Pure: no DOM, no timers, no R.rng(). ui.js calls every entry point through a guard, so without this file the game is the one before it.
 *
 * What is kept, and where:
 *   save.deeds = { v, prog: { <deedId>: n } }                            progress only, never proof of payment
 *   save.holds = { at, w: { <worldId>: { <stage>: { id, hp } } } }        no money hangs on it; the newer `at` wins a merge
 *   save.gacha.copies._unknown['x:deed:<id>' | 'x:wreath:<n>' | 'x:form:<evolutionId>' | 'x:day:<yyyymmdd>'] = n   the LEDGER
 * The ledger says how many times a reward is in the purse. It sits in that map because the map is added up on a merge (remote + local - base)
 * exactly like bank and gacha.fate, in this build AND in every build already on phones, and because it travels in the Loom backup with
 * gacha.fate. So whatever merged two copies, n says how often the purse was paid; settle() takes n - 1 payments back out.
 */
window.G = window.G || {};
(() => {
  'use strict';
  const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const int0 = (v) => (typeof v === 'number' && isFinite(v) && v > 0 ? Math.min(1e9, Math.floor(v)) : 0);
  const D = () => G.DATA || {};
  const T = () => D().ROAD_MEMORY || {};
  const DT = () => T().deeds || { lanes: 0, list: [], endless: [] };
  const DEED = 'x:deed:', WREATH = 'x:wreath:', FORM = 'x:form:', DAY = 'x:day:';
  const MINE = [DEED, WREATH, FORM, DAY];
  /** Every part has its own switch in data.js (ROAD_MEMORY.on): deeds, forms, holds, guest, gift. */
  const on = (k) => !!D().ROAD_MEMORY && (!isObj(T().on) || T().on[k] !== false);

  /* ================================================================== the ledger */
  const book = (sv) => (sv && isObj(sv.gacha) && isObj(sv.gacha.copies) && isObj(sv.gacha.copies._unknown) ? sv.gacha.copies._unknown : null);
  const paid = (sv, key) => { const u = book(sv); return !!u && int0(u[key]) > 0; };
  /** The reward of a ledger key: a pure function of the key and the tables, never of the save. null = a key this build does not know. */
  function rewardOf(key) {
    let r = null;
    if (key.indexOf(DEED) === 0) r = defOf(key.slice(DEED.length));
    else if (key.indexOf(WREATH) === 0) r = T().wreath;
    else if (key.indexOf(FORM) === 0) r = T().form;
    else if (key.indexOf(DAY) === 0) r = T().gift;
    return r ? { coins: int0(r.coins), threads: int0(r.threads) } : null;
  }
  /** The only door that pays: marks the ledger and fills the purse in one go. Returns the reward, or null when it was paid before. */
  function payOnce(sv, key) {
    const rw = rewardOf(key);
    if (!rw || paid(sv, key)) return null;
    if (rw.threads > 0 && G.GACHA && typeof G.GACHA.resolveEcon === 'function') G.GACHA.resolveEcon(sv);   // the balance's units first (ECONOMY 4)
    if (!isObj(sv.gacha)) sv.gacha = {};
    if (!isObj(sv.gacha.copies)) sv.gacha.copies = {};
    if (!isObj(sv.gacha.copies._unknown)) sv.gacha.copies._unknown = {};
    sv.gacha.copies._unknown[key] = 1;
    sv.bank = int0(sv.bank) + rw.coins;
    sv.gacha.fate = int0(sv.gacha.fate) + rw.threads;
    sv.gacha.rev = int0(sv.gacha.rev) + 1;      // the Loom backup compares rev: every change of gacha counts
    return rw;
  }
  /** After a merge the same reward can be in the purse twice: take the extra payments back. Idempotent. Returns how many. */
  function settle(sv) {
    const u = book(sv);
    let n = 0;
    if (u) for (const k in u) {
      if (!MINE.some((m) => k.indexOf(m) === 0)) continue;
      const c = int0(u[k]), rw = c > 1 ? rewardOf(k) : null;
      if (!rw) continue;                        // paid once, or a later build's key: that build settles it
      const extra = Math.min(4, c - 1);         // more than five devices at once is a damaged number
      sv.bank = Math.max(0, int0(sv.bank) - extra * rw.coins);
      sv.gacha.fate = Math.max(0, int0(sv.gacha.fate) - extra * rw.threads);
      u[k] = 1; n += extra;
    }
    return n;
  }
  const countOf = (sv, pre) => { const u = book(sv); let n = 0; if (u) for (const k in u) if (k.indexOf(pre) === 0 && int0(u[k]) > 0) n++; return n; };

  /* ================================================================== deeds */
  /**
   * The definition of a deed: a row of the table, or 'e:<k>' (k = 1, 2, ..) from the endless rows. Always a pure function of the id, so
   * every copy of the save agrees on what it asks and what it gives. Never change n, key, scope or the reward of an id that shipped: add a new id.
   */
  function defOf(id) {
    const t = DT(), d = (t.list || []).find((x) => x.id === id);
    if (d) return d;
    const m = /^e:([1-9]\d{0,4})$/.exec(String(id)), E = t.endless || [];
    if (!m || !E.length) return null;
    const k = +m[1] - 1, e = E[k % E.length], lap = Math.min(num(e.laps, 12), Math.floor(k / E.length));
    return { id, key: e.key, scope: e.scope, n: Math.round(e.n + num(e.add, 0) * lap), coins: int0(e.coins), threads: int0(e.threads), text: e.text, short: e.short, endless: true };
  }
  const done = (sv, id) => paid(sv, DEED + id);
  /** The open deed of each lane: its first unpaid row, then the endless rows (row i belongs to lane i % lanes). Never stored. */
  function active(sv) {
    const t = DT(), L = int0(t.lanes), out = [];
    if (!on('deeds')) return out;
    for (let i = 0; i < L; i++) {
      const d = (t.list || []).find((x) => int0(x.lane) === i && !done(sv, x.id));
      if (d) { out.push(d.id); continue; }
      for (let k = i + 1; k < 100000; k += L) { const e = defOf('e:' + k); if (!e) break; if (!done(sv, e.id)) { out.push(e.id); break; } }
    }
    return out;
  }
  const deedCount = (sv) => countOf(sv, DEED);
  let keysFor = null, keyList = [];
  /** Every counter a deed reads, from the tables: a new row never needs a second list. */
  function keys() {
    const t = DT();
    if (t !== keysFor) { keysFor = t; const o = {}; (t.list || []).concat(t.endless || []).forEach((d) => { o[d.key] = 1; }); keyList = Object.keys(o); }
    return keyList;
  }
  function normTally(t) { const o = {}; if (isObj(t)) keys().forEach((k) => { const v = int0(t[k]); if (v > 0) o[k] = v; }); return o; }
  /** Everything a deed can count, from the run record that bankRun gets (r.tally is core's own count of the small things). Drachmae are what
   *  the run earned: the purse with what Hermes took out of it, and at its end the distance bonus (r.distPay). */
  function tallyOf(r) {
    return normTally(Object.assign({}, isObj(r.tally) ? r.tally : {}, { kills: r.kills, metres: r.distance, stage: num(r.stage, r.legs), bosses: Array.isArray(r.beaten) ? r.beaten.length : 0, coins: num(r.coins, 0) + num(r.distPay, 0) + num(r.tally && r.tally.spent, 0), threads: r.fate }));
  }
  function normProg(p) {
    const o = {};
    if (isObj(p)) for (const id in p) { const d = defOf(id), v = int0(p[id]); if (v > 0) o[id] = d ? Math.min(d.n, v) : v; }
    return o;
  }
  const progOf = (sv) => (isObj(sv.deeds) && isObj(sv.deeds.prog) ? sv.deeds.prog : {});
  /** What the run r would do to its deeds right now, without writing anything (HUD ticks, the pause list, the title, the results). */
  function peek(sv, r, prevTally) {
    const t = tallyOf(r), p = normTally(prevTally), prog = progOf(sv);
    return (Array.isArray(r.deeds) ? r.deeds : active(sv)).filter((id) => defOf(id) && !done(sv, id)).map((id) => {
      const d = defOf(id), from = Math.min(d.n, int0(prog[id]));
      const to = Math.min(d.n, d.scope === 'total' ? from + Math.max(0, int0(t[d.key]) - int0(p[d.key])) : Math.max(from, int0(t[d.key])));
      return { id, from, to, now: d.scope === 'total' ? to : Math.min(d.n, int0(t[d.key])), n: d.n, full: to >= d.n, paid: null };      // now: what stands during this run ("in one run" begins at 0)
    });
  }
  function bankDeeds(sv, r, prevTally, out) {
    const t = tallyOf(r), p = normTally(prevTally);
    out.rows = peek(sv, r, prevTally);
    if (!isObj(sv.deeds)) sv.deeds = { v: 1, prog: {} };
    if (!isObj(sv.deeds.prog)) sv.deeds.prog = {};
    const prog = sv.deeds.prog, was = out.rows.map((w) => w.id), hs = num(DT().headStart, 0);
    out.rows.forEach((w) => {
      if (w.to > 0) prog[w.id] = w.to;
      if (w.full) w.paid = payOnce(sv, DEED + w.id);
      if (done(sv, w.id)) delete prog[w.id];
    });
    // the deed that opens now has already begun: a total takes over what this run did, up to headStart of its number
    out.fresh = active(sv).filter((id) => was.indexOf(id) < 0).map((id) => {
      const d = defOf(id), got = d.scope === 'total' ? Math.max(0, int0(t[d.key]) - int0(p[d.key])) : 0;
      const at = Math.max(int0(prog[id]), Math.min(Math.floor(d.n * hs), got));
      if (at > 0) prog[id] = at;
      return id;
    });
    keys().forEach((k) => { const v = Math.max(int0(t[k]), int0(p[k])); if (v > 0) out.tally[k] = v; });
    const W = T().wreath;
    if (W) for (let k = 1; k <= Math.floor(deedCount(sv) / Math.max(1, int0(W.leaves))); k++) { const rw = payOnce(sv, WREATH + k); if (rw) out.wreath = { k, paid: rw }; }
  }

  /* ================================================================== forms: an Apotheosis reached for the first time */
  const formFound = (sv, evo) => paid(sv, FORM + evo);
  const forms = (sv) => countOf(sv, FORM);
  const bankForms = (sv, r) => (on('forms') && Array.isArray(r.forms) ? r.forms : []).filter((id) => isObj(D().EVOLUTIONS) && !!D().EVOLUTIONS[id] && !!payOnce(sv, FORM + id));

  /* ================================================================== holds: old wounds */
  const stagesOf = (w) => { const W = typeof D().worldOf === 'function' ? D().worldOf(w) : null; return { n: num(W && W.stages, 5), last: (W && W.final) || null }; };
  /** The least health a holder is ever left with: a rival's, or that of the world's last boss (the further up the road, the better he mends). */
  function floorOf(w, last) {
    const h = T().hold || {}, L = h.last || [], i = (D().WORLDS || []).findIndex((x) => x.id === w);
    return last ? num(L[Math.min(L.length - 1, Math.max(0, i))], 0.25) : num(h.floor, 0.4);
  }
  const cleared = (sv, w) => num(sv && isObj(sv.worlds) && isObj(sv.worlds[w]) && sv.worlds[w].cleared, 0) > 0;
  function normHolds(h) {
    const o = { at: Math.max(0, num(h && h.at, 0)), w: {} }, pool = (D().BOSS_BAG && D().BOSS_BAG.pool) || [];
    if (isObj(h) && isObj(h.w)) for (const w in h.w) if (isObj(h.w[w])) {
      const W = stagesOf(w);
      for (const s in h.w[w]) {
        const x = h.w[w][s], last = +s === W.n;
        if (!/^[1-9]$/.test(s) || !isObj(x) || (last ? x.id !== W.last : pool.indexOf(x.id) < 0)) continue;
        (o.w[w] || (o.w[w] = {}))[s] = { id: x.id, hp: Math.min(1, Math.max(floorOf(w, last), num(x.hp, 1))) };
      }
    }
    return o;
  }
  /** { <stage>: {id, hp} } of one world: what a run there starts with. The last boss only until that world's first clear. */
  function holdsIn(sv, worldId) {
    if (!on('holds')) return {};
    const H = Object.assign({}, (sv && isObj(sv.holds) && isObj(sv.holds.w) && sv.holds.w[worldId]) || {});
    if (cleared(sv, worldId)) delete H[stagesOf(worldId).n];
    return H;
  }
  /** The first rival who waits on the next run in this world (never the hero who starts it), else the world's wounded last boss, else null. */
  function waits(sv, worldId, hero) {
    const H = holdsIn(sv, worldId), W = stagesOf(worldId), s = Object.keys(H).map(Number).sort((a, b) => a - b).find((k) => k < W.n && H[k].id !== hero);
    if (s) return { stage: s, id: H[s].id, hp: H[s].hp, last: false };
    const z = H[W.n];
    return z && z.hp < 1 ? { stage: W.n, id: z.id, hp: z.hp, last: true } : null;
  }
  /** After a run: everyone beaten lets go; everyone who beat the runner holds that stage with the health he or she had left. */
  function bankHolds(sv, r, now) {
    const out = { freed: [], held: [], last: 0 };
    if (!on('holds') || !r.worldId) return out;
    const h = normHolds(sv.holds), W = h.w[r.worldId] || (h.w[r.worldId] = {}), Q = stagesOf(r.worldId), pc = (v) => Math.min(1, Math.ceil(100 * num(v, 1) - 1e-6) / 100);
    (Array.isArray(r.beaten) ? r.beaten : []).forEach((id) => { for (const s in W) if (W[s].id === id) { delete W[s]; out.freed.push({ id, stage: +s }); } });
    (Array.isArray(r.losses) ? r.losses : []).forEach((l) => {
      if (!isObj(l) || !(l.stage >= 1 && l.stage < Q.n)) return;
      for (const s in W) if (+s < Q.n) delete W[s];      // one held rival in a world, the newest: the order of the others stays by chance
      W[l.stage] = { id: l.id, hp: Math.max(floorOf(r.worldId, false), pc(l.hp)) }; out.held = [l.stage];
    });
    if (r.end === 'world_clear' || cleared(sv, r.worldId)) delete W[Q.n];
    else if (r.end === 'final_loss' && Q.last && typeof r.finalHpLeft === 'number') { W[Q.n] = { id: Q.last, hp: Math.max(floorOf(r.worldId, true), pc(r.finalHpLeft)) }; out.last = W[Q.n].hp; }
    h.at = Math.max(num(now, 0), h.at + 1);
    sv.holds = normHolds(h);
    return out;
  }

  /* ================================================================== today: the guest and the gift */
  const parts = (d) => [Math.floor(d / 10000), Math.floor(d / 100) % 100, d % 100];
  /** The phone's own calendar date as one number, 20261223. Never milliseconds / 86400000: that is a UTC day and slips with zones. */
  function dayKey(t) { const d = new Date(typeof t === 'number' ? t : Date.now()), y = d.getFullYear(); return y >= 1970 && y <= 9999 ? y * 10000 + (d.getMonth() + 1) * 100 + d.getDate() : 0; }
  function dayAdd(day, n) { const p = parts(day), d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + n)); return d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate(); }
  /** The hero the road lends on a date: a pure function of the date, so every phone and every copy of the save agrees. */
  function guestOf(day) {
    const L = (T().guest && T().guest.order) || [], p = parts(day);
    if (!on('guest') || !L.length || !day) return null;
    const k = Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5) % L.length;
    return L[(k + L.length) % L.length];
  }
  /** The dates a run of this date is paid for: its own, and up to `keep` dates missed since the first gift ever taken. */
  function gifts(sv, day) {
    const g = T().gift, u = book(sv), out = [];
    if (!on('gift') || !g || !day || day < int0(g.since)) return out;
    let first = 0;
    if (u) for (const k in u) if (k.indexOf(DAY) === 0 && int0(u[k]) > 0) { const d = +k.slice(DAY.length); if (d > 0 && (!first || d < first)) first = d; }
    if (!paid(sv, DAY + day)) out.push(day);
    if (first && first < day) for (let i = 1; i <= int0(g.keep); i++) { const d = dayAdd(day, -i); if (d > first && !paid(sv, DAY + d)) out.push(d); }
    return out;
  }
  const giftThreads = (sv, day) => gifts(sv, day).length * int0(T().gift && T().gift.threads);

  /* ================================================================== the save */
  /** ui normalize(out, src) calls this last, after G.GACHA.normalize. Unknown inner fields are kept. */
  function normalize(out, src) {
    const s = isObj(src && src.deeds) ? src.deeds : {};
    out.deeds = Object.assign({}, s, { v: 1, prog: normProg(s.prog) });
    out.holds = normHolds(src && src.holds);
    settle(out);
    for (const id in out.deeds.prog) if (done(out, id)) delete out.deeds.prog[id];
    return out;
  }
  /** ui merge3 calls this last, after G.GACHA.merge (the ledger is already added up in O.gacha). B, L, R are normalized. */
  function merge(O, B, L, R) {
    const b = normProg(B.deeds && B.deeds.prog), l = normProg(L.deeds && L.deeds.prog), r = normProg(R.deeds && R.deeds.prog), p = {};
    // one run banked on both sides since the base (cut short there, finished here): both counted it, so the smaller count goes back (of a run the base knows, what each side added)
    const twice = {};
    L.recentRuns.forEach((x) => {
      const same = (e) => e.id === x.id, y = x.id ? R.recentRuns.find(same) : null, z = y && B.recentRuns.find(same), had = (z && z.tally) || {};
      if (y && isObj(x.tally) && isObj(y.tally)) for (const k in x.tally) twice[k] = int0(twice[k]) + Math.max(0, Math.min(int0(x.tally[k]), int0(y.tally[k])) - int0(had[k]));
    });
    Object.keys(Object.assign({}, l, r)).forEach((id) => {
      if (done(O, id)) return;
      const d = defOf(id);
      const gl = int0(l[id]) - int0(b[id]), gr = int0(r[id]) - int0(b[id]);
      const v = d && d.scope === 'total' ? Math.max(0, int0(b[id]) + gl + gr - Math.max(0, Math.min(int0(twice[d.key]), gl, gr))) : Math.max(int0(r[id]), int0(l[id]));   // "in one run", and ids of a later build: the best of the two
      if (v > 0) p[id] = d ? Math.min(d.n, v) : v;
    });
    O.deeds = Object.assign({}, isObj(O.deeds) ? O.deeds : {}, { v: 1, prog: p });
    O.holds = normHolds(num(L.holds && L.holds.at, 0) >= num(R.holds && R.holds.at, 0) ? L.holds : R.holds);
    settle(O);
    return O;
  }
  /** ui floorBase calls this: with no known base, each total of the base = the smaller of the two. */
  function floor(b, r) {
    const bp = normProg(b.deeds && b.deeds.prog), rp = normProg(r.deeds && r.deeds.prog);
    for (const id in bp) { const v = Math.min(bp[id], int0(rp[id])); if (v > 0) bp[id] = v; else delete bp[id]; }
    b.deeds = Object.assign({}, isObj(b.deeds) ? b.deeds : {}, { v: 1, prog: bp });
    return b;
  }

  /* ================================================================== a run */
  /** Called when a run starts: what it plays for. Both travel with the run (result, pendingRun). */
  const onStart = (sv, t) => ({ deeds: active(sv), day: dayKey(t) });
  /**
   * Called by bankRun only, once, after coins and threads. prevTally: what an earlier banking of the same run id already counted.
   * The caller commits; nothing here writes storage. Returns what the results show.
   */
  function onBank(sv, r, prevTally, now) {
    const out = { rows: [], fresh: [], forms: [], wreath: null, gift: 0, gifts: 0, holds: null, tally: {}, coins: 0, threads: 0 };
    if (on('deeds')) bankDeeds(sv, r, prevTally, out);
    out.forms = bankForms(sv, r);
    const day = Math.max(int0(r.day), dayKey(now));      // a run left overnight earns what the title offers on the day it ends
    if (num(r.distance, 0) >= int0(T().gift && T().gift.minDistance)) gifts(sv, day).forEach((d) => { const rw = payOnce(sv, DAY + d); if (rw) { out.gift += rw.threads; out.gifts++; } });
    out.holds = bankHolds(sv, r, now);
    // what all of this put into the purse, for the title's note and the results
    const got = out.rows.map((w) => w.paid).concat(out.wreath ? [out.wreath.paid] : [], out.forms.map(() => rewardOf(FORM))).filter(Boolean);
    out.coins = got.reduce((q, w) => q + w.coins, 0); out.threads = got.reduce((q, w) => q + w.threads, 0) + out.gift;
    return out;
  }

  G.ROAD = { on, normalize, merge, floor, settle, payOnce, paid, rewardOf, defOf, active, done, deedCount, normTally, tallyOf, peek, formFound, forms, normHolds, holdsIn, waits, dayKey, dayAdd, guestOf, gifts, giftThreads,
    onStart, onBank, KEYS: { DEED, WREATH, FORM, DAY } };
})();
