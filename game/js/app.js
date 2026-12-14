// app.js — input (mouse+keyboard), HUD/forecast panels, menus, tutorial, scene staging
import {W,H,TILE,CHAPTERS,ARENA,TERRAIN} from './data.js';
import * as E from './engine.js';
import {draw,stepFx} from './render.js';
import {sfx,toggleMute} from './audio.js';
const $=id=>document.getElementById(id);
const cv=$('board'), ctx=cv.getContext('2d');
let st=E.newBattle(3);
const ui={reach:null,attackTiles:[],aoe:[],cursor:[1,4],hover:null,showIntent:true};
let mode='idle'; // idle | move | ability
const params=new URLSearchParams(location.search);

function refreshPanels(){
  $('mission').textContent=`${st.chapter.icon} ${st.chapter.title} — ${st.chapter.goal}`;
  $('turnInfo').textContent=st.over?'':`Turn ${st.turn}${st.chapter.id===0?' · Wave '+st.wave:''} · ${st.phase==='player'?'Your move':'Enemy phase'}`;
  const order=E.turnOrder(st);
  $('turnOrder').innerHTML='<span class="lbl">TURN ORDER</span>'+order.map(u=>
    `<div class="chip ${u.side} ${st.selected===u?'active':''} ${u.acted&&u.side==='hero'?'done':''}" title="${u.name}">
     <span class="ic">${u.icon}</span>${u.hp}♥</div>`).join('');
  const u=st.selected||E.unitAt(st,ui.cursor[0],ui.cursor[1]);
  if(u){ const t=E.terrainAt(st,u.x,u.y);
    $('unitCard').innerHTML=`<h2>${u.icon} ${u.name}</h2><div class="cls">${u.cls} · on ${t.name}</div>
     <div class="hpbar"><i style="width:${Math.max(0,u.hp/u.maxhp*100)}%"></i></div>
     <div>HP <b>${u.hp}/${u.maxhp}</b>${u.shield?` · 🛡 ${u.shield}`:''}${u.burn?' · 🔥 Burn':''}${u.stun?' · 💫 Stunned':''}</div>
     <div class="stats"><span>⚔ ATK <b>${u.atk+u.buffAtk}</b></span><span>🛡 DEF <b>${u.def}</b></span>
     <span>👣 MOV <b>${u.mov}</b></span><span>🎯 RNG <b>${u.rng[0]}–${u.rng[1]}</b></span></div>
     ${u.ability?`<div class="ability">✦ <b>${u.abName}</b>${u.cd?` (⏳ ${u.cd})`:' (ready)'} — ${u.abDesc}</div>`:''}`;
  } else $('unitCard').innerHTML='<h2>Select a hero</h2><div class="cls">Blue = move · Red = attack range · dashed arrows = enemy intent</div>';
  $('legend').innerHTML='🌲 Forest cover · ⛰ High ground +ATK · 🌉 Bridge · 🛢 Barrel explodes · ⛩ Shrine heals · 🌋 Vent erupts every 3rd turn<br><span class="kbd">Click</span> select/move/attack · <span class="kbd">←↑↓→</span>+<span class="kbd">Enter</span> · <span class="kbd">Q</span> ability · <span class="kbd">W</span> wait · <span class="kbd">Space</span> end turn';
  $('log').innerHTML=st.log.map(l=>`<div>${l}</div>`).join('');
  const sel=st.selected;
  $('btnAbility').disabled=!(sel&&sel.side==='hero'&&!sel.acted&&sel.cd===0);
  $('btnAbility').textContent=sel&&sel.ability?`✦ ${sel.abName} (Q)`:'✦ Ability (Q)';
  $('btnWait').disabled=!(sel&&sel.side==='hero'&&!sel.acted);
  $('btnEnd').disabled=!!st.over||st.phase!=='player';
}
function showForecast(att,def,bonus=0){
  const f=E.forecast(st,att,def,bonus);
  $('forecast').innerHTML=`<h3>⚔ Forecast — ${att.name} → ${def.name}</h3><table>
   <tr><td>Damage</td><td>${f.dmg}${f.lethal?' <span class="ko">LETHAL!</span>':''}</td></tr>
   <tr><td>Hit chance</td><td class="${f.hit>=85?'good':''}">${f.hit}% <small>(${f.why})</small></td></tr>
   <tr><td>Crit chance</td><td>${f.crit}% (×1.6)</td></tr>
   <tr><td>Counterattack</td><td>${f.counter?f.counter+' dmg':'— none —'}</td></tr>
   <tr><td>${def.name} HP</td><td>${def.hp} → ${Math.max(0,def.hp-f.dmg)}</td></tr></table>`;
}
function clearForecast(){ $('forecast').innerHTML='<h3>⚔ Forecast</h3><div>Hover a foe in range to preview damage, hit %, crit and counter.</div>'; }
function select(u){
  st.selected=u; mode='idle'; ui.aoe=[];
  if(u&&u.side==='hero'&&!u.acted&&st.phase==='player'){
    ui.reach=u.moved?new Map([[E.key(u.x,u.y),0]]):E.moveRange(st,u);
    ui.attackTiles=E.attackTiles(st,u).filter(([x,y])=>{const v=E.unitAt(st,x,y);return v&&v.side==='foe';})
      .concat(E.attackTiles(st,u).filter(([x,y])=>st.grid[y][x]==='B'));
    // show full attack ring faintly via targets only; ring tiles added for readability
    ui.attackTiles=E.attackTiles(st,u);
  } else { ui.reach=null; ui.attackTiles=u?E.attackTiles(st,u):[]; }
  refreshPanels();
}
function finishHero(u){ u.acted=true; u.moved=true; select(null); E.computeIntent(st);
  if(E.heroes(st).every(h=>h.acted)&&!st.over) endTurn(); refreshPanels(); }
function endTurn(){ if(st.over||st.phase!=='player')return; select(null); sfx.turn();
  E.endPlayerTurn(st); refreshPanels(); if(st.over) showEnd(); }
function abilityTargets(u){
  if(u.ability==='shieldWall'||u.ability==='rally') return 'self';
  if(u.ability==='heal') return E.heroes(st).filter(h=>E.dist(u,h)<=3);
  if(u.ability==='meteor') return 'tile3';
  if(u.ability==='pierce') return E.foes(st).filter(f=>(f.x===u.x||f.y===u.y)&&E.dist(u,f)<=6);
  if(u.ability==='stun') return E.foes(st).filter(f=>E.dist(u,f)<=3);
  if(u.ability==='dashStrike') return E.foes(st).filter(f=>E.dist(u,f)<=5);
  return [];
}
function activateAbility(){
  const u=st.selected; if(!u||u.cd>0||u.acted) return;
  const t=abilityTargets(u);
  if(t==='self'){ E.useAbility(st,u,u); u.ability==='rally'?sfx.horn():sfx.heal(); finishHero(u); return; }
  mode='ability';
  ui.attackTiles=t==='tile3'?E.attackTiles(st,{rng:[0,3]},u.x,u.y):t.map(f=>[f.x,f.y]);
  ui.reach=null; E.log(st,`✦ Choose a target for <b>${u.abName}</b>.`); refreshPanels();
}
function clickTile(x,y){
  if(st.over||st.phase!=='player') return;
  ui.cursor=[x,y];
  const u=E.unitAt(st,x,y), sel=st.selected;
  if(mode==='ability'&&sel){
    const t=abilityTargets(sel);
    if(t==='tile3'){ E.useAbility(st,sel,{x,y}); sfx.fire(); finishHero(sel); return; }
    if(u&&t.includes(u)){ const snd={heal:sfx.heal,meteor:sfx.fire,pierce:sfx.arrow,stun:sfx.stun,dashStrike:sfx.swing}[sel.ability]||sfx.hit;
      E.useAbility(st,sel,u); snd(); finishHero(sel); return; }
    mode='idle'; select(sel); return;
  }
  if(sel&&sel.side==='hero'&&!sel.acted){
    if(u&&u.side==='foe'&&E.dist(sel,u)>=sel.rng[0]&&E.dist(sel,u)<=sel.rng[1]){
      const r=E.doAttack(st,sel,u); r==='miss'?sfx.miss():r==='crit'?sfx.crit():(E.dist(sel,u)>1?sfx.arrow():sfx.hit());
      finishHero(sel); if(st.over)showEnd(); return; }
    if(st.grid[y][x]==='B'&&E.dist(sel,{x,y})>=sel.rng[0]&&E.dist(sel,{x,y})<=sel.rng[1]){
      E.explodeBarrel(st,x,y); sfx.boom(); finishHero(sel); if(st.over)showEnd(); return; }
    if(ui.reach&&ui.reach.has(E.key(x,y))&&!sel.moved){
      sel.x=x; sel.y=y; sel.moved=true; sfx.move();
      ui.reach=new Map([[E.key(x,y),0]]); ui.attackTiles=E.attackTiles(st,sel);
      E.computeIntent(st); refreshPanels(); return; }
  }
  if(u){ select(u); sfx.select(); } else select(null);
}
cv.addEventListener('mousemove',e=>{ const r=cv.getBoundingClientRect();
  const x=Math.floor((e.clientX-r.left)/r.width*W), y=Math.floor((e.clientY-r.top)/r.height*H);
  ui.hover=[x,y];
  const u=E.unitAt(st,x,y), sel=st.selected;
  if(sel&&u&&u.side!==sel.side) showForecast(sel,u);
  else if(mode==='ability'&&sel&&sel.ability==='meteor'){
    ui.aoe=[]; for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) ui.aoe.push([x+dx,y+dy]); }
  else if(!sel||!u) clearForecast();
});
cv.addEventListener('click',e=>{ const r=cv.getBoundingClientRect();
  clickTile(Math.floor((e.clientX-r.left)/r.width*W),Math.floor((e.clientY-r.top)/r.height*H)); });
document.addEventListener('keydown',e=>{
  const k=e.key;
  if(k.startsWith('Arrow')){ e.preventDefault();
    ui.cursor[0]=Math.max(0,Math.min(W-1,ui.cursor[0]+(k==='ArrowRight'?1:k==='ArrowLeft'?-1:0)));
    ui.cursor[1]=Math.max(0,Math.min(H-1,ui.cursor[1]+(k==='ArrowDown'?1:k==='ArrowUp'?-1:0)));
    const u=E.unitAt(st,ui.cursor[0],ui.cursor[1]), sel=st.selected;
    if(sel&&u&&u.side!==sel.side) showForecast(sel,u); refreshPanels(); }
  else if(k==='Enter') clickTile(ui.cursor[0],ui.cursor[1]);
  else if(k===' '){ e.preventDefault(); endTurn(); }
  else if(k==='q'||k==='Q') activateAbility();
  else if(k==='w'||k==='W'){ if(st.selected) finishHero(st.selected); }
  else if(k==='Escape'){ mode='idle'; select(null); hideOverlay(); }
});
$('btnEnd').onclick=endTurn;
$('btnWait').onclick=()=>{ if(st.selected) finishHero(st.selected); };
$('btnAbility').onclick=activateAbility;
$('btnSound').onclick=e=>{ e.target.textContent=toggleMute()?'🔇':'🔊'; };
$('btnHelp').onclick=()=>showHelp();
function showOverlay(html){ const o=$('overlay'); o.innerHTML=`<div class="panel">${html}</div>`; o.classList.add('show'); }
function hideOverlay(){ $('overlay').classList.remove('show'); }
function showMenu(){
  const card=c=>`<div class="card" data-ch="${c.id}"><div class="big">${c.icon}</div><h3>${c.title}</h3><p>${c.intro}</p><p><b>Goal:</b> ${c.goal} · ${c.heroes.length} heroes vs ${c.foes.length} foes</p></div>`;
  showOverlay(`<h1>🔥 Emberfall Tactics</h1><h2>— Ashen Crown —</h2>
   <p>Command 7 heroes across 3 chapters and an endless arena. Read the <b>enemy intent arrows</b>,
   check the <b>damage forecast</b>, blow up barrels, hold shrines, dodge erupting vents — and take the crown.</p>
   <div class="cards">${CHAPTERS.map(card).join('')}${card(ARENA)}</div>
   <p><span class="kbd">Click</span> select · move · attack &nbsp; <span class="kbd">Q</span> ability &nbsp; <span class="kbd">Space</span> end turn &nbsp; <span class="kbd">←↑↓→</span>+<span class="kbd">Enter</span> keyboard play</p>`);
  document.querySelectorAll('.card').forEach(el=>el.onclick=()=>{ startBattle(+el.dataset.ch); });
}
function showHelp(){ showOverlay(`<h1>📜 How to play</h1><p style="text-align:left">
  🎯 <b>Goal:</b> defeat the enemy force (or the boss) before your heroes fall.<br>
  👣 Click a hero: <b style="color:#8fe3ff">blue tiles</b> = movement, <b style="color:#ff9a7a">red tiles</b> = attack range.<br>
  ⚔ Hover a foe for the <b>forecast</b>: damage, hit %, crit and counterattack.<br>
  ➶ Dashed arrows telegraph <b>enemy intent</b> — who they will hit, and for how much.<br>
  ✦ Each hero has an <b>ability</b> (Q): Meteor AoE, Piercing Shot, Shadow Dash, Thunder Javelin stun, Dawn Mend heal, Shield Wall, Rallying Horn.<br>
  🛢 Attack <b>powder barrels</b> to explode them · ⛩ <b>shrines</b> heal · 🌋 <b>vents</b> erupt every 3rd turn (⚠ telegraphed) · 🌲 forest cover −30% hit · ⛰ high ground +2 ATK.<br>
  🏆 Finish fast with heroes standing for an <b>S rank</b>.</p>
  <p><button onclick="document.getElementById('overlay').classList.remove('show')">▶ Back to battle</button></p>`); }
function showEnd(){
  const win=st.over==='victory'; win?sfx.victory():sfx.defeat();
  const rank=E.rankOf(st);
  showOverlay(win?`<div class="rank">${rank}</div><h1>🏆 Victory!</h1>
    <h2>${st.chapter.title} — cleared in ${st.turn} turns</h2>
    <p>Foes felled: <b>${st.kills}</b> · Heroes lost: <b>${st.heroesLost}</b> · Rank <b>${rank}</b> ${rank==='S'?'— flawless, legend!':rank==='A'?'— superb generalship.':''}</p>
    <p><button id="again">▶ Play again</button> <button id="menu">🗺 Chapters</button></p>`
   :`<h1>💀 Defeat</h1><h2>The ember banner falls on turn ${st.turn}${st.chapter.id===0?` · survived to wave ${st.wave} · rank ${rank}`:''}</h2>
    <p>Foes felled: <b>${st.kills}</b>. Use cover, forecast counters, and the barrels — then try again.</p>
    <p><button id="again">↻ Retry</button> <button id="menu">🗺 Chapters</button></p>`);
  $('again').onclick=()=>startBattle(st.chapter.id);
  $('menu').onclick=showMenu;
}
function startBattle(id){ st=E.newBattle(id); mode='idle'; ui.cursor=[1,4];
  hideOverlay(); select(E.heroes(st)[0]); clearForecast(); refreshPanels(); }
// ---- deterministic screenshot scenes (?scene=1..4) ----
function stageScene(n){
  if(n===2){ startBattle(3); showMenu(); return; }
  if(n===4){ startBattle(3); st.turn=7; st.kills=8; st.heroesLost=0; st.over='victory';
    for(const f of E.foes(st)) f.alive=false; refreshPanels(); showEnd(); return; }
  startBattle(3); st.turn=3;
  // mid-battle staging: heroes advanced, some damage + statuses for a living board
  const pos={knight:[6,4],archer:[4,3],mage:[5,5],cleric:[4,6],rogue:[7,3],lancer:[6,2],bard:[3,7]};
  for(const h of E.heroes(st)){ const p=pos[h.kind]; if(p){h.x=p[0];h.y=p[1];h.px=p[0];h.py=p[1];} }
  const foePos={warlord:[11,4],drake:[10,2],brute:[9,6],wraith:[9,4],cultist:[11,7],spitter:[10,8],husk:[8,2]};
  for(const f of E.foes(st)){ const p=foePos[f.kind]; if(p){f.x=p[0];f.y=p[1];f.px=p[0];f.py=p[1];} }
  const byKind=k=>st.units.find(u=>u.kind===k);
  byKind('knight').hp=27; byKind('knight').shield=10; byKind('rogue').hp=19;
  byKind('brute').hp=24; byKind('brute').burn=2; byKind('wraith').hp=13; byKind('drake').hp=26;
  byKind('bard').buffAtk=3; byKind('knight').buffAtk=3;
  E.computeIntent(st);
  if(n===3){ const mage=byKind('mage'); select(mage); activateAbility();
    ui.aoe=[]; for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++) ui.aoe.push([9+dx,4+dy]);
    ui.cursor=[9,4]; E.log(st,'☄️ <b>Pyra</b> aims Meteor at the wraith pack…');
    $('forecast').innerHTML='<h3>☄️ Meteor — 3×3 blast</h3><table><tr><td>Center damage</td><td>15 + 🔥 Burn</td></tr><tr><td>Edge damage</td><td>10 + 🔥 Burn</td></tr><tr><td>Targets in blast</td><td>3 foes + 🛢 barrel</td></tr><tr><td>Chain reaction</td><td class="ko">Barrel explodes!</td></tr></table>';
  } else { const rogue=byKind('rogue'); select(rogue); ui.cursor=[9,4];
    showForecast(rogue,byKind('wraith'));
    E.floater(st,9,6,'-14','#ffd24d',true); E.floater(st,6,4,'🛡-6','#8fe3ff');
    E.burst(st,9,6,'#ffb84d',16);
    st.projectiles.push({x0:4.5,y0:3.5,x1:10.5,y1:2.5,t:0.55,kind:'arrow'});
  }
  refreshPanels();
  if(n===1) showForecast(byKind('rogue'),byKind('wraith'));
}
const scene=params.get('scene');
if(scene) stageScene(+scene); else { startBattle(3); showMenu(); }
let last=performance.now();
function frame(now){ const dt=Math.min(0.05,(now-last)/1000); last=now;
  stepFx(st,dt); draw(ctx,st,ui,now); requestAnimationFrame(frame); }
requestAnimationFrame(frame);
window.__game={get st(){return st},clickTile,startBattle,select};
