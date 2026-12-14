"use strict";
/* Aurelion Tactics — Ember Crown. Original turn-based tactics, canvas 2D, offline. */
const W=14,H=10,TW=73,TH=39,OX=460,OY=88;
const cv=document.getElementById("board"),ctx=cv.getContext("2d");
const mm=document.getElementById("minimap"),mmx=mm.getContext("2d");
const $=id=>document.getElementById(id);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const key=(x,y)=>x+","+y;
const inB=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
const rnd=(a,b)=>a+Math.random()*(b-a);
const irnd=(a,b)=>Math.floor(rnd(a,b+1));
const pick=a=>a[Math.floor(Math.random()*a.length)];

/* ---------- terrain ---------- */
const TER={
 ".":{name:"Meadow",cost:1,def:0,avo:0,c1:"#7fae4e",c2:"#67923c",side:"#4c702c"},
 "f":{name:"Emberwood",cost:2,def:2,avo:20,c1:"#4e7d3a",c2:"#3c652c",side:"#2c4c20"},
 "m":{name:"Crag Peak",cost:3,def:3,avo:15,c1:"#8d8a99",c2:"#6f6c80",side:"#4c4a5c",elev:14},
 "~":{name:"River",cost:99,def:0,avo:0,c1:"#2e7fc2",c2:"#1f66a8",side:"#17507f",water:1},
 "=":{name:"Stone Bridge",cost:1,def:1,avo:0,c1:"#b09a72",c2:"#97825c",side:"#6e5c3e",elev:4},
 "r":{name:"Ruins",cost:2,def:2,avo:10,c1:"#a99a7d",c2:"#8d7f64",side:"#655a44",elev:5},
 "L":{name:"Lava Flow",cost:2,def:0,avo:0,c1:"#e05a1e",c2:"#b83c10",side:"#7d2708",lava:1},
 "c":{name:"Aether Crystal",cost:1,def:1,avo:10,atk:3,c1:"#5a4e8f",c2:"#463c76",side:"#322a56"},
 "F":{name:"Sun Fort",cost:1,def:3,avo:20,heal:6,c1:"#c2a15e",c2:"#a8884a",side:"#77602f",elev:8},
 "T":{name:"Ember Throne",cost:1,def:2,avo:10,c1:"#8a3a5e",c2:"#6e2c4a",side:"#4c1e33",elev:10,seize:1},
};

/* ---------- heroes ---------- */
const HEROES=[
 {id:"kael",name:"Kael",cls:"Ember Blade",hp:34,atk:13,def:7,spd:9,move:5,rng:[1,1],crit:15,
  col:"#e05a2b",col2:"#8a2c10",hair:"#3a2012",weapon:"sword",skin:"#f2c49b",
  skill:{name:"Whirlwind",kind:"aoe",pow:9,radius:1,cd:3,desc:"Strike all adjacent foes."},
  bio:"Exiled prince of Aurelion, blade wreathed in living ember."},
 {id:"lyra",name:"Lyra",cls:"Dawn Archer",hp:26,atk:12,def:5,spd:11,move:5,rng:[2,3],crit:25,
  col:"#3f9e5f",col2:"#1f5c36",hair:"#e8d27a",weapon:"bow",skin:"#f7d7ae",
  skill:{name:"Starfall Shot",kind:"snipe",pow:16,radius:0,cd:3,desc:"Piercing shot, range 2–5, sure hit."},
  bio:"Sky-watch ranger who never misses twice."},
 {id:"mira",name:"Mira",cls:"Sun Cleric",hp:25,atk:10,def:5,spd:8,move:5,rng:[1,2],crit:5,
  col:"#f2e3b8",col2:"#c9a24b",hair:"#f5f0e0",weapon:"staff",skin:"#f7d7ae",
  skill:{name:"Radiant Mend",kind:"heal",pow:16,radius:1,cd:2,desc:"Heal allies in radius + grant Shield."},
  bio:"Keeper of the dawn liturgy, gentle and unbreakable."},
 {id:"sorin",name:"Sorin",cls:"Pyromancer",hp:24,atk:15,def:4,spd:7,move:4,rng:[1,2],crit:10,
  col:"#7a3aa8",col2:"#46206b",hair:"#20202e",weapon:"orb",skin:"#e8b48a",
  skill:{name:"Meteor",kind:"meteor",pow:15,radius:1,cd:4,desc:"Call a meteor: heavy AoE, range 3."},
  bio:"Scholar of falling stars; polite until the sky burns."},
 {id:"nyx",name:"Nyx",cls:"Umbral Rogue",hp:27,atk:12,def:5,spd:13,move:6,rng:[1,1],crit:35,
  col:"#3a3a55",col2:"#1c1c2e",hair:"#8a5fd0",weapon:"daggers",skin:"#e8c8b0",
  skill:{name:"Shadowstep",kind:"teleport",pow:0,radius:0,cd:3,desc:"Teleport up to 5 tiles, then act."},
  bio:"A rumor with knives; the dark is her doorway."},
 {id:"bram",name:"Bram",cls:"Aegis Paladin",hp:40,atk:11,def:10,spd:5,move:4,rng:[1,1],crit:5,
  col:"#c8ccd8",col2:"#6e7688",hair:"#6e4a22",weapon:"spear",skin:"#d99a68",
  skill:{name:"Aegis Roar",kind:"buff",pow:0,radius:1,cd:3,desc:"Allies nearby +3 DEF, foes Stunned chance."},
  bio:"Wall of the realm; his shield has its own legend."},
];
const FOES={
 goblin:{name:"Goblin Skirmisher",hp:20,atk:9,def:3,spd:9,move:5,rng:[1,1],crit:10,col:"#6b8f3a",col2:"#42591f",hair:"#2c3a14",weapon:"daggers",skin:"#a8c46b",xp:60},
 orc:{name:"Orc Brute",hp:32,atk:12,def:5,spd:5,move:4,rng:[1,1],crit:8,col:"#7a4a2b",col2:"#4c2c16",hair:"#1c1208",weapon:"axe",skin:"#7fae5e",xp:90},
 darkmage:{name:"Cult Pyromancer",hp:22,atk:13,def:3,spd:7,move:4,rng:[1,2],crit:10,col:"#4a1e5e",col2:"#2a1038",hair:"#12081c",weapon:"orb",skin:"#c8a8b8",xp:100},
 archer:{name:"Bandit Archer",hp:22,atk:11,def:3,spd:10,move:5,rng:[2,3],crit:18,col:"#8a6a3a",col2:"#5c4520",hair:"#3a2a12",weapon:"bow",skin:"#e0aa78",xp:85},
 wraith:{name:"Wraith",hp:24,atk:13,def:4,spd:12,move:6,rng:[1,1],crit:20,col:"#5e7a9e",col2:"#33465e",hair:"#cfe4f5",weapon:"sword",skin:"#cfe0ee",xp:120},
 shaman:{name:"Goblin Shaman",hp:21,atk:10,def:3,spd:8,move:5,rng:[1,2],crit:5,col:"#3a7a6b",col2:"#1f4c42",hair:"#e8e0c8",weapon:"staff",skin:"#a8c46b",healer:1,xp:95},
 boss1:{name:"Warlord Grumsh",hp:52,atk:15,def:7,spd:7,move:4,rng:[1,1],crit:12,col:"#a82e1e",col2:"#5e160c",hair:"#140a06",weapon:"axe",skin:"#6b9e4e",boss:1,xp:300},
 boss2:{name:"Malachar, Ember Tyrant",hp:74,atk:17,def:8,spd:9,move:5,rng:[1,2],crit:15,col:"#2a0e2e",col2:"#12041a",hair:"#ff7a2b",weapon:"sword",skin:"#b88aa0",boss:1,xp:600},
};

/* ---------- chapters ---------- */
const CHAPTERS=[
 {title:"Chapter I — The Emberwood Crossing",obj:"rout",objText:"Rout all enemies",
  brief:"Bandits and cultists hold the river crossing. Kael's exiles must break through the Emberwood before dusk — use the bridge, mind the forest cover, and keep Mira close to the wounded.",
  sky:["#2e4a7d","#e08a4e"],map:[
   "....ff....mm..",
   ".ff....~~..m..",
   "..f..r.~~.....",
   "....f..==..ff.",
   ".F.....~~...f.",
   "....ff.~~.r...",
   "..r....==.....",
   ".ff....~~..ff.",
   "....m..~~.....",
   "..ff...~~..F.."],
  heroes:[[1,4],[1,5],[0,4],[0,6],[2,6],[1,3]],
  foes:[["goblin",9,3],["goblin",10,6],["archer",11,4],["orc",10,4],["darkmage",12,6],["goblin",8,7],["archer",12,2],["shaman",11,7]],
  reinforcements:[{turn:4,list:[["goblin",13,0],["goblin",13,9]]}]},
 {title:"Chapter II — Ruins of the Sun Court",obj:"boss",objText:"Defeat Warlord Grumsh",
  brief:"Grumsh has seized the Sun Court ruins and rings the war-bell each dawn — reinforcements will keep coming. Cut through the broken pillars and bring the warlord down before you are surrounded.",
  sky:["#3a2a63","#d95e7a"],map:[
   "..rr....ff..r.",
   ".r..mm......f.",
   "....r..FF....m",
   ".ff....r...rr.",
   "...c.......f..",
   ".r....mm....r.",
   "....f....c....",
   "..rr....FF..f.",
   ".f......r.....",
   "...mm....rr..f"],
  heroes:[[1,8],[2,8],[1,9],[0,8],[3,9],[2,7]],
  foes:[["orc",6,4],["goblin",5,3],["archer",8,2],["darkmage",9,5],["wraith",7,7],["orc",10,6],["shaman",11,4],["boss1",11,3],["goblin",9,8],["archer",12,7]],
  reinforcements:[{turn:3,list:[["goblin",13,9],["archer",13,0]]},{turn:6,list:[["orc",0,0],["wraith",13,5]]}]},
 {title:"Chapter III — The Ember Throne",obj:"seize",objText:"Seize the Ember Throne (defeat Malachar first)",
  brief:"Malachar waits upon the Ember Throne, wreathed in lava and aether crystal. Wound him and his true form ignites. Break his guard, then claim the throne with any hero to end the tyranny.",
  sky:["#1c1038","#e05a2b"],map:[
   "..LL...cc..LL.",
   ".L....c..c....",
   "...rr....rr.L.",
   ".c....LL......",
   "....c....c..T.",
   "..L....LL...c.",
   ".....rr.......",
   ".F...c....L...",
   "...LL....rr...",
   "..c.....F...L."],
  heroes:[[1,8],[2,7],[1,9],[0,7],[3,8],[2,9]],
  foes:[["wraith",7,3],["darkmage",8,6],["orc",9,4],["archer",10,2],["wraith",10,7],["darkmage",11,6],["orc",11,3],["boss2",12,4],["shaman",12,6],["goblin",8,8]],
  reinforcements:[{turn:4,list:[["wraith",13,0],["goblin",13,9]]}]},
];

/* ---------- audio (procedural WebAudio) ---------- */
const AudioSys={ctx:null,muted:false,musicTimer:null,step:0,
 init(){if(this.ctx)return;try{this.ctx=new(window.AudioContext||window.webkitAudioContext)();
  this.master=this.ctx.createGain();this.master.gain.value=.5;this.master.connect(this.ctx.destination);
  this.startMusic();}catch(e){}},
 tone(f,dur,type,vol,slide){if(!this.ctx||this.muted)return;const t=this.ctx.currentTime;
  const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type||"sine";o.frequency.value=f;
  if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),t+dur);
  g.gain.setValueAtTime(vol||.18,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);
  o.connect(g);g.connect(this.master);o.start(t);o.stop(t+dur+.02);},
 noise(dur,vol,freq){if(!this.ctx||this.muted)return;const t=this.ctx.currentTime;
  const len=this.ctx.sampleRate*dur,buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate);
  const d=buf.getChannelData(0);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*(1-i/len);
  const s=this.ctx.createBufferSource();s.buffer=buf;const f=this.ctx.createBiquadFilter();
  f.type="lowpass";f.frequency.value=freq||900;const g=this.ctx.createGain();g.gain.value=vol||.25;
  s.connect(f);f.connect(g);g.connect(this.master);s.start(t);},
 sfx(n){if(!this.ctx||this.muted)return;
  if(n==="move"){this.tone(320,.09,"triangle",.07,420);}
  else if(n==="select"){this.tone(660,.07,"sine",.09,880);}
  else if(n==="hit"){this.noise(.14,.3,700);this.tone(150,.14,"square",.1,70);}
  else if(n==="crit"){this.noise(.25,.4,1400);this.tone(1200,.22,"sawtooth",.12,240);}
  else if(n==="miss"){this.noise(.12,.1,2400);}
  else if(n==="heal"){this.tone(523,.3,"sine",.12);setTimeout(()=>this.tone(784,.35,"sine",.12),110);}
  else if(n==="fire"){this.noise(.5,.35,500);this.tone(90,.5,"sawtooth",.14,40);}
  else if(n==="teleport"){this.tone(300,.3,"sine",.13,1400);}
  else if(n==="die"){this.tone(300,.4,"triangle",.14,60);}
  else if(n==="victory"){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>this.tone(f,.45,"triangle",.16),i*150));}
  else if(n==="defeat"){[392,330,262,196].forEach((f,i)=>setTimeout(()=>this.tone(f,.5,"triangle",.15),i*190));}
  else if(n==="turn"){this.tone(440,.16,"triangle",.1,554);}},
 startMusic(){if(this.musicTimer||!this.ctx)return;
  const scale=[220,261.6,293.7,329.6,392,440,523.3,587.3];
  const bass=[110,110,87.3,98];
  const tick=()=>{if(!this.muted){const s=this.step;
    if(s%2===0)this.tone(bass[(s>>3)%4],.9,"triangle",.10);
    const mel=[0,-1,4,-1,5,4,-1,2,0,-1,4,-1,7,-1,5,4][s%16];
    if(mel>=0)this.tone(scale[mel],.42,"sine",.055);
    if(s%8===4)this.tone(scale[2]*2,.3,"sine",.03);}
   this.step++;};
  tick();this.musicTimer=setInterval(tick,340);},
 toggleMute(){this.muted=!this.muted;return this.muted;}
};

/* ---------- game state ---------- */
let G=null;
const shotMode=new URLSearchParams(location.search).get("shot");
function newCampaign(){return{chapter:0,score:0,kills:0,turnsTotal:0,heroesAlive:6,rank:null};}
let campaign=newCampaign();
function mkUnit(tpl,x,y,side,extra){
 const u=Object.assign({},tpl,{x,y,side,maxhp:tpl.hp,acted:false,moved:false,
  status:{poison:0,stun:0,shield:0,buff:0},cd:0,px:x,py:y,anim:0,flash:0,dead:false,
  bob:rnd(0,6.28),level:side==="hero"?3+((campaign&&campaign.chapter)||0):2});
 if(extra)Object.assign(u,extra);
 u.skill=tpl.skill||null;return u;
}
function startChapter(idx,opts){
 opts=opts||{};const ch=CHAPTERS[idx];
 G={idx,ch,map:ch.map.map(r=>r.split("")),turn:1,phase:"player",units:[],sel:null,
   cursor:{x:2,y:5},hover:null,moveSet:new Map(),atkSet:new Set(),mode:"idle",
   particles:[],floaters:[],projectiles:[],shake:0,time:0,speed:1,busy:false,
   log:[],undo:null,skillArm:null,forecastTarget:null,kills:0,started:Date.now(),
   intent:new Map(),reinforced:new Set(),over:false,ambient:[]};
 ch.heroes.forEach((p,i)=>G.units.push(mkUnit(HEROES[i],p[0],p[1],"hero")));
 ch.foes.forEach(f=>{const t=FOES[f[0]];G.units.push(mkUnit(t,f[1],f[2],"foe",{kind:f[0]}));});
 for(let i=0;i<70;i++)G.ambient.push({x:rnd(0,920),y:rnd(0,686),s:rnd(.6,2.4),v:rnd(4,16),ph:rnd(0,6.28)});
 computeIntent();
 $("objectiveBar").textContent="⚔ "+ch.title+" — "+ch.objText;
 logLine("<b>"+ch.title+"</b>","gold");logLine("Objective: "+ch.objText);
 updatePanel();
 if(!opts.quiet)showPhase("PLAYER PHASE","Turn 1 — "+ch.objText);
}
const heroes=()=>G.units.filter(u=>u.side==="hero"&&!u.dead);
const foes=()=>G.units.filter(u=>u.side==="foe"&&!u.dead);
const unitAt=(x,y)=>G.units.find(u=>!u.dead&&u.x===x&&u.y===y);
const terAt=(x,y)=>TER[G.map[y][x]];
function logLine(html,cls){G.log.push({html,cls:cls||""});if(G.log.length>80)G.log.shift();
 $("log").innerHTML=G.log.map(l=>'<div class="'+l.cls+'">'+l.html+"</div>").join("");
 $("log").scrollTop=1e6;}

/* ---------- movement (Dijkstra over terrain cost) ---------- */
function moveRange(u){
 const best=new Map();best.set(key(u.x,u.y),0);const q=[{x:u.x,y:u.y,c:0}];
 while(q.length){q.sort((a,b)=>a.c-b.c);const cur=q.shift();
  if(cur.c>best.get(key(cur.x,cur.y)))continue;
  for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=cur.x+dx,ny=cur.y+dy;
   if(!inB(nx,ny))continue;const t=terAt(nx,ny);if(t.cost>=99)continue;
   const occ=unitAt(nx,ny);if(occ&&occ.side!==u.side)continue;
   const nc=cur.c+t.cost;if(nc>u.move)continue;
   if(best.get(key(nx,ny))===undefined||nc<best.get(key(nx,ny))){
    best.set(key(nx,ny),nc);q.push({x:nx,y:ny,c:nc});}}}
 for(const k of[...best.keys()]){const[x,y]=k.split(",").map(Number);
  const occ=unitAt(x,y);if(occ&&occ!==u)best.delete(k);}
 return best;
}
function atkTilesFrom(x,y,rng){const s=new Set();
 for(let tx=0;tx<W;tx++)for(let ty=0;ty<H;ty++){const d=Math.abs(tx-x)+Math.abs(ty-y);
  if(d>=rng[0]&&d<=rng[1])s.add(key(tx,ty));}return s;}
function supportBonus(u){let n=0;for(const v of G.units)
 if(!v.dead&&v!==u&&v.side===u.side&&dist(u,v)===1)n++;return Math.min(3,n);}
function effDef(u){return u.def+terAt(u.x,u.y).def+(u.status.shield>0?4:0)+(u.status.buff>0?3:0);}
function effAtk(u){return u.atk+(terAt(u.x,u.y).atk||0);}
function forecast(att,def,powOverride,sureHit){
 const dmg=Math.max(1,(powOverride||effAtk(att))+supportBonus(att)-effDef(def));
 const hit=sureHit?100:clamp(88+(att.spd-def.spd)*3-terAt(def.x,def.y).avo+supportBonus(att)*4,25,100);
 const crit=clamp(att.crit+Math.max(0,att.spd-def.spd),0,60);
 let counter=null;const d=dist(att,def);
 if(d>=def.rng[0]&&d<=def.rng[1]&&def.hp>dmg){
  counter={dmg:Math.max(1,effAtk(def)-effDef(att)),
   hit:clamp(88+(def.spd-att.spd)*3-terAt(att.x,att.y).avo,25,100)};}
 return{dmg,hit,crit,counter,kills:def.hp<=dmg};
}
function computeIntent(){G.intent.clear();
 for(const f of foes()){let best=null,bs=1e9;
  for(const h of heroes()){const s=dist(f,h)*10+h.hp*.4-(h.hp<=12?40:0);
   if(s<bs){bs=s;best=h;}}
  if(best)G.intent.set(f,best);}}
/* ---------- fx ---------- */
function burst(x,y,col,n,spd,life,size){const p=iso(x,y);
 for(let i=0;i<(n||18);i++){const a=rnd(0,6.28),v=rnd(.3,1)*(spd||90);
  G.particles.push({x:p.x,y:p.y-26,vx:Math.cos(a)*v,vy:Math.sin(a)*v-46,
   life:rnd(.4,1)*(life||.7),t:0,col:col||"#ffd977",s:rnd(1.6,size||4),grav:190});}}
function floater(x,y,text,col,big){const p=iso(x,y);
 G.floaters.push({x:p.x,y:p.y-58,text,col:col||"#fff",t:0,life:1.25,big:!!big});}
function ringFx(x,y,col){const p=iso(x,y);
 G.particles.push({ring:1,x:p.x,y:p.y-6,t:0,life:.55,col:col||"#ffd977",s:8});}
const wait=ms=>new Promise(r=>setTimeout(r,ms/(G?G.speed:1)));
async function glide(u,tx,ty){const sx=u.px,sy=u.py,steps=Math.max(8,dist({x:sx,y:sy},{x:tx,y:ty})*9);
 for(let i=1;i<=steps;i++){u.px=sx+(tx-sx)*i/steps;u.py=sy+(ty-sy)*i/steps;u.anim+=.35;
  if(i%4===0)burst(u.px,u.py,"rgba(255,240,200,.8)",1,16,.35,2.4);await wait(16);}
 u.px=tx;u.py=ty;}
async function projectile(att,def,col,big){const a=iso(att.px,att.py),b=iso(def.px,def.py);
 const pr={x:a.x,y:a.y-44,t:0};G.projectiles.push(pr);
 for(let i=1;i<=16;i++){const t=i/16;pr.x=a.x+(b.x-a.x)*t;
  pr.y=(a.y-44)+(b.y-44-(a.y-44))*t-Math.sin(t*Math.PI)*(big?110:52);
  burstPx(pr.x,pr.y,col,2);await wait(17);}
 G.projectiles=G.projectiles.filter(p=>p!==pr);}
function burstPx(x,y,col,n){for(let i=0;i<(n||10);i++){const a=rnd(0,6.28),v=rnd(20,110);
 G.particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-30,life:rnd(.3,.8),t:0,
  col,s:rnd(1.6,4),grav:170});}}
async function strike(att,def,opts){
 opts=opts||{};const fc=forecast(att,def,opts.pow,opts.sure);
 att.anim=1;AudioSys.sfx(opts.magic?"fire":"move");
 if(dist(att,def)>1||opts.magic)await projectile(att,def,opts.col||"#ffb35e",opts.big);
 else await wait(130);
 if(Math.random()*100>fc.hit){floater(def.x,def.y,"MISS","#cfe4ff");AudioSys.sfx("miss");
  logLine(att.name+" missed "+def.name+".");await wait(240);return{hit:false};}
 const isCrit=Math.random()*100<fc.crit;
 const dmg=isCrit?Math.round(fc.dmg*1.7):fc.dmg;
 def.hp-=dmg;def.flash=1;G.shake=isCrit?9:4;
 burst(def.x,def.y,isCrit?"#ffcf3c":"#ff7a4e",isCrit?34:20,isCrit?150:100,.8,isCrit?5:4);
 ringFx(def.x,def.y,isCrit?"#ffcf3c":"#ff9a5e");
 floater(def.x,def.y,(isCrit?"CRIT ":"")+"-"+dmg,isCrit?"#ffcf3c":"#ffffff",isCrit);
 AudioSys.sfx(isCrit?"crit":"hit");
 logLine(att.name+" hits "+def.name+" for <b>"+dmg+"</b>"+(isCrit?" (CRITICAL!)":"")+".",
  att.side==="hero"?"good":"bad");
 if(def.status&&opts.poison&&def.hp>0){def.status.poison=3;
  floater(def.x,def.y,"POISONED","#a8f29a");logLine(def.name+" is poisoned!");}
 if(def.hp<=0)await killUnit(def,att);
 await wait(300);
 if(!def.dead&&fc.counter&&!opts.noCounter){
  const c=fc.counter;
  if(Math.random()*100<=c.hit){att.hp-=c.dmg;att.flash=1;G.shake=4;
   burst(att.x,att.y,"#ff7a4e",16,90,.7,4);
   floater(att.x,att.y,"-"+c.dmg,"#ffb0a0");AudioSys.sfx("hit");
   logLine(def.name+" counters "+att.name+" for <b>"+c.dmg+"</b>.",def.side==="hero"?"good":"bad");
   if(att.hp<=0)await killUnit(att,def);
  }else{floater(att.x,att.y,"MISS","#cfe4ff");logLine(def.name+"'s counter missed.");}
  await wait(260);}
 updatePanel();return{hit:true,dmg,crit:isCrit};
}
async function killUnit(u,by){u.dead=true;u.hp=0;AudioSys.sfx("die");
 burst(u.x,u.y,u.side==="hero"?"#9ad0ff":"#ffcf3c",42,150,1.1,5);
 floater(u.x,u.y,u.side==="hero"?"FALLEN!":"SLAIN!","#ffd977",true);
 logLine("<b>"+u.name+"</b> has fallen"+(by?" to "+by.name:"")+"!",u.side==="hero"?"bad":"gold");
 if(u.side==="foe"){G.kills++;campaign.kills++;campaign.score+=u.xp||50;}
 if(u.kind==="boss2"&&!u.phase2){/* handled in checkBossPhase */}
 await wait(340);checkEnd();}
function checkBossPhase(){const b=G.units.find(u=>u.kind==="boss2"&&!u.dead);
 if(b&&!b.phase2&&b.hp<=b.maxhp/2){b.phase2=true;b.atk+=4;b.spd+=3;b.col="#e05a1e";
  b.name="Malachar, Living Pyre";G.shake=12;burst(b.x,b.y,"#ff7a2b",70,190,1.3,6);
  ringFx(b.x,b.y,"#ff7a2b");floater(b.x,b.y,"TRUE FORM IGNITES!","#ff9a3c",true);
  logLine("<b>Malachar ignites into his true form!</b> ATK and SPD surge!","bad");
  AudioSys.sfx("fire");}}

/* ---------- player actions ---------- */
function select(u){G.sel=u;G.mode="move";G.skillArm=null;G.forecastTarget=null;
 G.moveSet=u.moved?new Map([[key(u.x,u.y),0]]):moveRange(u);
 G.atkSet=atkTilesFrom(u.x,u.y,u.rng);AudioSys.sfx("select");updatePanel();}
function deselect(){G.sel=null;G.mode="idle";G.moveSet=new Map();G.atkSet=new Set();
 G.skillArm=null;G.forecastTarget=null;updatePanel();}
async function tryMove(u,x,y){
 if(!G.moveSet.has(key(x,y)))return false;
 G.undo={u,x:u.x,y:u.y,moved:u.moved};G.busy=true;
 u.x=x;u.y=y;u.moved=true;await glide(u,x,y);AudioSys.sfx("move");
 G.moveSet=new Map([[key(x,y),0]]);G.atkSet=atkTilesFrom(x,y,u.rng);G.mode="act";
 G.busy=false;computeIntent();updatePanel();
 const t=terAt(x,y);if(t.seize&&bossDown()){winChapter();return true;}
 return true;}
const bossDown=()=>!G.units.some(u=>u.boss&&!u.dead);
async function doAttack(att,def){G.busy=true;G.forecastTarget=null;
 await strike(att,def,{magic:att.weapon==="orb"||att.weapon==="staff",
  col:att.weapon==="bow"?"#ffe9a8":"#c49aff",
  poison:att.id==="nyx"});
 checkBossPhase();att.acted=true;G.busy=false;deselect();computeIntent();checkEnd();updatePanel();}
async function doSkill(u,tx,ty){const sk=u.skill;G.busy=true;G.skillArm=null;
 u.cd=sk.cd+1;
 if(sk.kind==="aoe"||sk.kind==="meteor"){
  const targets=foes().filter(f=>Math.abs(f.x-tx)+Math.abs(f.y-ty)<=sk.radius);
  if(sk.kind==="meteor"){AudioSys.sfx("fire");G.shake=14;
   const p=iso(tx,ty);burstPx(p.x,p.y-10,"#ff9a3c",90);burstPx(p.x,p.y-30,"#ffcf3c",50);
   ringFx(tx,ty,"#ff9a3c");floater(tx,ty,"☄ METEOR","#ffcf3c",true);await wait(420);}
  else{floater(u.x,u.y,"🌀 WHIRLWIND","#ffd977",true);ringFx(u.x,u.y,"#ffd977");await wait(260);}
  for(const t of targets){if(!t.dead)await strike(u,t,{pow:sk.pow,noCounter:true,
    magic:sk.kind==="meteor",col:"#ff9a3c",big:true});}
  if(!targets.length)logLine(u.name+"'s "+sk.name+" found no targets.");
 }else if(sk.kind==="snipe"){const t=unitAt(tx,ty);
  floater(u.x,u.y,"✦ STARFALL SHOT","#ffe9a8",true);
  if(t)await strike(u,t,{pow:sk.pow,sure:true,noCounter:true,col:"#ffe9a8",big:true});
 }else if(sk.kind==="heal"){AudioSys.sfx("heal");floater(u.x,u.y,"✚ RADIANT MEND","#a8f29a",true);
  for(const h of heroes())if(Math.abs(h.x-tx)+Math.abs(h.y-ty)<=sk.radius){
   const amt=Math.min(sk.pow,h.maxhp-h.hp);h.hp+=amt;h.status.shield=2;
   burst(h.x,h.y,"#a8f29a",22,70,1,4);floater(h.x,h.y,"+"+amt+" HP 🛡","#a8f29a");
   logLine(u.name+" heals "+h.name+" for <b>"+amt+"</b> + Shield.","good");}
  await wait(420);
 }else if(sk.kind==="buff"){AudioSys.sfx("heal");floater(u.x,u.y,"🛡 AEGIS ROAR","#aee4ff",true);
  ringFx(u.x,u.y,"#aee4ff");
  for(const h of heroes())if(dist(u,h)<=sk.radius){h.status.buff=2;h.status.shield=2;
   burst(h.x,h.y,"#aee4ff",16,60,.9,4);floater(h.x,h.y,"+DEF 🛡","#aee4ff");}
  for(const f of foes())if(dist(u,f)<=1&&Math.random()<.65){f.status.stun=1;
   floater(f.x,f.y,"STUNNED","#ffe98a");logLine(f.name+" is stunned by the Aegis Roar!","good");}
  await wait(420);
 }else if(sk.kind==="teleport"){AudioSys.sfx("teleport");
  burst(u.x,u.y,"#c49aff",30,90,.8,4);u.x=tx;u.y=ty;u.px=tx;u.py=ty;u.moved=true;
  burst(tx,ty,"#c49aff",30,90,.8,4);floater(tx,ty,"SHADOWSTEP","#c49aff");
  logLine(u.name+" shadowsteps across the field.","good");await wait(320);
  u.acted=false;G.busy=false;G.mode="act";G.moveSet=new Map([[key(tx,ty),0]]);
  G.atkSet=atkTilesFrom(tx,ty,u.rng);computeIntent();updatePanel();return;}
 checkBossPhase();u.acted=true;G.busy=false;deselect();computeIntent();checkEnd();updatePanel();}
function skillTargets(u){const sk=u.skill,s=new Set();
 if(sk.kind==="aoe"||sk.kind==="buff")s.add(key(u.x,u.y));
 else if(sk.kind==="meteor"){for(let x=0;x<W;x++)for(let y=0;y<H;y++)
   if(Math.abs(x-u.x)+Math.abs(y-u.y)<=3)s.add(key(x,y));}
 else if(sk.kind==="snipe"){for(const f of foes()){const d=dist(u,f);
   if(d>=2&&d<=5)s.add(key(f.x,f.y));}}
 else if(sk.kind==="heal"){for(let x=0;x<W;x++)for(let y=0;y<H;y++)
   if(Math.abs(x-u.x)+Math.abs(y-u.y)<=2)s.add(key(x,y));}
 else if(sk.kind==="teleport"){for(let x=0;x<W;x++)for(let y=0;y<H;y++){
   if(Math.abs(x-u.x)+Math.abs(y-u.y)<=5&&terAt(x,y).cost<99&&!unitAt(x,y))s.add(key(x,y));}}
 return s;}
function waitUnit(u){u.acted=true;logLine(u.name+" waits.");deselect();computeIntent();updatePanel();}
function undoMove(){if(!G.undo||G.busy)return;const{u,x,y}=G.undo;
 if(u.acted)return;u.x=x;u.y=y;u.px=x;u.py=y;u.moved=false;G.undo=null;
 logLine(u.name+"'s move undone.");select(u);}
/* ---------- enemy AI ---------- */
async function enemyPhase(){if(G.over)return;G.phase="enemy";G.busy=true;deselect();
 showPhase("ENEMY PHASE","Turn "+G.turn);AudioSys.sfx("turn");await wait(950);
 for(const f of foes()){if(G.over)break;if(f.dead)continue;
  if(f.status.stun>0){f.status.stun--;floater(f.x,f.y,"STUNNED","#ffe98a");
   logLine(f.name+" is stunned and cannot act!","good");await wait(420);continue;}
  await enemyAct(f);checkBossPhase();updatePanel();await wait(140);}
 if(G.over)return;
 /* reinforcements */
 for(const r of G.ch.reinforcements||[])if(r.turn===G.turn&&!G.reinforced.has(r.turn)){
  G.reinforced.add(r.turn);logLine("<b>Enemy reinforcements arrive!</b>","bad");
  floater(7,0,"⚠ REINFORCEMENTS","#ff9d8a",true);AudioSys.sfx("turn");
  for(const[n,x,y]of r.list)if(!unitAt(x,y)){const u=mkUnit(FOES[n],x,y,"foe",{kind:n});
   G.units.push(u);burst(x,y,"#ff9d8a",24,90,.8,4);}await wait(600);}
 /* start player turn: status ticks, terrain effects */
 G.turn++;campaign.turnsTotal++;G.phase="player";
 for(const u of G.units){if(u.dead)continue;u.acted=false;u.moved=false;
  if(u.cd>0)u.cd--;
  if(u.status.shield>0)u.status.shield--;if(u.status.buff>0)u.status.buff--;
  if(u.status.poison>0){u.status.poison--;u.hp-=3;burst(u.x,u.y,"#7ad95e",14,60,.7,3.5);
   floater(u.x,u.y,"☠ -3","#a8f29a");logLine(u.name+" suffers poison (-3).");
   if(u.hp<=0)await killUnit(u,null);}
  const t=terAt(u.x,u.y);
  if(t.lava&&!u.dead){u.hp-=4;burst(u.x,u.y,"#ff7a2b",18,80,.7,4);
   floater(u.x,u.y,"🔥 -4","#ff9a3c");logLine(u.name+" is scorched by lava (-4).");
   if(u.hp<=0)await killUnit(u,null);}
  if(t.heal&&!u.dead&&u.hp<u.maxhp){const a=Math.min(t.heal,u.maxhp-u.hp);u.hp+=a;
   floater(u.x,u.y,"+"+a+" HP","#a8f29a");logLine(u.name+" recovers at the fort (+"+a+").");}}
 G.undo=null;computeIntent();G.busy=false;
 showPhase("PLAYER PHASE","Turn "+G.turn+" — "+G.ch.objText);AudioSys.sfx("turn");
 logLine("<b>— Turn "+G.turn+" —</b>","gold");updatePanel();checkEnd();}
async function enemyAct(f){
 /* shaman heals wounded ally */
 if(f.healer){const hurt=foes().filter(a=>a!==f&&a.hp<a.maxhp*.65)
   .sort((a,b)=>a.hp/a.maxhp-b.hp/b.maxhp)[0];
  if(hurt&&dist(f,hurt)<=3){const mr=moveRange(f);let best=null,bs=1e9;
   for(const k of mr.keys()){const[x,y]=k.split(",").map(Number);
    const d=Math.abs(x-hurt.x)+Math.abs(y-hurt.y);
    if(d<=2&&d<bs){bs=d;best={x,y};}}
   if(best&&(best.x!==f.x||best.y!==f.y)){f.x=best.x;f.y=best.y;await glide(f,best.x,best.y);}
   if(dist(f,hurt)<=2){AudioSys.sfx("heal");const a=Math.min(13,hurt.maxhp-hurt.hp);
    hurt.hp+=a;burst(hurt.x,hurt.y,"#a8f29a",20,70,.9,4);
    floater(hurt.x,hurt.y,"+"+a+" HP","#a8f29a");
    logLine(f.name+" heals "+hurt.name+" (+"+a+").","bad");await wait(420);return;}}}
 /* boss skill: Malachar meteor / Grumsh roar */
 if(f.kind==="boss2"&&G.turn%3===0){const hs=heroes().sort((a,b)=>a.hp-b.hp);
  const t=hs[0];if(t&&dist(f,t)<=6){floater(f.x,f.y,"☄ EMBER RAIN","#ff9a3c",true);
   AudioSys.sfx("fire");G.shake=12;const p=iso(t.x,t.y);
   burstPx(p.x,p.y-10,"#ff9a3c",80);ringFx(t.x,t.y,"#ff9a3c");await wait(420);
   for(const h of heroes())if(Math.abs(h.x-t.x)+Math.abs(h.y-t.y)<=1&&!h.dead)
    await strike(f,h,{pow:13,noCounter:true,magic:true,col:"#ff9a3c",big:true});
   return;}}
 if(f.kind==="boss1"&&G.turn%3===0){const near=heroes().filter(h=>dist(f,h)<=1);
  if(near.length){floater(f.x,f.y,"⚔ WAR ROAR","#ff9d8a",true);ringFx(f.x,f.y,"#ff9d8a");
   await wait(300);for(const h of near)await strike(f,h,{pow:11,noCounter:true});
   return;}}
 /* choose target: weakest reachable, prefer kill, avoid lava, like cover */
 const mr=moveRange(f);let plan=null,ps=-1e9;
 for(const k of mr.keys()){const[x,y]=k.split(",").map(Number);const t=terAt(x,y);
  for(const h of heroes()){const d=Math.abs(x-h.x)+Math.abs(y-h.y);
   if(d>=f.rng[0]&&d<=f.rng[1]){
    const dmg=Math.max(1,effAtk(f)-effDef(h));
    let s=dmg*10+(h.hp<=dmg?500:0)+(34-h.hp)*2+t.def*14+t.avo*.5-(t.lava?90:0);
    if(s>ps){ps=s;plan={x,y,target:h};}}}}
 if(!plan){let bs=1e9;
  for(const k of mr.keys()){const[x,y]=k.split(",").map(Number);const t=terAt(x,y);
   let dmin=1e9;for(const h of heroes())dmin=Math.min(dmin,Math.abs(x-h.x)+Math.abs(y-h.y));
   const s=dmin*10-t.def*3+(t.lava?60:0);
   if(s<bs){bs=s;plan={x,y,target:null};}}}
 if(plan&&(plan.x!==f.x||plan.y!==f.y)){f.x=plan.x;f.y=plan.y;await glide(f,plan.x,plan.y);}
 if(plan&&plan.target&&!plan.target.dead)
  await strike(f,plan.target,{magic:f.weapon==="orb"||f.weapon==="staff",
   col:f.weapon==="bow"?"#ffe9a8":"#c49aff"});
}
function endTurn(){if(G.busy||G.phase!=="player"||G.over)return;
 logLine("Player phase ends.");enemyPhase();}
/* ---------- win / lose / score ---------- */
function checkEnd(){if(!G||G.over)return;
 if(heroes().length===0){loseChapter();return;}
 if(G.ch.obj==="rout"&&foes().length===0)winChapter();
 else if(G.ch.obj==="boss"&&bossDown())winChapter();
 else if(G.ch.obj==="seize"&&bossDown()&&foes().length===0)winChapter();}
function chapterScore(){const alive=heroes().length;
 const hpSum=heroes().reduce((s,h)=>s+h.hp,0);
 return{alive,hpSum,turns:G.turn,kills:G.kills,
  total:G.kills*100+alive*250+hpSum*5+Math.max(0,14-G.turn)*120};}
function rankFor(total,alive){if(total>=2600&&alive>=5)return"S";
 if(total>=1900)return"A";if(total>=1200)return"B";return"C";}
function winChapter(){if(G.over)return;G.over=true;G.busy=false;
 const sc=chapterScore();campaign.score+=sc.total;campaign.heroesAlive=sc.alive;
 AudioSys.sfx("victory");confetti();
 const last=G.idx>=CHAPTERS.length-1;
 const rank=rankFor(sc.total,sc.alive);campaign.rank=rank;
 showOverlay(`<div class="panel"><h2>⚜ VICTORY ⚜</h2>
  <div class="sub">${G.ch.title.toUpperCase()}</div>
  <div class="rankBig">${rank}</div>
  <div class="scoreRows">
   <div class="row"><span>Enemies defeated</span><b>${sc.kills} × 100</b></div>
   <div class="row"><span>Heroes standing</span><b>${sc.alive} / 6 × 250</b></div>
   <div class="row"><span>Remaining HP</span><b>${sc.hpSum} × 5</b></div>
   <div class="row"><span>Speed bonus (turn ${sc.turns})</span><b>${Math.max(0,14-sc.turns)*120}</b></div>
   <div class="row"><span>Chapter score</span><b>${sc.total}</b></div>
   <div class="row"><span>Campaign score</span><b>${campaign.score}</b></div></div>
  <p class="center">${last?"The Ember Crown is restored. Aurelion dawns again — and Kael, at last, comes home.":"The road onward is open. The exiles march at first light."}</p>
  ${last?'<button class="bigBtn" id="ovRestart">↺ New Campaign</button>'
        :'<button class="bigBtn" id="ovNext">Next Chapter ▶</button>'}
  <button class="ghostBtn" id="ovTitle">Title</button></div>`);
 const nx=$("ovNext");if(nx)nx.onclick=()=>{hideOverlay();startChapter(G.idx+1);
  showBriefing(G.idx+1);};
 const rs=$("ovRestart");if(rs)rs.onclick=()=>{campaign=newCampaign();hideOverlay();
  startChapter(0);showTitle();};
 $("ovTitle").onclick=()=>{hideOverlay();showTitle();};updatePanel();}
function loseChapter(){if(G.over)return;G.over=true;G.busy=false;AudioSys.sfx("defeat");
 showOverlay(`<div class="panel"><h2 style="color:#ff9d8a">☠ DEFEAT ☠</h2>
  <div class="sub">${G.ch.title.toUpperCase()}</div>
  <p class="center">The ember gutters and dies… but legends are stubborn things.
  Regroup, use terrain and support bonuses, and strike again.</p>
  <button class="bigBtn" id="ovRetry">↺ Retry Chapter</button>
  <button class="ghostBtn" id="ovTitle2">Title</button></div>`);
 $("ovRetry").onclick=()=>{hideOverlay();startChapter(G.idx);};
 $("ovTitle2").onclick=()=>{hideOverlay();showTitle();};updatePanel();}
function confetti(){for(let i=0;i<160;i++)
 G.particles.push({x:rnd(60,860),y:rnd(-40,180),vx:rnd(-40,40),vy:rnd(30,110),
  life:rnd(1.4,2.6),t:0,col:pick(["#ffd977","#ff9a3c","#a8f29a","#9ad0ff","#f2c6ff"]),
  s:rnd(2.4,5),grav:60,spin:rnd(0,6.28)});}

/* ---------- isometric rendering ---------- */
function iso(x,y){return{x:OX+(x-y)*TW/2,y:OY+(x+y)*TH/2};}
function screenToTile(mx,my){const dx=(mx-OX)/(TW/2),dy=(my-OY)/(TH/2);
 const x=Math.round((dx+dy)/2),y=Math.round((dy-dx)/2);
 return inB(x,y)?{x,y}:null;}
function diamond(cx,cy,w,h){ctx.beginPath();ctx.moveTo(cx,cy-h/2);ctx.lineTo(cx+w/2,cy);
 ctx.lineTo(cx,cy+h/2);ctx.lineTo(cx-w/2,cy);ctx.closePath();}
const hash=(x,y,s)=>{let n=Math.sin(x*127.1+y*311.7+(s||0)*74.7)*43758.5453;return n-Math.floor(n);};
function drawSky(){const sky=G.ch.sky;const g=ctx.createLinearGradient(0,0,0,686);
 g.addColorStop(0,sky[0]);g.addColorStop(.55,"#4a3566");g.addColorStop(1,sky[1]);
 ctx.fillStyle=g;ctx.fillRect(0,0,920,686);
 /* sun / moon glow */
 const sg=ctx.createRadialGradient(760,86,8,760,86,190);
 sg.addColorStop(0,"rgba(255,230,170,.95)");sg.addColorStop(.25,"rgba(255,180,90,.5)");
 sg.addColorStop(1,"rgba(255,150,60,0)");ctx.fillStyle=sg;ctx.fillRect(540,-60,380,340);
 ctx.fillStyle="#fff3d0";ctx.beginPath();ctx.arc(760,86,30,0,6.29);ctx.fill();
 ctx.fillStyle="rgba(255,220,160,.35)";ctx.beginPath();ctx.arc(760,86,44,0,6.29);ctx.fill();
 /* stars */
 ctx.fillStyle="rgba(255,255,255,.75)";
 for(let i=0;i<90;i++){const x=hash(i,3)*920,y=hash(i,7)*240,s=hash(i,11)*1.8+.4;
  ctx.globalAlpha=.25+hash(i,13)*.7*(0.7+0.3*Math.sin(G.time*2+i));
  ctx.fillRect(x,y,s,s);}
 ctx.globalAlpha=1;
 /* distant mountains silhouette */
 ctx.fillStyle="rgba(26,16,52,.75)";ctx.beginPath();ctx.moveTo(0,300);
 for(let x=0;x<=920;x+=46){const h=120+hash(x,5)*130;ctx.lineTo(x+23,300-h);ctx.lineTo(x+46,300);}
 ctx.lineTo(920,686);ctx.lineTo(0,686);ctx.fill();
 ctx.fillStyle="rgba(16,10,36,.55)";ctx.beginPath();ctx.moveTo(0,380);
 for(let x=0;x<=920;x+=58){const h=70+hash(x,9)*90;ctx.lineTo(x+29,380-h);ctx.lineTo(x+58,380);}
 ctx.lineTo(920,686);ctx.lineTo(0,686);ctx.fill();
 /* floating isles */
 for(let i=0;i<4;i++){const fx=90+i*240+Math.sin(G.time*.4+i*2)*8,
   fy=70+hash(i,21)*90+Math.sin(G.time*.7+i)*5;
  ctx.fillStyle="rgba(40,28,72,.9)";ctx.beginPath();
  ctx.ellipse(fx,fy,44,13,0,0,6.29);ctx.fill();
  ctx.beginPath();ctx.moveTo(fx-38,fy+4);ctx.lineTo(fx,fy+42);ctx.lineTo(fx+38,fy+4);ctx.fill();
  ctx.fillStyle="rgba(127,174,78,.9)";ctx.beginPath();ctx.ellipse(fx,fy-3,44,12,0,0,6.29);ctx.fill();
  ctx.fillStyle="#2c4c20";ctx.beginPath();ctx.moveTo(fx-6,fy-34);ctx.lineTo(fx+6,fy-34);
  ctx.lineTo(fx,fy-52);ctx.fill();}
}
function drawTile(x,y){const t=terAt(x,y),p=iso(x,y),elev=t.elev||0;
 const topY=p.y-elev;
 if(elev>0){ctx.fillStyle=t.side;ctx.beginPath();
  ctx.moveTo(p.x-TW/2,topY);ctx.lineTo(p.x,topY+TH/2);ctx.lineTo(p.x,p.y+TH/2);
  ctx.lineTo(p.x-TW/2,p.y);ctx.fill();
  ctx.fillStyle="rgba(0,0,0,.28)";ctx.beginPath();
  ctx.moveTo(p.x+TW/2,topY);ctx.lineTo(p.x,topY+TH/2);ctx.lineTo(p.x,p.y+TH/2);
  ctx.lineTo(p.x+TW/2,p.y);ctx.fill();}
 const g=ctx.createLinearGradient(p.x,topY-TH/2,p.x,topY+TH/2);
 let c1=t.c1,c2=t.c2;
 if(G.map[y][x]==="."){if(G.idx===1){c1="#8aa356";c2="#6e8a42";}
  else if(G.idx===2){c1="#6e7a4e";c2="#525e3a";}}
 g.addColorStop(0,c1);g.addColorStop(1,c2);
 diamond(p.x,topY,TW,TH);ctx.fillStyle=g;ctx.fill();
 ctx.strokeStyle="rgba(20,12,40,.35)";ctx.lineWidth=1;ctx.stroke();
 const h1=hash(x,y,1),h2=hash(x,y,2);
 if(G.map[y][x]==="."){ctx.strokeStyle="rgba(46,90,30,.55)";ctx.lineWidth=1.4;
  for(let i=0;i<4;i++){const gx=p.x-18+hash(x,y,i+3)*36,gy=topY-4+hash(x,y,i+9)*10;
   ctx.beginPath();ctx.moveTo(gx,gy);ctx.lineTo(gx-2,gy-6);ctx.moveTo(gx,gy);
   ctx.lineTo(gx+2,gy-7);ctx.stroke();}
  if(h1>.72){ctx.fillStyle=pick(["#ffd977","#f2c6ff","#ffffff"]);
   ctx.beginPath();ctx.arc(p.x-12+h2*24,topY-2+h1*8,2.2,0,6.29);ctx.fill();}}
 else if(G.map[y][x]==="~"){ctx.strokeStyle="rgba(190,230,255,.65)";ctx.lineWidth=1.6;
  for(let i=0;i<2;i++){const wy=topY-5+i*9+Math.sin(G.time*2.4+x+y+i)*1.6;
   ctx.beginPath();ctx.moveTo(p.x-20,wy);
   ctx.quadraticCurveTo(p.x-8,wy-4,p.x+2,wy);ctx.quadraticCurveTo(p.x+12,wy+4,p.x+21,wy);
   ctx.stroke();}
  ctx.fillStyle="rgba(255,255,255,.18)";diamond(p.x,topY-3,TW*.7,TH*.55);ctx.fill();}
 else if(G.map[y][x]==="L"){const pulse=.6+.4*Math.sin(G.time*3+x*1.7+y);
  ctx.fillStyle="rgba(255,200,60,"+(.5*pulse)+")";
  diamond(p.x,topY,TW*.62,TH*.6);ctx.fill();
  ctx.fillStyle="rgba(255,240,170,"+(.8*pulse)+")";
  ctx.beginPath();ctx.ellipse(p.x-8+h1*16,topY-2+h2*6,7,3,0,0,6.29);ctx.fill();
  if(h1>.55&&Math.random()<.06)G.particles.push({x:p.x+rnd(-16,16),y:topY-4,
   vx:rnd(-6,6),vy:rnd(-38,-18),life:rnd(.7,1.4),t:0,col:"#ffb35e",s:rnd(1.4,3),grav:-14});}
 else if(G.map[y][x]==="="){ctx.strokeStyle="rgba(90,72,44,.7)";ctx.lineWidth=1.6;
  for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(p.x+i*11-8,topY-7);
   ctx.lineTo(p.x+i*11+8,topY+7);ctx.stroke();}
  ctx.strokeStyle="#6e5c3e";ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(p.x-TW/2+4,topY-6);ctx.lineTo(p.x+TW/2-4,topY-6);ctx.stroke();}
 else if(G.map[y][x]==="c"){ctx.fillStyle="rgba(196,170,255,.28)";
  diamond(p.x,topY,TW*.8,TH*.8);ctx.fill();}
}
function drawDecor(x,y){const c=G.map[y][x],p=iso(x,y),t=terAt(x,y),topY=p.y-(t.elev||0);
 const h1=hash(x,y,4);
 if(c==="f"){const n=2+Math.floor(h1*2);
  for(let i=0;i<n;i++){const tx=p.x-16+i*15+hash(x,y,i)*7,ty=topY+3-hash(x,y,i+5)*5,
    s=.8+hash(x,y,i+8)*.55;
   ctx.fillStyle="rgba(0,0,0,.3)";ctx.beginPath();ctx.ellipse(tx,ty,11*s,4*s,0,0,6.29);ctx.fill();
   ctx.fillStyle="#4c3018";ctx.fillRect(tx-2*s,ty-12*s,4*s,12*s);
   const greens=["#2e5c26","#3c7530","#4e8f3c"];
   for(let l=0;l<3;l++){ctx.fillStyle=greens[l];const w=(17-l*4)*s,yy=ty-10*s-l*11*s;
    ctx.beginPath();ctx.moveTo(tx-w,yy);ctx.lineTo(tx+w,yy);ctx.lineTo(tx,yy-17*s);ctx.fill();}
   ctx.fillStyle="rgba(255,190,90,.85)";ctx.beginPath();
   ctx.arc(tx+5*s,ty-22*s,1.8,0,6.29);ctx.fill();}}
 else if(c==="m"){ctx.fillStyle="rgba(0,0,0,.32)";ctx.beginPath();
  ctx.ellipse(p.x,topY+6,24,7,0,0,6.29);ctx.fill();
  const grad=ctx.createLinearGradient(p.x-24,topY,p.x+24,topY);
  grad.addColorStop(0,"#5c5a6e");grad.addColorStop(.5,"#9a97a8");grad.addColorStop(1,"#4c4a5c");
  ctx.fillStyle=grad;ctx.beginPath();ctx.moveTo(p.x-25,topY+7);ctx.lineTo(p.x-6,topY-34);
  ctx.lineTo(p.x+3,topY-22);ctx.lineTo(p.x+13,topY-40);ctx.lineTo(p.x+25,topY+7);ctx.fill();
  ctx.fillStyle="#ffffff";ctx.beginPath();ctx.moveTo(p.x+7,topY-31);ctx.lineTo(p.x+13,topY-40);
  ctx.lineTo(p.x+19,topY-30);ctx.lineTo(p.x+14,topY-27);ctx.lineTo(p.x+10,topY-30);ctx.fill();
  ctx.beginPath();ctx.moveTo(p.x-10,topY-27);ctx.lineTo(p.x-6,topY-34);
  ctx.lineTo(p.x-1,topY-26);ctx.lineTo(p.x-6,topY-24);ctx.fill();}
 else if(c==="r"){ctx.fillStyle="rgba(0,0,0,.3)";ctx.beginPath();
  ctx.ellipse(p.x,topY+6,22,6,0,0,6.29);ctx.fill();
  for(const[dx,hh]of[[-14,26],[2,36],[15,19]]){
   const g2=ctx.createLinearGradient(p.x+dx-5,0,p.x+dx+5,0);
   g2.addColorStop(0,"#8d7f64");g2.addColorStop(.5,"#cfc0a0");g2.addColorStop(1,"#776a52");
   ctx.fillStyle=g2;ctx.fillRect(p.x+dx-5,topY+5-hh,10,hh);
   ctx.fillStyle="#e3d6b8";ctx.fillRect(p.x+dx-7,topY+2-hh,14,5);
   ctx.fillStyle="rgba(60,50,36,.5)";ctx.fillRect(p.x+dx-1,topY+5-hh,2,hh);}
  ctx.fillStyle="#5c8f3c";ctx.beginPath();ctx.ellipse(p.x-12,topY-16,7,10,.4,0,6.29);ctx.fill();}
 else if(c==="c"){const pulse=.7+.3*Math.sin(G.time*2.6+x+y);
  ctx.save();ctx.shadowColor="#b48aff";ctx.shadowBlur=16*pulse;
  for(const[dx,hh,wd]of[[-11,26,8],[1,42,11],[13,30,8]]){
   const g2=ctx.createLinearGradient(p.x+dx,topY-hh,p.x+dx,topY+6);
   g2.addColorStop(0,"#e6d4ff");g2.addColorStop(.5,"#9a6fe0");g2.addColorStop(1,"#5a3aa8");
   ctx.fillStyle=g2;ctx.beginPath();ctx.moveTo(p.x+dx-wd,topY+6);
   ctx.lineTo(p.x+dx,topY-hh);ctx.lineTo(p.x+dx+wd,topY+6);ctx.fill();}
  ctx.restore();
  if(Math.random()<.05)G.particles.push({x:p.x+rnd(-14,14),y:topY-16,vx:rnd(-5,5),
   vy:rnd(-26,-12),life:rnd(.8,1.5),t:0,col:"#cdb2ff",s:rnd(1.2,2.6),grav:-8});}
 else if(c==="F"||c==="T"){const throne=c==="T";
  ctx.fillStyle="rgba(0,0,0,.32)";ctx.beginPath();ctx.ellipse(p.x,topY+7,23,6,0,0,6.29);ctx.fill();
  const wall=throne?"#4c1e33":"#8a743f",wall2=throne?"#6e2c4a":"#b09455";
  ctx.fillStyle=wall;ctx.fillRect(p.x-19,topY-24,38,30);
  ctx.fillStyle=wall2;for(let i=0;i<4;i++)ctx.fillRect(p.x-19+i*10,topY-31,7,8);
  ctx.fillStyle=throne?"#2a0e1e":"#4c3a1a";
  ctx.beginPath();ctx.moveTo(p.x-7,topY+6);ctx.lineTo(p.x-7,topY-9);
  ctx.quadraticCurveTo(p.x,topY-17,p.x+7,topY-9);ctx.lineTo(p.x+7,topY+6);ctx.fill();
  const fl=.75+.25*Math.sin(G.time*7+x);
  ctx.save();ctx.shadowColor="#ff9a3c";ctx.shadowBlur=14*fl;ctx.fillStyle="#ffcf3c";
  ctx.beginPath();ctx.ellipse(p.x-15,topY-36,3.4,6*fl,0,0,6.29);ctx.fill();
  ctx.beginPath();ctx.ellipse(p.x+15,topY-36,3.4,6*fl,0,0,6.29);ctx.fill();ctx.restore();
  if(throne){ctx.fillStyle="#ffd977";ctx.font="bold 15px serif";ctx.textAlign="center";
   ctx.fillText("♛",p.x,topY-34);}}
}

function drawUnit(u){const p=iso(u.px,u.py),elev=terAt(u.x,u.y).elev||0;
 const bobY=Math.sin(G.time*2.6+u.bob)*2.2,baseY=p.y-elev+4;
 const done=u.side==="hero"&&u.acted&&G.phase==="player";
 const S=u.boss?1.45:1.12;
 /* shadow + faction ring */
 ctx.fillStyle="rgba(0,0,0,.38)";ctx.beginPath();
 ctx.ellipse(p.x,baseY+3,17*S,6*S,0,0,6.29);ctx.fill();
 ctx.strokeStyle=u.side==="hero"?"rgba(110,200,255,.95)":"rgba(255,90,70,.95)";
 ctx.lineWidth=G.sel===u?3.4:2.2;ctx.beginPath();
 ctx.ellipse(p.x,baseY+3,18*S,6.5*S,0,0,6.29);ctx.stroke();
 if(G.sel===u){ctx.strokeStyle="rgba(255,217,119,"+(.65+.35*Math.sin(G.time*6))+")";
  ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,baseY+3,23,8.5,0,0,6.29);ctx.stroke();}
 ctx.save();ctx.translate(p.x,baseY+bobY);ctx.scale(S,S);
 if(done)ctx.globalAlpha=.55;
 const atk=u.anim>0?Math.sin(u.anim*Math.PI)*7:0;u.anim=Math.max(0,u.anim-.05);
 ctx.translate(atk*(u.side==="hero"?1:-1)*.6,-Math.abs(atk)*.35);
 /* cape */
 ctx.fillStyle=u.col2;ctx.beginPath();ctx.moveTo(-9,-34);
 ctx.quadraticCurveTo(-17,-12,-13,2);ctx.lineTo(2,0);ctx.quadraticCurveTo(-4,-18,-2,-34);
 ctx.fill();
 /* legs / boots */
 ctx.fillStyle="#2e2438";ctx.fillRect(-8,-13,6,12);ctx.fillRect(2,-13,6,12);
 ctx.fillStyle="#1c1426";ctx.fillRect(-9,-3,8,4);ctx.fillRect(1,-3,8,4);
 /* torso armor with gradient + belt + emblem */
 const tg=ctx.createLinearGradient(-11,0,11,0);
 tg.addColorStop(0,u.col2);tg.addColorStop(.45,u.col);tg.addColorStop(1,u.col2);
 ctx.fillStyle=tg;ctx.beginPath();ctx.moveTo(-11,-13);ctx.lineTo(-9,-36);
 ctx.quadraticCurveTo(0,-41,9,-36);ctx.lineTo(11,-13);ctx.quadraticCurveTo(0,-9,-11,-13);ctx.fill();
 ctx.strokeStyle="rgba(0,0,0,.4)";ctx.lineWidth=1;ctx.stroke();
 ctx.fillStyle="#3a2a16";ctx.fillRect(-10,-16,20,4);
 ctx.fillStyle="#ffd977";ctx.fillRect(-2.5,-16,5,4);
 ctx.fillStyle="rgba(255,255,255,.85)";ctx.font="9px serif";ctx.textAlign="center";
 ctx.fillText(u.side==="hero"?"◆":"✦",0,-25);
 /* pauldrons */
 ctx.fillStyle=u.col2;ctx.beginPath();ctx.ellipse(-11,-35,6,5,-.4,0,6.29);ctx.fill();
 ctx.beginPath();ctx.ellipse(11,-35,6,5,.4,0,6.29);ctx.fill();
 ctx.fillStyle="rgba(255,255,255,.35)";ctx.beginPath();
 ctx.ellipse(-12,-37,3,2,-.4,0,6.29);ctx.fill();
 /* arms + weapon */
 ctx.strokeStyle=u.skin;ctx.lineWidth=4.6;ctx.lineCap="round";
 ctx.beginPath();ctx.moveTo(-11,-33);ctx.lineTo(-16,-22);ctx.stroke();
 ctx.beginPath();ctx.moveTo(11,-33);ctx.lineTo(16,-24-atk*.7);ctx.stroke();
 drawWeapon(u,16,-24-atk*.7);
 if(u.weapon==="spear"||u.id==="bram"){ /* shield */
  const sg=ctx.createLinearGradient(-24,0,-10,0);
  sg.addColorStop(0,"#8a93a8");sg.addColorStop(.5,"#e8ecf5");sg.addColorStop(1,"#6e7688");
  ctx.fillStyle=sg;ctx.beginPath();ctx.moveTo(-23,-36);ctx.lineTo(-11,-36);
  ctx.lineTo(-12,-16);ctx.quadraticCurveTo(-17,-10,-22,-16);ctx.fill();
  ctx.strokeStyle="#c9a24b";ctx.lineWidth=1.6;ctx.stroke();
  ctx.fillStyle="#c9a24b";ctx.font="10px serif";ctx.fillText("✚",-17,-22);}
 /* head, hair / hood / horns */
 ctx.fillStyle=u.skin;ctx.beginPath();ctx.arc(0,-46,9.5,0,6.29);ctx.fill();
 ctx.fillStyle="rgba(0,0,0,.16)";ctx.beginPath();ctx.arc(3,-43,7,.4,2.4);ctx.fill();
 if(u.kind==="boss2"||u.kind==="boss1"){ctx.fillStyle="#e8dcc0";
  ctx.beginPath();ctx.moveTo(-8,-52);ctx.quadraticCurveTo(-17,-58,-15,-68);
  ctx.quadraticCurveTo(-9,-60,-5,-56);ctx.fill();
  ctx.beginPath();ctx.moveTo(8,-52);ctx.quadraticCurveTo(17,-58,15,-68);
  ctx.quadraticCurveTo(9,-60,5,-56);ctx.fill();}
 ctx.fillStyle=u.hair;ctx.beginPath();ctx.arc(0,-49,10,Math.PI*.95,Math.PI*2.05);ctx.fill();
 ctx.beginPath();ctx.moveTo(-10,-49);ctx.lineTo(-7,-38);ctx.lineTo(-4,-48);ctx.fill();
 ctx.beginPath();ctx.moveTo(10,-49);ctx.lineTo(7,-38);ctx.lineTo(4,-48);ctx.fill();
 if(u.id==="kael"||u.id==="bram"){ctx.fillStyle="#ffd977";
  ctx.fillRect(-8,-57,16,3.4);ctx.beginPath();ctx.arc(0,-55.4,2.2,0,6.29);ctx.fill();}
 if(u.id==="nyx"||u.weapon==="orb"){ctx.fillStyle=u.col2;ctx.beginPath();
  ctx.moveTo(-11,-44);ctx.quadraticCurveTo(0,-64,11,-44);ctx.lineTo(7,-46);
  ctx.quadraticCurveTo(0,-57,-7,-46);ctx.fill();}
 /* eyes */
 ctx.fillStyle=u.side==="foe"?"#ff3b2b":"#241a30";
 ctx.beginPath();ctx.arc(-3.4,-46,1.5,0,6.29);ctx.fill();
 ctx.beginPath();ctx.arc(3.4,-46,1.5,0,6.29);ctx.fill();
 if(u.flash>0){ctx.globalAlpha=u.flash*.75;ctx.fillStyle="#ffffff";
  ctx.beginPath();ctx.ellipse(0,-30,17,30,0,0,6.29);ctx.fill();
  ctx.globalAlpha=done?.55:1;u.flash=Math.max(0,u.flash-.09);}
 ctx.restore();
 /* shield bubble */
 if(u.status.shield>0){ctx.strokeStyle="rgba(140,220,255,"+(.55+.3*Math.sin(G.time*5))+")";
  ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,baseY-30*S,24*S,34*S,0,0,6.29);ctx.stroke();
  ctx.fillStyle="rgba(140,220,255,.10)";ctx.fill();}
 /* HP bar + name + status icons */
 const bw=u.boss?58:44,bx=p.x-bw/2,by=baseY-(u.boss?92:72);
 ctx.fillStyle="rgba(8,5,20,.78)";ctx.fillRect(bx-2,by-13,bw+4,24);
 ctx.fillStyle="#fff";ctx.font="bold "+(u.boss?11:10)+"px sans-serif";ctx.textAlign="center";
 ctx.fillText(u.side==="hero"?u.name:u.name.split(/[ ,]/)[0],p.x,by-3);
 ctx.fillStyle="#2a1c14";ctx.fillRect(bx,by+1,bw,6);
 const frac=clamp(u.hp/u.maxhp,0,1);
 ctx.fillStyle=frac>.45?(u.side==="hero"?"#57d95e":"#e05a4e"):"#ff9a3c";
 ctx.fillRect(bx,by+1,bw*frac,6);ctx.strokeStyle="rgba(0,0,0,.7)";ctx.strokeRect(bx,by+1,bw,6);
 ctx.fillStyle="#ffe9b8";ctx.font="bold 9px sans-serif";
 ctx.fillText(u.hp+"/"+u.maxhp,p.x,by+16);
 let icons="";if(u.status.poison>0)icons+="☠";if(u.status.stun>0)icons+="💫";
 if(u.status.shield>0)icons+="🛡";if(u.status.buff>0)icons+="⬆";
 if(icons){ctx.font="12px sans-serif";ctx.fillText(icons,p.x+bw/2+10,by+4);}
 if(u.boss){ctx.fillStyle="#ffd977";ctx.font="14px serif";ctx.fillText("♛",p.x,by-16);}
}
function drawWeapon(u,x,y){ctx.save();ctx.translate(x,y);
 if(u.weapon==="sword"){ctx.rotate(-.7);ctx.fillStyle="#5c3a16";ctx.fillRect(-1.6,0,3.2,8);
  ctx.fillStyle="#c9a24b";ctx.fillRect(-6,-2,12,3);
  const g=ctx.createLinearGradient(-3,0,3,0);g.addColorStop(0,"#9aa4b8");
  g.addColorStop(.5,"#f2f6ff");g.addColorStop(1,"#7d879c");ctx.fillStyle=g;
  ctx.beginPath();ctx.moveTo(-3,-2);ctx.lineTo(0,-27);ctx.lineTo(3,-2);ctx.fill();
  if(u.id==="kael"||u.kind==="boss2"){ctx.save();ctx.shadowColor="#ff7a2b";
   ctx.shadowBlur=10;ctx.strokeStyle="rgba(255,150,60,.9)";ctx.lineWidth=2;
   ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(0,-25);ctx.stroke();ctx.restore();}}
 else if(u.weapon==="bow"){ctx.strokeStyle="#6e4a22";ctx.lineWidth=3;
  ctx.beginPath();ctx.arc(2,-8,17,-1.25,1.25);ctx.stroke();
  ctx.strokeStyle="rgba(255,255,255,.85)";ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(2+17*Math.cos(-1.25),-8+17*Math.sin(-1.25));
  ctx.lineTo(2+17*Math.cos(1.25),-8+17*Math.sin(1.25));ctx.stroke();
  ctx.strokeStyle="#e8dcc0";ctx.lineWidth=2;ctx.beginPath();
  ctx.moveTo(-6,-8);ctx.lineTo(16,-8);ctx.stroke();
  ctx.fillStyle="#c8ccd8";ctx.beginPath();ctx.moveTo(16,-11);ctx.lineTo(21,-8);
  ctx.lineTo(16,-5);ctx.fill();}
 else if(u.weapon==="staff"||u.weapon==="orb"){ctx.strokeStyle="#5c3a16";ctx.lineWidth=3.4;
  ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(3,-24);ctx.stroke();
  const pulse=.8+.2*Math.sin(G.time*4+u.bob);
  ctx.save();ctx.shadowColor=u.id==="mira"?"#ffd977":"#c49aff";ctx.shadowBlur=15*pulse;
  const g=ctx.createRadialGradient(2,-29,1,3,-28,8);
  g.addColorStop(0,"#ffffff");g.addColorStop(.5,u.id==="mira"?"#ffd977":"#c49aff");
  g.addColorStop(1,u.id==="mira"?"#c9862b":"#6e3aa8");ctx.fillStyle=g;
  ctx.beginPath();ctx.arc(3,-28,7*pulse,0,6.29);ctx.fill();ctx.restore();}
 else if(u.weapon==="spear"){ctx.strokeStyle="#6e4a22";ctx.lineWidth=3;
  ctx.beginPath();ctx.moveTo(-2,14);ctx.lineTo(4,-30);ctx.stroke();
  ctx.fillStyle="#e8ecf5";ctx.beginPath();ctx.moveTo(0,-28);ctx.lineTo(5,-42);
  ctx.lineTo(8,-27);ctx.fill();ctx.fillStyle="#c9a24b";ctx.fillRect(1,-29,6,3);}
 else if(u.weapon==="axe"){ctx.rotate(.5);ctx.strokeStyle="#5c3a16";ctx.lineWidth=4;
  ctx.beginPath();ctx.moveTo(0,8);ctx.lineTo(0,-22);ctx.stroke();
  ctx.fillStyle="#b8c0d0";ctx.beginPath();ctx.moveTo(0,-24);
  ctx.quadraticCurveTo(17,-20,15,-4);ctx.quadraticCurveTo(6,-8,0,-8);ctx.fill();
  ctx.strokeStyle="#7d879c";ctx.lineWidth=1.4;ctx.stroke();}
 else{ctx.rotate(-.9);ctx.fillStyle="#3a2a16";ctx.fillRect(-1.4,0,2.8,6);
  ctx.fillStyle="#dfe6f2";ctx.beginPath();ctx.moveTo(-2.4,0);ctx.lineTo(0,-16);
  ctx.lineTo(2.4,0);ctx.fill();
  ctx.save();ctx.translate(-30,2);ctx.rotate(1.8);ctx.fillStyle="#3a2a16";
  ctx.fillRect(-1.4,0,2.8,6);ctx.fillStyle="#dfe6f2";ctx.beginPath();
  ctx.moveTo(-2.4,0);ctx.lineTo(0,-16);ctx.lineTo(2.4,0);ctx.fill();ctx.restore();}
 ctx.restore();}
function overlayTile(x,y,fill,stroke){const p=iso(x,y),e=terAt(x,y).elev||0;
 diamond(p.x,p.y-e,TW-3,TH-2);ctx.fillStyle=fill;ctx.fill();
 if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.8;ctx.stroke();}}
function draw(){if(!G)return;G.time+=1/60;
 ctx.save();
 if(G.shake>0){ctx.translate(rnd(-G.shake,G.shake),rnd(-G.shake,G.shake)*.6);
  G.shake*=.86;if(G.shake<.4)G.shake=0;}
 drawSky();
 /* board platform */
 ctx.fillStyle="rgba(14,9,32,.85)";ctx.beginPath();
 const c1=iso(-.7,-.7),c2=iso(W-.3,-.7),c3=iso(W-.3,H-.3),c4=iso(-.7,H-.3);
 ctx.moveTo(c1.x,c1.y+16);ctx.lineTo(c2.x,c2.y+16);ctx.lineTo(c3.x,c3.y+30);
 ctx.lineTo(c4.x,c4.y+30);ctx.fill();
 for(let s=0;s<W+H-1;s++)for(let x=0;x<W;x++){const y=s-x;
  if(y<0||y>=H)continue;drawTile(x,y);}
 /* move / attack / skill overlays */
 if(G.sel&&G.phase==="player"&&!G.busy){
  if(G.skillArm){for(const k of skillTargets(G.sel)){const[x,y]=k.split(",").map(Number);
    overlayTile(x,y,"rgba(255,90,180,.34)","rgba(255,154,196,.9)");}}
  else{
   for(const k of G.moveSet.keys()){const[x,y]=k.split(",").map(Number);
    overlayTile(x,y,"rgba(90,180,255,.30)","rgba(150,220,255,.85)");}
   for(const k of G.atkSet){const[x,y]=k.split(",").map(Number);
    const occ=unitAt(x,y);
    if(occ&&occ.side==="foe")overlayTile(x,y,"rgba(255,60,40,.38)","rgba(255,140,110,.95)");
    else if(G.mode==="act")overlayTile(x,y,"rgba(255,90,60,.13)",null);}}}
 /* enemy intent telegraphs */
 if(G.phase==="player"&&!G.over){ctx.save();ctx.setLineDash([5,6]);
  ctx.lineDashOffset=-G.time*26;
  for(const[f,t]of G.intent){if(f.dead||t.dead)continue;
   const a=iso(f.px,f.py),b=iso(t.px,t.py);
   ctx.strokeStyle="rgba(255,80,60,.4)";ctx.lineWidth=1.6;
   ctx.beginPath();ctx.moveTo(a.x,a.y-52);
   ctx.quadraticCurveTo((a.x+b.x)/2,Math.min(a.y,b.y)-104,b.x,b.y-52);ctx.stroke();
   ctx.fillStyle="rgba(255,90,70,.9)";ctx.font="bold 13px sans-serif";ctx.textAlign="center";
   ctx.fillText("!",b.x,b.y-88+Math.sin(G.time*5+f.bob)*2.4);}
  ctx.restore();}
 /* cursor + hover */
 const cur=G.hover||G.cursor;const cp=iso(cur.x,cur.y),ce=terAt(cur.x,cur.y).elev||0;
 ctx.strokeStyle="rgba(255,255,255,"+(.7+.3*Math.sin(G.time*6))+")";ctx.lineWidth=2.4;
 diamond(cp.x,cp.y-ce,TW-1,TH-1);ctx.stroke();
 /* decor + units back-to-front */
 const items=[];
 for(let x=0;x<W;x++)for(let y=0;y<H;y++)
  if("fmr cFT".includes(G.map[y][x])&&G.map[y][x]!==" ")items.push({s:x+y,k:"d",x,y});
 for(const u of G.units)if(!u.dead)items.push({s:u.px+u.py+.45,k:"u",u});
 items.sort((a,b)=>a.s-b.s);
 for(const it of items){if(it.k==="d")drawDecor(it.x,it.y);else drawUnit(it.u);}
 /* projectiles */
 for(const pr of G.projectiles){ctx.save();ctx.shadowColor="#ffb35e";ctx.shadowBlur=16;
  ctx.fillStyle="#fff3d0";ctx.beginPath();ctx.arc(pr.x,pr.y,6,0,6.29);ctx.fill();
  ctx.fillStyle="#ff9a3c";ctx.beginPath();ctx.arc(pr.x,pr.y,3.4,0,6.29);ctx.fill();
  ctx.restore();}
 /* particles */
 G.particles=G.particles.filter(p=>p.t<p.life);
 for(const p of G.particles){p.t+=1/60;const a=1-p.t/p.life;
  if(p.ring){ctx.strokeStyle=p.col;ctx.globalAlpha=a;ctx.lineWidth=3;
   ctx.beginPath();ctx.ellipse(p.x,p.y,10+p.t*130,(10+p.t*130)*.42,0,0,6.29);ctx.stroke();
   ctx.globalAlpha=1;continue;}
  p.x+=p.vx/60;p.y+=p.vy/60;p.vy+=(p.grav||0)/60;
  ctx.globalAlpha=a;ctx.fillStyle=p.col;
  if(p.spin!==undefined){ctx.save();ctx.translate(p.x,p.y);
   ctx.rotate(p.spin+p.t*4);ctx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2);ctx.restore();}
  else{ctx.beginPath();ctx.arc(p.x,p.y,p.s*a+0.6,0,6.29);ctx.fill();}
  ctx.globalAlpha=1;}
 /* ambient embers */
 for(const a of G.ambient){a.y-=a.v/60;a.x+=Math.sin(G.time+a.ph)*.35;
  if(a.y<-6){a.y=692;a.x=rnd(0,920);}
  ctx.globalAlpha=.35+.4*Math.abs(Math.sin(G.time*2+a.ph));
  ctx.fillStyle="#ffcf8a";ctx.beginPath();ctx.arc(a.x,a.y,a.s,0,6.29);ctx.fill();}
 ctx.globalAlpha=1;
 /* floaters */
 G.floaters=G.floaters.filter(f=>f.t<f.life);
 for(const f of G.floaters){f.t+=1/60;const a=1-f.t/f.life;
  ctx.globalAlpha=Math.min(1,a*2);ctx.font="900 "+(f.big?27:19)+"px sans-serif";
  ctx.textAlign="center";ctx.lineWidth=4;ctx.strokeStyle="rgba(10,5,25,.85)";
  const yy=f.y-f.t*44;ctx.strokeText(f.text,f.x,yy);
  ctx.fillStyle=f.col;ctx.fillText(f.text,f.x,yy);ctx.globalAlpha=1;}
 /* vignette + light */
 const vg=ctx.createRadialGradient(460,330,300,460,350,680);
 vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(5,2,16,.5)");
 ctx.fillStyle=vg;ctx.fillRect(0,0,920,686);
 ctx.restore();
 drawMinimap();
 requestAnimationFrame(draw);}
function drawMinimap(){mmx.fillStyle="#14102c";mmx.fillRect(0,0,308,118);
 const tw=308/W,th=118/H;
 for(let x=0;x<W;x++)for(let y=0;y<H;y++){mmx.fillStyle=terAt(x,y).c2;
  mmx.fillRect(x*tw+1,y*th+1,tw-2,th-2);}
 for(const u of G.units){if(u.dead)continue;
  mmx.fillStyle=u.side==="hero"?"#6ec8ff":(u.boss?"#ffd977":"#ff5a46");
  mmx.beginPath();mmx.arc(u.x*tw+tw/2,u.y*th+th/2,u.boss?6:4.4,0,6.29);mmx.fill();
  mmx.strokeStyle="#0d0a1f";mmx.stroke();}
 mmx.strokeStyle="rgba(255,255,255,.8)";mmx.lineWidth=1.6;
 mmx.strokeRect(G.cursor.x*tw+1,G.cursor.y*th+1,tw-2,th-2);}

/* ---------- side panel ---------- */
function statusChips(u){let s="";
 if(u.status.poison>0)s+='<span class="statusChip chip-poison">☠ Poison '+u.status.poison+"</span>";
 if(u.status.stun>0)s+='<span class="statusChip chip-stun">💫 Stunned</span>';
 if(u.status.shield>0)s+='<span class="statusChip chip-shield">🛡 Shield</span>';
 if(u.status.buff>0)s+='<span class="statusChip chip-buff">⬆ +DEF</span>';
 return s;}
function updatePanel(){if(!G)return;
 const aliveH=heroes().length,aliveF=foes().length;
 $("turnCard").innerHTML="<b>"+G.ch.title+"</b><br>Turn <b>"+G.turn+"</b> · "+
  (G.phase==="player"?"<b>Player Phase</b>":"Enemy Phase")+
  "<br>Heroes <b>"+aliveH+"/6</b> · Enemies <b>"+aliveF+"</b> · Score <b>"+campaign.score+"</b>"+
  "<br><span style='color:#cbb7ff'>🎯 "+G.ch.objText+"</span>";
 const focus=G.forecastTarget||G.sel||unitAt(G.cursor.x,G.cursor.y);
 const uc=$("unitCard");
 if(focus){const t=terAt(focus.x,focus.y);const frac=clamp(focus.hp/focus.maxhp*100,0,100);
  uc.innerHTML='<div class="uname" style="color:'+(focus.side==="hero"?"#9ad0ff":"#ff9d8a")+'">'+
   (focus.boss?"♛ ":"")+focus.name+'</div><div class="uclass">'+
   (focus.cls||"Enemy")+" · Lv "+focus.level+" · "+t.name+" (DEF+"+t.def+", AVO+"+t.avo+")</div>"+
   '<div class="hpbar"><div class="hpfill'+(frac<40?" low":"")+'" style="width:'+frac+'%"></div></div>'+
   "HP <b>"+focus.hp+" / "+focus.maxhp+"</b> "+statusChips(focus)+
   '<div class="statGrid"><span>ATK <b>'+effAtk(focus)+'</b></span><span>DEF <b>'+effDef(focus)+
   '</b></span><span>SPD <b>'+focus.spd+'</b></span><span>CRIT <b>'+focus.crit+'%</b></span>'+
   "<span>MOV <b>"+focus.move+"</b></span><span>RNG <b>"+focus.rng[0]+"–"+focus.rng[1]+
   "</b></span><span>Support <b>+"+supportBonus(focus)+"</b></span><span>"+
   (focus.skill?focus.skill.name+(focus.cd>0?" (CD "+(focus.cd-1)+")":" ✦"):"")+"</span></div>"+
   (focus.bio?'<div style="color:#cbb7ff;font-size:11.5px;margin-top:3px">'+focus.bio+"</div>":"");
 }else{const t=terAt(G.cursor.x,G.cursor.y);
  uc.innerHTML='<div class="cardTitle">TERRAIN</div><div class="uname">'+t.name+"</div>"+
   "Move cost <b>"+(t.cost>=99?"impassable":t.cost)+"</b> · DEF +"+t.def+" · AVO +"+t.avo+
   (t.atk?"<br>✦ Aether surge: ATK +"+t.atk:"")+(t.heal?"<br>✚ Restores "+t.heal+" HP / turn":"")+
   (t.lava?"<br>🔥 Scorches for 4 HP / turn":"")+(t.seize?"<br>♛ Seize after defeating Malachar":"")+
   '<div style="color:#cbb7ff;font-size:12px;margin-top:4px">Select a hero (blue ring) to move. '+
   "Red dashed lines telegraph enemy intent.</div>";}
 /* forecast */
 const fc=$("forecastCard");
 if(G.sel&&G.forecastTarget&&!G.forecastTarget.dead){
  const a=G.sel,d=G.forecastTarget,f=forecast(a,d);
  fc.classList.remove("hidden");
  fc.innerHTML='<div class="cardTitle">⚔ COMBAT FORECAST — click target again to strike</div>'+
   '<div class="vs"><span style="color:#9ad0ff">'+a.name+"</span><span>VS</span>"+
   '<span style="color:#ff9d8a">'+d.name+"</span></div>"+
   '<div class="row"><span>Damage</span><b>'+f.dmg+(f.kills?" ☠ LETHAL":"")+"</b></div>"+
   '<div class="row"><span>Hit chance</span><b>'+f.hit+"%</b></div>"+
   '<div class="row"><span>Critical</span><b>'+f.crit+"% (×1.7)</b></div>"+
   '<div class="row"><span>Terrain / support</span><b>DEF+'+terAt(d.x,d.y).def+
   " · AVO+"+terAt(d.x,d.y).avo+" · sup +"+supportBonus(a)+"</b></div>"+
   '<div class="row"><span>Enemy counter</span><b>'+
   (f.counter?f.counter.dmg+" dmg · "+f.counter.hit+"%":"— none —")+"</b></div>";
 }else fc.classList.add("hidden");
 /* action buttons */
 const ab=$("actionBar");ab.innerHTML="";
 const mk=(label,cls,fn,dis,title)=>{const b=document.createElement("button");
  b.textContent=label;if(cls)b.className=cls;b.disabled=!!dis;if(title)b.title=title;
  b.onclick=()=>{AudioSys.init();fn();};ab.appendChild(b);return b;};
 if(G.sel&&G.phase==="player"&&!G.busy&&!G.over){
  const u=G.sel;
  if(u.skill)mk("✦ "+u.skill.name+(u.cd>0?" ("+(u.cd-1)+")":""),
   "skill"+(G.skillArm?" armed":""),
   ()=>{G.skillArm=G.skillArm?null:u.skill;G.forecastTarget=null;
    if(u.skill.kind==="aoe"||u.skill.kind==="buff")doSkill(u,u.x,u.y);
    else{logLine("Choose a target tile for <b>"+u.skill.name+"</b> — "+u.skill.desc);
     updatePanel();}},
   u.cd>0,u.skill.desc);
  mk("⏳ Wait","",()=>waitUnit(u));
  mk("↩ Undo (U)","",()=>undoMove(),!G.undo||u.acted);
  mk("✕ Cancel","",()=>deselect());
 }else if(G.phase==="player"&&!G.over){
  const ready=heroes().filter(h=>!h.acted).length;
  mk("⏭ End Turn ("+ready+" ready)","","",false);
  ab.lastChild.onclick=()=>{AudioSys.init();endTurn();};
  mk("↩ Undo","","",!G.undo);ab.lastChild.onclick=()=>undoMove();
 }
 $("btnEnd").disabled=G.phase!=="player"||G.busy||G.over;
}
/* ---------- overlays ---------- */
function showOverlay(html){const o=$("overlay");o.innerHTML=html;o.classList.remove("hidden");}
function hideOverlay(){$("overlay").classList.add("hidden");$("overlay").innerHTML="";}
let phaseTimer=null;
function showPhase(text,sub){$("phaseText").textContent=text;$("phaseSub").textContent=sub||"";
 $("phaseBanner").classList.remove("hidden");
 clearTimeout(phaseTimer);phaseTimer=setTimeout(()=>$("phaseBanner").classList.add("hidden"),1150);}
function showTitle(){
 showOverlay(`<div class="panel"><h1>AURELION</h1>
  <div class="sub">◆ TACTICS — EMBER CROWN ◆</div>
  <p class="center">The Ember Tyrant stole the crown and the dawn with it.
  Lead six exiled heroes across river, ruin and lava in a 3-chapter
  turn-based campaign — terrain, telegraphed intent, skills and support
  bonuses decide who sees the sunrise.</p>
  <div class="heroRoster">${HEROES.map(h=>
   `<div class="h"><b style="color:${["#f2e3b8","#3a3a55"].includes(h.col)?"#c9a8ff":h.col}">${h.name}</b>
    <span>${h.cls}</span><span>✦ ${h.skill.name}</span></div>`).join("")}</div>
  <button class="bigBtn" id="ovStart">⚔ Begin Campaign</button>
  <button class="ghostBtn" id="ovHow">How to Play</button>
  <button class="ghostBtn" id="ovLoad">Continue (Save)</button>
  <p class="center" style="font-size:12px;color:#9d8fc4">Mouse + full keyboard · procedural music &amp; SFX · plays fully offline</p></div>`);
 $("ovStart").onclick=()=>{AudioSys.init();campaign=newCampaign();hideOverlay();
  startChapter(0);showBriefing(0);};
 $("ovHow").onclick=()=>showTutorial(()=>showTitle());
 $("ovLoad").onclick=()=>{AudioSys.init();if(loadGame()){hideOverlay();}
  else{$("ovLoad").textContent="No save found";}};}
function showBriefing(idx){const ch=CHAPTERS[idx];
 showOverlay(`<div class="panel"><h2>${ch.title}</h2>
  <div class="sub">🎯 ${ch.objText.toUpperCase()}</div>
  <p>${ch.brief}</p>
  <p>🌲 Forest &amp; ruins grant cover · ⛰ peaks are slow but safe · 🌉 bridges cross rivers ·
  🔮 crystals boost ATK · 🔥 lava scorches · 🏰 forts heal. Allies standing adjacent
  grant <b style="color:#ffd977">support bonuses</b>. Red dashed lines show who each enemy hunts.</p>
  <button class="bigBtn" id="ovGo">To Battle ▶</button></div>`);
 $("ovGo").onclick=()=>{AudioSys.init();hideOverlay();showPhase("PLAYER PHASE",ch.objText);};}
function showTutorial(back){
 showOverlay(`<div class="panel"><h2>How to Play</h2><div class="sub">FIELD MANUAL</div>
  <div class="tutStep">
  <b>1 · Select</b> a hero (click / Enter). Blue tiles = movement (terrain costs apply),
  red tiles = attack range.<br>
  <b>2 · Move</b>, then click an enemy to see the <b>combat forecast</b> (damage, hit%,
  crit%, counter) — click again to strike. <b>U</b> undoes a move.<br>
  <b>3 · Skills ✦</b> — Meteor AoE, Whirlwind, Starfall snipe, Radiant Mend heal+shield,
  Aegis Roar buff/stun, Shadowstep teleport. Watch cooldowns.<br>
  <b>4 · Terrain</b> — forest/ruins/forts give DEF &amp; avoid; crystals +ATK; lava burns;
  forts heal. Adjacent allies add support damage &amp; accuracy.<br>
  <b>5 · Intent</b> — dashed red lines telegraph each enemy's target. Shamans heal,
  bosses unleash area skills, reinforcements arrive on schedule.<br>
  <b>Keys</b> — Arrows/WASD cursor · Enter select/confirm · Tab next hero · Esc cancel ·
  Space end turn · U undo · M mute · H help.</div>
  <button class="bigBtn" id="ovBack">Got it ▶</button></div>`);
 $("ovBack").onclick=()=>{hideOverlay();if(back)back();};}
/* ---------- save / load ---------- */
function saveGame(){try{localStorage.setItem("aurelion-save",JSON.stringify(
 {campaign,idx:G.idx,turn:G.turn,
  units:G.units.map(u=>({id:u.id||null,kind:u.kind||null,x:u.x,y:u.y,hp:u.hp,
   side:u.side,dead:u.dead,acted:u.acted,cd:u.cd,status:u.status,phase2:!!u.phase2}))}));
 logLine("💾 Campaign saved.","gold");}catch(e){logLine("Save unavailable in this browser.");}}
function loadGame(){try{const raw=localStorage.getItem("aurelion-save");if(!raw)return false;
 const s=JSON.parse(raw);campaign=s.campaign;startChapter(s.idx,{quiet:true});
 G.turn=s.turn;G.units=[];
 for(const su of s.units){const tpl=su.side==="hero"?HEROES.find(h=>h.id===su.id):FOES[su.kind];
  if(!tpl)continue;const u=mkUnit(tpl,su.x,su.y,su.side,{kind:su.kind});
  u.hp=su.hp;u.dead=su.dead;u.acted=su.acted;u.cd=su.cd;u.status=su.status;
  if(su.phase2){u.phase2=true;u.atk+=4;u.spd+=3;u.col="#e05a1e";}
  G.units.push(u);}
 computeIntent();logLine("💾 Save loaded — "+G.ch.title+", turn "+G.turn+".","gold");
 updatePanel();return true;}catch(e){return false;}}
/* ---------- input ---------- */
async function tileAction(x,y){if(!G||G.busy||G.over||G.phase!=="player")return;
 AudioSys.init();G.cursor={x,y};const occ=unitAt(x,y);
 if(G.sel&&G.skillArm){const targets=skillTargets(G.sel);
  if(targets.has(key(x,y))){const u=G.sel;await doSkill(u,x,y);return;}
  G.skillArm=null;updatePanel();return;}
 if(G.sel){
  if(occ&&occ.side==="foe"&&G.atkSet.has(key(x,y))){
   if(G.forecastTarget===occ){const a=G.sel;await doAttack(a,occ);}
   else{G.forecastTarget=occ;AudioSys.sfx("select");updatePanel();}
   return;}
  if(occ&&occ.side==="hero"&&occ!==G.sel&&!occ.acted){select(occ);return;}
  if(G.moveSet.has(key(x,y))&&(x!==G.sel.x||y!==G.sel.y)){
   G.forecastTarget=null;await tryMove(G.sel,x,y);return;}
  if(x===G.sel.x&&y===G.sel.y){G.mode="act";G.atkSet=atkTilesFrom(x,y,G.sel.rng);
   updatePanel();return;}
  deselect();return;}
 if(occ&&occ.side==="hero"&&!occ.acted)select(occ);
 else updatePanel();}
cv.addEventListener("mousemove",e=>{const r=cv.getBoundingClientRect();
 const mx=(e.clientX-r.left)*920/r.width,my=(e.clientY-r.top)*686/r.height;
 const t=screenToTile(mx,my);G.hover=t;
 const tip=$("tooltip");
 if(t){const u=unitAt(t.x,t.y),ter=terAt(t.x,t.y);
  tip.innerHTML=(u?"<b>"+u.name+"</b> · HP "+u.hp+"/"+u.maxhp+"<br>":"")+
   ter.name+" · DEF+"+ter.def+" AVO+"+ter.avo+(ter.cost>=99?" · impassable":" · cost "+ter.cost);
  tip.style.left=(mx+16)+"px";tip.style.top=(my+12)+"px";tip.classList.remove("hidden");
 }else tip.classList.add("hidden");});
cv.addEventListener("mouseleave",()=>{G.hover=null;$("tooltip").classList.add("hidden");});
cv.addEventListener("click",e=>{const r=cv.getBoundingClientRect();
 const mx=(e.clientX-r.left)*920/r.width,my=(e.clientY-r.top)*686/r.height;
 const t=screenToTile(mx,my);if(t)tileAction(t.x,t.y);});
document.addEventListener("keydown",e=>{if(!G)return;const k=e.key.toLowerCase();
 const move=(dx,dy)=>{G.cursor.x=clamp(G.cursor.x+dx,0,W-1);
  G.cursor.y=clamp(G.cursor.y+dy,0,H-1);G.hover=null;updatePanel();e.preventDefault();};
 if(k==="arrowup"||k==="w")move(0,-1);
 else if(k==="arrowdown"||k==="s")move(0,1);
 else if(k==="arrowleft"||k==="a")move(-1,0);
 else if(k==="arrowright"||k==="d")move(1,0);
 else if(k==="enter"){AudioSys.init();tileAction(G.cursor.x,G.cursor.y);}
 else if(k==="escape"){if(G.skillArm){G.skillArm=null;updatePanel();}else deselect();}
 else if(k===" "){e.preventDefault();AudioSys.init();endTurn();}
 else if(k==="tab"){e.preventDefault();const ready=heroes().filter(h=>!h.acted);
  if(ready.length){const i=G.sel?ready.indexOf(G.sel):-1;
   const nxt=ready[(i+1)%ready.length];G.cursor={x:nxt.x,y:nxt.y};select(nxt);}}
 else if(k==="u")undoMove();
 else if(k==="m")toggleMuteBtn();
 else if(k==="h")showTutorial(null);});
function toggleMuteBtn(){AudioSys.init();const m=AudioSys.toggleMute();
 $("btnMute").textContent=m?"♪ Off":"♪ On";}
$("btnMute").onclick=toggleMuteBtn;
$("btnHelp").onclick=()=>showTutorial(null);
$("btnSave").onclick=()=>{AudioSys.init();saveGame();};
$("btnEnd").onclick=()=>{AudioSys.init();endTurn();};
$("btnSpeed").onclick=()=>{G.speed=G.speed===1?2:G.speed===2?3:1;
 $("btnSpeed").textContent="▶ "+G.speed+"×";};
document.addEventListener("pointerdown",()=>AudioSys.init(),{once:true});

/* ---------- screenshot presets (?shot=1..4): preset state, real rendering ---------- */
function place(u,x,y,hp){u.x=x;u.y=y;u.px=x;u.py=y;if(hp!==undefined)u.hp=hp;}
function byId(id){return G.units.find(u=>u.id===id);}
function foesOfKind(k){return G.units.filter(u=>u.kind===k);}
function setupShot(n){
 if(n===1){campaign=newCampaign();startChapter(0,{quiet:true});G.turn=3;campaign.score=1240;
  place(byId("kael"),7,4,29);place(byId("lyra"),4,2,26);place(byId("mira"),5,5,22);
  place(byId("sorin"),4,7,24);place(byId("nyx"),9,7,19);place(byId("bram"),6,4,36);
  const orc=foesOfKind("orc")[0];place(orc,8,4,21);
  place(foesOfKind("goblin")[0],10,3,14);place(foesOfKind("goblin")[1],11,7,20);
  place(foesOfKind("archer")[0],11,4,17);place(foesOfKind("darkmage")[0],12,6,22);
  place(foesOfKind("shaman")[0],12,8,15);place(foesOfKind("archer")[1],10,1,22);
  byId("bram").status.shield=2;byId("nyx").status.poison=2;
  G.cursor={x:8,y:4};select(byId("kael"));G.forecastTarget=orc;updatePanel();
  burst(9,7,"#c49aff",26,110,.9,4);burst(7,4,"#ffd977",18,80,.8,3.6);
  floater(9,7,"-9","#ffffff");floater(5,5,"+12 HP 🛡","#a8f29a");
  logLine("<b>Kael</b> holds the bridgehead!","gold");
  logLine("Nyx strikes from shadow — poisoned!","good");
  logLine("Mira's Radiant Mend shields Bram.","good");}
 else if(n===2){campaign=newCampaign();campaign.chapter=2;campaign.score=3860;
  startChapter(2,{quiet:true});G.turn=5;
  place(byId("kael"),11,4,26);place(byId("lyra"),8,2,21);place(byId("mira"),9,7,25);
  place(byId("sorin"),8,5,18);place(byId("nyx"),11,6,23);place(byId("bram"),10,5,33);
  const boss=foesOfKind("boss2")[0];place(boss,12,4,34);checkBossPhase();
  place(foesOfKind("wraith")[0],10,2,16);place(foesOfKind("wraith")[1],12,7,24);
  place(foesOfKind("darkmage")[0],11,2,13);place(foesOfKind("orc")[0],9,4,20);
  place(foesOfKind("shaman")[0],13,6,21);
  byId("bram").status.shield=2;byId("kael").status.buff=2;
  G.cursor={x:12,y:4};select(byId("kael"));G.forecastTarget=boss;updatePanel();
  burst(12,4,"#ff7a2b",44,160,1.1,5);ringFx(12,4,"#ff7a2b");
  floater(12,4,"TRUE FORM IGNITES!","#ff9a3c",true);
  logLine("<b>Malachar ignites into his true form!</b>","bad");
  logLine("Seize the Ember Throne once he falls.","gold");}
 else if(n===3){campaign=newCampaign();campaign.chapter=1;campaign.score=2210;
  startChapter(1,{quiet:true});G.turn=4;
  place(byId("kael"),6,5,30);place(byId("lyra"),5,4,24);place(byId("mira"),5,6,25);
  place(byId("sorin"),6,4,24);place(byId("nyx"),8,6,20);place(byId("bram"),7,5,38);
  place(foesOfKind("orc")[0],8,4,18);place(foesOfKind("goblin")[0],8,3,9);
  place(foesOfKind("darkmage")[0],9,5,12);place(foesOfKind("wraith")[0],9,4,15);
  const boss=foesOfKind("boss1")[0];place(boss,11,3,40);
  place(foesOfKind("shaman")[0],10,6,21);
  G.cursor={x:8,y:4};select(byId("sorin"));G.skillArm=byId("sorin").skill;updatePanel();
  const p=iso(8,4);burstPx(p.x,p.y-16,"#ff9a3c",110);burstPx(p.x,p.y-44,"#ffcf3c",60);
  burstPx(p.x,p.y-80,"#fff3d0",34);ringFx(8,4,"#ff9a3c");G.shake=5;
  floater(8,4,"☄ METEOR","#ffcf3c",true);floater(8,3,"-15","#ffffff");
  floater(9,4,"CRIT -21","#ffcf3c",true);floater(9,5,"-13","#ffffff");
  logLine("Sorin calls down a <b>Meteor</b>!","gold");
  logLine("Three foes caught in the blast!","good");}
 else if(n===4){campaign=newCampaign();campaign.chapter=2;campaign.score=5120;
  startChapter(2,{quiet:true});G.turn=7;G.kills=10;
  place(byId("kael"),11,4,30);place(byId("lyra"),9,3,24);place(byId("mira"),10,6,25);
  place(byId("sorin"),9,5,22);place(byId("nyx"),12,5,25);place(byId("bram"),11,5,37);
  for(const f of foes()){f.dead=true;f.hp=0;}
  computeIntent();winChapter();confetti();confetti();
  logLine("<b>The Ember Crown is restored!</b>","gold");}
}
/* ---------- boot ---------- */
campaign=newCampaign();
if(shotMode&&["1","2","3","4"].includes(shotMode))setupShot(Number(shotMode));
else{startChapter(0,{quiet:true});showTitle();}
requestAnimationFrame(draw);
