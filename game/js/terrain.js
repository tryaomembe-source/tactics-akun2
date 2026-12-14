// terrain.js — the sky-island tiles of the Nimbus Isles.
// Every tile type carries gameplay numbers (move cost, defence, evasion,
// elevation, healing) AND its render palette, so the board the player sees
// is exactly the board the engine simulates. Map strings in missions.js
// use the single-letter keys below.

export const TERRAIN = {
  '.': { id: 'meadow',  name: 'Sun Meadow',    cost: 1, def: 0, eva: 0,  elev: 0, top: '#8fe388', side: '#5da85c', edge: '#6fc46a', desc: 'Open grass. No bonus.' },
  'f': { id: 'blossom', name: 'Blossom Grove', cost: 2, def: 1, eva: 15, elev: 0, top: '#ffb7d5', side: '#c97ba3', edge: '#f79ec4', desc: 'Petals hide you: +1 DEF, +15 EVA. Costs 2 to enter.' },
  'c': { id: 'crystal', name: 'Crystal Shelf', cost: 1, def: 2, eva: 0,  elev: 1, top: '#a5e8ff', side: '#5aa7c9', edge: '#7fd4f5', desc: 'Raised crystal: +2 DEF, high ground (+10 HIT, +2 DMG).' },
  'h': { id: 'perch',   name: 'Sky Perch',     cost: 2, def: 1, eva: 10, elev: 2, top: '#ffe29a', side: '#c99a4e', edge: '#ffd166', desc: 'Highest perch: +1 DEF, +10 EVA, high ground. Costs 2.' },
  'w': { id: 'pond',    name: 'Sky Pond',      cost: 2, def: 0, eva: -10, elev: 0, top: '#5ec8e6', side: '#2f7fa8', edge: '#8fdcf5', desc: 'Shallow sky-water: -10 EVA, costs 2. Flyers ignore it.' },
  'b': { id: 'bridge',  name: 'Cloud Bridge',  cost: 1, def: 0, eva: 5,  elev: 0, top: '#ffffff', side: '#c9d8e8', edge: '#e8f2fb', desc: 'Puffed cloud walkway: +5 EVA.' },
  'd': { id: 'depot',   name: 'Mail Depot',    cost: 1, def: 1, eva: 0,  elev: 0, top: '#ffd6a5', side: '#c98a4e', edge: '#ffbf80', heal: 6, desc: 'A courier depot: +1 DEF, restores 6 HP at turn start.' },
  'v': { id: 'vent',    name: 'Wind Vent',     cost: 1, def: 0, eva: 20, elev: 1, top: '#c3f7e8', side: '#6ab8a3', edge: '#93ecd4', desc: 'Updraft: +20 EVA and high ground while you ride it.' },
  'r': { id: 'rock',    name: 'Storm Rock',    cost: 99, def: 0, eva: 0, elev: 1, top: '#9aa7c7', side: '#5d6b8f', edge: '#7c8db3', blocked: true, desc: 'Impassable storm rock. Blocks ground movement.' },
  ' ': { id: 'void',    name: 'Open Sky',      cost: 99, def: 0, eva: 0,  elev: -1, top: '#bfe9ff', side: '#bfe9ff', edge: '#bfe9ff', void: true, desc: 'No island here — only flyers may cross.' },
};

export const terrainAt = (map, x, y) =>
  TERRAIN[(map[y] && map[y][x]) || ' '] || TERRAIN[' '];

// Status effects: applied by skills, ticked at the owner's turn start.
// `mods` feed straight into the combat forecast so the UI never lies.
export const STATUSES = {
  soaked:   { name: 'Soaked',   icon: '💧', color: '#2f9fd8', turns: 2, mods: { eva: -15 }, desc: '-15 EVA; lightning deals +50%.' },
  gusted:   { name: 'Gusted',   icon: '🌀', color: '#39c2a5', turns: 1, mods: { move: -2 }, desc: '-2 MOV next turn.' },
  rooted:   { name: 'Rooted',   icon: '🌸', color: '#e56ba7', turns: 1, mods: { move: -99 }, desc: 'Cannot move next turn.' },
  shielded: { name: 'Shielded', icon: '🛡', color: '#f2b134', turns: 2, mods: { def: 3 }, desc: '+3 DEF.' },
  inspired: { name: 'Inspired', icon: '✉', color: '#ff7f51', turns: 2, mods: { atk: 3, crit: 10 }, desc: '+3 ATK, +10 CRIT.' },
  dazed:    { name: 'Dazed',    icon: '✦', color: '#8e6cc8', turns: 2, mods: { hit: -25 }, desc: '-25 HIT.' },
  regen:    { name: 'Regen',    icon: '♥', color: '#3fbf72', turns: 3, mods: {}, healPerTurn: 5, desc: 'Restores 5 HP each turn.' },
};
