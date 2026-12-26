/* ROAD TO OLYMPUS: the rivals of the Ocean: Perseus, Scylla, Andromeda, Jason, Odysseus. Data only (RIVALS.md E2, CONTRACT.md for the shapes). Loads before data.js, which merges every pack that is ready.
 * ready: false = the game plays as if this file were not there. */
(function (G) {
  'use strict';
  const P = { world: 'ocean', ready: true, newHeroes: ['scylla', 'andromeda', 'jason', 'odysseus'] };

  P.traits = {
    six_mouths: { id: 'six_mouths', runner: 'scylla', name: 'Six Mouths', desc: 'You hit 6% harder.', fx: { damageBonus: 0.06 } },
    unchained: { id: 'unchained', runner: 'andromeda', name: 'Unchained', desc: 'You run 6% faster. 3 more hits in 100 are lucky double hits.', fx: { moveMult: 1.06, critAdd: 0.03 } },
    good_crew: { id: 'good_crew', runner: 'jason', name: 'Good Crew', desc: 'You hit 4% harder. Hits take 1 less health.', fx: { damageBonus: 0.04, armorAdd: 1 } },
    no_name: { id: 'no_name', runner: 'odysseus', name: 'Nobody', desc: '10 hits in 100 miss you.', fx: { dodgeChance: 0.10 } },
  };
  P.abilities = {
    all_six: { id: 'all_six', runner: 'scylla', name: 'All Six', charge: 18, desc: 'Six heads shoot out. Each of them bites 3 times.',
      count: 6, hits: 3, damage: 26, bossMult: 0.75, range: 520, duration: 1.6, auto: { regularsOnScreen: 8, hpBelow: 0.35, bossOnScreen: true }, autoText: '8+ regulars on screen, or HP below 35%' },
    call_ketos: { id: 'call_ketos', runner: 'andromeda', name: 'Call Cetus', charge: 18, desc: 'Cetus leaps out of the road twice. Each time he lands he hits everything in a wide circle.',
      count: 2, damage: 110, bossMult: 0.75, radius: 150, duration: 2.2, auto: { regularsOnScreen: 10, hpBelow: 0.35, bossOnScreen: true }, autoText: '10+ regulars on screen, or HP below 35%' },
    aboard_the_argo: { id: 'aboard_the_argo', runner: 'jason', name: 'Aboard the Argo', charge: 22, desc: 'You ride the Argo for 6 seconds: nothing can hurt you, and she hits every enemy she runs into.',
      damage: 40, bossMult: 0.5, tick: 0.5, duration: 6, auto: { regularsOnScreen: 12, hpBelow: 0.4, bossOnScreen: true }, autoText: '12+ regulars on screen, or HP below 40%' },
    gift_horse: { id: 'gift_horse', runner: 'odysseus', name: 'The Gift Horse', charge: 24, desc: 'Enemies attack a wooden horse for up to 4 seconds. A boss does not. Then 8 men jump out and hit 3 times each.',
      count: 8, hits: 3, damage: 24, bossMult: 0.4, lureSec: 4, duration: 6, auto: { regularsOnScreen: 10, hpBelow: 0.4, bossOnScreen: true }, autoText: '10+ regulars on screen, or HP below 40%' },
  };
  P.heroes = [
    { id: 'scylla', rarity: 'epic', name: 'Scylla', epithet: 'of the Six Mouths', fullName: 'Scylla of the Six Mouths',
      myth: 'A girl by the sea, until a jealous witch poisoned the water.',
      role: 'many quick bites, close and far', weakness: 'must come near',
      stats: { hp: 145, speed: 210, might: 1.05, haste: 0.95, armour: 2, magnet: 80, crit: 0.06, luck: 0 },
      slots: { A: 'quick_heads', B: 'far_bite', C: 'loom_threads', D: 'hydra_darts' }, ability: 'all_six', trait: 'six_mouths',
      lines: { opening: 'Six mouths. One supper.', betrayed: 'They were hungry. I am sorry.', death: 'Quiet. At last.' },
      headKey: 'kelp_hair', silhouetteKey: 'short wet hair, three long necks behind her like a fan',
      palette: { banner: '#2E7D74', skin: '#D9A07A', hair: '#1E2A2E', cloth: '#2E7D74', belt: '#E8674E', necks: '#3C5A78', foam: '#DFF5EC', eye: '#2A4A44' },
      motif: { notes: ['E4', 'F4', 'E4', 'B3'], midi: [64, 65, 64, 59], fast: false },
      constellation: [[0.50, 0.92], [0.50, 0.66], [0.22, 0.52], [0.10, 0.24], [0.44, 0.38], [0.50, 0.08], [0.74, 0.50], [0.90, 0.22]] },
    { id: 'andromeda', rarity: 'rare', name: 'Andromeda', epithet: 'the Unchained', fullName: 'Andromeda, the Unchained',
      myth: 'They chained her to a rock for a sea monster. She kept the chain.',
      role: 'a long chain that hits everything near', weakness: 'light armour',
      stats: { hp: 125, speed: 230, might: 1.0, haste: 1.0, armour: 1, magnet: 85, crit: 0.07, luck: 5 },
      slots: { A: 'free_chain', B: 'rock_and_chain', C: 'corona_burst', D: 'olympic_discus' }, ability: 'call_ketos', trait: 'unchained',
      lines: { opening: 'I was the bait. Never again.', betrayed: 'Your turn on the rock.', death: 'Not the rock again.' },
      headKey: 'high_curls', silhouetteKey: 'high round curls, gold band, a long chain in the air',
      palette: { banner: '#23306E', skin: '#7A4A2E', hair: '#1C1412', cloth: '#23306E', belt: '#F2C14E', stars: '#FFF3C4', iron: '#9AA3AD', eye: '#2A1A10' },
      motif: { notes: ['G4', 'B4', 'E4', 'G4'], midi: [67, 71, 64, 67], fast: true },
      constellation: [[0.08, 0.30], [0.28, 0.36], [0.46, 0.42], [0.66, 0.48], [0.90, 0.58], [0.46, 0.18], [0.52, 0.66], [0.62, 0.90]] },
    { id: 'jason', rarity: 'rare', name: 'Jason', epithet: 'Captain of the Argo', fullName: 'Jason, Captain of the Argo',
      myth: 'He lost one sandal and won the Golden Fleece.',
      role: 'an anchor that stops enemies', weakness: 'slow to strike again',
      stats: { hp: 135, speed: 215, might: 1.0, haste: 1.0, armour: 2, magnet: 95, crit: 0.05, luck: 5 },
      slots: { A: 'stone_anchor', B: 'symplegades', C: 'echo_choir', D: 'fleece_ward' }, ability: 'aboard_the_argo', trait: 'good_crew',
      lines: { opening: 'One sandal is enough.', betrayed: 'Every ship has one captain.', death: 'Tell the crew to row home.' },
      headKey: 'ram_hood', silhouetteKey: 'long hair, golden ram’s head on one shoulder, one bare foot',
      palette: { banner: '#3E8A4A', skin: '#CF9263', hair: '#5A3A22', cloth: '#3E8A4A', belt: '#E8B84A', fleece: '#F2C95A', anchor: '#8C8F94', eye: '#3E5A2E' },
      motif: { notes: ['C4', 'G4', 'A4', 'G4'], midi: [60, 67, 69, 67], fast: true },
      constellation: [[0.06, 0.62], [0.20, 0.80], [0.48, 0.86], [0.76, 0.80], [0.94, 0.58], [0.48, 0.56], [0.48, 0.10], [0.74, 0.40]] },
    { id: 'odysseus', rarity: 'epic', name: 'Odysseus', epithet: 'of Many Turns', fullName: 'Odysseus of Many Turns',
      myth: 'He won a war with a wooden horse and took ten years to get home.',
      role: 'four winds in turn, arrows through crowds', weakness: 'weak against a single enemy',
      stats: { hp: 130, speed: 215, might: 1.0, haste: 1.0, armour: 2, magnet: 90, crit: 0.08, luck: 10 },
      slots: { A: 'four_winds', B: 'through_the_axes', C: 'olympic_discus', D: 'loom_threads' }, ability: 'gift_horse', trait: 'no_name',
      lines: { opening: 'Nobody. That is my name.', betrayed: 'Never look a gift horse in the mouth.', death: 'So near to home.' },
      headKey: 'sailor_cap', silhouetteKey: 'pointed cap, grey beard, a sack almost as big as he is',
      palette: { banner: '#3A3D44', skin: '#C08A62', hair: '#77706A', cloth: '#3A3D44', belt: '#7A2F2A', bone: '#E8DFC8', wood: '#6B4326', eye: '#4A3A2A' },
      motif: { notes: ['A3', 'E4', 'D4', 'A4'], midi: [57, 64, 62, 69], fast: false },
      constellation: [[0.12, 0.10], [0.34, 0.20], [0.20, 0.42], [0.48, 0.46], [0.78, 0.36], [0.88, 0.60], [0.60, 0.74], [0.40, 0.94]] },
  ];
  P.headKeys = {
    kelp_hair: { id: 'kelp_hair', runner: 'scylla', desc: 'Scylla’s short wet hair with a band of kelp' },
    high_curls: { id: 'high_curls', runner: 'andromeda', desc: 'Andromeda’s high curls with a gold band' },
    ram_hood: { id: 'ram_hood', runner: 'jason', desc: 'Jason’s long hair and the golden ram’s head on his shoulder' },
    sailor_cap: { id: 'sailor_cap', runner: 'odysseus', desc: 'Odysseus’ pointed felt cap' },
  };
  P.buttons = {
    scylla: { attack: 'quick_heads', special: 'far_bite' }, andromeda: { attack: 'free_chain', special: 'rock_and_chain' },
    jason: { attack: 'stone_anchor', special: 'symplegades' }, odysseus: { attack: 'four_winds', special: 'through_the_axes' },
  };
  P.combos = (K) => ({
    scylla: { style: 'mid', reach: 170, steps: [K.cStrike(1, 0.9, 7, 0.28), K.cStrike(2, 0.9, 7, 0.28), K.cFinal(1.4, 20, 0.5, { reach: 190, extra: { shockR: 80, shockDmg: 0.4 } })] },   // left head, right head, all three
    andromeda: { style: 'mid', reach: 170, steps: [K.cStrike(1, 0.9, 7, 0.30), K.cStrike(2, 0.9, 7, 0.30), K.cFinal(1.4, 20, 0.5, { reach: 190, extra: { knockBoss: 20 } })] },
    jason: { style: 'ranged', reach: 140, steps: [K.cFire(1, 6, 0.36), K.cFire(2, 6, 0.36), K.cFinal(1.4, 20, 0.55, { extra: { knockBoss: 20 } })] },
    odysseus: { style: 'ranged', reach: 150, steps: [K.cFire(1, 5, 0.32), K.cFire(2, 5, 0.32), K.cFinal(1.4, 18, 0.55, { extra: { shockR: 85, shockDmg: 0.4 } })] },
  });
  P.tune = { scylla: { dmgMult: 0.5, poiseMult: 1 }, andromeda: { dmgMult: 1.1, poiseMult: 1 }, jason: { dmgMult: 0.75, poiseMult: 1 }, odysseus: { dmgMult: 1, poiseMult: 1 } };   // measured (test/rivals_kit_ocean.js --bosses): boss times 100%, 100%, 99%, 105% of the other heroes of their rarity. Here and in ABILITIES (`bossMult`): the share of an ultimate that a boss takes, so that one ultimate never costs him more than the lightning of Zeus

  P.layers = { quick_heads: 'aim', free_chain: 'aim', stone_anchor: 'aim', four_winds: 'aim', far_bite: 'aim', rock_and_chain: 'ground', symplegades: 'ground', through_the_axes: 'ground' };
  P.weapons = (K) => [
    K.godWeapon({ id: 'quick_heads', name: 'Quick Heads', owner: 'scylla', slot: 'A', archetype: 'cone', targeting: 'nearest',
      desc: 'Three heads bite one after the other at the nearest enemy, 180 u far: 8 each.',
      notes: 'count = bites, gap = s between them; range/area = length; spread = degrees.',
      base: { damage: 8, cooldown: 1.0, speed: 0, pierce: K.PIERCE_ALL, area: 180, count: 3, range: 180, spread: 50, gap: 0.12 },
      evolution: { id: 'nine_heads', name: 'More Heads', blessing: 'dionysus_cup',
        desc: 'Every 4th volley all heads bite the same enemy and heal 1 health.',
        stats: {}, params: { every: 4, heal: 1 } } },
      { text: '+1 bite', set: { count: 4 } }, { text: 'Heads reach 40 u farther', set: { range: 220, area: 220 } }),
    K.godWeapon({ id: 'far_bite', name: 'Far Bite', owner: 'scylla', slot: 'B', archetype: 'strip', targeting: 'strongest',
      desc: 'One neck shoots out 420 u to the strongest enemy, bites for 60 and drags it 30 u back.',
      notes: 'range = length; width = how thick; pull = u toward her.',
      base: { damage: 60, cooldown: 6, speed: 0, pierce: K.PIERCE_ALL, radius: 14, count: 1, range: 420, width: 28, pull: 30 } },
      { text: 'Drags 30 u farther', set: { pull: 60 } }, { text: 'A second neck bites too', set: { count: 2 } }),
    K.godWeapon({ id: 'free_chain', name: 'Free Chain', owner: 'andromeda', slot: 'A', archetype: 'cone', targeting: 'nearest',
      desc: 'The chain swings in a 90° arc 170 u toward the nearest enemy.',
      notes: 'range/area = length; spread = degrees.',
      base: { damage: 18, cooldown: 0.85, speed: 0, pierce: K.PIERCE_ALL, area: 170, count: 1, range: 170, spread: 90, knock: 20 },
      evolution: { id: 'tide_chain', name: 'Chain of the Tide', blessing: 'poseidon_tide',
        desc: 'Every 3rd swing goes all the way round her and pushes back 60 u.',
        stats: {}, params: { every: 3, knock: 60 } } },
      { text: 'Chain 30 u longer', set: { range: 200, area: 200 } }, { text: 'Swings 50° wider', set: { spread: 140 } }),
    K.godWeapon({ id: 'rock_and_chain', name: 'Rock and Chain', owner: 'andromeda', slot: 'B', archetype: 'burst', targeting: 'self',
      desc: 'A rock on the chain goes once round her: 30 to everything within 150 u.',
      notes: 'area = radius; knock on hit.',
      base: { damage: 30, cooldown: 6, speed: 0, pierce: K.PIERCE_ALL, area: 150, count: 1, duration: 0.5, knock: 90 } },
      { text: 'Rock swings 30 u wider', set: { area: 180 } }, { text: '+1 turn', set: { count: 2 } }),
    K.godWeapon({ id: 'stone_anchor', name: 'Stone Anchor', owner: 'jason', slot: 'A', archetype: 'boomerang', targeting: 'nearest', projectile: 'stone_anchor',
      desc: 'The anchor flies 280 u, lies there for 1 s and holds small enemies, then comes back: 14 out, 14 back.',
      notes: 'lie = s on the road; holdSlow = slow while it lies, radius 60.',
      base: { damage: 14, cooldown: 1.4, speed: 700, pierce: K.PIERCE_ALL, area: 14, radius: 14, count: 1, spread: 14, range: 280, lie: 1, holdSlow: 0.6 },
      evolution: { id: 'iron_anchor', name: 'Anchor of the Argo', blessing: 'hermes_sandals',
        desc: 'The anchor hits twice as hard on its way back.',
        stats: {}, params: { backMult: 2 } } },
      { text: 'Holds 0.5 s longer', set: { lie: 1.5 } }, { text: '+1 anchor', set: { count: 2 } }),
    K.godWeapon({ id: 'symplegades', name: 'Clashing Rocks', owner: 'jason', slot: 'B', archetype: 'strip', targeting: 'densest', effect: 'symplegades',
      desc: 'Two rocks slam together over all three lanes at the densest crowd: 45 in a strip 90 u deep.',
      notes: 'width = depth of the strip along the road.',
      base: { damage: 45, cooldown: 8, speed: 0, pierce: K.PIERCE_ALL, area: 90, count: 1, width: 90 } },
      { text: 'Rocks 40 u deeper', set: { width: 130, area: 130 } }, { text: 'They clash a second time', set: { count: 2 } }),
    K.godWeapon({ id: 'four_winds', name: 'Four Winds', owner: 'odysseus', slot: 'A', archetype: 'straight', targeting: 'nearest', projectile: 'four_winds',
      desc: 'Four winds in turn: north slows 30%, south hits 6 harder, east pushes 60 u, west strikes twice.',
      notes: 'the wind changes with every shot; slow/slowSec north, extra south, knock east, west 2 hits at half.',
      base: { damage: 13, cooldown: 0.8, speed: 760, pierce: 1, radius: 12, count: 1, spread: 12, range: 520, slow: 0.3, slowSec: 1, extra: 6, knock: 60 },
      evolution: { id: 'open_bag', name: 'The Open Bag', blessing: 'athena_aegis',
        desc: 'Every 4th throw lets all four winds out at once.',
        stats: {}, params: { every: 4 } } },
      { text: 'Winds go through 1 more enemy', set: { pierce: 2 } }, { text: '+1 wind', set: { count: 2 } }),
    K.godWeapon({ id: 'through_the_axes', name: 'Through the Axes', owner: 'odysseus', slot: 'B', archetype: 'sweep', targeting: 'lane_most', effect: 'through_the_axes',
      desc: 'One arrow through the busiest lane: 14, and a fifth more for each enemy before (at most 11 of them).',
      notes: 'grow = how much stronger each enemy it goes through makes it (a share of the damage); growMax = most enemies counted.',
      base: { damage: 14, cooldown: 5, speed: 1000, pierce: K.PIERCE_ALL, radius: 10, count: 1, width: 40, grow: 0.2, growMax: 11 } },
      { text: 'Each hit makes it 30% stronger, not 20%', set: { grow: 0.3 } }, { text: '+1 arrow, in another lane', set: { count: 2 } }),
  ];
  P.plainWeapons = {
    quick_heads: ['Three heads bite the nearest enemy, one after the other.', 'Heads bite 25% harder.', 'Bites 4 times.', 'Heads are ready 15% sooner.', 'Heads reach 22% farther.'],
    far_bite: ['A long neck bites the strongest enemy and drags it closer.', 'Neck bites 25% harder.', 'Drags the enemy twice as far.', 'Neck is ready 15% sooner.', 'A second neck bites too.'],
    free_chain: ['Swings a chain at the nearest enemies.', 'Chain hits 25% harder.', 'Chain is 18% longer.', 'Chain is ready 15% sooner.', 'Swing is 56% wider.'],
    rock_and_chain: ['A rock on a chain hits everything around you.', 'Rock hits 25% harder.', 'Rock swings 20% wider.', 'Rock is ready 15% sooner.', 'Rock goes round a second time.'],
    stone_anchor: ['Throws an anchor that holds enemies, then comes back.', 'Anchor hits 25% harder.', 'Anchor holds 50% longer.', 'Anchor is ready 15% sooner.', 'Throws 2 anchors.'],
    symplegades: ['Two rocks slam together over a crowd, across all lanes.', 'Rocks hit 25% harder.', 'Rocks are 44% bigger.', 'Rocks are ready 15% sooner.', 'Rocks clash a second time.'],
    four_winds: ['Throws winds in turn: they slow, hit hard, push, hit twice.', 'Winds hit 25% harder.', 'Winds go through 1 more enemy.', 'Winds are ready 15% sooner.', 'Throws 2 winds.'],
    through_the_axes: ['Arrow up the fullest lane. Each hit makes it 20% stronger.', 'Arrow hits 25% harder.', 'Each hit makes it 30% stronger, not 20%.', 'Arrow is ready 15% sooner.', 'Shoots 2 arrows, in 2 lanes.'],
  };
  P.plainEvolutions = {
    nine_heads: 'Every 4th volley all heads bite at once and heal you 1.',
    tide_chain: 'Every 3rd swing goes all the way round and pushes hard.',
    iron_anchor: 'The anchor hits twice as hard on its way back.',
    open_bag: 'Every 4th throw lets all four winds out at once.',
  };

  P.mounts = {
    cetus: { id: 'cetus', name: 'Cetus', boss: 'andromeda', size: 250, voice: 'mount_cetus', freed: 'crumble', come: 'rise',
      palette: { back: '#4E7A52', dark: '#33533A', throat: '#EFE3C0', barnacle: '#C9C2A8', eyes: '#FFD54A' } },
    the_argo: { id: 'the_argo', name: 'the Argo', boss: 'jason', size: 260, voice: 'mount_the_argo', freed: 'flee', come: 'road',
      palette: { hull: '#2C2A30', cheek: '#C23B2E', ram: '#C9853A', oars: '#A9774A', legs: '#CF9263', sail: '#F2E8CE' } },
    wooden_horse: { id: 'wooden_horse', name: 'the Wooden Horse', boss: 'odysseus', size: 270, height: 150, upright: true, voice: 'mount_wooden_horse', freed: 'flee', come: 'road',
      palette: { plank: '#6B4326', light: '#9A6A3E', rope: '#C9A878', gap: '#FFC94A', wheel: '#4E3220' } },
  };
  P.mountMoving = ['big_snap', 'bronze_ram'];
  P.cloth = { perseus: '#B23A2E', scylla: '#2E7D74', andromeda: '#23306E', jason: '#3E8A4A', odysseus: '#3A3D44' };
  P.fair = { perseus: 0.75, scylla: 0.75, andromeda: 0.75, jason: 1.25, odysseus: 1.25 };

  P.bosses = ({ atk }) => {
    const PUSH1 = { recover: 0.7, gap: 0.5 }, PUSH2 = { tele: 0.9, recover: 0.5, gap: 0.2 };   // Jason and Odysseus: the autopilot reads their long warnings well, so they come faster (as Charon and Sisyphus do)
    const S = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'stripe' }, tele), active: 0.2, clash: true, dodge: 'side' }, x));
    const A = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'arc', r0: 30 }, tele), active: 0.15, clash: true, dodge: 'side' }, x));
    const L = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'arc', r0: 30, spread: 200 }, tele), active: 0.12, recover: 1.0, low: true, dodge: 'jump' }, x));
    const R = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele: Object.assign({ shape: 'circle', at: 'boss' }, tele), active: 0.12, recover: 1.1, armor: true, low: true, dodge: 'jump' }, x));
    const O = (id, name, src, from, cd, tele, x) => atk(id, name, src, from, cd, Object.assign({ duel: true, tele }, x));
    return [
      { runner: 'perseus', mountId: null, rageSound: 'rage_perseus', hpMult: 0.85, size: 180, freed: 'flee', saddle: '#B23A2E',
        freedText: 'He drops the shield, turns round, blinks in the sun and pulls the bag shut with his teeth.',
        attacks: [
          A('harpe_cut', 'Harpe Cut', 'harpe_slash', 'rider', 3, { sec: 0.70, r: 170, spread: 110 }, { hits: 2, damage: 6.5, followTele: 0.72, recover: 0.9, knock: 0, lastKnock: 60 }),
          L('low_hook', 'Low Hook', 'harpe_slash', 'rider', 5, { sec: 0.80, r: 205, spread: 190 }, { damage: 14, knock: 90 }),
          O('bright_shield', 'Bright Shield', 'mirror_shield', 'rider', 8, null, { kind: 'own', climbSec: 0.8, whiteSec: 1.3, freeSec: 0.2, times: 1, climbSec2: 0.6, whiteSec2: 0.95, gapSec: 0.7, splinter: 0.08, maxSplinters: 1, openSec: 1.6, openTake: 1.3, recover: 0.6, dodge: 'any' }),
          S('over_shoulder', 'Over the Shoulder', 'harpe_slash', 'rider', 4, { sec: 0.65, len: 310, width: 54 }, { hits: 3, damage: 9, followTele: 0.65, recover: 1.0, knock: 0, lastKnock: 80 }),
          R('air_stamp', 'Air Stamp', 'winged_sprint', 'rider', 7, { sec: 0.85, r: 195 }, { damage: 15, knock: 120 }),
        ],
        phases: [
          { until: 0.50, attacks: ['harpe_cut', 'low_hook'], signature: null, mods: {}, duel: ['harpe_cut', 'bright_shield', 'low_hook'], duelMods: {} },
          { until: 0, attacks: ['over_shoulder', 'air_stamp'], signature: 'bright_shield', mods: {}, duel: ['over_shoulder', 'bright_shield', 'air_stamp', 'harpe_cut', 'low_hook'], duelMods: { bright_shield: { times: 2, climbSec: 0.75, whiteSec: 1.3, gapSec: 0.35 } }, press: { tele: 0.95, recover: 0.75, gap: 0.45 }, cdMult: 0.75 },
        ] },
      { runner: 'scylla', mountId: null, rageSound: 'rage_scylla', hpMult: 0.87, size: 200, stars: { star2: { phase1Add: 'long_necks' } }, freed: 'flee', saddle: '#2E7D74',
        freedText: 'The heads droop. One lays its snout on your shoulder. She pushes it off and gets up.',
        attacks: [
          A('lap_snap', 'Lap Snap', 'quick_heads', 'rider', 3, { sec: 0.75, r: 135, spread: 180 }, { damage: 10, recover: 0.8, knock: 90 }),
          L('tail_slap', 'Tail Slap', 'quick_heads', 'rider', 5, { sec: 0.80, r: 210 }, { damage: 14, knock: 90 }),
          O('long_necks', 'Long Necks', 'far_bite', 'rider', 7, { shape: 'ring', at: 'boss', sec: 1.15, r: 380, r0: 130 }, { damage: 8.5, active: 0.15, recover: 1.0, knock: 100, dodge: 'any', openSec: 1.6, openTake: 1.3 }),
          S('three_bites_down', 'Three Bites Down', 'quick_heads', 'rider', 4, { sec: 0.70, len: 330, width: 56 }, { hits: 3, damage: 8, followTele: 0.68, recover: 0.9, knock: 0, lastKnock: 80 }),
          atk('in_and_out', 'In and Out', 'far_bite', 'rider', 9, { duel: true, chain: ['long_necks', 'lap_snap'], sound: 'atk_long_necks' }),
        ],
        phases: [
          { until: 0.50, attacks: ['lap_snap', 'tail_slap'], signature: null, mods: {}, duel: ['lap_snap', 'long_necks', 'tail_slap'], duelMods: {} },
          { until: 0, attacks: ['three_bites_down', 'tail_slap'], signature: 'in_and_out', mods: {}, duel: ['three_bites_down', 'in_and_out', 'tail_slap', 'long_necks'], duelMods: {} },
        ] },
      { runner: 'andromeda', mountId: 'cetus', hpMult: 0.92, size: 240, freed: 'crumble', saddle: '#23306E',
        freedText: 'She takes the chain off Cetus. The sea monster sinks back into the sand he came from.',
        attacks: [
          S('chain_lash', 'Chain Lash', 'free_chain', 'rider', 3, { sec: 0.70, len: 330, width: 58 }, { damage: 15, recover: 0.9, knock: 90 }),
          R('round_chain', 'Skipping Chain', 'free_chain', 'rider', 8, { sec: 1.20, r: 215 }, { hits: 3, damage: 7, followTele: 1.2, recover: 0.8, knock: 0, armor: false, openSec: 1.6, openTake: 1.3 }),
          O('rock_throw', 'Rock on a Chain', 'rock_and_chain', 'rider', 6, { shape: 'circle', at: 'runner', sec: 0.90, r: 70 }, { reach: 240, damage: 18, active: 0.12, recover: 1.0, knock: 130, dodge: 'side' }),
          S('big_snap', 'Big Snap', 'cetus', 'mount', 5, { sec: 0.85, len: 340, width: 84 }, { damage: 22, recover: 1.2, knock: 180, lunge: 200 }),
          R('tide_and_chain', 'Tide and Chain', 'cetus', 'mount', 10, { sec: 1.20, r: 215 }, { hits: 3, damage: 7, followTele: 1.2, recover: 0.8, knock: 0, armor: false, lastR: 230, openSec: 1.6, openTake: 1.3 }),
        ],
        phases: [
          { until: 0.50, attacks: ['chain_lash', 'round_chain'], signature: null, mods: {}, duel: ['chain_lash', 'round_chain', 'rock_throw'], duelMods: {} },
          { until: 0, attacks: ['big_snap', 'round_chain'], signature: 'tide_and_chain', mods: {}, duel: ['big_snap', 'tide_and_chain', 'rock_throw', 'chain_lash'], duelMods: {} },
        ] },
      { runner: 'jason', mountId: 'the_argo', hpMult: 1.05, size: 250, freed: 'flee', saddle: '#3E8A4A',
        freedText: 'The Argo runs on up the road on its sixteen legs. The crew waves.',
        attacks: [
          S('one_sandal', 'One-Sandal Rush', 'stone_anchor', 'rider', 3, { sec: 0.68, len: 290, width: 58 }, { damage: 16, recover: 0.9, knock: 90, lunge: 140 }),
          O('anchor_drop', 'Anchor Drop', 'stone_anchor', 'rider', 8, { shape: 'lane', sec: 0.95 }, { kind: 'own', damage: 14, width: 66, stay: 3.0, tick: 0.5, dps: 8, recover: 0.9, knock: 60, dodge: 'side' }),
          L('rope_sweep', 'Rope Sweep', 'stone_anchor', 'rider', 5, { sec: 0.85, r: 230 }, { damage: 14, knock: 80 }),
          O('clashing_rocks', 'Clashing Rocks', 'symplegades', 'rider', 10, { shape: 'lane', sec: 1.10 }, { kind: 'lanes', lanes: 2, strike: true, waves: 1, gap: 1.1, width: 70, damage: 16, active: 0.15, recover: 1.0, knock: 120, dodge: 'side', openSec: 1.5, openTake: 1.3 }),
          S('bronze_ram', 'Bronze Ram', 'the_argo', 'mount', 5, { sec: 0.95, len: 340, width: 90 }, { damage: 22, recover: 1.3, knock: 200, lunge: 200 }),
          O('bank_of_oars', 'Bank of Oars', 'the_argo', 'mount', 6, { shape: 'lane', sec: 0.95 }, { kind: 'lanes', lanes: 3, waves: 2, gap: 1.2, strike: true, width: 70, low: true, damage: 9, active: 0.12, recover: 0.9, knock: 60, dodge: 'jump' }),
        ],
        phases: [
          { until: 0.50, attacks: ['one_sandal', 'rope_sweep'], signature: null, mods: {}, duel: ['one_sandal', 'clashing_rocks', 'rope_sweep', 'anchor_drop'], duelMods: {}, press: PUSH1, cdMult: 0.85 },
          { until: 0, attacks: ['bronze_ram', 'bank_of_oars'], signature: 'clashing_rocks', mods: {}, duel: ['bronze_ram', 'clashing_rocks', 'bank_of_oars', 'anchor_drop'], duelMods: { clashing_rocks: { waves: 3 } }, press: PUSH2, cdMult: 0.6 },
        ] },
      { runner: 'odysseus', mountId: 'wooden_horse', hpMult: 1.03, size: 250, freed: 'flee', saddle: '#3A3D44',
        freedText: 'The Wooden Horse rolls on by itself, squeaking. A sleepy little owl looks out of the hatch.',
        attacks: [
          S('hot_stake', 'Hot Stake', 'through_the_axes', 'rider', 4, { sec: 0.75, len: 320, width: 54 }, { damage: 18, recover: 1.1, knock: 120, lunge: 150 }),
          O('bag_of_winds', 'Bag of Winds', 'four_winds', 'rider', 5, { shape: 'lane', sec: 0.90 }, { kind: 'lanes', lanes: 2, waves: 1, gap: 0.8, speed: 520, width: 66, damage: 11, active: 0.15, recover: 0.9, knock: 110, dodge: 'side', interruptible: true }),
          L('inland_oar', 'Inland Oar', 'four_winds', 'rider', 5, { sec: 0.85, r: 225, spread: 190 }, { damage: 16, knock: 80 }),
          O('twelve_axes', 'Twelve Axes', 'through_the_axes', 'rider', 10, { shape: 'lane', sec: 1.10 }, { kind: 'own', rounds: 1, gap: 1.3, damage: 22, width: 66, stay: 1.4, tick: 0.5, dps: 8, recover: 0.8, knock: 60, openSec: 1.4, openTake: 1.3, dodge: 'side' }),
          O('men_inside', 'The Men Inside', 'wooden_horse', 'mount', 4, { shape: 'line', sec: 0.72, width: 34 }, { hits: 4, damage: 10, speed: 900, r: 6, followTele: 0.6, active: 0.1, recover: 1.0, knock: 0, dodge: 'side' }),
          R('ramp_drop', 'Ramp Drop', 'wooden_horse', 'mount', 6, { sec: 0.95, r: 140, at: 'front' }, { damage: 16, knock: 100, recover: 1.2, ring: { gaps: 0, speed: 320, maxR: 340, damage: 11 } }),
        ],
        phases: [
          { until: 0.50, attacks: ['hot_stake', 'inland_oar'], signature: null, mods: {}, duel: ['hot_stake', 'twelve_axes', 'inland_oar', 'bag_of_winds'], duelMods: {}, press: { tele: 0.92, recover: 0.6, gap: 0.35 }, cdMult: 0.65 },
          { until: 0, attacks: ['men_inside', 'ramp_drop'], signature: 'twelve_axes', mods: {}, duel: ['men_inside', 'twelve_axes', 'ramp_drop', 'hot_stake', 'bag_of_winds'], duelMods: { twelve_axes: { rounds: 2 } }, press: { tele: 0.86, recover: 0.4, gap: 0.1 }, cdMult: 0.45 },
        ] },
    ];
  };
  // the first rival of a run is fought with this set (BOSS_TIERS, position 1)
  P.easy = {
    perseus: [
      { duel: ['harpe_cut', 'bright_shield', 'low_hook'], duelMods: { bright_shield: { climbSec: 1.1, whiteSec: 1.2 } }, attacks: ['harpe_cut', 'low_hook'] },
      { duel: ['over_shoulder', 'bright_shield', 'air_stamp'], duelMods: { over_shoulder: { hits: 2 }, bright_shield: { climbSec: 1.1, whiteSec: 1.2 } }, attacks: ['over_shoulder', 'air_stamp'] }],
    scylla: [
      { duel: ['lap_snap', 'long_necks', 'tail_slap'], duelMods: { long_necks: { tele: { shape: 'ring', at: 'boss', sec: 1.35, r: 380, r0: 130 } } }, attacks: ['lap_snap', 'tail_slap'] },
      { duel: ['three_bites_down', 'long_necks', 'tail_slap'], duelMods: { three_bites_down: { hits: 2 }, long_necks: { tele: { shape: 'ring', at: 'boss', sec: 1.35, r: 380, r0: 130 } } }, attacks: ['three_bites_down', 'tail_slap'] }],
    andromeda: [
      { duel: ['chain_lash', 'round_chain', 'rock_throw'], duelMods: { round_chain: { hits: 2 } }, attacks: ['chain_lash', 'round_chain'] },
      { duel: ['big_snap', 'round_chain', 'rock_throw'], duelMods: {}, attacks: ['big_snap', 'round_chain'] }],
    jason: [
      { duel: ['one_sandal', 'clashing_rocks', 'rope_sweep'], duelMods: {}, attacks: ['one_sandal', 'rope_sweep'] },
      { duel: ['bronze_ram', 'clashing_rocks', 'bank_of_oars'], duelMods: { bank_of_oars: { waves: 1 }, clashing_rocks: { waves: 2 } }, attacks: ['bronze_ram', 'bank_of_oars'] }],
    odysseus: [
      { duel: ['hot_stake', 'twelve_axes', 'inland_oar'], duelMods: {}, attacks: ['hot_stake', 'inland_oar'] },
      { duel: ['men_inside', 'twelve_axes', 'ramp_drop'], duelMods: { men_inside: { hits: 3 } }, attacks: ['men_inside', 'ramp_drop'] }],
  };

  P.kills = {
    perseus: { id: 'kill_harpe', dur: 4.4, hitAt: 2.9, trauma: 0.5 }, scylla: { id: 'kill_necks', dur: 4.4, hitAt: 2.9, trauma: 0.6 }, andromeda: { id: 'kill_chain', dur: 4.4, hitAt: 2.9, trauma: 0.7 },
    jason: { id: 'kill_rocks', dur: 4.4, hitAt: 2.9, trauma: 0.7 }, odysseus: { id: 'kill_horse', dur: 4.4, hitAt: 2.9, trauma: 0.4 },
  };
  P.betrayals = {
    scylla: { weapon: 'quick_heads', move: 'kill_necks' }, andromeda: { weapon: 'free_chain', move: 'kill_chain' },
    jason: { weapon: 'stone_anchor', move: 'kill_rocks' }, odysseus: { weapon: 'four_winds', move: 'kill_horse' },
  };
  P.betrayalSteps = { scylla: { back: 40 }, andromeda: { back: 60 }, jason: { back: 60 }, odysseus: { back: 70 } };
  P.ult = { scylla: { label: 'ALL SIX', sound: 'roar' }, andromeda: { label: 'CALL CETUS', sound: 'roar' }, jason: { label: 'ABOARD THE ARGO', sound: 'wind' }, odysseus: { label: 'THE GIFT HORSE', sound: 'metal' } };   // the sound also picks what bursts out of the road round the hero (art_fx.js, ultGround): men in armour, a bell and gold light, not fire
  P.reveal = {
    scylla: { style: 'strike', steps: [1, 2, 4], fx: ['neck_fan', 'water_ring'] }, andromeda: { style: 'strike', steps: [1, 2, 4], fx: ['chain_spiral', 'star_burst'], fit: 0.87 },
    jason: { style: 'strike', steps: [1, 2, 4], fx: ['fleece_shine', 'water_ring'], fit: 0.95 }, odysseus: { style: 'cast', steps: [1, 2, 1, 2], fx: ['wind_spiral', 'arrow_streak'] },
  };
  P.summon = { rare: ['andromeda', 'jason'], epic: ['scylla', 'odysseus'] };
  P.talk = {
    perseus: ['I only need to look at you in the mirror.', 'Good. I hate working alone.'], scylla: ['Six mouths. One supper.', 'They like you. That is new.'],
    andromeda: ['I was the bait. Never again.', 'Nobody has to save me. But you may come.'], jason: ['Take an oar or get out of the way.', 'There is a bench free on the Argo.'],
    odysseus: ['My name? Nobody.', 'I have a plan. It has wheels.'],
  };
  P.news = 'New at Summon: Scylla, Andromeda, Jason and Odysseus, the new rivals of the Ocean.';

  (G.RIVAL_PACKS = G.RIVAL_PACKS || []).push(P);
})(window.G = window.G || {});
