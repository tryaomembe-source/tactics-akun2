// board.js — terrain, the two chapter maps, movement ranges and paths.
// The board is a 12x9 grid. Terrain is where positioning becomes a plan:
// forest hides, hills extend bows, forts mend, rivers funnel everyone
// through the bridge, and ember cracks punish anyone who lingers.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 72;

export const TERRAIN = {
  '.': { name: 'Ashen plain', cost: 1, avoid: 0, defense: 0, blurb: 'Open ash. No cover, no mercy.' },
  'F': { name: 'Charwood forest', cost: 2, avoid: 25, defense: 1, blurb: 'Burnt pines: +25 avoid, +1 defense, costs 2 to enter.' },
  'H': { name: 'Cinder hill', cost: 2, avoid: 10, defense: 1, blurb: 'High ground: +10 avoid, +15 hit, +1 range for bows and spells.' },
  '~': { name: 'Ember river', cost: 99, avoid: 0, defense: 0, blurb: 'Molten runoff. Nothing crosses here.' },
  '=': { name: 'Stone bridge', cost: 1, avoid: 0, defense: 0, blurb: 'The only dry crossing. Hold it or lose the ford.' },
  'K': { name: 'Warden fort', cost: 1, avoid: 20, defense: 3, blurb: 'Old watch-post: +20 avoid, +3 defense, heals 5 HP each turn.' },
  '*': { name: 'Ember crack', cost: 1, avoid: 0, defense: 0, blurb: 'Glowing fissure: ending a turn here burns for 4 HP.' },
  'R': { name: 'Basalt rock', cost: 99, avoid: 0, defense: 0, blurb: 'Fused basalt. Impassable.' },
};

// Chapter maps as rows of terrain glyphs, west (heroes) to east (raiders).
export const CHAPTERS = [
  {
    title: 'Chapter 1 · The Broken Ford',
    objective: 'Rout the ash raiders — defeat every enemy.',
    rows: [
      '..F...~~..F.',
      '.F..H.~~.F..',
      '....F.~~..H.',
      '.K....==....',
      '...F..~~.F..',
      '..H...~~....',
      '.F....~~.H.F',
      '....F.~~....',
      '..F...~~..K.',
    ],
    heroes: [[1, 3], [0, 4], [1, 5], [0, 2], [2, 4]],
    foes: [
      ['raider', 8, 3], ['raider', 9, 5], ['brute', 10, 4], ['hexer', 11, 2],
      ['slinger', 9, 1], ['wolf', 8, 6], ['wolf', 10, 7],
    ],
  },
  {
    title: 'Chapter 2 · The Warlord\'s Kiln',
    objective: 'Break the Warlord\'s warband — defeat every enemy.',
    rows: [
      '.F..R....F..',
      '...F..**..H.',
      '.H....**..F.',
      '....F.....K.',
      '.K...**.....',
      '....F..**F..',
      '..H....**...',
      '.F...R....F.',
      '....F....H..',
    ],
    heroes: [[1, 4], [0, 3], [1, 6], [0, 5], [2, 4]],
    foes: [
      ['raider', 8, 2], ['raider', 8, 6], ['brute', 9, 4], ['hexer', 11, 1],
      ['slinger', 10, 7], ['wolf', 7, 4], ['wolf', 9, 0], ['warlord', 11, 4],
    ],
  },
];

export const key = (x, y) => x + ',' + y;
export const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function terrainAt(chapter, x, y) {
  return TERRAIN[chapter.rows[y][x]];
}
export function glyphAt(chapter, x, y) {
  return chapter.rows[y][x];
}

// Dijkstra over terrain costs. `blocked` holds keys of tiles occupied by
// opposing units (cannot pass or stop); allies may be passed, not stopped on.
export function movementRange(chapter, unit, units) {
  const start = key(unit.x, unit.y);
  const dist = new Map([[start, 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  const occupied = new Map();
  for (const u of units) if (u.alive && u !== unit) occupied.set(key(u.x, u.y), u);
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBoard(nx, ny)) continue;
      const step = terrainAt(chapter, nx, ny).cost;
      if (step >= 99) continue;
      const occ = occupied.get(key(nx, ny));
      if (occ && occ.side !== unit.side) continue;
      const nd = d + step;
      if (nd > unit.move) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  // Stopping tiles: reachable and not occupied by anyone else.
  const stops = new Map();
  for (const [k, d] of dist) {
    if (k === start || !occupied.has(k)) stops.set(k, d);
  }
  return { stops, prev };
}

export function pathTo(range, unit, tx, ty) {
  const path = [];
  let cur = key(tx, ty);
  const start = key(unit.x, unit.y);
  while (cur && cur !== start) {
    const [x, y] = cur.split(',').map(Number);
    path.unshift({ x, y });
    cur = range.prev.get(cur);
  }
  return path;
}

// Every tile a unit could strike from a given tile, honouring hill range.
export function attackTilesFrom(chapter, unit, x, y) {
  const bonus = glyphAt(chapter, x, y) === 'H' && unit.range[1] > 1 ? 1 : 0;
  const tiles = [];
  for (let ty = 0; ty < ROWS; ty++) {
    for (let tx = 0; tx < COLS; tx++) {
      const d = manhattan(x, y, tx, ty);
      if (d >= unit.range[0] && d <= unit.range[1] + bonus) tiles.push({ x: tx, y: ty });
    }
  }
  return tiles;
}

// Threat union: all tiles any foe could hit next phase (shown on hover of
// the End Turn button and used by the AI to value safe ground).
export function threatTiles(chapter, foes, units) {
  const set = new Set();
  for (const foe of foes) {
    if (!foe.alive) continue;
    const range = movementRange(chapter, foe, units);
    for (const k of range.stops.keys()) {
      const [x, y] = k.split(',').map(Number);
      for (const t of attackTilesFrom(chapter, foe, x, y)) set.add(key(t.x, t.y));
    }
  }
  return set;
}
