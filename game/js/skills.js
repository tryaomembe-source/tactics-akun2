// skills.js — every active ability in SKYPOST, heroes and enemies alike.
// One data table drives the forecast panel, the AI's choices and the
// resolution code, so a skill can never promise numbers it does not deal.
// kind: dmg | aoe | heal | buff | debuff | push | drain
// range: [min, max] in Manhattan tiles. cd: cooldown in the unit's turns.

export const SKILLS = {
  // ---- hero signature skills ----
  stampSlam:   { name: 'Stamp Slam',     icon: '⬢', kind: 'dmg',   range: [1, 1], power: 6,  hit: 90, crit: 10, cd: 2, status: 'dazed',   desc: 'A wax-seal slam: +6 DMG, may Daze.' },
  parcelGuard: { name: 'Parcel Guard',   icon: '🛡', kind: 'buff',  range: [0, 2], power: 0,  hit: 100, crit: 0, cd: 3, status: 'shielded', selfToo: true, desc: 'Shield an ally (+3 DEF) and yourself.' },
  kiteShot:    { name: 'Kite Shot',      icon: '🪁', kind: 'dmg',   range: [2, 4], power: 4,  hit: 95, crit: 20, cd: 2, desc: 'A ribbon-guided arrow from up to 4 tiles.' },
  tailwind:    { name: 'Tailwind',       icon: '≋', kind: 'buff',  range: [0, 3], power: 0,  hit: 100, crit: 0, cd: 3, status: 'inspired', desc: 'Inspire an ally: +3 ATK, +10 CRIT.' },
  balloonMend: { name: 'Balloon Mend',   icon: '🎈', kind: 'heal',  range: [0, 3], power: 14, hit: 100, crit: 0, cd: 1, status: 'regen', desc: 'Heal 14 HP and grant Regen.' },
  gustPush:    { name: 'Gust Push',      icon: '🌀', kind: 'push',  range: [1, 2], power: 3,  hit: 90, crit: 0, cd: 2, status: 'gusted', desc: 'Shove a foe 2 tiles back, Gusted.' },
  chainBolt:   { name: 'Chain Bolt',     icon: '⚡', kind: 'aoe',   range: [1, 3], power: 5,  hit: 85, crit: 15, cd: 3, radius: 1, desc: 'Lightning arcs to the target and neighbours. Soaked +50%.' },
  rainCall:    { name: 'Rain Call',      icon: '🌧', kind: 'aoe',   range: [1, 3], power: 2,  hit: 95, crit: 0, cd: 3, radius: 1, status: 'soaked', desc: 'Soak a 3×3 patch of sky: -15 EVA.' },
  turretToss:  { name: 'Turret Toss',    icon: '⚙', kind: 'dmg',   range: [1, 3], power: 7,  hit: 80, crit: 10, cd: 3, desc: 'A clockwork sentry volley: heavy, shaky aim.' },
  oilSlick:    { name: 'Oil Slick',      icon: '●', kind: 'debuff', range: [1, 3], power: 0, hit: 95, crit: 0, cd: 2, status: 'rooted', desc: 'Root a foe in place for a turn.' },
  ribbonDance: { name: 'Ribbon Dance',   icon: '🎀', kind: 'dmg',   range: [1, 1], power: 3,  hit: 100, crit: 30, cd: 2, hits: 2, desc: 'Two ribbon strikes, high crit.' },
  petalVeil:   { name: 'Petal Veil',     icon: '🌸', kind: 'buff',  range: [0, 2], power: 0,  hit: 100, crit: 0, cd: 3, status: 'shielded', desc: 'Wrap an ally in blossom: +3 DEF.' },
  starChart:   { name: 'Star Chart',     icon: '✦', kind: 'dmg',   range: [2, 3], power: 6,  hit: 90, crit: 10, cd: 2, status: 'dazed', desc: 'Read the sky, strike the weak point. Dazes.' },
  forecast:    { name: 'Fair Forecast',  icon: '☀', kind: 'heal',  range: [0, 99], power: 6, hit: 100, crit: 0, cd: 4, allAllies: true, desc: 'Sunshine for everyone: heal all allies 6.' },
  cannonMail:  { name: 'Cannon Mail',    icon: '✉', kind: 'aoe',   range: [2, 4], power: 6,  hit: 80, crit: 10, cd: 3, radius: 1, desc: 'Express delivery, explosive postage, 3×3.' },
  rallyPost:   { name: 'Rally Post',     icon: '⚑', kind: 'buff',  range: [0, 99], power: 0, hit: 100, crit: 0, cd: 4, status: 'inspired', allAllies: true, desc: 'Inspire the whole courier squad.' },

  // ---- enemy skills ----
  inkSpray:    { name: 'Ink Spray',      icon: '🖋', kind: 'dmg',   range: [1, 2], power: 3,  hit: 90, crit: 5, cd: 2, status: 'dazed', desc: 'Blinding ink: Dazes.' },
  hailBarrage: { name: 'Hail Barrage',   icon: '🧊', kind: 'aoe',   range: [1, 3], power: 4,  hit: 85, crit: 5, cd: 3, radius: 1, desc: 'A 3×3 hailstorm.' },
  thunderDive: { name: 'Thunder Dive',   icon: '🦅', kind: 'dmg',   range: [1, 1], power: 7,  hit: 85, crit: 20, cd: 3, desc: 'A diving strike from the storm.' },
  mimicBite:   { name: 'Mimic Bite',     icon: '📦', kind: 'drain', range: [1, 1], power: 4,  hit: 90, crit: 10, cd: 2, desc: 'Bites and steals the postage: drains HP.' },
  boraTempest: { name: 'Bora Tempest',   icon: '🌪', kind: 'aoe',   range: [1, 4], power: 8,  hit: 80, crit: 10, cd: 3, radius: 1, status: 'gusted', desc: 'Baron Bora’s signature storm cell.' },
  titanSlam:   { name: 'Titan Slam',     icon: '☁', kind: 'aoe',   range: [1, 1], power: 7,  hit: 85, crit: 5, cd: 3, radius: 1, status: 'rooted', desc: 'A cumulus fist: roots everyone nearby.' },
};

export const skillList = (unit) => unit.skills.map((id) => ({ id, ...SKILLS[id] }));
