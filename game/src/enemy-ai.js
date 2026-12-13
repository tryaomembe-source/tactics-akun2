// enemy-ai.js — raiders that hunt with intent the player can read.
// Each foe plans before the phase begins: the HUD lists who it will strike,
// and a dashed line on the board shows the same plan. The AI values kills,
// expected damage, cover, and not standing where three heroes can answer.

import { movementRange, attackTilesFrom, terrainAt, manhattan, key } from './board.js';
import { forecastStrike } from './combat.js';

function expectedDamage(forecast) {
  return forecast.damage * (forecast.hit / 100) * (1 + forecast.crit / 100);
}

// How much hero damage would answer a foe standing on (x, y) next phase.
function retaliation(chapter, foe, x, y, units) {
  const ghost = { ...foe, x, y };
  let total = 0;
  for (const hero of units) {
    if (!hero.alive || hero.side !== 'hero') continue;
    const reach = hero.move + hero.range[1];
    if (manhattan(hero.x, hero.y, x, y) <= reach) {
      total += expectedDamage(forecastStrike(chapter, hero, ghost, units)) * 0.22;
    }
  }
  return total;
}

export function planIntent(chapter, foe, units) {
  const heroes = units.filter(u => u.alive && u.side === 'hero');
  const range = movementRange(chapter, foe, units);
  let best = null;
  for (const k of range.stops.keys()) {
    const [x, y] = k.split(',').map(Number);
    const terrain = terrainAt(chapter, x, y);
    const cover = terrain.avoid * 0.05 + terrain.defense * 0.8;
    const danger = retaliation(chapter, foe, x, y, units);
    const strikeTiles = new Set(attackTilesFrom(chapter, foe, x, y).map(t => key(t.x, t.y)));
    let attacked = false;
    for (const hero of heroes) {
      if (!strikeTiles.has(key(hero.x, hero.y))) continue;
      attacked = true;
      const ghost = { ...foe, x, y };
      const forecast = forecastStrike(chapter, ghost, hero, units);
      let score = expectedDamage(forecast) * 2 + 7 + cover - danger * 0.7;
      if (forecast.lethal && forecast.hit >= 60) score += 26;      // finish them
      if (hero.hp <= hero.maxHp * 0.35) score += 7;                  // smell blood
      if (hero.classId === 'cleric') score += 4;                     // kill the healer
      if (hero.classId === 'pyro') score += 3;
      if (!best || score > best.score) best = { x, y, target: hero, score, forecast };
    }
    if (!attacked) {
      // No strike from here: close the distance, preferring cover and
      // tiles from which a strike lands next turn.
      const nearest = Math.min(...heroes.map(h => manhattan(x, y, h.x, h.y)));
      const score = -nearest * 2.2 + cover - danger * 0.6;
      if (!best || score > best.score) best = { x, y, target: null, score, forecast: null };
    }
  }
  if (!best) best = { x: foe.x, y: foe.y, target: null, score: 0, forecast: null };
  best.range = range;
  return best;
}

export function planAllIntents(chapter, units) {
  const intents = new Map();
  for (const foe of units) {
    if (foe.alive && foe.side === 'foe') intents.set(foe.id, planIntent(chapter, foe, units));
  }
  return intents;
}
