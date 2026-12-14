// data.js — classes, terrain, chapters and arena definitions for Emberfall Tactics: Ashen Crown
export const W = 14, H = 10, TILE = 70;
export const HEROES = {
  knight:  {name:'Ser Brann', cls:'Ember Knight', icon:'🛡️', hp:38, atk:12, def:5, mov:5, rng:[1,1], spd:6, ability:'shieldWall', abName:'Shield Wall', abDesc:'Gain Shield 10 and taunt nearby foes.'},
  archer:  {name:'Wren', cls:'Ash Archer', icon:'🏹', hp:27, atk:11, def:2, mov:6, rng:[2,3], spd:9, ability:'pierce', abName:'Piercing Shot', abDesc:'Shoot through a line, hitting every foe in it.'},
  mage:    {name:'Pyra', cls:'Cinder Mage', icon:'🔮', hp:25, atk:14, def:1, mov:5, rng:[1,2], spd:7, ability:'meteor', abName:'Meteor', abDesc:'Blast a 3×3 area for heavy fire damage + Burn.'},
  cleric:  {name:'Sister Lumen', cls:'Dawn Cleric', icon:'✨', hp:29, atk:9, def:3, mov:5, rng:[1,2], spd:8, ability:'heal', abName:'Dawn Mend', abDesc:'Heal an ally in range 3 for 16 HP.'},
  rogue:   {name:'Kett', cls:'Smoke Rogue', icon:'🗡️', hp:29, atk:13, def:2, mov:7, rng:[1,1], spd:11, ability:'dashStrike', abName:'Shadow Dash', abDesc:'Dash up to 4 tiles and strike with +6 damage.'},
  lancer:  {name:'Odile', cls:'Storm Lancer', icon:'⚡', hp:33, atk:12, def:4, mov:7, rng:[1,2], spd:8, ability:'stun', abName:'Thunder Javelin', abDesc:'Range 3 throw that Stuns the target.'},
  bard:    {name:'Milo', cls:'War Bard', icon:'🎺', hp:28, atk:9, def:2, mov:6, rng:[1,2], spd:10, ability:'rally', abName:'Rallying Horn', abDesc:'All allies +3 ATK and refresh their move.'},
};
export const FOES = {
  husk:    {name:'Ash Husk', icon:'💀', hp:20, atk:8, def:1, mov:4, rng:[1,1], spd:4},
  brute:   {name:'Cinder Brute', icon:'👹', hp:36, atk:12, def:4, mov:4, rng:[1,1], spd:3},
  spitter: {name:'Ember Spitter', icon:'🦎', hp:18, atk:10, def:1, mov:5, rng:[2,3], spd:6},
  wraith:  {name:'Smoke Wraith', icon:'👻', hp:22, atk:12, def:0, mov:7, rng:[1,1], spd:10},
  cultist: {name:'Ash Cultist', icon:'🧙', hp:20, atk:11, def:1, mov:5, rng:[1,2], spd:7},
  golem:   {name:'Basalt Golem', icon:'🗿', hp:52, atk:14, def:7, mov:3, rng:[1,1], spd:2},
  drake:   {name:'Cinder Drake', icon:'🐉', hp:32, atk:13, def:3, mov:6, rng:[1,2], spd:8},
  warlord: {name:'Ashen Warlord', icon:'👑', hp:58, atk:15, def:6, mov:5, rng:[1,2], spd:9},
};
// terrain chars: . plain  F forest(cover)  ^ high ground  ~ river  = bridge  # wall  B barrel  S shrine  V lava vent  * ashfield
export const TERRAIN = {
  '.':{name:'Plain', cost:1}, 'F':{name:'Forest · cover −30% hit', cost:2, cover:30},
  '^':{name:'High ground · +2 ATK, +15% hit', cost:2, high:true},
  '~':{name:'River · slow, −2 DEF', cost:3, water:true}, '=':{name:'Bridge', cost:1},
  '#':{name:'Ruined wall', cost:99, block:true},
  'B':{name:'Powder barrel · explodes!', cost:99, barrel:true},
  'S':{name:'Shrine · heals 6/turn', cost:1, shrine:true},
  'V':{name:'Lava vent · erupts every 3 turns', cost:2, vent:true},
  '*':{name:'Ashfield', cost:1},
};
export const CHAPTERS = [
 {id:1, title:'Chapter I — The Burned Ford', icon:'🌉', goal:'Rout all foes', par:6,
  intro:'Ash husks hold the ford. Cross the bridge, use the forest for cover, and blow the powder barrels!',
  map:['....FF.....*..','..F....~~..B..','......B~~..F..','.FF...=~~.....','....^.=~~..#..','..S...=~~..#..','....FF~~...B..','.B....~~..FF..','...^..~~......','......~~..S...'],
  heroes:[['knight',1,4],['archer',0,3],['mage',0,5],['cleric',1,6],['rogue',2,4]],
  foes:[['husk',9,3],['husk',10,5],['spitter',11,2],['brute',10,7],['cultist',12,5],['husk',8,6]]},
 {id:2, title:'Chapter II — Shrine of Cinders', icon:'⛩️', goal:'Defeat the Basalt Golem', par:8,
  intro:'A golem guards the shrine. Shrines mend your wounds; vents erupt every 3 turns — mind the telegraphs!',
  map:['FF....#....FF.','..B...#..V....','....^^#....B..','.S..^^..FF....','......V...#...','..FF......#..S','....B..^^.....','.#....^^..V...','.#..F.....B...','....F..S...FF.'],
  heroes:[['knight',1,4],['archer',0,2],['mage',0,6],['cleric',1,7],['rogue',2,5],['lancer',1,3]],
  foes:[['golem',11,4],['cultist',9,2],['cultist',9,7],['wraith',8,4],['spitter',12,1],['brute',10,6],['husk',7,8]]},
 {id:3, title:'Chapter III — The Ashen Crown', icon:'👑', goal:'Defeat the Ashen Warlord', par:9,
  intro:'The Warlord waits on the crown dais with a cinder drake. Chain abilities, rally, and take the crown!',
  map:['*..FF....^^...','..B...##..^^V.','....F.##......','.S....V...B...','...^^....##...','...^^.B.##..S.','......V.......','..F....##..F..','.B..S.##...B..','*.....V.....*.'],
  heroes:[['knight',1,4],['archer',0,3],['mage',0,5],['cleric',1,6],['rogue',2,4],['lancer',1,2],['bard',0,7]],
  foes:[['warlord',12,4],['drake',11,2],['brute',10,6],['wraith',9,4],['cultist',12,7],['spitter',11,8],['husk',8,2],['husk',8,7]]},
];
export const ARENA = {id:0, title:'Arena — Endless Embers', icon:'🏟️', goal:'Survive escalating waves', par:99,
  intro:'Wave after wave of ash-born foes. How long can the Emberfall banner stand?',
  map:['....FF....FF..','..B....^^...B.','.F...S.^^..F..','......V.......','..^^......^^..','..^^..BB..^^..','.......V......','.F...S....F...','..B....^^...B.','....FF....FF..'],
  heroes:[['knight',2,4],['archer',1,3],['mage',1,5],['cleric',2,6],['rogue',3,4],['lancer',2,2],['bard',1,7]],
  foes:[['husk',11,3],['husk',11,6],['spitter',12,4],['brute',12,5]]};
export const ARENA_WAVES = [['wraith','husk','cultist','husk'],['brute','spitter','wraith','cultist'],['drake','brute','wraith','spitter'],['golem','cultist','drake','wraith'],['warlord','drake','brute','cultist']];
