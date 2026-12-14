// render.js — canvas battlefield: rich tiles, decor, lighting, overlays, intent arrows, unit art, FX
import {W,H,TILE} from './data.js';
import {terrainAt,unitAt,dist} from './engine.js';
const rnd=(x,y,s=0)=>{ let n=Math.sin(x*127.1+y*311.7+s*74.7)*43758.5453; return n-Math.floor(n); };
const TILE_COLORS={'.':['#7d9b4a','#749243'],'*':['#8a7a68','#7d6e5e'],'F':['#4e7a3a','#456f33'],
  '^':['#a08b62','#937e55'],'~':['#2e6ea8','#2a649b'],'=':['#9a6b3f','#8d6138'],
  '#':['#6e625a','#61564e'],'B':['#7d9b4a','#749243'],'S':['#8fae56','#83a04d'],'V':['#5a3a30','#51342b']};
function drawTile(c,st,x,y,t){
  const ch=st.grid[y][x], px=x*TILE, py=y*TILE;
  const [a,b]=TILE_COLORS[ch]||TILE_COLORS['.'];
  c.fillStyle=rnd(x,y)>0.5?a:b; c.fillRect(px,py,TILE,TILE);
  // texture speckles + grass tufts / ash drifts
  for(let i=0;i<7;i++){ const gx=px+rnd(x,y,i)*TILE, gy=py+rnd(y,x,i+9)*TILE;
    c.fillStyle=ch==='*'||ch==='V'?'rgba(40,30,25,.35)':'rgba(30,60,20,.30)';
    c.fillRect(gx,gy,3,2); }
  if(ch==='.'||ch==='F'||ch==='S') for(let i=0;i<4;i++){
    const gx=px+6+rnd(x,y,i+20)*(TILE-12), gy=py+TILE-8-rnd(y,x,i+30)*14;
    c.strokeStyle='rgba(46,94,32,.8)'; c.lineWidth=1.6; c.beginPath();
    c.moveTo(gx,gy); c.lineTo(gx-3,gy-7); c.moveTo(gx,gy); c.lineTo(gx+3,gy-8); c.stroke(); }
  if(ch==='~'){ c.strokeStyle='rgba(180,230,255,.55)'; c.lineWidth=2;
    for(let i=0;i<3;i++){ const wy=py+14+i*20+Math.sin(t/500+x+i)*2;
      c.beginPath(); c.moveTo(px+6,wy); c.quadraticCurveTo(px+TILE/2,wy-6,px+TILE-6,wy); c.stroke(); } }
  if(ch==='='){ c.fillStyle='#7c5327'; for(let i=0;i<5;i++) c.fillRect(px+3,py+4+i*14,TILE-6,9);
    c.fillStyle='#5e3d1a'; c.fillRect(px,py,5,TILE); c.fillRect(px+TILE-5,py,5,TILE); }
  if(ch==='^'){ c.fillStyle='rgba(0,0,0,.18)'; c.beginPath();
    c.moveTo(px+8,py+TILE-10); c.lineTo(px+TILE/2,py+12); c.lineTo(px+TILE-8,py+TILE-10); c.closePath(); c.fill();
    c.font='20px serif'; c.fillText('⛰️',px+TILE/2-11,py+34); }
  if(ch==='F'){ for(let i=0;i<3;i++){ const tx=px+14+i*20+rnd(x,y,i)*6, ty=py+26+rnd(y,x,i)*26;
      c.fillStyle='#5e3d1a'; c.fillRect(tx-2,ty,4,12);
      c.fillStyle=i?'#2e5c26':'#38702e'; c.beginPath(); c.arc(tx,ty-6,13,0,6.29); c.fill();
      c.fillStyle='rgba(120,200,90,.5)'; c.beginPath(); c.arc(tx-4,ty-11,7,0,6.29); c.fill(); } }
  if(ch==='#'){ c.fillStyle='#7d7066'; c.fillRect(px+6,py+14,TILE-12,TILE-20);
    c.strokeStyle='#4c423a'; c.lineWidth=2; c.strokeRect(px+6,py+14,TILE-12,TILE-20);
    c.beginPath(); c.moveTo(px+6,py+34); c.lineTo(px+TILE-6,py+34);
    c.moveTo(px+30,py+14); c.lineTo(px+30,py+34); c.moveTo(px+44,py+34); c.lineTo(px+44,py+TILE-6); c.stroke();
    c.fillStyle='rgba(90,140,60,.7)'; c.fillRect(px+8,py+10,16,7); }
  if(ch==='B'){ c.font='34px serif'; c.textAlign='center'; c.fillText('🛢️',px+TILE/2,py+48);
    c.font='15px serif'; c.fillText('💣',px+TILE/2+14,py+24); c.textAlign='left'; }
  if(ch==='S'){ c.font='36px serif'; c.textAlign='center'; c.fillText('⛩️',px+TILE/2,py+50);
    const g=c.createRadialGradient(px+TILE/2,py+TILE/2,4,px+TILE/2,py+TILE/2,44);
    g.addColorStop(0,'rgba(140,255,170,.35)'); g.addColorStop(1,'rgba(140,255,170,0)');
    c.fillStyle=g; c.fillRect(px,py,TILE,TILE); c.textAlign='left'; }
  if(ch==='V'){ const pulse=0.6+0.4*Math.sin(t/300+x+y);
    const g=c.createRadialGradient(px+TILE/2,py+TILE/2,3,px+TILE/2,py+TILE/2,40);
    g.addColorStop(0,`rgba(255,${120+Math.floor(60*pulse)},20,.95)`);
    g.addColorStop(0.55,'rgba(220,60,10,.75)'); g.addColorStop(1,'rgba(120,30,10,0)');
    c.fillStyle=g; c.fillRect(px,py,TILE,TILE);
    c.font='24px serif'; c.textAlign='center'; c.fillText('🌋',px+TILE/2,py+46); c.textAlign='left'; }
  c.strokeStyle='rgba(0,0,0,.22)'; c.lineWidth=1; c.strokeRect(px+0.5,py+0.5,TILE-1,TILE-1);
}
function drawUnit(c,u,t){
  const bob=u.alive?Math.sin(t/420+u.id*1.7)*2:0;
  const cx=u.px*TILE+TILE/2, cy=u.py*TILE+TILE/2+bob;
  c.fillStyle='rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(cx,cy+24,20,7,0,0,6.29); c.fill();
  const body=c.createRadialGradient(cx-8,cy-12,4,cx,cy,27);
  if(u.side==='hero'){ body.addColorStop(0,'#bfe9ff'); body.addColorStop(0.55,'#2e7fb8'); body.addColorStop(1,'#174a70'); }
  else { body.addColorStop(0,'#ffc4b0'); body.addColorStop(0.55,'#b83a2e'); body.addColorStop(1,'#5e1710'); }
  c.fillStyle=u.flash>0?'#ffffff':body;
  c.beginPath(); c.arc(cx,cy,25,0,6.29); c.fill();
  c.lineWidth=3; c.strokeStyle=u.acted&&u.side==='hero'?'#555':(u.side==='hero'?'#8fe3ff':'#ff9a7a'); c.stroke();
  c.font='30px serif'; c.textAlign='center'; c.fillText(u.icon,cx,cy+11); c.textAlign='left';
  // HP bar + number
  const w=52,hp=Math.max(0,u.hp/u.maxhp);
  c.fillStyle='rgba(0,0,0,.65)'; c.fillRect(cx-w/2,cy-38,w,9);
  c.fillStyle=hp>0.5?'#57d95e':hp>0.25?'#ffd24d':'#ff5e3a'; c.fillRect(cx-w/2+1,cy-37,(w-2)*hp,7);
  if(u.shield>0){ c.fillStyle='#8fe3ff'; c.fillRect(cx-w/2+1,cy-37,Math.min(w-2,u.shield*2),3); }
  c.font='bold 11px Georgia'; c.fillStyle='#fff'; c.textAlign='center';
  c.fillText(u.hp+'/'+u.maxhp,cx,cy-41); c.textAlign='left';
  let badges=''; if(u.burn>0)badges+='🔥'; if(u.stun>0)badges+='💫';
  if(u.buffAtk>0)badges+='🎺'; if(u.cd>0&&u.side==='hero')badges+='⏳'+u.cd;
  if(badges){ c.font='14px serif'; c.fillText(badges,cx+14,cy-16); }
  if(u.acted&&u.side==='hero'){ c.font='16px serif'; c.fillText('✓',cx-26,cy-18); }
}
export function draw(c,st,ui,t){
  const cv=c.canvas; c.save();
  if(st.shake>0){ c.translate((Math.random()-0.5)*st.shake,(Math.random()-0.5)*st.shake); st.shake*=0.85; if(st.shake<0.4)st.shake=0; }
  for(let y=0;y<H;y++)for(let x=0;x<W;x++) drawTile(c,st,x,y,t);
  // movement range (blue) — never hides board: translucent + border
  if(ui.reach) for(const k of ui.reach.keys()){ const [x,y]=k.split(',').map(Number);
    c.fillStyle='rgba(70,160,255,.34)'; c.fillRect(x*TILE+2,y*TILE+2,TILE-4,TILE-4);
    c.strokeStyle='rgba(160,220,255,.8)'; c.lineWidth=1.5; c.strokeRect(x*TILE+2,y*TILE+2,TILE-4,TILE-4); }
  // attack range (red hatch)
  for(const [x,y] of ui.attackTiles||[]){ c.fillStyle='rgba(255,70,50,.30)';
    c.fillRect(x*TILE+2,y*TILE+2,TILE-4,TILE-4);
    c.strokeStyle='rgba(255,150,130,.85)'; c.strokeRect(x*TILE+2,y*TILE+2,TILE-4,TILE-4); }
  // AoE preview (orange)
  for(const [x,y] of ui.aoe||[]){ c.fillStyle='rgba(255,140,20,.45)';
    c.fillRect(x*TILE+1,y*TILE+1,TILE-2,TILE-2); }
  // vent eruption telegraph
  if(st.turn%3===2) for(let y=0;y<H;y++)for(let x=0;x<W;x++) if(st.grid[y][x]==='V'){
    c.strokeStyle=`rgba(255,80,20,${0.5+0.5*Math.sin(t/180)})`; c.lineWidth=4;
    c.strokeRect(x*TILE+4,y*TILE+4,TILE-8,TILE-8);
    c.font='bold 15px Georgia'; c.fillStyle='#ffb84d'; c.fillText('⚠ erupts!',x*TILE+6,y*TILE+18); }
  // enemy intent arrows (telegraphed)
  if(ui.showIntent) for(const it of st.intent){ if(!it.foe.alive||!it.target.alive) continue;
    const x0=it.foe.px*TILE+TILE/2,y0=it.foe.py*TILE+16,x1=it.target.px*TILE+TILE/2,y1=it.target.py*TILE+16;
    c.strokeStyle=it.approach?'rgba(255,200,90,.45)':'rgba(255,70,50,.85)';
    c.lineWidth=it.approach?2:3; c.setLineDash([7,5]); c.lineDashOffset=-t/40;
    c.beginPath(); c.moveTo(x0,y0);
    c.quadraticCurveTo((x0+x1)/2,Math.min(y0,y1)-44,x1,y1); c.stroke(); c.setLineDash([]);
    if(!it.approach){ c.font='bold 14px Georgia'; c.fillStyle='#ff8a7a'; c.textAlign='center';
      c.fillText('⚔ '+it.dmg,(x0+x1)/2,Math.min(y0,y1)-40); c.textAlign='left'; } }
  // selected + cursor
  if(st.selected&&st.selected.alive){ const u=st.selected;
    c.strokeStyle='#ffd24d'; c.lineWidth=4;
    c.strokeRect(u.px*TILE+3,u.py*TILE+3,TILE-6,TILE-6); }
  if(ui.cursor){ c.strokeStyle='rgba(255,255,255,.9)'; c.lineWidth=2.5;
    c.strokeRect(ui.cursor[0]*TILE+1,ui.cursor[1]*TILE+1,TILE-2,TILE-2); }
  if(ui.hover){ c.strokeStyle='rgba(255,255,255,.45)'; c.lineWidth=2;
    c.strokeRect(ui.hover[0]*TILE+1,ui.hover[1]*TILE+1,TILE-2,TILE-2); }
  for(const u of [...st.units].filter(u=>u.alive).sort((a,b)=>a.py-b.py)) drawUnit(c,u,t);
  // projectiles
  for(const p of st.projectiles){ const x=(p.x0+(p.x1-p.x0)*p.t)*TILE, y=(p.y0+(p.y1-p.y0)*p.t)*TILE-Math.sin(p.t*3.14)*26;
    c.font='22px serif'; c.textAlign='center'; c.fillText(p.kind==='fire'?'🔥':'➶',x,y); c.textAlign='left'; }
  // particles
  for(const p of st.particles){ c.globalAlpha=Math.max(0,1-p.t/0.8); c.fillStyle=p.color;
    c.beginPath(); c.arc(p.x*TILE,p.y*TILE,3.4,0,6.29); c.fill(); }
  c.globalAlpha=1;
  // floating combat text
  for(const f of st.floaters){ c.globalAlpha=Math.max(0,1-f.t/1.4);
    c.font=`bold ${f.big?27:19}px Georgia`; c.textAlign='center';
    c.lineWidth=4; c.strokeStyle='rgba(0,0,0,.75)';
    const fx=f.x*TILE+TILE/2, fy=f.y*TILE+8-f.t*34;
    c.strokeText(f.text,fx,fy); c.fillStyle=f.color; c.fillText(f.text,fx,fy); c.textAlign='left'; }
  c.globalAlpha=1;
  // warm vignette lighting
  const vg=c.createRadialGradient(cv.width/2,cv.height/2,cv.height*0.42,cv.width/2,cv.height/2,cv.width*0.72);
  vg.addColorStop(0,'rgba(255,170,60,0)'); vg.addColorStop(1,'rgba(20,6,2,.42)');
  c.fillStyle=vg; c.fillRect(0,0,cv.width,cv.height);
  c.restore();
}
export function stepFx(st,dt){
  for(const u of st.units){ u.px+=(u.x-u.px)*Math.min(1,dt*9); u.py+=(u.y-u.py)*Math.min(1,dt*9);
    if(Math.abs(u.x-u.px)<0.02)u.px=u.x; if(Math.abs(u.y-u.py)<0.02)u.py=u.y;
    if(u.flash>0)u.flash=Math.max(0,u.flash-dt*5); }
  st.floaters=st.floaters.filter(f=>(f.t+=dt)<1.4);
  st.projectiles=st.projectiles.filter(p=>(p.t+=dt*2.6)<1);
  st.particles=st.particles.filter(p=>{ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=3.2*dt; return p.t<0.8; });
}
