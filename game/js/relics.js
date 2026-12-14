// relics.js — eight postal relics, drafted one-of-three after each route.
// Relic modifiers are read by engine.js at forecast/move time, so the
// draft choice visibly changes the numbers in the very next battle.

export const RELICS = [
  { id: 'goldenStamp',   icon: '⬢', name: 'Golden Stamp',    desc: '+2 ATK for the whole squad.', mods: { atk: 2 } },
  { id: 'silkScarf',     icon: '🧣', name: 'Tailwind Scarf',  desc: '+1 MOV for the whole squad.', mods: { mov: 1 } },
  { id: 'waxSeal',       icon: '🔴', name: 'Wax Seal Aegis',  desc: '+2 DEF for the whole squad.', mods: { def: 2 } },
  { id: 'compassRose',   icon: '🧭', name: 'Compass Rose',    desc: '+10 HIT for the whole squad.', mods: { hit: 10 } },
  { id: 'luckyPostcard', icon: '💌', name: 'Lucky Postcard',  desc: '+15 CRIT for the whole squad.', mods: { crit: 15 } },
  { id: 'balloonHeart',  icon: '🎈', name: 'Balloon Heart',   desc: '+8 max HP for the whole squad.', mods: { hp: 8 } },
  { id: 'swiftQuill',    icon: '🪶', name: 'Swift Quill',     desc: '+2 SPD — act earlier in the turn order.', mods: { spd: 2 } },
  { id: 'depotKey',      icon: '🗝', name: 'Depot Master Key', desc: 'Depots heal 14 HP; healing skills +6.', mods: { depotHeal: 8, healPower: 6 } },
];

export const relicMods = (ownedIds) => {
  const total = {};
  for (const r of RELICS) {
    if (!ownedIds.includes(r.id)) continue;
    for (const [k, v] of Object.entries(r.mods)) total[k] = (total[k] || 0) + v;
  }
  return total;
};

// Deterministic draft of three un-owned relics for a given route.
export const draftFor = (ownedIds, routeIndex) => {
  const pool = RELICS.filter((r) => !ownedIds.includes(r.id));
  const picks = [];
  let i = routeIndex * 3;
  while (picks.length < Math.min(3, pool.length)) {
    const r = pool[i % pool.length];
    if (!picks.includes(r)) picks.push(r);
    i += 2;
  }
  return picks;
};
