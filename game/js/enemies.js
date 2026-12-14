// enemies.js — the parcel pirates and storm sprites who raid the mail routes.
// Ten enemy types with distinct silhouettes, skills and AI temperaments:
// `brain` selects behaviour in ai.js (chaser, sniper, brute, boss...),
// so a Hail Brute never plays like a Mirage Fox.

export const ENEMIES = {
  puffPirate: {
    name: 'Puff Pirate', role: 'Raider', color: '#5d6b8f', accent: '#ffd166',
    hp: 22, atk: 7, def: 2, spd: 6, mov: 4, range: [1, 1], hit: 88, crit: 8, fly: false,
    weapon: 'cutlass', hat: 'pirate', skills: [], brain: 'chaser', xp: 30,
    blurb: 'Steals parcels, fears paperwork.',
  },
  gustImp: {
    name: 'Gust Imp', role: 'Flying harasser', color: '#39c2a5', accent: '#e0fff7',
    hp: 17, atk: 6, def: 1, spd: 12, mov: 6, range: [1, 1], hit: 90, crit: 15, fly: true,
    weapon: 'claws', hat: 'horns', skills: ['gustPush'], brain: 'harasser', xp: 35,
    blurb: 'Shoves couriers off bridges for fun.',
  },
  inkSquidlet: {
    name: 'Ink Squidlet', role: 'Debuffer', color: '#4361ee', accent: '#b8c6ff',
    hp: 20, atk: 6, def: 2, spd: 7, mov: 4, range: [1, 2], hit: 90, crit: 5, fly: false,
    weapon: 'tentacle', hat: 'squid', skills: ['inkSpray'], brain: 'sniper', xp: 40,
    blurb: 'Ruins addresses with a spray of ink.',
  },
  rustDrone: {
    name: 'Rust Drone', role: 'Flying gunner', color: '#b08968', accent: '#ffe6c7',
    hp: 19, atk: 7, def: 3, spd: 8, mov: 5, range: [2, 3], hit: 86, crit: 10, fly: true,
    weapon: 'gun', hat: 'antenna', skills: ['turretToss'], brain: 'sniper', xp: 45,
    blurb: 'A decommissioned sorter with a grudge.',
  },
  hailBrute: {
    name: 'Hail Brute', role: 'Armoured bruiser', color: '#90e0ef', accent: '#ffffff',
    hp: 38, atk: 10, def: 6, spd: 4, mov: 3, range: [1, 1], hit: 84, crit: 8, fly: false,
    weapon: 'club', hat: 'ice', skills: ['hailBarrage'], brain: 'brute', xp: 60,
    blurb: 'Slow, frozen, and very hard to move.',
  },
  mirageFox: {
    name: 'Mirage Fox', role: 'Evasive duelist', color: '#ff9e5e', accent: '#fff3e0',
    hp: 21, atk: 8, def: 2, spd: 13, mov: 6, range: [1, 1], hit: 94, crit: 25, fly: false,
    weapon: 'fans', hat: 'fox', skills: ['ribbonDance'], brain: 'harasser', xp: 55,
    blurb: 'You hit the mirage. The fox hits you.',
  },
  thunderRoc: {
    name: 'Thunder Roc', role: 'Flying striker', color: '#ffd60a', accent: '#3a506b',
    hp: 28, atk: 10, def: 3, spd: 10, mov: 6, range: [1, 1], hit: 88, crit: 18, fly: true,
    weapon: 'talons', hat: 'roc', skills: ['thunderDive'], brain: 'chaser', xp: 70,
    blurb: 'Nests in storm cells, hunts mail kites.',
  },
  parcelMimic: {
    name: 'Parcel Mimic', role: 'Ambush drainer', color: '#c98a4e', accent: '#ef476f',
    hp: 26, atk: 8, def: 4, spd: 5, mov: 3, range: [1, 1], hit: 90, crit: 12, fly: false,
    weapon: 'teeth', hat: 'box', skills: ['mimicBite'], brain: 'brute', xp: 65,
    blurb: 'Handle with care. It handles back.',
  },
  cumulusTitan: {
    name: 'Cumulus Titan', role: 'Mini-boss', color: '#e8f2fb', accent: '#5aa7c9',
    hp: 55, atk: 11, def: 5, spd: 4, mov: 3, range: [1, 1], hit: 86, crit: 8, fly: false,
    weapon: 'fist', hat: 'cloud', skills: ['titanSlam', 'rainCall'], brain: 'boss', xp: 150, boss: true,
    blurb: 'A walking weather front with fists.',
  },
  baronBora: {
    name: 'Baron Bora', role: 'Final boss', color: '#3a2e6b', accent: '#ffd60a',
    hp: 72, atk: 12, def: 5, spd: 9, mov: 5, range: [1, 2], hit: 90, crit: 15, fly: true,
    weapon: 'scepter', hat: 'baron', skills: ['boraTempest', 'chainBolt'], brain: 'boss', xp: 300, boss: true,
    blurb: 'The wind that stopped the mail. End his route.',
  },
};
