// classes.js — the eight courier classes of the Nimbus Post.
// Each class is a full stat block plus a silhouette recipe (hat, weapon,
// wings, palette) that render.js draws as a distinct chibi courier, so
// class identity reads at a glance in every screenshot.

export const CLASSES = {
  parcelKnight: {
    name: 'Parcel Knight', role: 'Frontline guardian', color: '#ff7f51', accent: '#ffd166',
    hp: 34, atk: 9, def: 5, spd: 6, mov: 4, range: [1, 1], hit: 92, crit: 8, fly: false,
    weapon: 'sword', hat: 'cap', skills: ['stampSlam', 'parcelGuard'],
    blurb: 'Delivers heavy parcels and heavier justice. Shields the squad.',
  },
  kiteArcher: {
    name: 'Kite Archer', role: 'Long-range sniper', color: '#2ec4b6', accent: '#e0fbfc',
    hp: 24, atk: 9, def: 2, spd: 9, mov: 5, range: [2, 3], hit: 95, crit: 18, fly: false,
    weapon: 'bow', hat: 'hood', skills: ['kiteShot', 'tailwind'],
    blurb: 'Guides arrows with kite ribbons. Deadly from a sky perch.',
  },
  balloonMedic: {
    name: 'Balloon Medic', role: 'Flying healer', color: '#ff8fab', accent: '#fff0f3',
    hp: 23, atk: 6, def: 2, spd: 8, mov: 5, range: [1, 2], hit: 90, crit: 5, fly: true,
    weapon: 'staff', hat: 'bun', skills: ['balloonMend', 'gustPush'],
    blurb: 'Drifts over the void, mending couriers mid-route.',
  },
  stormCaller: {
    name: 'Storm Caller', role: 'Area lightning mage', color: '#7b61c9', accent: '#ffe66d',
    hp: 22, atk: 10, def: 2, spd: 7, mov: 4, range: [1, 2], hit: 88, crit: 12, fly: false,
    weapon: 'wand', hat: 'pointy', skills: ['chainBolt', 'rainCall'],
    blurb: 'Soaks the field, then lets the sky do the rest.',
  },
  gearTinker: {
    name: 'Gear Tinker', role: 'Gadget artillery', color: '#f2b134', accent: '#5d6b8f',
    hp: 27, atk: 8, def: 3, spd: 6, mov: 4, range: [1, 2], hit: 86, crit: 10, fly: false,
    weapon: 'wrench', hat: 'goggles', skills: ['turretToss', 'oilSlick'],
    blurb: 'Roots foes in oil, then introduces them to the turret.',
  },
  cloudDancer: {
    name: 'Cloud Dancer', role: 'Flying duelist', color: '#4cc9f0', accent: '#ffffff',
    hp: 25, atk: 8, def: 3, spd: 11, mov: 6, range: [1, 1], hit: 96, crit: 22, fly: true,
    weapon: 'ribbons', hat: 'ribbons', skills: ['ribbonDance', 'petalVeil'],
    blurb: 'First in the turn order, last thing a pirate sees.',
  },
  mapSage: {
    name: 'Map Sage', role: 'Support tactician', color: '#06d6a0', accent: '#073b4c',
    hp: 24, atk: 7, def: 3, spd: 8, mov: 4, range: [2, 3], hit: 92, crit: 10, fly: false,
    weapon: 'scroll', hat: 'sage', skills: ['starChart', 'forecast'],
    blurb: 'Charts every wind. Heals the whole squad with sunshine.',
  },
  postmaster: {
    name: 'Cannon Postmaster', role: 'Siege commander', color: '#ef476f', accent: '#ffd166',
    hp: 30, atk: 10, def: 4, spd: 5, mov: 3, range: [1, 2], hit: 85, crit: 10, fly: false,
    weapon: 'cannon', hat: 'admiral', skills: ['cannonMail', 'rallyPost'],
    blurb: 'Fires the mail. Inspires the route. Ends arguments.',
  },
};

// The starting squad, in deployment order. Later missions unlock the rest.
export const SQUAD_ORDER = [
  'parcelKnight', 'kiteArcher', 'balloonMedic', 'stormCaller',
  'cloudDancer', 'gearTinker', 'mapSage', 'postmaster',
];
