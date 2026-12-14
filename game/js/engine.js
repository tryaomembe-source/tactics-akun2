// engine.js — the rules heart of SKYPOST.
// Individual initiative turn order, Dijkstra movement over terrain costs,
// a combat forecast that resolution then honours exactly, counterattacks,
// status ticks, depot healing, XP/levels, reinforcements, weather rules,
// relic modifiers and enemy-intent telegraphs. Pure logic, no rendering:
// render.js only ever draws what this module computed.

import { CLASSES, SQUAD_ORDER } from './classes.js';
import { ENEMIES } from './enemies.js';
import { SKILLS } from './skills.js';
import { TERRAIN, STATUSES, terrainAt } from './terrain.js';
import { MISSIONS } from './missions.js';
import { relicMods } from './relics.js';

export const W = 12, H = 9;
export const DIFFICULTY = {
  story:  { name: 'Story',  enemyHp: 0.8,  enemyAtk: -1 },
  normal: { name: 'Normal', enemyHp: 1.0,  enemyAtk: 0 },
  master: { name: 'Master', enemyHp: 1.25, enemyAtk: 2 },
};

export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let uid = 1;
function makeUnit(side, defId, def, x, y, level, mods) {
  const hp = Math.round((def.hp + (mods.hp || 0)) * (mods.hpScale || 1)) + (level - 1) * 3;
  return {
    id: uid++, side, defId, name: def.name, role: def.role, x, y,
    hp, maxhp: hp,
    atk: def.atk + (level - 1) + (mods.atk || 0),
    def: def.def + Math.floor((level - 1) / 2),
    spd: def.spd, mov: def.mov, range: def.range, hit: def.hit, crit: def.crit,
    fly: !!def.fly, weapon: def.weapon, hat: def.hat,
    color: def.color, accent: def.accent, skills: [...def.skills],
    brain: def.brain || 'hero', boss: !!def.boss, xpValue: def.xp || 0,
    level, xp: 0, cds: {}, statuses: {}, moved: false, acted: false, alive: true,
  };
}

export function newBattle(routeIndex, opts = {}) {
  uid = 1;
  const mission = MISSIONS[routeIndex];
  const difficulty = opts.difficulty || 'normal';
  const diff = DIFFICULTY[difficulty];
  const owned = opts.relics || [];
  const mods = relicMods(owned);
  const levels = opts.levels || {};
  const state = {
    routeIndex, mission, difficulty, relics: owned, mods,
    map: mission.map, units: [], round: 1, queue: [], qi: 0,
    log: [`${mission.name} — ${mission.objective}.`],
    floaters: [], over: null, kills: 0, turnsTaken: 0,
    rand: rng(opts.seed || 1234567),
    spawnedWaves: new Set(),
  };
  const squad = SQUAD_ORDER.slice(0, mission.squad);
  squad.forEach((classId, i) => {
    const [x, y] = mission.heroes[i];
    state.units.push(makeUnit('hero', classId, CLASSES[classId], x, y, levels[classId] || 1, mods));
  });
  for (const e of mission.enemies) {
    const u = makeUnit('enemy', e.type, ENEMIES[e.type], e.x, e.y, 1 + Math.floor(routeIndex / 2),
      { hpScale: diff.enemyHp, atk: diff.enemyAtk });
    state.units.push(u);
  }
  if (mission.weather === 'rain') {
    for (const u of state.units) u.statuses.soaked = 2;
    state.log.push('Rain! Every unit starts Soaked (-15 EVA).');
  }
  rebuildQueue(state);
  computeIntents(state);
  return state;
}

export const unitAt = (state, x, y) => state.units.find((u) => u.alive && u.x === x && u.y === y);
export const active = (state) => state.units.find((u) => u.id === state.queue[state.qi]);
export const heroes = (state) => state.units.filter((u) => u.alive && u.side === 'hero');
export const foes = (state) => state.units.filter((u) => u.alive && u.side === 'enemy');
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function eff(state, u) {
  const e = { atk: u.atk, def: u.def, spd: u.spd, mov: u.mov, hit: u.hit, crit: u.crit, eva: 0 };
  for (const [id] of Object.entries(u.statuses)) {
    const m = STATUSES[id].mods;
    for (const k of Object.keys(m)) e[k] = (e[k] || 0) + m[k];
  }
  if (u.side === 'hero') {
    e.def += state.mods.def || 0;
    e.hit += state.mods.hit || 0;
    e.crit += state.mods.crit || 0;
    e.spd += state.mods.spd || 0;
    e.mov += state.mods.mov || 0;
  }
  if ((state.mission.weather === 'windy' || state.mission.weather === 'storm') && u.fly) e.mov += 1;
  e.mov = Math.max(0, e.mov);
  return e;
}

function rebuildQueue(state) {
  state.queue = state.units.filter((u) => u.alive)
    .sort((a, b) => eff(state, b).spd - eff(state, a).spd || a.id - b.id)
    .map((u) => u.id);
  state.qi = 0;
}

// Dijkstra over terrain costs. Flyers pay 1 everywhere and may hover over
// void/rock; nobody may end a move on an occupied or impassable tile.
export function moveTiles(state, u) {
  const budget = eff(state, u).mov;
  const best = new Map([[`${u.x},${u.y}`, 0]]);
  const frontier = [[u.x, u.y, 0]];
  while (frontier.length) {
    frontier.sort((a, b) => a[2] - b[2]);
    const [x, y, c] = frontier.shift();
    if (c > best.get(`${x},${y}`)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      const t = terrainAt(state.map, nx, ny);
      if (!u.fly && (t.blocked || t.void)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== u.side) continue; // cannot pass through foes
      const nc = c + (u.fly ? 1 : t.cost);
      if (nc > budget) continue;
      const key = `${nx},${ny}`;
      if (nc < (best.get(key) ?? Infinity)) { best.set(key, nc); frontier.push([nx, ny, nc]); }
    }
  }
  const tiles = [];
  for (const [key, cost] of best) {
    const [x, y] = key.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ.id !== u.id) continue;
    const t = terrainAt(state.map, x, y);
    if (!u.fly && (t.blocked || t.void)) continue;
    tiles.push({ x, y, cost });
  }
  return tiles;
}

export const inRange = (range, d) => d >= range[0] && d <= range[1];

// The forecast the UI shows — and resolution uses the identical numbers.
export function forecast(state, att, def, skillId) {
  const sk = skillId ? SKILLS[skillId] : null;
  const ea = eff(state, att), ed = eff(state, def);
  const ta = terrainAt(state.map, att.x, att.y);
  const td = terrainAt(state.map, def.x, def.y);
  const range = sk ? sk.range : att.range;
  const d = dist(att, def);
  let power = ea.atk + (sk ? sk.power : 0);
  if (ta.elev > td.elev) power += 2;                       // high ground
  if (sk && (skillId === 'chainBolt' || skillId === 'boraTempest')) {
    if (def.statuses.soaked) power = Math.round(power * 1.5);
    if (state.mission.weather === 'storm') power = Math.round(power * 1.25);
  }
  let defTotal = ed.def + td.def;
  if (state.mission.weather === 'hail' && (td.id === 'crystal' || td.id === 'perch')) defTotal += 1;
  const dmg = Math.max(1, power - defTotal);
  let hit = (sk ? sk.hit : ea.hit) + (ta.elev > td.elev ? 10 : 0) - td.eva - ed.eva;
  if (range[1] >= 3 && state.mission.weather === 'windy') hit -= 10;
  if (range[1] >= 3 && state.mission.weather === 'storm') hit -= 15;
  hit = Math.max(5, Math.min(100, hit));
  const crit = Math.max(0, Math.min(80, ea.crit + (sk ? sk.crit : 0)));
  const hits = sk && sk.hits ? sk.hits : 1;
  let counter = null;
  if (def.alive && inRange(def.range, d) && (!sk || sk.kind === 'dmg' || sk.kind === 'drain')) {
    const c = forecastRaw(state, def, att);
    counter = { dmg: c.dmg, hit: c.hit, crit: c.crit };
  }
  return { dmg, hit, crit, hits, counter, lethal: dmg * hits >= def.hp, range, dist: d };
}
function forecastRaw(state, att, def) {
  const ea = eff(state, att), ed = eff(state, def);
  const ta = terrainAt(state.map, att.x, att.y), td = terrainAt(state.map, def.x, def.y);
  const dmg = Math.max(1, ea.atk + (ta.elev > td.elev ? 2 : 0) - ed.def - td.def);
  const hit = Math.max(5, Math.min(100, ea.hit + (ta.elev > td.elev ? 10 : 0) - td.eva - ed.eva));
  return { dmg, hit, crit: ea.crit };
}

function floater(state, u, text, color) {
  state.floaters.push({ x: u.x, y: u.y, text, color, t: 0 });
}
function log(state, s) { state.log.push(s); if (state.log.length > 40) state.log.shift(); }

function gainXp(state, u, amount) {
  if (u.side !== 'hero' || !u.alive) return;
  u.xp += amount;
  while (u.xp >= 100) {
    u.xp -= 100; u.level += 1;
    u.maxhp += 3; u.hp = Math.min(u.maxhp, u.hp + 6);
    u.atk += 1; if (u.level % 2 === 0) u.def += 1;
    floater(state, u, `Lv ${u.level}!`, '#ffd60a');
    log(state, `${u.name} reached level ${u.level}!`);
  }
}

function hurt(state, source, target, amount) {
  target.hp -= amount;
  floater(state, target, `-${amount}`, target.side === 'hero' ? '#ff5d73' : '#ffe66d');
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false;
    log(state, `${target.name} is down!`);
    if (target.side === 'enemy') { state.kills += 1; if (source) gainXp(state, source, target.xpValue); }
    checkEnd(state);
  }
}

export function checkEnd(state) {
  if (state.over) return;
  const bossDown = state.units.some((u) => u.boss && !u.alive) &&
    state.mission.id !== 'route5' && state.mission.id !== 'route6' ? false
    : state.units.filter((u) => u.boss).every((u) => !u.alive) && state.units.some((u) => u.boss);
  if (foes(state).length === 0 || (bossDown && (state.mission.id === 'route5' || state.mission.id === 'route6'))) {
    state.over = 'victory';
    log(state, 'Route delivered! Victory!');
  } else if (heroes(state).length === 0) {
    state.over = 'defeat';
    log(state, 'The mail is lost… Defeat.');
  }
}

// Resolve one attack (basic or skill) including counterattack.
export function resolveAttack(state, att, def, skillId) {
  const sk = skillId ? SKILLS[skillId] : null;
  const f = forecast(state, att, def, skillId);
  const label = sk ? sk.name : 'attack';
  let dealt = 0;
  for (let i = 0; i < f.hits && def.alive; i++) {
    if (state.rand() * 100 < f.hit) {
      const crit = state.rand() * 100 < f.crit;
      const dmg = crit ? Math.round(f.dmg * 1.6) : f.dmg;
      dealt += dmg;
      hurt(state, att, def, dmg);
      log(state, `${att.name} ${label} → ${def.name}: ${dmg}${crit ? ' CRIT!' : ''}`);
      if (crit) floater(state, def, 'CRIT!', '#ff9e00');
    } else {
      floater(state, def, 'MISS', '#ffffff');
      log(state, `${att.name} ${label} → ${def.name}: miss`);
    }
  }
  if (sk && sk.status && def.alive && dealt > 0) applyStatus(state, def, sk.status);
  if (sk && sk.kind === 'drain' && dealt > 0 && att.alive) {
    att.hp = Math.min(att.maxhp, att.hp + Math.ceil(dealt / 2));
    floater(state, att, `+${Math.ceil(dealt / 2)}`, '#3fbf72');
  }
  if (sk && sk.kind === 'push' && def.alive) pushUnit(state, att, def, 2);
  if (def.alive && att.alive && f.counter && !state.over) {
    if (state.rand() * 100 < f.counter.hit) {
      const crit = state.rand() * 100 < f.counter.crit;
      const dmg = crit ? Math.round(f.counter.dmg * 1.6) : f.counter.dmg;
      hurt(state, def, att, dmg);
      log(state, `${def.name} counters → ${att.name}: ${dmg}${crit ? ' CRIT!' : ''}`);
    } else {
      floater(state, att, 'MISS', '#ffffff');
      log(state, `${def.name} counters → ${att.name}: miss`);
    }
  }
  gainXp(state, att, 12);
  return dealt;
}

export function applyStatus(state, u, statusId) {
  u.statuses[statusId] = STATUSES[statusId].turns;
  floater(state, u, `${STATUSES[statusId].icon} ${STATUSES[statusId].name}`, STATUSES[statusId].color);
  log(state, `${u.name} is ${STATUSES[statusId].name}.`);
}

export function pushUnit(state, from, target, tiles) {
  const dx = Math.sign(target.x - from.x), dy = Math.sign(target.y - from.y);
  let moved = 0;
  for (let i = 0; i < tiles; i++) {
    const nx = target.x + dx, ny = target.y + dy;
    if (nx < 0 || ny < 0 || nx >= W || ny >= H) break;
    const t = terrainAt(state.map, nx, ny);
    if (unitAt(state, nx, ny) || (!target.fly && (t.blocked || t.void))) break;
    target.x = nx; target.y = ny; moved++;
  }
  if (moved < tiles) { hurt(state, from, target, 3); log(state, `${target.name} crashes into the scenery (-3).`); }
  else log(state, `${target.name} is shoved back ${moved} tiles.`);
}

// Area skill centred on a tile: hits every foe of the caster in radius.
export function resolveAoE(state, att, cx, cy, skillId) {
  const sk = SKILLS[skillId];
  const targets = state.units.filter((u) => u.alive && u.side !== att.side &&
    Math.abs(u.x - cx) + Math.abs(u.y - cy) <= sk.radius);
  log(state, `${att.name} unleashes ${sk.name}!`);
  for (const t of targets) {
    const f = forecast(state, att, t, skillId);
    if (state.rand() * 100 < f.hit) {
      const crit = state.rand() * 100 < f.crit;
      hurt(state, att, t, crit ? Math.round(f.dmg * 1.6) : f.dmg);
      if (t.alive && sk.status) applyStatus(state, t, sk.status);
    } else floater(state, t, 'MISS', '#ffffff');
  }
  if (!targets.length) log(state, '…but it hits only sky.');
  gainXp(state, att, 14);
}

export function resolveSupport(state, att, target, skillId) {
  const sk = SKILLS[skillId];
  const healBonus = att.side === 'hero' ? (state.mods.healPower || 0) : 0;
  const targets = sk.allAllies
    ? state.units.filter((u) => u.alive && u.side === att.side)
    : [target];
  for (const t of targets) {
    if (sk.kind === 'heal') {
      const amount = Math.min(t.maxhp - t.hp, sk.power + healBonus);
      t.hp += amount;
      floater(state, t, `+${amount}`, '#3fbf72');
    }
    if (sk.status) applyStatus(state, t, sk.status);
  }
  if (sk.selfToo && target.id !== att.id && sk.status) applyStatus(state, att, sk.status);
  log(state, `${att.name} uses ${sk.name}${sk.allAllies ? ' on the whole squad' : ` on ${target.name}`}.`);
  gainXp(state, att, 14);
}

// Enemy intent telegraph: who each foe would strike next, and from where.
// Recomputed after every action so the red lines on screen are always true.
export function computeIntents(state) {
  for (const e of foes(state)) {
    const tiles = moveTiles(state, e);
    let best = null;
    for (const h of heroes(state)) {
      for (const t of tiles) {
        const d = Math.abs(t.x - h.x) + Math.abs(t.y - h.y);
        if (!inRange(e.range, d)) continue;
        const ghost = { ...e, x: t.x, y: t.y };
        const f = forecast(state, ghost, h);
        const score = f.dmg * f.hit / 100 + (f.lethal ? 50 : 0);
        if (!best || score > best.score) best = { targetId: h.id, fromX: t.x, fromY: t.y, dmg: f.dmg, hit: f.hit, score };
      }
    }
    if (!best) {
      const nearest = heroes(state).sort((a, b) => dist(e, a) - dist(e, b))[0];
      best = nearest ? { targetId: nearest.id, fromX: e.x, fromY: e.y, dmg: 0, hit: 0, approaching: true } : null;
    }
    e.intent = best;
  }
}

// Advance to the next living unit; handles round wrap + reinforcements.
export function endTurn(state) {
  const cur = active(state);
  if (cur) { cur.moved = true; cur.acted = true; }
  state.turnsTaken += 1;
  for (let guard = 0; guard < 64; guard++) {
    state.qi += 1;
    if (state.qi >= state.queue.length) {
      state.round += 1;
      spawnReinforcements(state);
      rebuildQueue(state);
      log(state, `— Round ${state.round} —`);
    }
    const u = active(state);
    if (u && u.alive) { startTurn(state, u); computeIntents(state); return u; }
  }
  return null;
}

function spawnReinforcements(state) {
  for (const wave of state.mission.reinforcements || []) {
    if (wave.round !== state.round || state.spawnedWaves.has(wave.round)) continue;
    state.spawnedWaves.add(wave.round);
    for (const e of wave.units) {
      if (unitAt(state, e.x, e.y)) continue;
      const u = makeUnit('enemy', e.type, ENEMIES[e.type], e.x, e.y, 1 + Math.floor(state.routeIndex / 2),
        { hpScale: DIFFICULTY[state.difficulty].enemyHp, atk: DIFFICULTY[state.difficulty].enemyAtk });
      state.units.push(u);
      floater(state, u, 'Reinforcement!', '#ff5d73');
    }
    log(state, 'Enemy reinforcements swoop in!');
  }
}

export function startTurn(state, u) {
  u.moved = false; u.acted = false;
  for (const id of Object.keys(u.cds)) if (u.cds[id] > 0) u.cds[id] -= 1;
  const t = terrainAt(state.map, u.x, u.y);
  if (t.heal && u.hp < u.maxhp) {
    const amount = Math.min(u.maxhp - u.hp, t.heal + (u.side === 'hero' ? (state.mods.depotHeal || 0) : 0));
    u.hp += amount;
    floater(state, u, `+${amount} depot`, '#3fbf72');
  }
  for (const [id, turns] of Object.entries(u.statuses)) {
    if (STATUSES[id].healPerTurn && u.hp < u.maxhp) {
      const amount = Math.min(u.maxhp - u.hp, STATUSES[id].healPerTurn);
      u.hp += amount;
      floater(state, u, `+${amount}`, '#3fbf72');
    }
    if (turns <= 1) delete u.statuses[id]; else u.statuses[id] = turns - 1;
  }
}
