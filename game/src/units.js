// units.js — hero and raider classes: stats, silhouettes, abilities.
// Each class reads at a glance: plume, hood, pointed hat, halo circlet,
// wolf ears; brute bulk, raider hood, hexer horns, slinger cap, warlord crown.

export const CLASSES = {
  knight: {
    name: 'Ser Branna', title: 'Knight of the Ford', side: 'hero', glyph: '♞',
    hp: 34, atk: 11, def: 6, move: 4, range: [1, 1], hit: 88, crit: 6,
    color: '#57b8ff', dark: '#1d4e79', weapon: 'Oathblade',
    ability: { name: 'Shieldwall', cooldown: 3, text: 'Shieldwall: Branna and adjacent allies take 4 less damage until next turn.' },
  },
  archer: {
    name: 'Tovin', title: 'Ashwood Archer', side: 'hero', glyph: '➶',
    hp: 24, atk: 10, def: 3, move: 5, range: [2, 3], hit: 90, crit: 14,
    color: '#7ed957', dark: '#2e5d1e', weapon: 'Charwood bow',
    ability: { name: 'Volley', cooldown: 3, text: 'Volley: rain arrows on a tile and its neighbours at 70% power.' },
  },
  pyro: {
    name: 'Mirela', title: 'Pyromancer', side: 'hero', glyph: '✦',
    hp: 22, atk: 13, def: 2, move: 4, range: [1, 2], hit: 84, crit: 10,
    color: '#ff8a3d', dark: '#7a3410', weapon: 'Ember staff',
    ability: { name: 'Fireball', cooldown: 3, text: 'Fireball: blast a 3x3 area; centre takes full, edges take half.' },
  },
  cleric: {
    name: 'Sister Ansel', title: 'Cleric of the Dawn', side: 'hero', glyph: '✚',
    hp: 26, atk: 9, def: 4, move: 4, range: [1, 2], hit: 86, crit: 4,
    color: '#ffd166', dark: '#7a5a12', weapon: 'Dawn mace',
    ability: { name: 'Mend', cooldown: 2, text: 'Mend: restore 14 HP to an ally within 3 tiles (or herself).' },
  },
  scout: {
    name: 'Wren', title: 'Vale Scout', side: 'hero', glyph: '♟',
    hp: 25, atk: 9, def: 3, move: 7, range: [1, 1], hit: 92, crit: 18,
    color: '#c792ff', dark: '#4c2a7a', weapon: 'Twin knives',
    ability: { name: 'Mark', cooldown: 2, text: 'Mark: paint a foe within 4 tiles — allies gain +25 hit and +4 damage against it.' },
  },
  raider: {
    name: 'Ash Raider', title: 'Raider', side: 'foe', glyph: '⚔',
    hp: 24, atk: 10, def: 3, move: 5, range: [1, 1], hit: 82, crit: 8,
    color: '#ff5d5d', dark: '#6e1f1f', weapon: 'Notched axe',
    ability: null,
  },
  brute: {
    name: 'Cinder Brute', title: 'Brute', side: 'foe', glyph: '♜',
    hp: 40, atk: 14, def: 5, move: 3, range: [1, 1], hit: 76, crit: 5,
    color: '#e05252', dark: '#571616', weapon: 'Kiln hammer',
    ability: null,
  },
  hexer: {
    name: 'Hexweaver', title: 'Hexweaver', side: 'foe', glyph: '☾',
    hp: 20, atk: 12, def: 1, move: 4, range: [1, 2], hit: 84, crit: 8,
    color: '#ff7ab6', dark: '#6e2147', weapon: 'Ash hex',
    ability: null,
  },
  slinger: {
    name: 'Stone Slinger', title: 'Slinger', side: 'foe', glyph: '◎',
    hp: 21, atk: 9, def: 2, move: 5, range: [2, 3], hit: 85, crit: 10,
    color: '#ffa94d', dark: '#6e4210', weapon: 'Basalt sling',
    ability: null,
  },
  wolf: {
    name: 'Ember Wolf', title: 'Ember Wolf', side: 'foe', glyph: '♘',
    hp: 20, atk: 10, def: 2, move: 7, range: [1, 1], hit: 88, crit: 12,
    color: '#ff6b4a', dark: '#5f2413', weapon: 'Fangs',
    ability: null,
  },
  warlord: {
    name: 'Warlord Kharz', title: 'Warlord of the Kiln', side: 'foe', glyph: '♛',
    hp: 48, atk: 15, def: 6, move: 4, range: [1, 1], hit: 86, crit: 10,
    color: '#ff3d5e', dark: '#4d0f1e', weapon: 'Kilnbrand',
    ability: null,
  },
};

let nextId = 1;
export function makeUnit(classId, x, y) {
  const c = CLASSES[classId];
  return {
    id: nextId++, classId, name: c.name, title: c.title, side: c.side,
    glyph: c.glyph, color: c.color, dark: c.dark, weapon: c.weapon,
    x, y, drawX: x, drawY: y,
    maxHp: c.hp, hp: c.hp, atk: c.atk, def: c.def, move: c.move,
    range: c.range, hit: c.hit, crit: c.crit,
    ability: c.ability, cooldown: 0,
    alive: true, acted: false, moved: false,
    marked: 0, guarded: 0, flash: 0, lungeX: 0, lungeY: 0, bobSeed: Math.random() * 6.28,
  };
}

export const HERO_ORDER = ['knight', 'archer', 'pyro', 'cleric', 'scout'];
