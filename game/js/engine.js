// engine.js — battle state, movement ranges, damage forecast, combat, abilities, enemy AI, win/rank
import {W,H,HEROES,FOES,TERRAIN,CHAPTERS,ARENA,ARENA_WAVES} from './data.js';
export const dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
export const key=(x,y)=>x+','+y;
let uid=1;
function makeUnit(kind,side,x,y){
  const b=(side==='hero'?HEROES:FOES)[kind];
  return {id:uid++,kind,side,x,y,px:x,py:y,name:b.name,cls:b.cls||b.name,icon:b.icon,
    hp:b.hp,maxhp:b.hp,atk:b.atk,def:b.def,mov:b.mov,rng:b.rng,spd:b.spd,
    ability:b.ability||null,abName:b.abName||'',abDesc:b.abDesc||'',cd:0,
    acted:false,moved:false,shield:0,burn:0,stun:0,buffAtk:0,alive:true,flash:0};
}
export function newBattle(chapterId){
  const ch = chapterId===0?ARENA:CHAPTERS[chapterId-1];
  uid=1;
  const st={chapter:ch,turn:1,wave:1,phase:'player',units:[],grid:ch.map.map(r=>r.split('')),
    log:[],floaters:[],projectiles:[],particles:[],shake:0,over:null,selected:null,mode:'idle',
    reach:new Map(),targets:[],aoe:[],intent:[],kills:0,heroesLost:0,seed:12345};
  for(const [k,x,y] of ch.heroes) st.units.push(makeUnit(k,'hero',x,y));
  for(const [k,x,y] of ch.foes) st.units.push(makeUnit(k,'foe',x,y));
  log(st,`⚔️ <b>${ch.title}</b> — ${ch.goal}.`);
  computeIntent(st);
  return st;
}
export function log(st,msg){ st.log.unshift(msg); st.log=st.log.slice(0,9); }
export const terrainAt=(st,x,y)=>TERRAIN[st.grid[y][x]];
export const unitAt=(st,x,y)=>st.units.find(u=>u.alive&&u.x===x&&u.y===y);
export const heroes=st=>st.units.filter(u=>u.alive&&u.side==='hero');
export const foes=st=>st.units.filter(u=>u.alive&&u.side==='foe');
export function turnOrder(st){ return [...st.units].filter(u=>u.alive).sort((a,b)=>b.spd-a.spd||a.id-b.id); }
// Dijkstra movement range honouring terrain cost, walls, barrels and bodies
export function moveRange(st,u){
  const seen=new Map([[key(u.x,u.y),0]]), q=[[u.x,u.y,0]];
  while(q.length){ q.sort((a,b)=>a[2]-b[2]); const [x,y,c]=q.shift();
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const nx=x+dx,ny=y+dy; if(nx<0||ny<0||nx>=W||ny>=H) continue;
      const t=terrainAt(st,nx,ny); if(t.block||t.barrel) continue;
      const occ=unitAt(st,nx,ny); if(occ&&occ.side!==u.side) continue;
      const nc=c+t.cost; if(nc>u.mov) continue;
      if(seen.get(key(nx,ny))===undefined||nc<seen.get(key(nx,ny))){seen.set(key(nx,ny),nc);q.push([nx,ny,nc]);}
    }}
  for(const k of [...seen.keys()]){ const [x,y]=k.split(',').map(Number);
    const occ=unitAt(st,x,y); if(occ&&occ!==u) seen.delete(k); }
  return seen;
}
export function attackTiles(st,u,fromX=u.x,fromY=u.y){
  const out=[]; for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const d=Math.abs(x-fromX)+Math.abs(y-fromY);
    if(d>=u.rng[0]&&d<=u.rng[1]) out.push([x,y]); }
  return out;
}
export function forecast(st,att,def,bonus=0){
  const ta=terrainAt(st,att.x,att.y), td=terrainAt(st,def.x,def.y);
  let atk=att.atk+att.buffAtk+bonus+(ta.high?2:0);
  let df=def.def-(td.water?2:0);
  const dmg=Math.max(1,atk-df);
  let hit=92-(td.cover||0)+(ta.high?15:0); hit=Math.max(35,Math.min(100,hit));
  const crit=att.side==='hero'?15:8;
  const canCounter=def.alive&&dist(att,def)>=def.rng[0]&&dist(att,def)<=def.rng[1]&&!def.stun;
  let counter=0; if(canCounter){ const tc=terrainAt(st,def.x,def.y);
    counter=Math.max(1,def.atk+def.buffAtk+(tc.high?2:0)-(att.def-(ta.water?2:0))); }
  return {dmg,hit,crit,counter,lethal:dmg>=def.hp+def.shield,
    why: td.cover?'Forest cover':ta.high?'High ground':td.water?'Target in river':'Clear shot'};
}
export function floater(st,x,y,text,color='#ffd24d',big=false){
  st.floaters.push({x,y,text,color,big,t:0}); }
export function burst(st,x,y,color,n=14){
  for(let i=0;i<n;i++){ const a=Math.random()*6.28,s=0.5+Math.random()*2.2;
    st.particles.push({x:x+0.5,y:y+0.5,vx:Math.cos(a)*s,vy:Math.sin(a)*s-1,t:0,color}); } }
function hurt(st,u,dmg,src){
  if(u.shield>0){ const ab=Math.min(u.shield,dmg); u.shield-=ab; dmg-=ab;
    if(ab) floater(st,u.x,u.y,'🛡-'+ab,'#8fe3ff'); }
  u.hp-=dmg; u.flash=1;
  if(dmg>0) floater(st,u.x,u.y,'-'+dmg,u.side==='hero'?'#ff8a7a':'#ffd24d',dmg>=14);
  burst(st,u.x,u.y,u.side==='hero'?'#ff6b5e':'#ffb84d',10);
  if(u.hp<=0&&u.alive){ u.alive=false; u.hp=0; burst(st,u.x,u.y,'#ffffff',26);
    floater(st,u.x,u.y,'💀 KO','#ffffff',true);
    log(st,`💀 <b>${u.name}</b> falls!`);
    if(u.side==='foe') st.kills++; else st.heroesLost++; }
  return dmg;
}
export function explodeBarrel(st,x,y){
  if(st.grid[y][x]!=='B') return; st.grid[y][x]='*'; st.shake=8;
  burst(st,x,y,'#ff9500',40); floater(st,x,y,'💥 BOOM','#ff9500',true);
  log(st,'💥 A powder barrel explodes!');
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
    const nx=x+dx,ny=y+dy; if(nx<0||ny<0||nx>=W||ny>=H) continue;
    const u=unitAt(st,nx,ny); if(u) hurt(st,u,dx===0&&dy===0?16:11,'barrel');
    if(st.grid[ny][nx]==='B'&&(dx||dy)) setTimeout(()=>explodeBarrel(st,nx,ny),120);
  }
}
export function doAttack(st,att,def,bonus=0,opts={}){
  const f=forecast(st,att,def,bonus);
  const ranged=dist(att,def)>1;
  if(ranged) st.projectiles.push({x0:att.x+0.5,y0:att.y+0.5,x1:def.x+0.5,y1:def.y+0.5,t:0,kind:att.kind==='mage'||att.kind==='cultist'?'fire':'arrow'});
  const roll=Math.random()*100;
  if(roll>f.hit){ floater(st,def.x,def.y,'MISS','#c9c9c9'); log(st,`💨 ${att.name} misses ${def.name} (${f.why.toLowerCase()}).`); return 'miss'; }
  const crit=Math.random()*100<f.crit;
  const dmg=crit?Math.round(f.dmg*1.6):f.dmg;
  if(crit) floater(st,def.x,def.y,'CRIT!','#ff5e3a',true);
  hurt(st,def,dmg,att);
  log(st,`${att.icon} <b>${att.name}</b> hits ${def.name} for <b>${dmg}</b>${crit?' (crit!)':''}.`);
  if(opts.burn&&def.alive){ def.burn=2; floater(st,def.x,def.y,'🔥 Burn','#ff9500'); }
  if(opts.stun&&def.alive){ def.stun=1; floater(st,def.x,def.y,'💫 Stunned','#ffe95e',true); }
  if(!opts.noCounter&&def.alive&&f.counter>0&&Math.random()*100<85){
    hurt(st,att,f.counter,def); log(st,`↩️ ${def.name} counters for ${f.counter}.`); }
  checkEnd(st);
  return crit?'crit':'hit';
}
export function useAbility(st,u,target){
  u.cd=3;
  switch(u.ability){
    case 'shieldWall': u.shield+=10; floater(st,u.x,u.y,'🛡 Shield +10','#8fe3ff',true);
      log(st,`🛡️ <b>${u.name}</b> raises Shield Wall.`); burst(st,u.x,u.y,'#8fe3ff',18); break;
    case 'rally': for(const h of heroes(st)){ h.buffAtk+=3; if(h!==u){h.acted=false;h.moved=false;}
        floater(st,h.x,h.y,'🎺 +3 ATK','#ffe95e'); }
      log(st,`🎺 <b>${u.name}</b> sounds the Rallying Horn — allies refreshed!`); break;
    case 'heal': { const amt=Math.min(16,target.maxhp-target.hp); target.hp+=amt;
      floater(st,target.x,target.y,'+'+amt+' HP','#8dff7a',true); burst(st,target.x,target.y,'#8dff7a',18);
      log(st,`✨ <b>${u.name}</b> mends ${target.name} for ${amt}.`); break; }
    case 'meteor': st.shake=7; burst(st,target.x,target.y,'#ff6b1a',44);
      floater(st,target.x,target.y,'☄️ METEOR','#ff9500',true);
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const nx=target.x+dx,ny=target.y+dy; if(nx<0||ny<0||nx>=W||ny>=H) continue;
        const v=unitAt(st,nx,ny); if(v&&v.side==='foe'){ hurt(st,v,dx===0&&dy===0?15:10,u); if(v.alive)v.burn=2; }
        if(st.grid[ny][nx]==='B') explodeBarrel(st,nx,ny); }
      log(st,`☄️ <b>${u.name}</b> calls down a Meteor!`); break;
    case 'pierce': { const dx=Math.sign(target.x-u.x),dy=Math.sign(target.y-u.y);
      let x=u.x,y=u.y; st.projectiles.push({x0:u.x+0.5,y0:u.y+0.5,x1:target.x+0.5,y1:target.y+0.5,t:0,kind:'arrow'});
      for(let i=0;i<6;i++){ x+=dx;y+=dy; if(x<0||y<0||x>=W||y>=H)break;
        const v=unitAt(st,x,y); if(v&&v.side==='foe') hurt(st,v,11,u);
        if(st.grid[y][x]==='B') explodeBarrel(st,x,y); }
      log(st,`🏹 <b>${u.name}</b> looses a Piercing Shot!`); break; }
    case 'stun': doAttack(st,u,target,2,{stun:true,noCounter:true});
      log(st,`⚡ <b>${u.name}</b> hurls a Thunder Javelin!`); break;
    case 'dashStrike': { const tx=target.x-Math.sign(target.x-u.x)||target.x;
      // step beside target then strike hard
      const spots=[[target.x+1,target.y],[target.x-1,target.y],[target.x,target.y+1],[target.x,target.y-1]]
        .filter(([x,y])=>x>=0&&y>=0&&x<W&&y<H&&!unitAt(st,x,y)&&!terrainAt(st,x,y).block&&!terrainAt(st,x,y).barrel);
      if(spots.length){ spots.sort((a,b)=>(Math.abs(a[0]-u.x)+Math.abs(a[1]-u.y))-(Math.abs(b[0]-u.x)+Math.abs(b[1]-u.y)));
        u.x=spots[0][0]; u.y=spots[0][1]; }
      burst(st,u.x,u.y,'#b8a7ff',16); doAttack(st,u,target,6,{noCounter:true});
      log(st,`🗡️ <b>${u.name}</b> Shadow-Dashes and strikes!`); break; }
  }
  checkEnd(st);
}
// Enemy intent: what each foe threatens next turn (telegraphed for the player)
export function computeIntent(st){
  st.intent=[];
  for(const f of foes(st)){
    const reach=moveRange(st,f); let best=null;
    for(const h of heroes(st)){
      for(const k of reach.keys()){ const [x,y]=k.split(',').map(Number);
        const d=Math.abs(x-h.x)+Math.abs(y-h.y);
        if(d>=f.rng[0]&&d<=f.rng[1]){ const dmg=forecast(st,{...f,x,y},h).dmg;
          if(!best||dmg>best.dmg) best={foe:f,target:h,dmg,from:[x,y]}; } } }
    if(best) st.intent.push(best);
    else { const h=heroes(st).sort((a,b)=>dist(f,a)-dist(f,b))[0];
      if(h) st.intent.push({foe:f,target:h,dmg:0,from:[f.x,f.y],approach:true}); }
  }
}
function foeAct(st,f){
  if(f.stun>0){ f.stun--; floater(st,f.x,f.y,'💫 Stunned','#ffe95e'); return; }
  const reach=moveRange(st,f); let best=null;
  for(const h of heroes(st)) for(const k of reach.keys()){
    const [x,y]=k.split(',').map(Number); const d=Math.abs(x-h.x)+Math.abs(y-h.y);
    if(d>=f.rng[0]&&d<=f.rng[1]){
      const fc=forecast(st,{...f,x,y},h);
      const score=fc.dmg+(fc.lethal?50:0)+(h.hp<12?12:0)-fc.counter*0.6;
      if(!best||score>best.score) best={x,y,h,score}; } }
  if(best){ f.x=best.x; f.y=best.y; doAttack(st,f,best.h); return; }
  // approach nearest hero, preferring cover/high ground
  const h=heroes(st).sort((a,b)=>dist(f,a)-dist(f,b))[0]; if(!h) return;
  let spot=[f.x,f.y],bs=1e9;
  for(const k of reach.keys()){ const [x,y]=k.split(',').map(Number);
    const t=terrainAt(st,x,y);
    const s=Math.abs(x-h.x)+Math.abs(y-h.y)-(t.cover?1.2:0)-(t.high?1:0)+(t.vent&&st.turn%3===0?6:0);
    if(s<bs){bs=s;spot=[x,y];} }
  f.x=spot[0]; f.y=spot[1];
  const d=dist(f,h); if(d>=f.rng[0]&&d<=f.rng[1]) doAttack(st,f,h);
}
export function endPlayerTurn(st){
  st.phase='enemy';
  // shrines + burn ticks at round start handled in startRound
  for(const f of foes(st)){ if(st.over) break; foeAct(st,f); }
  if(st.over) return;
  st.turn++; startRound(st);
}
function startRound(st){
  st.phase='player';
  for(const u of st.units){ if(!u.alive) continue;
    u.acted=false; u.moved=false; if(u.cd>0)u.cd--;
    if(u.burn>0){ u.burn--; hurt(st,u,4,null); floater(st,u.x,u.y,'🔥 burn','#ff9500'); }
    const t=terrainAt(st,u.x,u.y);
    if(t.shrine&&u.hp<u.maxhp){ const a=Math.min(6,u.maxhp-u.hp); u.hp+=a; floater(st,u.x,u.y,'⛩ +'+a,'#8dff7a'); }
  }
  if(st.turn%3===0){ // lava vents erupt, telegraphed the turn before
    for(let y=0;y<H;y++)for(let x=0;x<W;x++) if(st.grid[y][x]==='V'){
      burst(st,x,y,'#ff5e1a',22); const u=unitAt(st,x,y); if(u) hurt(st,u,9,null); }
    log(st,'🌋 The lava vents erupt!'); st.shake=5;
  }
  if(st.chapter.id===0&&foes(st).length===0&&!st.over) spawnWave(st);
  log(st,`— <b>Turn ${st.turn}</b> · your move —`);
  computeIntent(st); checkEnd(st);
}
function spawnWave(st){
  st.wave++; const kinds=ARENA_WAVES[Math.min(st.wave-2,ARENA_WAVES.length-1)];
  const spots=[[12,2],[12,7],[11,4],[12,5],[11,1],[11,8]];
  kinds.forEach((k,i)=>{ const [x,y]=spots[i%spots.length];
    if(!unitAt(st,x,y)) st.units.push(makeUnit(k,'foe',x,y)); });
  log(st,`🏟️ <b>Wave ${st.wave}</b> enters the arena!`);
}
export function checkEnd(st){
  if(st.over) return;
  const boss=st.units.find(u=>u.kind==='warlord'||u.kind==='golem');
  if(heroes(st).length===0){ st.over='defeat'; return; }
  if(st.chapter.id===0) return; // arena: endless until defeat
  if(st.chapter.id>1&&boss&&!boss.alive){ st.over='victory'; return; }
  if(foes(st).length===0) st.over='victory';
}
export function rankOf(st){
  if(st.chapter.id===0) return st.wave>=5?'S':st.wave>=4?'A':st.wave>=3?'B':'C';
  let score=100-(st.turn-st.chapter.par)*6-st.heroesLost*18;
  return score>=88?'S':score>=70?'A':score>=50?'B':'C';
}
