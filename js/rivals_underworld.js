/* ROAD TO OLYMPUS: the rivals of the Underworld: Medusa, Achilles, Sisyphus, Charon, Persephone. Data only (RIVALS.md D2, CONTRACT.md for the shapes). Loads before data.js, which merges every pack that is ready.
 * ready: false = the game plays as if this file were not there. */
(function (G) {
  'use strict';
  const P = { world: 'underworld', ready: true, newHeroes: ['sisyphus', 'charon', 'persephone'] };

  P.traits = {
    never_gives_up: { id: 'never_gives_up', runner: 'sisyphus', name: 'Never Gives Up', desc: 'Hits take 2 less health. 2 health back every 5 seconds.', fx: { armorAdd: 2, regenAdd: 0.4 } },
    the_fare_trait: { id: 'the_fare_trait', runner: 'charon', name: 'Pay the Ferryman', desc: '15% more drachmae. 1 more card in 100 is rare or better.', fx: { coinMult: 1.15, luckAdd: 5 } },
    half_the_year: { id: 'half_the_year', runner: 'persephone', name: 'Half the Year', desc: '3 health back every 5 seconds. You hit 4% harder.', fx: { regenAdd: 0.6, damageBonus: 0.04 } },
  };
  P.abilities = {
    the_whole_hill: { id: 'the_whole_hill', runner: 'sisyphus', name: 'The Whole Hill', charge: 18, desc: '9 boulders bounce down the road. They hurt enemies and throw them aside.',
      count: 9, damage: 45, radius: 46, duration: 2.4, auto: { regularsOnScreen: 10, hpBelow: 0.35, bossOnScreen: true }, autoText: '10+ regulars on screen, or HP below 35%' },
    last_crossing: { id: 'last_crossing', runner: 'charon', name: 'Last Crossing', charge: 20, desc: 'His ferry crosses the whole road and hits every enemy you can see, on the road and in the sky.',
      damage: 220, duration: 1.6, auto: { regularsOnScreen: 12, hpBelow: 0.35, bossOnScreen: true }, autoText: '12+ regulars on screen, or HP below 35%' },
    spring_and_winter: { id: 'spring_and_winter', runner: 'persephone', name: 'Spring and Winter', charge: 22, desc: 'You get 15% of your health back. Then frost hits all enemies and slows them by half for 3 seconds.',
      healFrac: 0.15, damage: 200, slow: 0.5, slowSec: 3, duration: 3, auto: { regularsOnScreen: 12, hpBelow: 0.5 }, autoText: '12+ regulars on screen, or HP below 50%' },
  };
  P.heroes = [
    { id: 'sisyphus', rarity: 'rare', name: 'Sisyphus', epithet: 'the Stone-Pusher', fullName: 'Sisyphus, the Stone-Pusher',
      myth: 'A king who tricked Death. Now he rolls a stone up a hill for ever.',
      role: 'stones that come back, very tough', weakness: 'slow on his feet',
      stats: { hp: 160, speed: 200, might: 1.05, haste: 0.90, armour: 3, magnet: 75, crit: 0.05, luck: 0 },
      slots: { A: 'loyal_stone', B: 'the_boulder', C: 'hoplon_bash', D: 'olympic_discus' }, ability: 'the_whole_hill', trait: 'never_gives_up',
      lines: { opening: 'Mind the stone. It comes back.', betrayed: 'I was nearly at the top.', death: 'Nearly. Always nearly.' },
      headKey: 'bent_crown', silhouetteKey: 'bald head, bent crown, very wide shoulders',
      palette: { banner: '#C98A3A', skin: '#D79A6B', hair: '#8D8A86', cloth: '#C98A3A', belt: '#6E6A72', stone: '#E6DEC6', eye: '#4A3420' },
      motif: { notes: ['D4', 'E4', 'F#4', 'D4'], midi: [62, 64, 66, 62], fast: false },
      constellation: [[0.30, 0.10], [0.46, 0.22], [0.34, 0.44], [0.52, 0.52], [0.72, 0.40], [0.90, 0.56], [0.76, 0.76], [0.20, 0.94]] },
    { id: 'charon', rarity: 'epic', name: 'Charon', epithet: 'the Ferryman', fullName: 'Charon, the Ferryman',
      myth: 'He rows the dead over the river, for one coin each.',
      role: 'long pole, dark water, more drachmae', weakness: 'narrow blows',
      stats: { hp: 140, speed: 205, might: 1.0, haste: 0.95, armour: 2, magnet: 125, crit: 0.05, luck: 5 },
      slots: { A: 'ferry_pole', B: 'styx_swell', C: 'borrowed_gift', D: 'lament' }, ability: 'last_crossing', trait: 'the_fare_trait',
      lines: { opening: 'One coin. No credit.', betrayed: 'You did not pay.', death: 'Closed until further notice.' },
      headKey: 'ferry_cap', silhouetteKey: 'felt cap, bent back, long pole',
      palette: { banner: '#1F3A40', skin: '#B98F70', hair: '#B9BDB4', cloth: '#1F3A40', belt: '#5A4632', lantern: '#FF8A2E', eye: '#FF8A2E' },
      motif: { notes: ['A3', 'C4', 'B3', 'E4'], midi: [57, 60, 59, 64], fast: false },
      constellation: [[0.62, 0.06], [0.50, 0.20], [0.40, 0.42], [0.56, 0.58], [0.80, 0.62], [0.66, 0.84], [0.30, 0.84], [0.14, 0.60]] },
    { id: 'persephone', rarity: 'epic', name: 'Persephone', epithet: 'Queen Below', fullName: 'Persephone, Queen Below',
      myth: 'Half the year she is spring. Half the year she rules the dead.',
      role: 'flowers and thorns, slowing, healing', weakness: 'weak single blows',
      stats: { hp: 130, speed: 215, might: 1.05, haste: 1.0, armour: 1, magnet: 95, crit: 0.06, luck: 5 },
      slots: { A: 'bloom_bolts', B: 'thorn_bed', C: 'dionysus_vine', D: 'moly_bloom' }, ability: 'spring_and_winter', trait: 'half_the_year',
      lines: { opening: 'Careful where you stand. Things grow.', betrayed: 'Winter it is, then.', death: 'Winter came early.' },
      headKey: 'barley_crown', silhouetteKey: 'crown of barley, cloak like a closed flower, staff with a blossom',
      palette: { banner: '#5E9A4A', skin: '#B97F55', hair: '#3A2618', cloth: '#5E9A4A', belt: '#D8432E', cream: '#F4EBD0', frost: '#C9DCEB', eye: '#5E3A1A' },
      motif: { notes: ['F#4', 'A4', 'B4', 'E4'], midi: [66, 69, 71, 64], fast: false },
      constellation: [[0.50, 0.04], [0.36, 0.16], [0.64, 0.16], [0.50, 0.36], [0.24, 0.62], [0.76, 0.62], [0.34, 0.94], [0.66, 0.94]] },
  ];
  P.headKeys = {
    bent_crown: { id: 'bent_crown', runner: 'sisyphus', desc: 'Sisyphus’ bent bronze crown on a bald head' },
    ferry_cap: { id: 'ferry_cap', runner: 'charon', desc: 'Charon’s round felt cap over grey hair' },
    barley_crown: { id: 'barley_crown', runner: 'persephone', desc: 'Persephone’s crown of barley and poppies, half of it bare' },
  };
  P.buttons = {
    sisyphus: { attack: 'loyal_stone', special: 'the_boulder' },
    charon: { attack: 'ferry_pole', special: 'styx_swell' },
    persephone: { attack: 'bloom_bolts', special: 'thorn_bed' },
  };
  P.combos = (K) => ({
    sisyphus: { style: 'ranged', reach: 130, steps: [K.cFire(1, 6, 0.36), K.cFire(2, 6, 0.36), K.cFinal(1.4, 22, 0.55, { extra: { shockR: 85, shockDmg: 0.4 } })] },   // stone, stone, both fists on the road
    charon: { style: 'mid', reach: 190, steps: [K.cStrike(1, 0.9, 7, 0.32), K.cStrike(2, 0.9, 7, 0.32), K.cFinal(1.4, 20, 0.55, { reach: 200, extra: { knockBoss: 20 } })] },
    persephone: { style: 'ranged', reach: 150, steps: [K.cFire(1, 5, 0.32), K.cFire(2, 5, 0.32), K.cFinal(1.4, 18, 0.55, { extra: { slow: { mult: 0.3, sec: 1 } } })] },
  });
  P.tune = { sisyphus: { dmgMult: 0.5, poiseMult: 1 }, charon: { dmgMult: 0.8, poiseMult: 1 }, persephone: { dmgMult: 0.7, poiseMult: 1 } };   // measured (test/rivals_kit.js --bosses 2): boss times 98%, 102%, 96% of the other heroes of their rarity

  P.layers = { loyal_stone: 'aim', ferry_pole: 'aim', bloom_bolts: 'aim', the_boulder: 'ground', styx_swell: 'ground', thorn_bed: 'ground' };
  P.weapons = (K) => [
    K.godWeapon({ id: 'loyal_stone', name: 'Loyal Stone', owner: 'sisyphus', slot: 'A', archetype: 'boomerang', targeting: 'nearest', projectile: 'loyal_stone',
      desc: 'A fist-sized stone flies 300 u at the nearest enemy and comes back: 20 out, 10 back.',
      notes: 'backMult = share of the damage on the way back; spread = degrees between stones.',
      base: { damage: 20, cooldown: 1.1, speed: 720, pierce: K.PIERCE_ALL, area: 11, radius: 11, count: 1, spread: 12, range: 300, tick: 0.4, backMult: 0.5 },
      evolution: { id: 'hill_king', name: 'King of the Hill', blessing: 'ares_fury',
        desc: 'The stone grows 15% with every enemy it hits, up to twice its size, and hits as much harder.',
        stats: {}, params: { growPerHit: 0.15, growMax: 2 } } },
      { text: 'The stone hits just as hard on its way back', set: { backMult: 1 } }, { text: '+1 stone', set: { count: 2 } }),
    K.godWeapon({ id: 'the_boulder', name: 'The Boulder', owner: 'sisyphus', slot: 'B', archetype: 'sweep', targeting: 'lane_most', effect: 'the_boulder',
      desc: 'His boulder rolls up the busiest lane and comes back down it: 36 out, 18 back.',
      notes: 'width = band, u; backSpeed = u/s on the way back; backMult = share of the damage on the way back.',
      base: { damage: 36, cooldown: 6, speed: 520, pierce: K.PIERCE_ALL, radius: 40, count: 1, width: 80, knock: 90, backSpeed: 380, backMult: 0.5 } },
      { text: 'Boulder 30 u wider', set: { width: 110, radius: 55 } }, { text: 'Hits just as hard on its way back', set: { backMult: 1 } }),
    K.godWeapon({ id: 'ferry_pole', name: 'Ferry Pole', owner: 'charon', slot: 'A', archetype: 'cone', targeting: 'nearest',
      desc: 'A long poke with the pole: a 24° cone 190 u toward the nearest enemy.',
      notes: 'range/area = cone length; spread = cone angle, degrees; knock on hit.',
      base: { damage: 21, cooldown: 1.1, speed: 0, pierce: K.PIERCE_ALL, area: 190, count: 1, range: 190, spread: 24, knock: 30 },
      evolution: { id: 'golden_obol', name: 'The Golden Obol', blessing: 'hades_helm',
        desc: 'Every enemy it beats drops 1 more drachma, and every 4th poke hits twice as hard.',
        stats: {}, params: { killCoins: 1, heavyEvery: 4, heavyMult: 2 } } },
      { text: 'Pole reaches 50 u farther', set: { range: 240, area: 240 } }, { text: 'Poke 16° wider', set: { spread: 40 } }),
    K.godWeapon({ id: 'styx_swell', name: 'Styx Swell', owner: 'charon', slot: 'B', archetype: 'sweep', targeting: 'lanes', effect: 'styx_swell',
      desc: 'Dark water runs up all three lanes: 30 damage, slowed 20% for 1.5 s.',
      notes: 'width = each lane’s band, u; gap = s between lanes; slow/slowSec on hit.',
      base: { damage: 30, cooldown: 6, speed: 600, pierce: K.PIERCE_ALL, radius: 35, count: 3, width: 70, gap: 0.15, knock: 60, slow: 0.2, slowSec: 1.5 } },
      { text: 'Slows 40% instead of 20%', set: { slow: 0.4 } }, { text: 'Pushes back 120 u', set: { knock: 120 } }),
    K.godWeapon({ id: 'bloom_bolts', name: 'Bloom Bolts', owner: 'persephone', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'bloom_seed',
      desc: 'Two seeds at the nearest enemy; each opens into a flower where it hits.',
      notes: 'spread = degrees between seeds.',
      base: { damage: 10, cooldown: 0.75, speed: 820, pierce: 0, radius: 6, count: 2, spread: 10, range: 520 },
      evolution: { id: 'eternal_spring', name: 'Eternal Spring', blessing: 'demeter_harvest',
        desc: 'Every 10th seed that hits gives 1 health back.',
        stats: {}, params: { healEvery: 10, heal: 1 } } },
      { text: '+1 seed', set: { count: 3 } }, { text: 'Seeds go through 1 enemy', set: { pierce: 1 } }),
    K.godWeapon({ id: 'thorn_bed', name: 'Thorn Bed', owner: 'persephone', slot: 'B', archetype: 'zone', targeting: 'densest', effect: 'thorn_bed',
      desc: 'Flowers grow under the densest crowd (r 95) and turn to thorns: 9 dps for 3 s, slowed 25%.',
      notes: 'damage per tick; area = radius; slow while inside.',
      base: { damage: 4.5, tick: 0.5, cooldown: 6, speed: 0, pierce: K.PIERCE_ALL, area: 95, count: 1, duration: 3, slow: 0.25 } },
      { text: 'Bed 25 u wider', set: { area: 120 } }, { text: 'Thorns stay 1.5 s longer', set: { duration: 4.5 } }),
  ];
  P.plainWeapons = {
    loyal_stone: ['Throws a stone that comes back. It hits both ways.', 'Stone hits 25% harder.', 'The stone hits just as hard on its way back.', 'Stone is ready 15% sooner.', 'Throws 2 stones.'],
    the_boulder: ['Rolls a boulder up the fullest lane and back again.', 'Boulder hits 25% harder.', 'Boulder is 38% wider.', 'Boulder is ready 15% sooner.', 'Hits just as hard on its way back.'],
    ferry_pole: ['Pokes far ahead with a long pole.', 'Pole hits 25% harder.', 'Pole reaches 26% farther.', 'Pole is ready 15% sooner.', 'Poke is 67% wider.'],
    styx_swell: ['Dark water runs up all three lanes and slows enemies by 20%.', 'Water hits 25% harder.', 'Slows enemies by 40%, not 20%.', 'Water is ready 15% sooner.', 'Water pushes enemies back twice as far.'],
    bloom_bolts: ['Throws 2 seeds that burst into flowers.', 'Seeds hit 25% harder.', 'Throws 1 more seed.', 'Seeds are ready 15% sooner.', 'Seeds go through 1 enemy.'],
    thorn_bed: ['Thorns grow under a crowd for 3 seconds and slow it by 25%.', 'Thorns hit 25% harder.', 'Bed is 26% wider.', 'Thorns are ready 15% sooner.', 'Thorns stay 1.5 seconds longer.'],
  };
  P.plainEvolutions = {
    hill_king: 'Each hit makes the stone 15% bigger and harder, up to twice.',
    golden_obol: 'Beaten foes drop 1 more drachma. Each 4th poke hits double.',
    eternal_spring: 'Every 10th seed that hits gives you 1 health back.',
  };

  P.mounts = {
    amphisbaena: { id: 'amphisbaena', name: 'the Two-Headed Snake', boss: 'medusa', size: 230, voice: 'mount_amphisbaena', freed: 'flee', come: 'road',
      palette: { scales: '#3E8C4A', back: '#6A3E8C', belly: '#E9DDB4', eyes: '#F2E25A', tongue: '#D8432E' } },
    great_stone: { id: 'great_stone', name: 'the Stone', boss: 'sisyphus', size: 210, upright: true, voice: 'mount_great_stone', freed: 'flee', come: 'road',
      palette: { stone: '#E6DEC6', shade: '#B8AE92', crack: '#6E6656', moss: '#7E9A5A' } },
    styx_ferry: { id: 'styx_ferry', name: 'the Ferry', boss: 'charon', size: 240, voice: 'mount_styx_ferry', freed: 'crumble', come: 'rise',
      palette: { wood: '#5A4632', dark: '#33291F', water: '#2E6E78', foam: '#BFE3DE', lantern: '#FF8A2E' } },
  };
  P.mountMoving = ['two_heads', 'barrel_run', 'ferry_ram'];
  P.cloth = { medusa: '#6A3E8C', achilles: '#2C5DA8', sisyphus: '#C98A3A', charon: '#1F3A40', persephone: '#5E9A4A' };
  // how hard he hits (allowed: 0.75 to 1.25, as in World 1), set together with hpMult in the rows above (allowed: 0.85 to 1.15) with
  //   node test/polish_balance_sim.js --world=underworld --positions --assert
  // Charon and Sisyphus stand at the top (their hits are at the cap of the stage already and the autopilot reads their long warnings well), so they come faster instead (PUSH1, PUSH2 below, Charon a little more still).
  // Achilles and Persephone stand at the bottom: fair 0.75, a little less life, a calmer second half (Achilles the calmest). One run of the test is 40 fights a cell, so a rate still moves by about 0.1 from run to run
  P.fair = { sisyphus: 1.25, charon: 1.25, persephone: 0.75, medusa: 0.85, achilles: 0.75 };

  // the pace (from the second place on; RIVAL_PRESS in data.js is what every rival's second half has: tele 0.92, recover 0.6, gap 0.3, cooldowns 0.7).
  // Charon and Sisyphus come sooner after each blow, so that more of their blows meet you; Achilles and Persephone give a little more time in the second half
  const PUSH1 = { recover: 0.75, gap: 0.5 }, PUSH2 = { tele: 0.88, recover: 0.45, gap: 0.15 }, SOFT = { tele: 0.96, recover: 0.8, gap: 0.55 };
  P.bosses = ({ atk }) => {
    const S = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'stripe' }, tele), active: 0.2, clash: true, dodge: 'side' }, x));
    const A = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'arc', r0: 30 }, tele), active: 0.15, clash: true, dodge: 'side' }, x));
    const L = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'arc', r0: 30, spread: 200 }, tele), active: 0.12, recover: 1.0, low: true, dodge: 'jump' }, x));
    const R = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'circle', at: 'boss' }, tele), active: 0.12, recover: 1.1, armor: true, low: true, dodge: 'jump' }, x));
    const O = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele }, x));
    return [
      { runner: 'medusa', mountId: 'amphisbaena', hpMult: 1.00, size: 230, freed: 'flee', saddle: '#6A3E8C',
        freedText: 'She ties the cloth over her eyes. The Two-Headed Snake winds away up the road.',
        attacks: [
          S('viper_reach', 'Viper Reach', 'serpent_spit', 'rider', 3, { sec: 0.70, len: 300, width: 56 }, { hits: 2, damage: 11, followTele: 0.6, active: 0.15, recover: 0.9, knock: 0, lastKnock: 60 }),
          L('robe_coil', 'Robe Coil', 'stone_gaze', 'rider', 5, { sec: 0.80, r: 210, spread: 190 }, { damage: 14, knock: 100 }),
          O('stone_look', 'Stone Look', 'stone_gaze', 'rider', 8, { shape: 'lane', sec: 1.20 }, { kind: 'lanes', lanes: 2, strike: true, waves: 2, gap: 0.9, width: 70, damage: 15, active: 0.15, recover: 1.1, knock: 0, dodge: 'side', interruptible: true, openSec: 1.6, openTake: 1.3 }),
          S('two_heads', 'Two Heads', 'amphisbaena', 'mount', 4, { sec: 0.75, len: 320, width: 62 }, { hits: 2, damage: 17, followTele: 0.65, recover: 1.0, knock: 0, lastKnock: 90, lunge: 140 }),
          R('belly_wave', 'Belly Wave', 'amphisbaena', 'mount', 6, { sec: 0.85, r: 200 }, { damage: 16, knock: 130 }),
        ],
        phases: [
          { until: 0.50, attacks: ['viper_reach', 'robe_coil'], signature: null, mods: {}, duel: ['viper_reach', 'stone_look', 'robe_coil'], duelMods: {} },
          { until: 0, attacks: ['two_heads', 'belly_wave'], signature: 'stone_look', mods: {}, duel: ['two_heads', 'stone_look', 'belly_wave', 'viper_reach'], duelMods: { stone_look: { waves: 3 } } },
        ] },
      { runner: 'achilles', mountId: null, rageSound: 'rage_achilles', hpMult: 0.90, size: 180, freed: 'flee', saddle: '#2C5DA8',
        freedText: 'The fire on his head goes out. He holds his heel, stands up without your hand and runs on.',
        attacks: [
          S('ash_lunge', 'Ash Lunge', 'pelian_spear', 'rider', 4, { sec: 0.75, len: 330, width: 60 }, { damage: 20, recover: 0.8, knock: 160, lunge: 200, stuckSec: 1.7, openTake: 1.3 }),
          A('shield_rim', 'Shield Rim', 'olympic_discus', 'rider', 3, { sec: 0.70, r: 165, spread: 120 }, { hits: 2, damage: 11, followTele: 0.6, recover: 0.8, knock: 0, lastKnock: 80 }),
          L('greave_sweep', 'Greave Sweep', 'pelian_spear', 'rider', 5, { sec: 0.80, r: 205, spread: 190 }, { damage: 15, knock: 100 }),
          R('great_shout', 'Great Shout', 'war_cry', 'rider', 8, { sec: 0.90, r: 200 }, { damage: 16, knock: 130, recover: 1.0 }),
          S('swift_feet', 'Swift Feet', 'pelian_spear', 'rider', 7, { sec: 0.75, len: 330, width: 60 }, { hits: 3, damage: 13, followTele: 0.65, recover: 0.9, knock: 0, lastKnock: 120, lunge: 180, stuckSec: 1.9, openTake: 1.3 }),
        ],
        phases: [
          { until: 0.50, attacks: ['shield_rim', 'greave_sweep'], signature: null, mods: {}, duel: ['shield_rim', 'ash_lunge', 'greave_sweep'], duelMods: {} },
          { until: 0, attacks: ['shield_rim', 'great_shout'], signature: 'swift_feet', mods: {}, duel: ['ash_lunge', 'swift_feet', 'great_shout', 'shield_rim', 'greave_sweep'], duelMods: {}, press: { tele: 1, recover: 0.9, gap: 0.7 }, cdMult: 0.8 },
        ] },
      { runner: 'sisyphus', mountId: 'great_stone', hpMult: 1.12, size: 210, freed: 'flee', saddle: '#C98A3A',
        freedText: 'The Stone rolls on up the road by itself. He looks after it, spreads his empty hands and runs with you.',
        attacks: [
          S('stone_shove', 'Stone Shove', 'the_boulder', 'rider', 3.5, { sec: 0.80, len: 300, width: 70 }, { damage: 19, recover: 1.0, knock: 180, lunge: 180 }),
          L('grit_kick', 'Grit Kick', 'loyal_stone', 'rider', 5, { sec: 0.80, r: 205, spread: 190 }, { damage: 13, knock: 80, recover: 0.9 }),
          O('there_and_back', 'There and Back', 'the_boulder', 'rider', 9, { shape: 'lane', sec: 0.95 }, { kind: 'own', stones: 1, width: 66, speed: 520, damage: 17, backSpeed: 280, backDamage: 13, backSec: 1.6, backGap: 0.9, recover: 0.6, openTake: 1.3, knock: 120, dodge: 'side' }),
          R('hill_drop', 'Hill Drop', 'great_stone', 'mount', 6, { sec: 0.90, r: 200 }, { damage: 18, knock: 140 }),
          S('barrel_run', 'Barrel Run', 'great_stone', 'mount', 4, { sec: 0.80, len: 340, width: 78 }, { damage: 21, recover: 1.1, knock: 180, lunge: 200 }),
        ],
        phases: [
          { until: 0.50, attacks: ['stone_shove', 'grit_kick'], signature: null, mods: {}, duel: ['stone_shove', 'there_and_back', 'grit_kick'], duelMods: {}, press: PUSH1, cdMult: 0.8 },
          { until: 0, attacks: ['barrel_run', 'hill_drop'], signature: 'there_and_back', mods: {}, duel: ['barrel_run', 'there_and_back', 'hill_drop', 'grit_kick'], duelMods: { there_and_back: { stones: 2 } }, press: PUSH2, cdMult: 0.55 },
        ] },
      { runner: 'charon', mountId: 'styx_ferry', hpMult: 1.15, size: 230, freed: 'crumble', saddle: '#1F3A40',
        freedText: 'He picks a coin off the road, looks at it and flips it to you. The Ferry sinks back into the stones.',
        attacks: [
          S('pole_jab', 'Pole Jab', 'ferry_pole', 'rider', 3, { sec: 0.70, len: 320, width: 56 }, { damage: 15, recover: 0.9, knock: 90, lunge: 100 }),
          L('bilge_sweep', 'Bilge Sweep', 'styx_swell', 'rider', 5, { sec: 0.80, r: 210 }, { damage: 14, knock: 80 }),
          O('the_fare', 'The Fare', 'ferry_pole', 'rider', 11, null, { kind: 'own', next: ['pole_jab', 'heavy_oar'], coins: 1, flipSec: 0.6, rollSec: 4.5, take: 40, openSec: 2.0, openBoth: 2.8, openTake: 1.3, jabGap: 0.5, recover: 0.5, dodge: 'any' }),
          O('heavy_oar', 'Heavy Oar', 'ferry_pole', 'rider', 11, { shape: 'lane', sec: 1.00 }, { kind: 'lanes', lanes: 2, strike: true, waves: 1, gap: 1.0, width: 70, damage: 21, active: 0.15, recover: 1.0, knock: 180, dodge: 'side' }),
          S('ferry_ram', 'Ferry Ram', 'styx_ferry', 'mount', 6, { sec: 0.85, len: 340, width: 82 }, { damage: 22, recover: 1.2, knock: 200, lunge: 200 }),
          L('bow_wave', 'Bow Wave', 'styx_ferry', 'mount', 7, { sec: 0.85, r: 215 }, { hits: 2, damage: 12, followTele: 1.2, knock: 0, lastKnock: 80 }),
        ],
        phases: [
          { until: 0.50, attacks: ['pole_jab', 'bilge_sweep'], signature: null, mods: {}, duel: ['pole_jab', 'the_fare', 'bilge_sweep'], duelMods: {}, press: { recover: 0.6, gap: 0.3 }, cdMult: 0.7 },
          { until: 0, attacks: ['ferry_ram', 'bow_wave'], signature: 'the_fare', mods: {}, duel: ['ferry_ram', 'the_fare', 'bow_wave', 'pole_jab'], duelMods: { the_fare: { coins: 2 } }, press: { tele: 0.88, recover: 0.4, gap: 0.1 }, cdMult: 0.5 },
        ] },
      { runner: 'persephone', mountId: null, rageSound: 'rage_persephone', hpMult: 0.95, size: 180, freed: 'flee', saddle: '#5E9A4A',
        freedText: 'A ring of small flowers opens round her. She puts one in your crest.',
        attacks: [
          A('stem_lash', 'Stem Lash', 'bloom_bolts', 'rider', 3, { sec: 0.70, r: 180, spread: 100 }, { hits: 2, damage: 10, followTele: 0.6, recover: 0.9, knock: 0, lastKnock: 60 }),
          L('root_ripple', 'Root Ripple', 'thorn_bed', 'rider', 5, { sec: 0.80, r: 210 }, { damage: 14, knock: 90 }),
          O('her_garden', 'Her Garden', 'thorn_bed', 'rider', 14, null, { kind: 'own', beds: 1, runSec: 9, budSec: 0.8, redSec: 2.0, thornSec: 2.8, dps: 8, tick: 0.5, stay: 3.5, width: 66, recover: 0.4, openSec: 1.1, openTake: 1.3, dodge: 'any' }),
          S('queens_decree', 'Queen’s Decree', 'bloom_bolts', 'rider', 4, { sec: 0.75, len: 340, width: 66 }, { damage: 19, recover: 1.0, knock: 140 }),
          R('last_frost', 'Last Frost', 'thorn_bed', 'rider', 7, { sec: 0.90, r: 200 }, { damage: 16, knock: 120 }),
        ],
        phases: [
          { until: 0.50, attacks: ['stem_lash', 'root_ripple'], signature: null, mods: {}, duel: ['stem_lash', 'her_garden', 'root_ripple'], duelMods: {} },
          { until: 0, attacks: ['queens_decree', 'last_frost'], signature: 'her_garden', mods: {}, duel: ['queens_decree', 'her_garden', 'last_frost', 'stem_lash'], duelMods: { her_garden: { beds: 2 } }, press: SOFT },
        ] },
    ];
  };
  // the first rival of a run is fought with this set (BOSS_TIERS, position 1): fewer hits, longer warnings, the question once
  P.easy = {
    medusa: [
      { duel: ['viper_reach', 'stone_look', 'robe_coil'], duelMods: { stone_look: { waves: 1 } }, attacks: ['viper_reach', 'robe_coil'] },
      { duel: ['two_heads', 'stone_look', 'belly_wave'], duelMods: { stone_look: { waves: 2 } }, attacks: ['two_heads', 'belly_wave'] }],
    achilles: [
      { duel: ['shield_rim', 'ash_lunge', 'greave_sweep'], duelMods: {}, attacks: ['shield_rim', 'greave_sweep'] },
      { duel: ['ash_lunge', 'swift_feet', 'great_shout', 'shield_rim'], duelMods: {}, attacks: ['shield_rim', 'great_shout'] }],
    sisyphus: [
      { duel: ['stone_shove', 'there_and_back', 'grit_kick'], duelMods: { there_and_back: { backSpeed: 240, backSec: 1.8 } }, attacks: ['stone_shove', 'grit_kick'] },
      { duel: ['barrel_run', 'there_and_back', 'hill_drop'], duelMods: { there_and_back: { backSpeed: 240, backSec: 1.8 } }, attacks: ['barrel_run', 'hill_drop'] }],
    charon: [
      { duel: ['pole_jab', 'the_fare', 'bilge_sweep'], duelMods: {}, attacks: ['pole_jab', 'bilge_sweep'] },
      { duel: ['ferry_ram', 'the_fare', 'bow_wave'], duelMods: {}, attacks: ['ferry_ram', 'bow_wave'] }],
    persephone: [
      { duel: ['stem_lash', 'her_garden', 'root_ripple'], duelMods: { her_garden: { thornSec: 3.4, redSec: 2.4 } }, attacks: ['stem_lash', 'root_ripple'] },
      { duel: ['queens_decree', 'her_garden', 'last_frost'], duelMods: { her_garden: { thornSec: 3.4, redSec: 2.4 } }, attacks: ['queens_decree', 'last_frost'] }],
  };

  // how a rival finishes you and runs on (hand out at 0.5, taken at 1.5, he turns at 2.0, the blow at 2.9, gone at 3.4)
  P.kills = {
    medusa: { id: 'kill_gaze', dur: 4.4, hitAt: 2.9, trauma: 0.5 }, achilles: { id: 'kill_ash_spear', dur: 4.4, hitAt: 2.9, trauma: 0.6 },
    sisyphus: { id: 'kill_boulder', dur: 4.4, hitAt: 2.9, trauma: 0.7 }, charon: { id: 'kill_oar', dur: 4.4, hitAt: 2.9, trauma: 0.5 },
    persephone: { id: 'kill_seed', dur: 4.4, hitAt: 2.9, trauma: 0.4 },
  };
  P.betrayals = {
    sisyphus: { weapon: 'loyal_stone', move: 'kill_boulder' }, charon: { weapon: 'ferry_pole', move: 'kill_oar' }, persephone: { weapon: 'bloom_bolts', move: 'kill_seed' },
  };
  P.betrayalSteps = { sisyphus: { back: 40 }, charon: { back: 60 }, persephone: { back: 26 } };
  P.ult = { sisyphus: { label: 'THE WHOLE HILL', sound: 'roar' }, charon: { label: 'LAST CROSSING', sound: 'metal' }, persephone: { label: 'SPRING AND WINTER', sound: 'wind' } };   // the sound also picks what bursts out of the road round the hero (art_fx.js, ultGround)
  P.reveal = {
    sisyphus: { style: 'strike', steps: [1, 2, 4], fx: ['stone_roll', 'ground_crack'] }, charon: { style: 'strike', steps: [1, 2, 4], fx: ['coin_flip', 'dark_ripples'] },
    persephone: { style: 'cast', steps: [1, 2, 1, 2], fx: ['petal_spiral', 'frost_ring'] },
  };
  P.summon = { rare: ['sisyphus'], epic: ['charon', 'persephone'] };
  P.talk = {   // meet, join (D13 writes them into lines.thrall and lines.freed)
    medusa: ['Look at me. Everyone does, once.', 'I will keep my eyes shut. Mostly.'], achilles: ['I have died once. It did not suit me.', 'Fine. But I run in front.'],
    sisyphus: ['Mind the stone. It comes back.', 'A road with an end? I am coming.'], charon: ['One coin. No credit.', 'Paid in full. Get in.'],
    persephone: ['Careful where you stand. Things grow.', 'Spring, then. Let us go up.'],
  };
  P.news = 'New at Summon: Sisyphus, Charon and Persephone, the new rivals of the Underworld.';

  (G.RIVAL_PACKS = G.RIVAL_PACKS || []).push(P);
})(window.G = window.G || {});
