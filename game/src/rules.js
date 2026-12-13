// rules.js — the board, the armies and the law of the island.
// Pure game logic: terrain, unit classes, movement reach, damage maths,
// skills and the ember host's battle-brain. Rendering lives elsewhere.
'use strict';
window.EF = window.EF || {};

EF.COLS = 9;
EF.ROWS = 7;

// Terrain legend: '.' plain, '^' high ground (+3 attack, +1 range for
// ranged units), '~' lava (impassable), 'C' crystal cover (-3 damage taken).
EF.TERRAIN_ROWS = [
  '..C.^..C.',
  '.^..~..^.',
  '...C.C...',
  '.~..^..~.',
  '...C.C...',
  '.^..~..^.',
  '..C.^..C.',
];
EF.TERRAIN_NAME = { '.': 'Plain', '^': 'High ground', '~': 'Lava', 'C': 'Crystal cover' };

EF.CLASSES = {
  knight: { title: 'Knight', role: 'Crystal Vanguard', hp: 36, move: 3, atk: 11,
    rangeMin: 1, rangeMax: 1, hit: 92,
    skill: { name: 'Aegis Slam', cd: 3, kind: 'strike', power: 15, rangeMin: 1, rangeMax: 1,
      desc: 'A shield-first slam for 15 damage that stuns: the foe loses its next turn.' } },
  archer: { title: 'Archer', role: 'Crystal Longbow', hp: 23, move: 3, atk: 9,
    rangeMin: 2, rangeMax: 3, hit: 88,
    skill: { name: 'Piercing Volley', cd: 3, kind: 'strike', power: 13, rangeMin: 2, rangeMax: 4,
      desc: 'A crystal-tipped arrow at range 2-4 for 13 damage, ignoring crystal cover.' } },
  mage: { title: 'Mage', role: 'Crystal Embercaller', hp: 21, move: 2, atk: 10,
    rangeMin: 1, rangeMax: 2, hit: 90,
    skill: { name: 'Ember Nova', cd: 3, kind: 'nova', power: 9, rangeMin: 1, rangeMax: 2,
      desc: 'Detonate a tile within 2: every foe on or beside it takes 9 damage.' } },
  cleric: { title: 'Cleric', role: 'Crystal Dawnkeeper', hp: 25, move: 3, atk: 6,
    rangeMin: 1, rangeMax: 2, hit: 90,
    skill: { name: 'Dawn Mend', cd: 2, kind: 'heal', power: 13, rangeMin: 0, rangeMax: 2,
      desc: 'Restore 13 health to an ally within 2 tiles (or to the cleric).' } },
  brute: { title: 'Brute', role: 'Ember Mauler', hp: 38, move: 3, atk: 11,
    rangeMin: 1, rangeMax: 1, hit: 90,
    skill: { name: 'Magma Slam', cd: 3, kind: 'strike', power: 15, rangeMin: 1, rangeMax: 1,
      desc: 'A molten slam for 15 damage that stuns.' } },
  spitter: { title: 'Spitter', role: 'Ember Venomspit', hp: 23, move: 3, atk: 9,
    rangeMin: 2, rangeMax: 3, hit: 86,
    skill: { name: 'Cinder Spit', cd: 3, kind: 'strike', power: 13, rangeMin: 2, rangeMax: 4,
      desc: 'A cinder glob at range 2-4 for 13 damage, ignoring crystal cover.' } },
  pyromancer: { title: 'Pyromancer', role: 'Ember Pyromancer', hp: 21, move: 2, atk: 10,
    rangeMin: 1, rangeMax: 2, hit: 88,
    skill: { name: 'Caldera Nova', cd: 3, kind: 'nova', power: 9, rangeMin: 1, rangeMax: 2,
      desc: 'Detonate a tile within 2: every foe on or beside it takes 9 damage.' } },
  acolyte: { title: 'Acolyte', role: 'Ember Ashpriest', hp: 25, move: 3, atk: 6,
    rangeMin: 1, rangeMax: 2, hit: 88,
    skill: { name: 'Ash Mend', cd: 2, kind: 'heal', power: 13, rangeMin: 0, rangeMax: 2,
      desc: 'Restore 13 health to an ally within 2 tiles.' } },
};

const PLAYER_DEPLOY = [
  ['knight', 1, 3], ['archer', 0, 1], ['mage', 0, 5], ['cleric', 0, 3],
];
const FOE_DEPLOY = {
  easy: [['brute', 7, 3], ['spitter', 8, 1], ['pyromancer', 8, 5]],
  normal: [['brute', 7, 3], ['spitter', 8, 1], ['pyromancer', 8, 5], ['acolyte', 8, 3]],
  hard: [['brute', 7, 3], ['spitter', 8, 1], ['pyromancer', 8, 5], ['acolyte', 8, 3], ['brute', 7, 0]],
};
const FOE_SCALE = { easy: 0.85, normal: 1.0, hard: 1.18 };

let nextId = 1;
function makeUnit(side, cls, x, y, scale) {
  const base = EF.CLASSES[cls];
  const hp = Math.round(base.hp * scale);
  return {
    id: nextId++, side, cls, x, y, ax: x, ay: y,
    title: base.title, role: base.role,
    hp, maxHp: hp, move: base.move,
    atk: Math.max(1, Math.round(base.atk * scale)),
    rangeMin: base.rangeMin, rangeMax: base.rangeMax, hit: base.hit,
    skill: { ...base.skill, power: Math.round(base.skill.power * scale), readyIn: 0 },
    moved: false, acted: false, stunned: false, dead: false, flash: 0, bobSeed: Math.random() * 6.28,
  };
}

EF.newBattle = function newBattle(difficulty) {
  nextId = 1;
  const units = PLAYER_DEPLOY.map(([cls, x, y]) => makeUnit('crystal', cls, x, y, 1));
  for (const [cls, x, y] of FOE_DEPLOY[difficulty]) {
    units.push(makeUnit('ember', cls, x, y, FOE_SCALE[difficulty]));
  }
  return {
    phase: 'title', difficulty, turn: 1, units,
    selectedId: null, mode: 'move', hover: null, busy: false,
    effects: [], floaters: [], banner: null, winner: null,
    stats: { dealt: 0, taken: 0, kills: 0, healed: 0 },
    log: [], shake: 0, frozenTime: null,
  };
};

EF.terrainAt = (x, y) => EF.TERRAIN_ROWS[y][x];
EF.inBoard = (x, y) => x >= 0 && x < EF.COLS && y >= 0 && y < EF.ROWS;
EF.manhattan = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
EF.unitAt = (state, x, y) => state.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
EF.alive = (state, side) => state.units.filter((u) => !u.dead && u.side === side);

// Breadth-first reach: every tile the unit can end its move on, with the
// path that gets there. Lava and other bodies block the way entirely.
EF.reachable = function reachable(state, unit) {
  const key = (x, y) => y * EF.COLS + x;
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const parent = new Map();
  const queue = [{ x: unit.x, y: unit.y }];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist.get(key(cur.x, cur.y));
    if (d >= unit.move) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (!EF.inBoard(nx, ny) || dist.has(key(nx, ny))) continue;
      if (EF.terrainAt(nx, ny) === '~') continue;
      const body = EF.unitAt(state, nx, ny);
      if (body && body.id !== unit.id) continue;
      dist.set(key(nx, ny), d + 1);
      parent.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  const tiles = [];
  for (const [k, d] of dist) {
    if (d === 0) continue;
    const x = k % EF.COLS, y = Math.floor(k / EF.COLS);
    const path = [];
    let node = { x, y };
    while (node && !(node.x === unit.x && node.y === unit.y)) {
      path.unshift(node);
      node = parent.get(key(node.x, node.y));
    }
    tiles.push({ x, y, dist: d, path });
  }
  return tiles;
};

// High ground stretches a ranged unit's reach by one and sharpens any blow.
EF.effectiveRange = function effectiveRange(unit, fromTile) {
  const tile = fromTile || unit;
  const high = EF.terrainAt(tile.x, tile.y) === '^';
  const bonus = high && unit.rangeMax > 1 ? 1 : 0;
  return { min: unit.rangeMin, max: unit.rangeMax + bonus };
};

EF.foesInRange = function foesInRange(state, unit, fromTile) {
  const tile = fromTile || unit;
  const range = EF.effectiveRange(unit, tile);
  return EF.alive(state, unit.side === 'crystal' ? 'ember' : 'crystal')
    .filter((foe) => {
      const d = Math.abs(foe.x - tile.x) + Math.abs(foe.y - tile.y);
      return d >= range.min && d <= range.max;
    });
};

// The honest numbers shown before a blow lands: base power, high-ground
// bonus, crystal-cover reduction, and the ±2 swing every strike carries.
EF.previewDamage = function previewDamage(attacker, defender, power, ignoreCover) {
  let dmg = power;
  if (EF.terrainAt(attacker.x, attacker.y) === '^') dmg += 3;
  if (!ignoreCover && EF.terrainAt(defender.x, defender.y) === 'C') dmg -= 3;
  dmg = Math.max(1, dmg);
  return { low: Math.max(1, dmg - 2), high: dmg + 2, mid: dmg, hit: attacker.hit };
};

EF.rollDamage = function rollDamage(attacker, defender, power, ignoreCover) {
  const preview = EF.previewDamage(attacker, defender, power, ignoreCover);
  if (Math.random() * 100 >= preview.hit) return { amount: 0, missed: true, crit: false };
  let amount = preview.mid + Math.floor(Math.random() * 5) - 2;
  const crit = Math.random() < 0.1;
  if (crit) amount = Math.round(amount * 1.5);
  return { amount: Math.max(1, amount), missed: false, crit };
};

// Victory grade: speed and survivors decide the letter the island remembers.
EF.gradeFor = function gradeFor(state) {
  const survivors = EF.alive(state, 'crystal').length;
  const score = survivors * 30 - state.turn * 4 + (state.winner === 'crystal' ? 40 : 0);
  if (state.winner !== 'crystal') return 'C';
  if (score >= 128) return 'S';
  if (score >= 104) return 'A';
  if (score >= 78) return 'B';
  return 'C';
};

// ---- The ember battle-brain ---------------------------------------------
// For one foe, weigh every reachable tile: can it strike from there, whom
// would it hurt most (focus the wounded, finish the killable), does its
// skill change the answer, and if nothing is in reach, which tile closes
// the distance while keeping out of the heroes' easiest replies?
EF.planFoeTurn = function planFoeTurn(state, foe) {
  const heroes = EF.alive(state, 'crystal');
  const allies = EF.alive(state, 'ember');
  const stands = [{ x: foe.x, y: foe.y, path: [] }, ...EF.reachable(state, foe)];

  // A wounded ally pulls the ashpriest's mend before any attack.
  if (foe.skill.kind === 'heal' && foe.skill.readyIn === 0) {
    const hurt = allies.filter((a) => a.hp <= a.maxHp * 0.55)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) {
      const stand = stands
        .filter((s) => Math.abs(hurt.x - s.x) + Math.abs(hurt.y - s.y) <= foe.skill.rangeMax)
        .sort((a, b) => a.path.length - b.path.length)[0];
      if (stand) return { stand, action: { kind: 'heal', target: hurt } };
    }
  }

  let best = null;
  for (const stand of stands) {
    const ghost = { ...foe, x: stand.x, y: stand.y };
    for (const hero of heroes) {
      const d = EF.manhattan(ghost, hero);
      const range = EF.effectiveRange(foe, stand);
      const options = [];
      if (d >= range.min && d <= range.max) options.push({ kind: 'attack', power: foe.atk });
      if (foe.skill.readyIn === 0 && foe.skill.kind === 'strike'
        && d >= foe.skill.rangeMin && d <= foe.skill.rangeMax) {
        options.push({ kind: 'skill', power: foe.skill.power });
      }
      for (const opt of options) {
        const preview = EF.previewDamage(ghost, hero, opt.power, opt.kind === 'skill');
        let score = preview.mid * 2 + (hero.maxHp - hero.hp) * 0.55;
        if (preview.mid >= hero.hp) score += 60;               // finish them
        if (hero.cls === 'cleric' || hero.cls === 'mage') score += 7; // kill the fragile
        if (EF.terrainAt(stand.x, stand.y) === '^') score += 4;
        if (EF.terrainAt(stand.x, stand.y) === 'C') score += 3;
        score -= stand.path.length * 0.4;
        if (!best || score > best.score) {
          best = { score, stand, action: { kind: opt.kind, target: hero } };
        }
      }
      // A nova that catches two heroes beats any single blow.
      if (foe.skill.readyIn === 0 && foe.skill.kind === 'nova'
        && d >= foe.skill.rangeMin && d <= foe.skill.rangeMax) {
        const caught = heroes.filter((h) => EF.manhattan(h, hero) <= 1);
        const score = caught.length * foe.skill.power * 2 + 6 - stand.path.length * 0.4;
        if (!best || score > best.score) {
          best = { score, stand, action: { kind: 'nova', tile: { x: hero.x, y: hero.y } } };
        }
      }
    }
  }
  if (best) return best;

  // Nothing in reach: advance on the nearest hero, preferring cover and
  // high ground, and never ending the move boxed against the lava.
  let advance = null;
  for (const stand of stands) {
    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - stand.x) + Math.abs(h.y - stand.y)));
    let score = -nearest * 10 - stand.path.length * 0.3;
    if (EF.terrainAt(stand.x, stand.y) === 'C') score += 2.5;
    if (EF.terrainAt(stand.x, stand.y) === '^') score += 2;
    if (!advance || score > advance.score) advance = { score, stand, action: { kind: 'wait' } };
  }
  return advance;
};
