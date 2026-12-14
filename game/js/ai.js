// ai.js — enemy brains for the parcel pirates.
// Every foe scores every reachable tile × target × ready skill with the
// same forecast the player sees, then its temperament (chaser, harasser,
// sniper, brute, boss) bends the score. The intent telegraph in engine.js
// is this same evaluation, so what is drawn is what will happen.

import { SKILLS } from './skills.js';
import { moveTiles, forecast, inRange, heroes, dist } from './engine.js';
import { terrainAt } from './terrain.js';

function temperamentBonus(unit, target, tile, state) {
  let bonus = 0;
  const d = Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y);
  switch (unit.brain) {
    case 'harasser': // finish the wounded, bully the medic
      bonus += (1 - target.hp / target.maxhp) * 14;
      if (target.defId === 'balloonMedic') bonus += 8;
      break;
    case 'sniper': // keep a respectful distance
      bonus += d >= 2 ? 6 : -8;
      break;
    case 'brute': // walk at the nearest courier and swing
      bonus += Math.max(0, 10 - dist(unit, target));
      break;
    case 'boss': // punish clusters and the wounded alike
      bonus += (1 - target.hp / target.maxhp) * 10 + 4;
      break;
    default: // chaser
      bonus += Math.max(0, 8 - dist(unit, target));
  }
  const t = terrainAt(state.map, tile.x, tile.y);
  bonus += t.def * 1.5 + t.eva / 10; // prefer good ground
  return bonus;
}

export function planTurn(state, unit) {
  const tiles = moveTiles(state, unit);
  const targets = heroes(state);
  let best = null;

  const consider = (score, plan) => {
    if (!best || score > best.score) best = { score, ...plan };
  };

  for (const tile of tiles) {
    const ghost = { ...unit, x: tile.x, y: tile.y };
    for (const target of targets) {
      const d = Math.abs(tile.x - target.x) + Math.abs(tile.y - target.y);
      const temp = temperamentBonus(unit, target, tile, state);
      // basic attack
      if (inRange(unit.range, d)) {
        const f = forecast(state, ghost, target);
        let score = f.dmg * f.hit / 100 + temp;
        if (f.lethal) score += 40;
        if (f.counter) score -= f.counter.dmg * f.counter.hit / 200;
        consider(score, { moveTo: tile, action: { type: 'attack', targetId: target.id, skillId: null } });
      }
      // skills
      for (const skillId of unit.skills) {
        if ((unit.cds[skillId] || 0) > 0) continue;
        const sk = SKILLS[skillId];
        if (!inRange(sk.range, d)) continue;
        if (sk.kind === 'aoe') {
          const caught = targets.filter((h) => Math.abs(h.x - target.x) + Math.abs(h.y - target.y) <= sk.radius);
          const f = forecast(state, ghost, target, skillId);
          let score = caught.length * f.dmg * f.hit / 100 + temp + (unit.brain === 'boss' ? 8 : 2);
          if (caught.some((h) => f.dmg >= h.hp)) score += 30;
          consider(score, { moveTo: tile, action: { type: 'aoe', x: target.x, y: target.y, skillId } });
        } else if (sk.kind === 'dmg' || sk.kind === 'drain' || sk.kind === 'push') {
          const f = forecast(state, ghost, target, skillId);
          let score = f.dmg * f.hits * f.hit / 100 + temp + 3;
          if (f.lethal) score += 40;
          if (sk.status) score += 4;
          consider(score, { moveTo: tile, action: { type: 'attack', targetId: target.id, skillId } });
        } else if (sk.kind === 'debuff' && !target.statuses[sk.status]) {
          consider(9 + temp, { moveTo: tile, action: { type: 'debuff', targetId: target.id, skillId } });
        }
      }
    }
  }

  if (best && best.score > 1) return best;
  // Nobody in reach: advance on the nearest courier, preferring cover.
  const nearest = targets.sort((a, b) => dist(unit, a) - dist(unit, b))[0];
  if (!nearest) return { moveTo: { x: unit.x, y: unit.y }, action: null };
  let bestTile = { x: unit.x, y: unit.y }, bestScore = -Infinity;
  for (const tile of tiles) {
    const t = terrainAt(state.map, tile.x, tile.y);
    const score = -Math.abs(tile.x - nearest.x) - Math.abs(tile.y - nearest.y)
      + t.def + t.eva / 20 - tile.cost * 0.1;
    if (score > bestScore) { bestScore = score; bestTile = tile; }
  }
  return { moveTo: bestTile, action: null };
}
