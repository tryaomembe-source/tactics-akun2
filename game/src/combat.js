// combat.js — forecasts the player can trust, then honest dice.
// Every number in the forecast box comes from forecastStrike(), and the
// resolution rolls exactly those numbers — a miss always names its reason
// (forest cover, high ground, a marked target that could not hide).

import { terrainAt, glyphAt, manhattan } from './board.js';

export function effectiveRange(chapter, unit) {
  const bonus = glyphAt(chapter, unit.x, unit.y) === 'H' && unit.range[1] > 1 ? 1 : 0;
  return [unit.range[0], unit.range[1] + bonus];
}

export function canStrike(chapter, attacker, defender) {
  const d = manhattan(attacker.x, attacker.y, defender.x, defender.y);
  const [lo, hi] = effectiveRange(chapter, attacker);
  return d >= lo && d <= hi;
}

// Wren's backstab: +5 damage when another hero pins the target from the
// opposite side — positioning that rewards surrounding a foe.
function backstabBonus(attacker, defender, units) {
  if (attacker.classId !== 'scout') return 0;
  const dx = Math.sign(defender.x - attacker.x);
  const dy = Math.sign(defender.y - attacker.y);
  const pin = units.some(u => u.alive && u.side === attacker.side && u !== attacker &&
    u.x === defender.x + dx && u.y === defender.y + dy);
  return pin ? 5 : 0;
}

export function forecastStrike(chapter, attacker, defender, units) {
  const defTerrain = terrainAt(chapter, defender.x, defender.y);
  const atkGlyph = glyphAt(chapter, attacker.x, attacker.y);
  let damage = attacker.atk - defender.def - defTerrain.defense;
  const notes = [];
  if (defender.marked > 0 && attacker.side === 'hero') {
    damage += 4;
    notes.push('Marked +4');
  }
  const backstab = backstabBonus(attacker, defender, units);
  if (backstab) {
    damage += backstab;
    notes.push('Backstab +5');
  }
  if (defender.guarded > 0) {
    damage -= 4;
    notes.push('Shieldwall −4');
  }
  damage = Math.max(1, damage);
  let hit = attacker.hit - defTerrain.avoid;
  if (atkGlyph === 'H') hit += 15;
  if (defender.marked > 0 && attacker.side === 'hero') hit += 25;
  hit = Math.max(5, Math.min(100, hit));
  return {
    damage, hit, crit: attacker.crit,
    lethal: damage >= defender.hp,
    notes,
    missReason: defTerrain.avoid >= 20 ? 'forest cover'
      : defTerrain.avoid > 0 ? 'the high ground' : 'a quick sidestep',
  };
}

export function forecastExchange(chapter, attacker, defender, units) {
  const strike = forecastStrike(chapter, attacker, defender, units);
  const counter = canStrike(chapter, defender, attacker)
    ? forecastStrike(chapter, defender, attacker, units)
    : null;
  return { strike, counter };
}

// Rolls one strike. Returns {hit, crit, damage, killed, text}.
export function rollStrike(rng, forecast) {
  if (rng() * 100 >= forecast.hit) {
    return { hit: false, crit: false, damage: 0, text: 'Missed — ' + forecast.missReason + '!' };
  }
  const crit = rng() * 100 < forecast.crit;
  const damage = crit ? forecast.damage * 2 : forecast.damage;
  return { hit: true, crit, damage, text: crit ? 'CRIT ' + damage + '!' : '−' + damage };
}

// Tiles an area ability covers, centre first.
export function areaTiles(kind, cx, cy) {
  const tiles = [{ x: cx, y: cy, power: 1 }];
  if (kind === 'fireball') {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        tiles.push({ x: cx + dx, y: cy + dy, power: 0.5 });
      }
    }
  } else if (kind === 'volley') {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      tiles.push({ x: cx + dx, y: cy + dy, power: 0.7 });
    }
  }
  return tiles;
}
