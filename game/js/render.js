// render.js — all drawing for SKYPOST on one 1280×800 canvas.
// Bright pastel sky-islands in isometric view: thick floating tiles with
// terrain props, chibi couriers with class silhouettes, HP bars, status
// pips, move/attack highlights, red enemy-intent telegraphs, turn-order
// rail, unit card, combat-forecast panel, action bar, and the title /
// campaign-map / victory / defeat screens. No image assets anywhere —
// every pixel is vector drawing, so the game loads fully offline.

import { TERRAIN, STATUSES, terrainAt } from './terrain.js';
import { SKILLS } from './skills.js';
import { MISSIONS, WEATHER } from './missions.js';
import { RELICS } from './relics.js';
import { active, eff, forecast, heroes, foes, W, H } from './engine.js';
import { CLASSES } from './classes.js';
import { ENEMIES } from './enemies.js';

export const VIEW = { w: 1280, h: 800 };
const TW = 76, TH = 42, CX = 580, TOP = 128;
export const tileToScreen = (x, y) => ({
  sx: CX + (x - y) * (TW / 2),
  sy: TOP + (x + y) * (TH / 2),
});
export function screenToTile(px, py) {
  const dx = (px - CX) / (TW / 2), dy = (py - TOP) / (TH / 2);
  const x = Math.round((dx + dy) / 2), y = Math.round((dy - dx) / 2);
  return (x >= 0 && y >= 0 && x < W && y < H) ? { x, y } : null;
}

const INK = '#173a4d';
const hash = (x, y, s = 0) => {
  let n = (x * 374761393 + y * 668265263 + s * 974634211) | 0;
  n = (n ^ (n >> 13)) | 0; n = Math.imul(n, 1274126177);
  return ((n ^ (n >> 16)) >>> 0) / 4294967296;
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = 'rgba(255,255,255,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(23,58,77,0.25)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 4;
  rr(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 14); ctx.strokeStyle = 'rgba(23,58,77,0.18)'; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size = 14, color = INK, weight = 600, align = 'left') {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
function wrap(ctx, str, x, y, maxW, size = 13, color = INK, lh = 17, weight = 500) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", Verdana, sans-serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, color, weight); line = word; yy += lh;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, weight);
  return yy + lh;
}
function button(ctx, app, id, x, y, w, h, label, opts = {}) {
  const enabled = opts.enabled !== false;
  const hover = app.ui.hoverBtn === id;
  ctx.save();
  ctx.shadowColor = 'rgba(23,58,77,0.3)'; ctx.shadowBlur = hover && enabled ? 14 : 6; ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 12);
  ctx.fillStyle = !enabled ? '#c7d3dd' : hover ? (opts.hover || '#ffb703') : (opts.fill || '#ff8c42');
  ctx.fill(); ctx.restore();
  rr(ctx, x, y, w, h, 12); ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 16, enabled ? '#ffffff' : '#7d8fa0', 800, 'center');
  if (enabled) app.ui.buttons.push({ id, x, y, w, h });
}

function drawSky(ctx, t, storm = false) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  if (storm) { g.addColorStop(0, '#5d6b9e'); g.addColorStop(0.55, '#93a8d8'); g.addColorStop(1, '#d9e6fb'); }
  else { g.addColorStop(0, '#57b8e8'); g.addColorStop(0.5, '#9fe0f7'); g.addColorStop(1, '#e8fbff'); }
  ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // sun with rays
  const sunX = 1160, sunY = 92;
  const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 130);
  sg.addColorStop(0, 'rgba(255,240,170,0.95)'); sg.addColorStop(1, 'rgba(255,240,170,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(sunX, sunY, 130, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, 7); ctx.fill();
  // drifting clouds (two parallax layers)
  for (let i = 0; i < 16; i++) {
    const layer = i % 2;
    const speed = layer ? 7 : 3.5;
    const cx = ((hash(i, 7) * 1500 + t * speed) % 1500) - 110;
    const cy = 30 + hash(i, 13) * (layer ? 700 : 420);
    const s = (layer ? 0.7 : 1.25) * (0.7 + hash(i, 21) * 0.8);
    ctx.fillStyle = layer ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.85)';
    for (const [ox, oy, r] of [[0, 0, 34], [34, 6, 26], [-34, 8, 24], [12, -14, 24]]) {
      ctx.beginPath(); ctx.ellipse(cx + ox * s, cy + oy * s, r * s, r * 0.55 * s, 0, 0, 7); ctx.fill();
    }
  }
  // distant floating islets
  for (let i = 0; i < 7; i++) {
    const ix = 60 + hash(i, 31) * 1160, iy = 90 + hash(i, 37) * 520;
    const s = 0.5 + hash(i, 41) * 0.9;
    const bob = Math.sin(t * 0.7 + i * 1.7) * 4;
    ctx.fillStyle = 'rgba(120,190,140,0.75)';
    ctx.beginPath(); ctx.ellipse(ix, iy + bob, 44 * s, 13 * s, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(150,115,80,0.75)';
    ctx.beginPath();
    ctx.moveTo(ix - 40 * s, iy + 4 * s + bob); ctx.lineTo(ix + 40 * s, iy + 4 * s + bob);
    ctx.lineTo(ix, iy + 44 * s + bob); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,150,190,0.9)';
    ctx.beginPath(); ctx.arc(ix + 10 * s, iy - 14 * s + bob, 11 * s, 0, 7); ctx.fill();
  }
  // birds
  ctx.strokeStyle = 'rgba(23,58,77,0.55)'; ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const bx = ((hash(i, 51) * 1400 + t * 22) % 1400) - 60;
    const by = 70 + hash(i, 57) * 150 + Math.sin(t * 2 + i) * 5;
    const flap = Math.sin(t * 9 + i * 2) * 4;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by + flap); ctx.quadraticCurveTo(bx - 3, by - 4, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 4, bx + 9, by + flap); ctx.stroke();
  }
}

function diamond(ctx, sx, sy, scale = 1) {
  ctx.beginPath();
  ctx.moveTo(sx, sy - (TH / 2) * scale);
  ctx.lineTo(sx + (TW / 2) * scale, sy);
  ctx.lineTo(sx, sy + (TH / 2) * scale);
  ctx.lineTo(sx - (TW / 2) * scale, sy);
  ctx.closePath();
}

function drawTile(ctx, state, x, y, t) {
  const terr = terrainAt(state.map, x, y);
  if (terr.void) return;
  const { sx, sy } = tileToScreen(x, y);
  const depth = 20 + terr.elev * 9;
  // island underside (two side faces)
  ctx.fillStyle = terr.side;
  ctx.beginPath();
  ctx.moveTo(sx - TW / 2, sy); ctx.lineTo(sx, sy + TH / 2);
  ctx.lineTo(sx, sy + TH / 2 + depth); ctx.lineTo(sx - TW / 2, sy + depth);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = shade(terr.side, -22);
  ctx.beginPath();
  ctx.moveTo(sx + TW / 2, sy); ctx.lineTo(sx, sy + TH / 2);
  ctx.lineTo(sx, sy + TH / 2 + depth); ctx.lineTo(sx + TW / 2, sy + depth);
  ctx.closePath(); ctx.fill();
  // top face with a soft checker of two tints
  diamond(ctx, sx, sy);
  ctx.fillStyle = (x + y) % 2 ? terr.top : shade(terr.top, 7);
  ctx.fill();
  ctx.strokeStyle = terr.edge; ctx.lineWidth = 1.4; ctx.stroke();
  drawProp(ctx, terr, sx, sy, x, y, t);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

function drawProp(ctx, terr, sx, sy, x, y, t) {
  const h1 = hash(x, y, 3), h2 = hash(x, y, 5);
  ctx.save();
  switch (terr.id) {
    case 'meadow': {
      ctx.strokeStyle = 'rgba(46,125,50,0.65)'; ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const gx = sx - 16 + hash(x, y, 10 + i) * 32, gy = sy - 4 + hash(x, y, 20 + i) * 10;
        ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx - 2, gy - 6);
        ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 5, gy - 7); ctx.stroke();
      }
      if (h1 > 0.55) {
        ctx.fillStyle = ['#ff8fab', '#ffd166', '#ffffff'][Math.floor(h2 * 3)];
        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.arc(sx - 14 + hash(x, y, 30 + i) * 28, sy - 2 + hash(x, y, 40 + i) * 8, 2.2, 0, 7);
          ctx.fill();
        }
      }
      break;
    }
    case 'blossom': {
      ctx.strokeStyle = '#7a4a35'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sx - 8, sy + 6); ctx.quadraticCurveTo(sx - 6, sy - 10, sx - 12, sy - 20); ctx.stroke();
      for (const [ox, oy, r] of [[-14, -26, 13], [2, -32, 15], [12, -20, 11], [-4, -18, 12]]) {
        ctx.fillStyle = 'rgba(255,150,195,0.92)';
        ctx.beginPath(); ctx.arc(sx + ox, sy + oy, r, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,205,226,0.9)';
        ctx.beginPath(); ctx.arc(sx + ox - 3, sy + oy - 3, r * 0.55, 0, 7); ctx.fill();
      }
      // falling petals
      ctx.fillStyle = 'rgba(255,183,213,0.9)';
      for (let i = 0; i < 3; i++) {
        const px = sx - 20 + ((h1 * 40 + t * 9 + i * 13) % 40);
        const py = sy - 16 + ((t * 13 + i * 9 + h2 * 20) % 26);
        ctx.beginPath(); ctx.ellipse(px, py, 3, 1.8, t + i, 0, 7); ctx.fill();
      }
      break;
    }
    case 'crystal': {
      for (const [ox, hh, w] of [[-10, 26, 8], [4, 36, 10], [14, 20, 7]]) {
        ctx.fillStyle = 'rgba(140,225,255,0.92)';
        ctx.beginPath();
        ctx.moveTo(sx + ox - w / 2, sy + 6); ctx.lineTo(sx + ox, sy + 6 - hh); ctx.lineTo(sx + ox + w / 2, sy + 6);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath();
        ctx.moveTo(sx + ox - w / 4, sy + 6); ctx.lineTo(sx + ox, sy + 6 - hh); ctx.lineTo(sx + ox + 1, sy + 6);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'perch': {
      ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(sx, sy + 8); ctx.lineTo(sx, sy - 30); ctx.stroke();
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx - 13, sy - 24); ctx.lineTo(sx + 13, sy - 24); ctx.stroke();
      const wave = Math.sin(t * 5 + x) * 3;
      ctx.fillStyle = '#ef476f';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 30); ctx.lineTo(sx + 20, sy - 25 + wave); ctx.lineTo(sx, sy - 19);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'pond': {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 1.8;
      for (let i = 0; i < 2; i++) {
        const r = 7 + ((t * 8 + i * 9 + h1 * 14) % 16);
        ctx.globalAlpha = Math.max(0, 0.85 - r / 26);
        ctx.beginPath(); ctx.ellipse(sx, sy + 1, r * 1.5, r * 0.62, 0, 0, 7); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#3fbf72';
      ctx.beginPath(); ctx.ellipse(sx - 12, sy + 3, 7, 3.4, 0.3, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff8fab';
      ctx.beginPath(); ctx.arc(sx - 12, sy, 3, 0, 7); ctx.fill();
      break;
    }
    case 'bridge': {
      ctx.strokeStyle = 'rgba(150,180,210,0.7)'; ctx.lineWidth = 2;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + i * 13 - 8, sy + i * 3.5 + 5);
        ctx.lineTo(sx + i * 13 + 8, sy + i * 3.5 - 5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.ellipse(sx - 18, sy + 8, 13, 6, 0, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(sx + 18, sy - 6, 11, 5, 0, 0, 7); ctx.fill();
      break;
    }
    case 'depot': {
      // tiny mail house with a red roof and a letter slot
      ctx.fillStyle = '#fff7ea'; ctx.fillRect(sx - 15, sy - 16, 30, 20);
      ctx.strokeStyle = 'rgba(23,58,77,0.35)'; ctx.lineWidth = 1.2; ctx.strokeRect(sx - 15, sy - 16, 30, 20);
      ctx.fillStyle = '#e63950';
      ctx.beginPath();
      ctx.moveTo(sx - 19, sy - 16); ctx.lineTo(sx, sy - 30); ctx.lineTo(sx + 19, sy - 16);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8a5a35'; ctx.fillRect(sx - 5, sy - 8, 10, 12);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + 6, sy - 13, 8, 6);
      ctx.strokeStyle = '#e63950'; ctx.strokeRect(sx + 6, sy - 13, 8, 6);
      break;
    }
    case 'vent': {
      ctx.strokeStyle = 'rgba(20,160,140,0.8)'; ctx.lineWidth = 2.4;
      for (let i = 0; i < 2; i++) {
        const yy = sy + 6 - ((t * 26 + i * 14 + h1 * 20) % 30);
        const xx = sx + Math.sin(t * 4 + i * 2.4 + x) * 7;
        ctx.beginPath(); ctx.arc(xx, yy, 6 - i * 1.6, 0.4, 4.6); ctx.stroke();
      }
      break;
    }
    case 'rock': {
      ctx.fillStyle = '#7c8db3';
      ctx.beginPath();
      ctx.moveTo(sx - 20, sy + 8); ctx.lineTo(sx - 12, sy - 18); ctx.lineTo(sx + 2, sy - 30);
      ctx.lineTo(sx + 16, sy - 14); ctx.lineTo(sx + 21, sy + 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9aa7c7';
      ctx.beginPath();
      ctx.moveTo(sx - 12, sy - 18); ctx.lineTo(sx + 2, sy - 30); ctx.lineTo(sx + 8, sy - 6); ctx.lineTo(sx - 4, sy - 2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(sx - 4, sy - 24); ctx.lineTo(sx + 2, sy - 30); ctx.lineTo(sx + 8, sy - 23); ctx.lineTo(sx + 2, sy - 20);
      ctx.closePath(); ctx.fill();
      break;
    }
  }
  ctx.restore();
}

// ---- chibi unit drawing: silhouette per class/enemy -----------------------
function drawUnit(ctx, u, sx, sy, t, opts = {}) {
  const s = (opts.scale || 1) * (u.boss ? 1.32 : 1);
  const bob = u.fly ? Math.sin(t * 3 + u.id * 1.3) * 3 - 5 : Math.sin(t * 2.4 + u.id) * 1.2;
  const gy = sy + 8;                 // ground point
  const by = gy + bob;               // body base (feet)
  ctx.save();
  // shadow + team ring
  ctx.fillStyle = 'rgba(23,58,77,0.28)';
  ctx.beginPath(); ctx.ellipse(sx, gy + 3, 17 * s, 6.5 * s, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = u.side === 'hero' ? '#06b6a0' : '#e63950';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(sx, gy + 3, 19 * s, 7.5 * s, 0, 0, 7); ctx.stroke();
  if (opts.active) {
    ctx.strokeStyle = `rgba(255,183,3,${0.65 + Math.sin(t * 6) * 0.3})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(sx, gy + 3, 25 * s, 10 * s, 0, 0, 7); ctx.stroke();
    const ay = by - 74 * s + Math.sin(t * 5) * 3;
    ctx.fillStyle = '#ffb703';
    ctx.beginPath();
    ctx.moveTo(sx - 8, ay); ctx.lineTo(sx + 8, ay); ctx.lineTo(sx, ay + 11);
    ctx.closePath(); ctx.fill();
  }
  ctx.translate(sx, by); ctx.scale(s, s);
  // wings for flyers
  if (u.fly) {
    const flap = Math.sin(t * 10 + u.id) * 0.35;
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    for (const dir of [-1, 1]) {
      ctx.save(); ctx.translate(dir * 8, -34); ctx.rotate(dir * (0.5 + flap));
      ctx.beginPath(); ctx.ellipse(dir * 13, 0, 16, 6.5, dir * -0.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(dir * 10, 6, 12, 5, dir * -0.2, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  // legs / boots
  ctx.fillStyle = '#33475b';
  rr(ctx, -10, -12, 8, 12, 3); ctx.fill();
  rr(ctx, 2, -12, 8, 12, 3); ctx.fill();
  // coat body
  const coat = ctx.createLinearGradient(0, -42, 0, -8);
  coat.addColorStop(0, shade(u.color, 26)); coat.addColorStop(1, u.color);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-13, -8); ctx.quadraticCurveTo(-15, -34, -9, -42);
  ctx.lineTo(9, -42); ctx.quadraticCurveTo(15, -34, 13, -8);
  ctx.quadraticCurveTo(0, -4, -13, -8);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(23,58,77,0.35)'; ctx.lineWidth = 1.4; ctx.stroke();
  // belt + mail satchel
  ctx.fillStyle = u.accent; ctx.fillRect(-12, -20, 24, 5);
  ctx.fillStyle = '#fff7ea'; rr(ctx, -19, -26, 11, 13, 2); ctx.fill();
  ctx.strokeStyle = '#c98a4e'; ctx.lineWidth = 1.2; rr(ctx, -19, -26, 11, 13, 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-19, -26); ctx.lineTo(-13.5, -20); ctx.lineTo(-8, -26); ctx.stroke();
  // arms
  ctx.strokeStyle = u.color; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-11, -38); ctx.lineTo(-17, -24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(11, -38); ctx.lineTo(17, -26); ctx.stroke();
  ctx.strokeStyle = '#ffd9b3'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(-17, -24); ctx.lineTo(-18, -21); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(17, -26); ctx.lineTo(18, -23); ctx.stroke();
  drawWeapon(ctx, u, t);
  // head
  ctx.fillStyle = u.defId === 'cumulusTitan' ? '#f4faff' : u.defId === 'inkSquidlet' ? '#7d9bff' : '#ffd9b3';
  ctx.beginPath(); ctx.arc(0, -52, 12.5, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(23,58,77,0.3)'; ctx.lineWidth = 1.2; ctx.stroke();
  // face
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-4.5, -52, 1.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(4.5, -52, 1.7, 0, 7); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (u.side === 'hero') ctx.arc(0, -48.5, 3.6, 0.25, Math.PI - 0.25);
  else { ctx.moveTo(-3.5, -47); ctx.lineTo(3.5, -47); }
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,140,170,0.65)';
  ctx.beginPath(); ctx.arc(-8.5, -48, 2.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(8.5, -48, 2.6, 0, 7); ctx.fill();
  drawHat(ctx, u, t);
  ctx.restore();

  if (!opts.noBars) {
    // HP bar + numbers
    const bw = 46 * s, bx = sx - bw / 2, byy = by - 76 * s;
    ctx.fillStyle = 'rgba(23,58,77,0.78)';
    rr(ctx, bx - 2, byy - 2, bw + 4, 11, 5); ctx.fill();
    const frac = Math.max(0, u.hp / u.maxhp);
    ctx.fillStyle = frac > 0.5 ? '#3fbf72' : frac > 0.25 ? '#ffb703' : '#ef476f';
    if (frac > 0) { rr(ctx, bx, byy, Math.max(5, bw * frac), 7, 3.5); ctx.fill(); }
    text(ctx, `${u.hp}`, sx, byy + 3.5, 9.5, '#ffffff', 800, 'center');
    // level badge
    ctx.fillStyle = u.side === 'hero' ? '#06b6a0' : '#e63950';
    ctx.beginPath(); ctx.arc(bx - 4, byy + 3.5, 8, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
    text(ctx, `${u.level}`, bx - 4, byy + 4, 10, '#ffffff', 800, 'center');
    // status pips
    const st = Object.keys(u.statuses);
    st.forEach((id, i) => {
      const px = sx + bw / 2 + 9 + i * 15;
      ctx.fillStyle = STATUSES[id].color;
      ctx.beginPath(); ctx.arc(px, byy + 3.5, 7, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4; ctx.stroke();
      text(ctx, STATUSES[id].icon, px, byy + 4, 9, '#fff', 700, 'center');
    });
    if (opts.active || opts.selected) {
      ctx.font = '800 12.5px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(23,58,77,0.9)';
      ctx.strokeText(u.name, sx, byy - 13);
      ctx.fillStyle = '#ffffff'; ctx.fillText(u.name, sx, byy - 13);
    }
  }
}

function drawWeapon(ctx, u, t) {
  ctx.save(); ctx.translate(18, -24); ctx.rotate(-0.25 + Math.sin(t * 2.4 + u.id) * 0.05);
  switch (u.weapon) {
    case 'sword': case 'cutlass':
      ctx.strokeStyle = '#dbe7f3'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(7, -24); ctx.stroke();
      ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.moveTo(-4, -3); ctx.lineTo(4, 2); ctx.stroke();
      // shield on the other arm for the knight
      if (u.weapon === 'sword') {
        ctx.fillStyle = '#ff8c42';
        ctx.beginPath();
        ctx.moveTo(-36, -16); ctx.lineTo(-24, -16); ctx.lineTo(-24, -4);
        ctx.quadraticCurveTo(-30, 2, -36, -4); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff'; text(ctx, '✉', -30, -8, 10, '#fff', 800, 'center');
      }
      break;
    case 'bow': {
      ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(4, -12, 15, -1.25, 1.25); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.4;
      const top = [4 + 15 * Math.cos(-1.25), -12 + 15 * Math.sin(-1.25)];
      const bot = [4 + 15 * Math.cos(1.25), -12 + 15 * Math.sin(1.25)];
      ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(1, -12); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
      ctx.strokeStyle = '#dbe7f3'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(1, -12); ctx.lineTo(20, -12); ctx.stroke();
      // kite on a string above
      ctx.strokeStyle = 'rgba(23,58,77,0.5)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, -4); ctx.quadraticCurveTo(-16, -34, -26, -58); ctx.stroke();
      ctx.fillStyle = '#2ec4b6';
      ctx.beginPath();
      ctx.moveTo(-26, -72); ctx.lineTo(-16, -58); ctx.lineTo(-26, -46); ctx.lineTo(-36, -58);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-26, -72); ctx.lineTo(-16, -58); ctx.lineTo(-26, -58);
      ctx.closePath(); ctx.fill();
      break;
    }
    case 'staff': case 'wand': case 'scepter': {
      ctx.strokeStyle = '#8a5a35'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(5, -30); ctx.stroke();
      const glow = 0.75 + Math.sin(t * 5 + u.id) * 0.25;
      ctx.fillStyle = u.weapon === 'wand' ? `rgba(255,230,109,${glow})`
        : u.weapon === 'scepter' ? `rgba(160,120,255,${glow})` : `rgba(255,143,171,${glow})`;
      ctx.beginPath(); ctx.arc(6, -35, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(4, -37, 2.4, 0, 7); ctx.fill();
      if (u.weapon === 'staff') { // balloon
        ctx.strokeStyle = 'rgba(23,58,77,0.45)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(6, -40); ctx.quadraticCurveTo(14, -58, 18, -74); ctx.stroke();
        ctx.fillStyle = '#ff8fab';
        ctx.beginPath(); ctx.ellipse(19, -86, 13, 15, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.beginPath(); ctx.ellipse(14, -92, 4.5, 6.5, -0.4, 0, 7); ctx.fill();
      }
      break;
    }
    case 'wrench':
      ctx.strokeStyle = '#9aa7c7'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.lineTo(6, -18); ctx.stroke();
      ctx.fillStyle = '#9aa7c7'; ctx.beginPath(); ctx.arc(7, -22, 6, 0, 7); ctx.fill();
      ctx.fillStyle = '#bfe9ff'; ctx.beginPath(); ctx.arc(10, -26, 4, 0, 7); ctx.fill();
      break;
    case 'ribbons':
      for (const [col, ph] of [['#ff8fab', 0], ['#4cc9f0', 2.1]]) {
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, 0);
        for (let i = 1; i <= 4; i++) {
          ctx.lineTo(6 + i * 6, -6 - i * 4 + Math.sin(t * 7 + ph + i * 1.4) * 5);
        }
        ctx.stroke();
      }
      break;
    case 'scroll':
      ctx.fillStyle = '#fff7ea'; rr(ctx, -2, -22, 15, 20, 3); ctx.fill();
      ctx.strokeStyle = '#c98a4e'; ctx.lineWidth = 1.4; rr(ctx, -2, -22, 15, 20, 3); ctx.stroke();
      ctx.strokeStyle = '#06d6a0'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(2, -17); ctx.quadraticCurveTo(7, -12, 11, -16); ctx.stroke();
      ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(9, -7, 2.4, 0, 7); ctx.fill();
      break;
    case 'cannon': {
      ctx.fillStyle = '#33475b'; rr(ctx, -4, -26, 13, 24, 4); ctx.fill();
      ctx.fillStyle = '#5d6b8f'; ctx.beginPath(); ctx.ellipse(2.5, -26, 6.5, 3.6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#173a4d'; ctx.beginPath(); ctx.ellipse(2.5, -26, 3.8, 2, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd166'; ctx.fillRect(-4, -14, 13, 4);
      break;
    }
    case 'claws': case 'talons': case 'fans': case 'teeth': case 'fist': case 'tentacle': case 'gun': {
      if (u.weapon === 'gun') {
        ctx.fillStyle = '#5d6b8f'; rr(ctx, -2, -18, 17, 7, 3); ctx.fill();
        ctx.fillStyle = '#33475b'; rr(ctx, 10, -15.5, 8, 3.4, 1.6); ctx.fill();
        ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(3, -21, 3, 0, 7); ctx.fill();
      } else if (u.weapon === 'fans') {
        ctx.fillStyle = '#ffb703';
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(2, -6, 15, -2.4, -0.5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#e07b39'; ctx.lineWidth = 1.6;
        for (let i = 0; i < 4; i++) {
          const a = -2.3 + i * 0.55;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(2 + 15 * Math.cos(a), -6 + 15 * Math.sin(a)); ctx.stroke();
        }
      } else if (u.weapon === 'fist') {
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(6, -14, 11, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(90,167,201,0.6)'; ctx.lineWidth = 2; ctx.stroke();
      } else {
        ctx.strokeStyle = '#e8f2fb'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          ctx.beginPath(); ctx.moveTo(0, -2 + i * 3);
          ctx.quadraticCurveTo(9, -8 + i * 4, 14, -16 + i * 5); ctx.stroke();
        }
      }
      break;
    }
  }
  ctx.restore();
}

function drawHat(ctx, u, t) {
  ctx.save(); ctx.translate(0, -60);
  switch (u.hat) {
    case 'cap': case 'admiral':
      ctx.fillStyle = u.hat === 'cap' ? '#ff8c42' : '#173a4d';
      ctx.beginPath(); ctx.arc(0, 2, 12.5, Math.PI, 0); ctx.fill();
      ctx.fillRect(-14, 0, 28, 4);
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(0, -6, 3.4, 0, 7); ctx.fill();
      break;
    case 'hood':
      ctx.fillStyle = '#1d9e8f';
      ctx.beginPath(); ctx.arc(0, 4, 14.5, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-14, 4); ctx.lineTo(-11, 14); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(14, 4); ctx.lineTo(11, 14); ctx.lineTo(6, 6); ctx.closePath(); ctx.fill();
      break;
    case 'bun':
      ctx.fillStyle = '#8a5a35';
      ctx.beginPath(); ctx.arc(0, -8, 7, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 2, 12.5, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ff8fab'; ctx.beginPath(); ctx.arc(7, -11, 3.4, 0, 7); ctx.fill();
      break;
    case 'pointy':
      ctx.fillStyle = '#5b4a9e';
      ctx.beginPath();
      ctx.moveTo(-13, 3); ctx.quadraticCurveTo(-2, -4, 4, -26);
      ctx.quadraticCurveTo(9, -8, 13, 3); ctx.closePath(); ctx.fill();
      ctx.fillRect(-15, 1, 30, 4);
      ctx.fillStyle = '#ffe66d'; text(ctx, '★', 1, -12, 11, '#ffe66d', 800, 'center');
      break;
    case 'goggles':
      ctx.fillStyle = '#b08968';
      ctx.beginPath(); ctx.arc(0, 2, 12.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#33475b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(-5.5, -3, 5, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.arc(5.5, -3, 5, 0, 7); ctx.stroke();
      ctx.fillStyle = 'rgba(140,225,255,0.75)';
      ctx.beginPath(); ctx.arc(-5.5, -3, 4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(5.5, -3, 4, 0, 7); ctx.fill();
      break;
    case 'ribbons':
      ctx.fillStyle = '#3a6ea8';
      ctx.beginPath(); ctx.arc(0, 3, 12.5, Math.PI, 0); ctx.fill();
      for (const dir of [-1, 1]) {
        ctx.fillStyle = '#ff8fab';
        ctx.beginPath();
        ctx.moveTo(dir * 9, -6); ctx.lineTo(dir * 20, -13); ctx.lineTo(dir * 19, -2);
        ctx.closePath(); ctx.fill();
      }
      break;
    case 'sage':
      ctx.fillStyle = '#e8f2fb';
      ctx.beginPath(); ctx.arc(0, 3, 13, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#06d6a0'; ctx.fillRect(-13, -1, 26, 4.5);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-7, 12); ctx.quadraticCurveTo(0, 26, 7, 12); ctx.quadraticCurveTo(0, 16, -7, 12);
      ctx.fill();
      break;
    case 'pirate':
      ctx.fillStyle = '#26324a';
      ctx.beginPath(); ctx.ellipse(0, 1, 16, 6.5, 0, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.arc(0, 1, 10.5, Math.PI, 0); ctx.fill();
      text(ctx, '☠', 0, -5, 11, '#fff', 800, 'center');
      ctx.fillStyle = '#173a4d'; ctx.beginPath(); ctx.arc(4.5, 8, 4.6, 0, 7); ctx.fill();
      break;
    case 'horns':
      ctx.strokeStyle = '#fff3e0'; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(dir * 8, -4);
        ctx.quadraticCurveTo(dir * 16, -10, dir * 14, -19); ctx.stroke();
      }
      ctx.fillStyle = '#1d9e8f';
      ctx.beginPath(); ctx.arc(0, 3, 12, Math.PI, 0); ctx.fill();
      break;
    case 'squid':
      ctx.fillStyle = '#4361ee';
      ctx.beginPath(); ctx.arc(0, 4, 13.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#4361ee'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (const dir of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(dir * 12, 2);
        ctx.quadraticCurveTo(dir * 17, 10, dir * 13, 17 + Math.sin(t * 4 + dir) * 2); ctx.stroke();
      }
      ctx.fillStyle = '#b8c6ff';
      ctx.beginPath(); ctx.arc(-5, -6, 2.6, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(5, -9, 2, 0, 7); ctx.fill();
      break;
    case 'antenna':
      ctx.fillStyle = '#8a6a4a';
      ctx.beginPath(); ctx.arc(0, 3, 12.5, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#5d6b8f'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(3, -22); ctx.stroke();
      ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ef476f' : '#ffd166';
      ctx.beginPath(); ctx.arc(3, -24, 3.6, 0, 7); ctx.fill();
      break;
    case 'ice':
      ctx.fillStyle = 'rgba(180,235,255,0.95)';
      for (const [ox, hh] of [[-9, 13], [0, 19], [9, 13]]) {
        ctx.beginPath();
        ctx.moveTo(ox - 5, 3); ctx.lineTo(ox, 3 - hh); ctx.lineTo(ox + 5, 3);
        ctx.closePath(); ctx.fill();
      }
      break;
    case 'fox':
      ctx.fillStyle = '#ff9e5e';
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(dir * 5, -4); ctx.lineTo(dir * 12, -20); ctx.lineTo(dir * 14, -2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#fff3e0';
        ctx.beginPath();
        ctx.moveTo(dir * 8, -6); ctx.lineTo(dir * 11.5, -16); ctx.lineTo(dir * 12.5, -5);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ff9e5e';
      }
      ctx.beginPath(); ctx.arc(0, 3, 12.5, Math.PI, 0); ctx.fill();
      break;
    case 'roc':
      ctx.fillStyle = '#ffd60a';
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(i * 5 - 3, 2); ctx.lineTo(i * 6, -13 - (2 - Math.abs(i)) * 4); ctx.lineTo(i * 5 + 3, 2);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#ff9e00';
      ctx.beginPath();
      ctx.moveTo(-4, 13); ctx.lineTo(0, 20); ctx.lineTo(4, 13); ctx.closePath(); ctx.fill();
      break;
    case 'box':
      ctx.fillStyle = '#d9a05b'; rr(ctx, -14, -16, 28, 22, 3); ctx.fill();
      ctx.strokeStyle = '#a8732f'; ctx.lineWidth = 1.6; rr(ctx, -14, -16, 28, 22, 3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(14, -8); ctx.stroke();
      ctx.fillStyle = '#fff'; rr(ctx, 2, -14, 9, 6, 1); ctx.fill();
      // teeth under the lid
      ctx.fillStyle = '#fff';
      for (let i = 0; i < 5; i++) {
        const tx = -11 + i * 5.5;
        ctx.beginPath();
        ctx.moveTo(tx, 6); ctx.lineTo(tx + 2.4, 12); ctx.lineTo(tx + 4.8, 6);
        ctx.closePath(); ctx.fill();
      }
      break;
    case 'cloud':
      ctx.fillStyle = '#ffffff';
      for (const [ox, oy, r] of [[-9, -2, 9], [0, -8, 12], [10, -2, 9], [0, 1, 11]]) {
        ctx.beginPath(); ctx.arc(ox, oy, r, 0, 7); ctx.fill();
      }
      break;
    case 'baron':
      ctx.fillStyle = '#241b4d';
      ctx.beginPath(); ctx.arc(0, 3, 13, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#ffd60a';
      ctx.beginPath();
      ctx.moveTo(-11, -2); ctx.lineTo(-11, -13); ctx.lineTo(-5, -6); ctx.lineTo(0, -16);
      ctx.lineTo(5, -6); ctx.lineTo(11, -13); ctx.lineTo(11, -2);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ef476f'; ctx.beginPath(); ctx.arc(0, -6, 3, 0, 7); ctx.fill();
      // storm cape
      ctx.fillStyle = 'rgba(58,46,107,0.85)';
      ctx.beginPath();
      ctx.moveTo(-13, 16); ctx.quadraticCurveTo(-24, 34, -16, 52);
      ctx.lineTo(16, 52); ctx.quadraticCurveTo(24, 34, 13, 16);
      ctx.closePath(); ctx.fill();
      break;
  }
  ctx.restore();
}

// ---- battle screen ---------------------------------------------------------
function drawBattle(ctx, app, t) {
  const state = app.battle;
  const ui = app.ui;
  drawSky(ctx, t, state.mission.weather === 'storm');
  // top banner
  panel(ctx, 330, 10, 620, 46, 'rgba(23,58,77,0.88)');
  text(ctx, `✉ ${state.mission.name}`, 640, 26, 19, '#ffffff', 800, 'center');
  text(ctx, `${state.mission.place} · Round ${state.round} · ${WEATHER[state.mission.weather].name} · ${app.save.difficulty}`,
    640, 45, 12.5, '#bfe9ff', 600, 'center');

  // tiles back-to-front
  for (let s = 0; s <= W + H - 2; s++) {
    for (let x = 0; x < W; x++) {
      const y = s - x;
      if (y >= 0 && y < H) drawTile(ctx, state, x, y, t);
    }
  }
  // highlights
  if (ui.moveSet) {
    for (const key of ui.moveSet) {
      const [x, y] = key.split(',').map(Number);
      const { sx, sy } = tileToScreen(x, y);
      diamond(ctx, sx, sy, 0.92);
      ctx.fillStyle = 'rgba(6,214,160,0.4)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath(); ctx.arc(sx, sy, 3, 0, 7); ctx.fill();
    }
  }
  if (ui.rangeSet) {
    for (const key of ui.rangeSet) {
      const [x, y] = key.split(',').map(Number);
      const { sx, sy } = tileToScreen(x, y);
      diamond(ctx, sx, sy, 0.92);
      ctx.fillStyle = 'rgba(255,140,66,0.34)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 1.3; ctx.stroke();
    }
  }
  // enemy intent telegraphs
  for (const e of foes(state)) {
    if (!e.intent) continue;
    const target = state.units.find((u) => u.id === e.intent.targetId && u.alive);
    if (!target) continue;
    const a = tileToScreen(e.x, e.y), b = tileToScreen(target.x, target.y);
    const strong = !e.intent.approaching;
    ctx.save();
    ctx.strokeStyle = strong ? 'rgba(230,57,80,0.85)' : 'rgba(230,57,80,0.3)';
    ctx.lineWidth = strong ? 2.6 : 1.6;
    ctx.setLineDash(strong ? [7, 5] : [3, 6]);
    ctx.lineDashOffset = -t * 26;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy - 34);
    ctx.quadraticCurveTo((a.sx + b.sx) / 2, Math.min(a.sy, b.sy) - 74, b.sx, b.sy - 40);
    ctx.stroke();
    ctx.setLineDash([]);
    if (strong) {
      // target reticle + predicted damage bubble
      ctx.strokeStyle = '#e63950'; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.arc(b.sx, b.sy - 34, 15 + Math.sin(t * 6) * 2, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(b.sx - 21, b.sy - 34); ctx.lineTo(b.sx - 11, b.sy - 34);
      ctx.moveTo(b.sx + 11, b.sy - 34); ctx.lineTo(b.sx + 21, b.sy - 34);
      ctx.stroke();
      const label = `⚔ ${e.intent.dmg} · ${e.intent.hit}%`;
      ctx.font = '800 12px "Trebuchet MS", Verdana, sans-serif';
      const wdt = ctx.measureText(label).width + 16;
      const mx = (a.sx + b.sx) / 2, my = Math.min(a.sy, b.sy) - 82 - (e.id % 3) * 17;
      rr(ctx, mx - wdt / 2, my - 11, wdt, 22, 11);
      ctx.fillStyle = 'rgba(230,57,80,0.94)'; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.stroke();
      text(ctx, label, mx, my + 1, 12, '#ffffff', 800, 'center');
    }
    ctx.restore();
  }
  // target markers
  if (ui.targetIds) {
    for (const id of ui.targetIds) {
      const u = state.units.find((v) => v.id === id && v.alive);
      if (!u) continue;
      const { sx, sy } = tileToScreen(u.x, u.y);
      diamond(ctx, sx, sy, 0.98);
      ctx.strokeStyle = '#e63950'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = 'rgba(230,57,80,0.2)'; ctx.fill();
    }
  }
  // cursor / hover
  const cursor = ui.cursor;
  if (cursor) {
    const { sx, sy } = tileToScreen(cursor.x, cursor.y);
    diamond(ctx, sx, sy, 1.0);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.6; ctx.stroke();
    diamond(ctx, sx, sy, 0.86);
    ctx.strokeStyle = 'rgba(23,58,77,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  }
  // units back-to-front
  const act = active(state);
  const sorted = state.units.filter((u) => u.alive).sort((a, b) => (a.x + a.y) - (b.x + b.y));
  for (const u of sorted) {
    const { sx, sy } = tileToScreen(u.x, u.y);
    drawUnit(ctx, u, sx, sy, t, {
      active: act && u.id === act.id,
      selected: ui.selectedId === u.id,
    });
  }
  // floaters
  for (const f of state.floaters) {
    const { sx, sy } = tileToScreen(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(23,58,77,0.85)';
    const fy = sy - 92 - f.t * 34;
    ctx.strokeText(f.text, sx, fy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, sx, fy);
    ctx.restore();
  }

  drawLeftPanel(ctx, app, t);
  drawRightPanel(ctx, app, t);
  drawBottomBar(ctx, app, t);
  if (ui.forecast) drawForecast(ctx, app, t);
  if (ui.banner) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, ui.banner.t * 3);
    panel(ctx, 390, 300, 500, 74, 'rgba(23,58,77,0.9)');
    text(ctx, ui.banner.text, 640, 330, 27, '#ffffff', 800, 'center');
    if (ui.banner.sub) text(ctx, ui.banner.sub, 640, 356, 15, '#bfe9ff', 600, 'center');
    ctx.restore();
  }
}

function drawLeftPanel(ctx, app, t) {
  const state = app.battle;
  panel(ctx, 12, 64, 198, 562);
  let y = 88;
  text(ctx, '🎯 OBJECTIVE', 26, y, 13, '#e07b39', 800); y += 20;
  y = wrap(ctx, state.mission.objective, 26, y, 172, 13.5, INK, 17, 700) + 2;
  text(ctx, `☀ Weather: ${WEATHER[state.mission.weather].name}`, 26, y, 12.5, '#3a6ea8', 700); y += 17;
  y = wrap(ctx, WEATHER[state.mission.weather].desc, 26, y, 172, 11.5, '#5d7a8f', 14.5) + 4;
  text(ctx, `✉ Couriers ${heroes(state).length}   ☠ Foes ${foes(state).length}`, 26, y, 13, INK, 800); y += 20;
  text(ctx, `★ Par: ${state.mission.par} rounds`, 26, y, 12.5, '#5d7a8f', 700); y += 24;
  if (state.relics.length) {
    text(ctx, 'RElics'.toUpperCase(), 26, y, 12, '#e07b39', 800); y += 18;
    for (const id of state.relics) {
      const r = RELICS.find((v) => v.id === id);
      text(ctx, `${r.icon} ${r.name}`, 26, y, 12, INK, 700); y += 16;
    }
    y += 6;
  }
  text(ctx, '⏳ TURN ORDER', 26, y, 13, '#e07b39', 800); y += 8;
  const act = active(state);
  const order = [];
  for (let i = 0; i < state.queue.length && order.length < 7; i++) {
    const u = state.units.find((v) => v.id === state.queue[(state.qi + i) % state.queue.length]);
    if (u && u.alive && !order.includes(u)) order.push(u);
  }
  for (const u of order) {
    y += 21;
    const isAct = act && u.id === act.id;
    if (isAct) {
      rr(ctx, 20, y - 10, 182, 20, 8);
      ctx.fillStyle = 'rgba(255,183,3,0.32)'; ctx.fill();
      ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(32, y, 7, 0, 7); ctx.fill();
    ctx.strokeStyle = u.side === 'hero' ? '#06b6a0' : '#e63950'; ctx.lineWidth = 2.2; ctx.stroke();
    text(ctx, u.name, 44, y, u.name.length > 13 ? 10.5 : 12, isAct ? INK : '#40586b', isAct ? 800 : 600);
    // mini HP
    const frac = Math.max(0, u.hp / u.maxhp);
    ctx.fillStyle = 'rgba(23,58,77,0.18)'; rr(ctx, 158, y - 3.5, 34, 7, 3.5); ctx.fill();
    ctx.fillStyle = frac > 0.5 ? '#3fbf72' : frac > 0.25 ? '#ffb703' : '#ef476f';
    if (frac > 0) { rr(ctx, 158, y - 3.5, Math.max(4, 34 * frac), 7, 3.5); ctx.fill(); }
  }
  y += 26;
  text(ctx, 'Red dashed lines = enemy intent:', 26, y, 11, '#c22a44', 700); y += 15;
  text(ctx, 'who they will strike, for how much.', 26, y, 11, '#5d7a8f', 600);
  // terrain legend fills the rail foot (two compact columns)
  let ly = y + 16;
  text(ctx, '▦ TERRAIN LEGEND', 26, ly, 12, '#e07b39', 800); ly += 19;
  const legend = [
    ['#ffb7d5', 'Grove +EVA'], ['#a5e8ff', 'Crystal high'],
    ['#ffe29a', 'Perch highest'], ['#5ec8e6', 'Pond exposed'],
    ['#ffd6a5', 'Depot heals'], ['#c3f7e8', 'Vent +20 EVA'],
    ['#ffffff', 'Bridge +EVA'], ['#9aa7c7', 'Rock blocked'],
  ];
  legend.forEach(([col, label], i) => {
    const lx = 26 + (i % 2) * 92, lyy = ly + Math.floor(i / 2) * 17;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(lx + 7, lyy - 5); ctx.lineTo(lx + 14, lyy); ctx.lineTo(lx + 7, lyy + 5); ctx.lineTo(lx, lyy);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(23,58,77,0.3)'; ctx.lineWidth = 1; ctx.stroke();
    text(ctx, label, lx + 18, lyy, 10.5, '#40586b', 600);
  });
}

function drawRightPanel(ctx, app, t) {
  const state = app.battle;
  const ui = app.ui;
  panel(ctx, 1012, 64, 256, 562);
  const hoverUnit = ui.cursor
    ? state.units.find((u) => u.alive && u.x === ui.cursor.x && u.y === ui.cursor.y)
    : null;
  const u = hoverUnit || active(state);
  if (!u) return;
  const e = eff(state, u);
  // portrait backdrop
  const g = ctx.createLinearGradient(0, 78, 0, 216);
  g.addColorStop(0, shade(u.color, 70)); g.addColorStop(1, '#ffffff');
  rr(ctx, 1026, 78, 228, 122, 12); ctx.fillStyle = g; ctx.fill();
  ctx.save();
  rr(ctx, 1026, 78, 228, 122, 12); ctx.clip();
  drawUnit(ctx, u, 1140, 188, t, { scale: 1.05, noBars: true });
  ctx.restore();
  text(ctx, u.side === 'hero' ? '✉ COURIER' : u.boss ? '☠ BOSS' : '☠ FOE',
    1038, 94, 11.5, u.side === 'hero' ? '#07856f' : '#c22a44', 800);
  text(ctx, `Lv ${u.level}`, 1242, 94, 13, INK, 800, 'right');
  let y = 220;
  text(ctx, u.name, 1140, y, 20, INK, 800, 'center'); y += 21;
  text(ctx, u.role, 1140, y, 12.5, '#5d7a8f', 700, 'center'); y += 24;
  // HP bar
  ctx.fillStyle = 'rgba(23,58,77,0.16)'; rr(ctx, 1030, y - 8, 220, 16, 8); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxhp);
  ctx.fillStyle = frac > 0.5 ? '#3fbf72' : frac > 0.25 ? '#ffb703' : '#ef476f';
  if (frac > 0) { rr(ctx, 1030, y - 8, Math.max(10, 220 * frac), 16, 8); ctx.fill(); }
  text(ctx, `HP ${u.hp} / ${u.maxhp}`, 1140, y, 12.5, '#ffffff', 800, 'center');
  y += 26;
  if (u.side === 'hero') {
    ctx.fillStyle = 'rgba(23,58,77,0.14)'; rr(ctx, 1030, y - 5, 220, 9, 4.5); ctx.fill();
    ctx.fillStyle = '#7b61c9';
    if (u.xp > 0) { rr(ctx, 1030, y - 5, Math.max(6, 220 * u.xp / 100), 9, 4.5); ctx.fill(); }
    text(ctx, `XP ${u.xp}/100`, 1250, y, 10.5, '#5d7a8f', 700, 'right');
    y += 20;
  }
  const stats = [
    ['⚔ ATK', e.atk], ['🛡 DEF', e.def], ['⏳ SPD', e.spd], ['👣 MOV', e.mov],
    ['🎯 RNG', `${u.range[0]}–${u.range[1]}`], ['◎ HIT', `${e.hit}%`],
    ['✦ CRIT', `${e.crit}%`], [u.fly ? '🪽 FLY' : '🥾 WALK', u.fly ? 'Yes' : '—'],
  ];
  stats.forEach(([label, val], i) => {
    const cx = 1030 + (i % 2) * 112, cy = y + Math.floor(i / 2) * 25;
    rr(ctx, cx, cy - 10, 108, 21, 7);
    ctx.fillStyle = 'rgba(87,184,232,0.14)'; ctx.fill();
    text(ctx, label, cx + 8, cy, 11.5, '#40586b', 700);
    text(ctx, `${val}`, cx + 100, cy, 13, INK, 800, 'right');
  });
  y += 4 * 25 + 12;
  const st = Object.keys(u.statuses);
  if (st.length) {
    text(ctx, st.map((id) => `${STATUSES[id].icon} ${STATUSES[id].name} (${u.statuses[id]})`).join('  '),
      1140, y, 12, '#7b61c9', 800, 'center');
    y += 20;
  }
  for (const skillId of u.skills) {
    const sk = SKILLS[skillId];
    const cd = u.cds[skillId] || 0;
    rr(ctx, 1030, y - 11, 220, 40, 9);
    ctx.fillStyle = cd ? 'rgba(23,58,77,0.07)' : 'rgba(255,183,3,0.16)'; ctx.fill();
    ctx.strokeStyle = cd ? 'rgba(23,58,77,0.14)' : 'rgba(255,160,0,0.5)'; ctx.lineWidth = 1.3; ctx.stroke();
    text(ctx, `${sk.icon} ${sk.name}`, 1040, y, 13, cd ? '#8aa0b3' : INK, 800);
    text(ctx, cd ? `CD ${cd}` : `RNG ${sk.range[0]}–${sk.range[1]}`, 1240, y, 11.5, cd ? '#8aa0b3' : '#e07b39', 800, 'right');
    let desc = sk.desc;
    ctx.font = '600 10.5px "Trebuchet MS", Verdana, sans-serif';
    while (ctx.measureText(desc).width > 200 && desc.length > 4) desc = desc.slice(0, -2);
    if (desc !== sk.desc) desc = desc.trimEnd() + '…';
    text(ctx, desc, 1040, y + 16, 10.5, '#5d7a8f', 600);
    y += 48;
  }
  // intent readout for foes, squad readout for couriers
  y += 4;
  rr(ctx, 1030, y - 12, 220, 44, 9);
  if (u.side === 'enemy' && u.intent) {
    const tgt = state.units.find((v) => v.id === u.intent.targetId);
    ctx.fillStyle = 'rgba(230,57,80,0.12)'; ctx.fill();
    ctx.strokeStyle = 'rgba(230,57,80,0.45)'; ctx.lineWidth = 1.3; ctx.stroke();
    text(ctx, '☠ INTENT', 1040, y, 11.5, '#c22a44', 800);
    text(ctx, u.intent.approaching
      ? `Advancing on ${tgt ? tgt.name : '—'}`
      : `→ ${tgt ? tgt.name : '—'}: ${u.intent.dmg} DMG · ${u.intent.hit}%`,
      1040, y + 17, 12, INK, 700);
  } else {
    ctx.fillStyle = 'rgba(6,182,160,0.12)'; ctx.fill();
    ctx.strokeStyle = 'rgba(6,182,160,0.45)'; ctx.lineWidth = 1.3; ctx.stroke();
    text(ctx, '✉ SQUAD', 1040, y, 11.5, '#07856f', 800);
    text(ctx, `${heroes(state).length} couriers standing · ${foes(state).length} foes left`,
      1040, y + 17, 12, INK, 700);
  }
  // terrain of cursor tile
  if (ui.cursor) {
    const terr = terrainAt(state.map, ui.cursor.x, ui.cursor.y);
    y = y + 58;
    text(ctx, `▦ ${terr.name}`, 1030, y, 13, '#3a6ea8', 800); y += 17;
    let tdesc = terr.desc;
    ctx.font = '600 11.5px "Trebuchet MS", Verdana, sans-serif';
    while (ctx.measureText(tdesc).width > 218 && tdesc.length > 4) tdesc = tdesc.slice(0, -2);
    if (tdesc !== terr.desc) tdesc = tdesc.trimEnd() + '…';
    text(ctx, tdesc, 1030, y, 11.5, '#5d7a8f', 600);
  }
}

function drawBottomBar(ctx, app, t) {
  const state = app.battle;
  const ui = app.ui;
  panel(ctx, 12, 640, 1256, 148);
  // battle log
  text(ctx, '📜 BATTLE LOG', 28, 660, 12, '#e07b39', 800);
  const lines = state.log.slice(-5);
  lines.forEach((line, i) => {
    text(ctx, line, 28, 682 + i * 19, 13, i === lines.length - 1 ? INK : '#6b8699',
      i === lines.length - 1 ? 700 : 500);
  });
  // action buttons for the active hero
  const act = active(state);
  const myTurn = act && act.side === 'hero' && !state.over && !ui.busy;
  const bx = 486, by = 656, bw = 148, bh = 52, gap = 10;
  const mode = ui.mode;
  button(ctx, app, 'act:move', bx, by, bw, bh,
    act && act.moved ? '👣 Moved' : '👣 Move [1]',
    { enabled: myTurn && !act.moved, fill: mode === 'move' ? '#06b6a0' : '#2a9d8f' });
  button(ctx, app, 'act:attack', bx + bw + gap, by, bw, bh,
    act && act.acted ? '⚔ Acted' : '⚔ Attack [2]',
    { enabled: myTurn && !act.acted, fill: mode === 'attack' ? '#e63950' : '#ef476f' });
  const skills = act && act.side === 'hero' ? act.skills : [];
  skills.forEach((skillId, i) => {
    const sk = SKILLS[skillId];
    const cd = act.cds[skillId] || 0;
    button(ctx, app, `act:skill:${skillId}`, bx + (i % 2) * (bw + gap), by + bh + gap, bw, bh,
      cd ? `${sk.icon} ${sk.name} (CD ${cd})` : `${sk.icon} ${sk.name} [${3 + i}]`,
      { enabled: myTurn && !act.acted && cd === 0, size: 13.5,
        fill: mode === 'skill' && ui.skillId === skillId ? '#7b2fbf' : '#7b61c9' });
  });
  button(ctx, app, 'act:wait', bx + 2 * (bw + gap), by, bw, bh, '✉ Wait / End [E]',
    { enabled: myTurn, fill: '#3a6ea8' });
  button(ctx, app, 'act:menu', bx + 2 * (bw + gap), by + bh + gap, bw, bh, '☰ Menu [Esc]',
    { fill: '#5d7a8f', size: 14 });
  // mode hint
  const hint = !act ? ''
    : act.side === 'enemy' ? `${act.name} is plotting… watch the red intent lines.`
    : mode === 'move' ? `Click a teal tile to move ${act.name} (MOV ${eff(state, act).mov}). Right-click/Esc cancels.`
    : mode === 'attack' ? 'Click a red-ringed foe. Hover to see the forecast.'
    : mode === 'skill' ? `Click a highlighted target for ${SKILLS[ui.skillId].name}.`
    : `${act.name} to act — Move, Attack, a Skill, then Wait. Tab: next courier · M: mute.`;
  ctx.font = '800 14.5px "Trebuchet MS", Verdana, sans-serif';
  const hintW = ctx.measureText(hint).width + 30;
  rr(ctx, 640 - hintW / 2, 612, hintW, 28, 14);
  ctx.fillStyle = 'rgba(23,58,77,0.78)'; ctx.fill();
  text(ctx, hint, 640, 627, 14.5, '#ffffff', 800, 'center');
}

function drawForecast(ctx, app, t) {
  const { attacker, defender, skillId } = app.ui.forecast;
  const state = app.battle;
  const f = forecast(state, attacker, defender, skillId);
  const sk = skillId ? SKILLS[skillId] : null;
  const x = 340, y = 452, w = 600, h = 158;
  ctx.save();
  ctx.shadowColor = 'rgba(23,58,77,0.4)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rr(ctx, x, y, w, h, 16); ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 16); ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, `⚔ COMBAT FORECAST${sk ? ` — ${sk.icon} ${sk.name}` : ''}`, x + w / 2, y + 22, 15, '#e07b39', 800, 'center');
  // attacker card
  drawUnit(ctx, attacker, x + 78, y + 118, t, { scale: 0.92, noBars: true });
  text(ctx, attacker.name, x + 78, y + 44, 14.5, INK, 800, 'center');
  text(ctx, `HP ${attacker.hp}/${attacker.maxhp}`, x + 78, y + 138, 12, '#07856f', 800, 'center');
  // defender card
  drawUnit(ctx, defender, x + w - 78, y + 118, t, { scale: 0.92, noBars: true });
  text(ctx, defender.name, x + w - 78, y + 44, 14.5, INK, 800, 'center');
  text(ctx, `HP ${defender.hp}/${defender.maxhp}`, x + w - 78, y + 138, 12, '#c22a44', 800, 'center');
  // centre numbers
  const cx = x + w / 2;
  text(ctx, `${f.dmg}${f.hits > 1 ? ` ×${f.hits}` : ''} DMG`, cx, y + 62, 30, '#e63950', 800, 'center');
  text(ctx, `${f.hit}% HIT   ·   ${f.crit}% CRIT`, cx, y + 92, 16, INK, 800, 'center');
  const td = terrainAt(state.map, defender.x, defender.y);
  text(ctx, `${defender.name} on ${td.name} (+${td.def} DEF, +${td.eva} EVA)`, cx, y + 114, 12, '#5d7a8f', 700, 'center');
  if (f.lethal) text(ctx, '☠ LETHAL — this ends them!', cx, y + 136, 14.5, '#e63950', 800, 'center');
  else if (f.counter) {
    text(ctx, `↩ Counter: ${f.counter.dmg} DMG · ${f.counter.hit}% HIT`, cx, y + 136, 13.5, '#7b61c9', 800, 'center');
  } else text(ctx, '↩ No counterattack', cx, y + 136, 13.5, '#07856f', 800, 'center');
  // arrows
  ctx.strokeStyle = '#e63950'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 150, y + 78); ctx.lineTo(cx - 92, y + 78); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 92, y + 78); ctx.lineTo(cx - 104, y + 71); ctx.lineTo(cx - 104, y + 85);
  ctx.closePath(); ctx.fillStyle = '#e63950'; ctx.fill();
}

// ---- title / campaign / victory / defeat -----------------------------------
function dummyUnit(def, side, id) {
  return {
    id, side, defId: '', name: def.name, role: def.role, x: 0, y: 0,
    hp: def.hp, maxhp: def.hp, level: 3, fly: !!def.fly, boss: !!def.boss,
    weapon: def.weapon, hat: def.hat, color: def.color, accent: def.accent,
    statuses: {}, skills: def.skills, cds: {},
  };
}

function drawTitle(ctx, app, t) {
  drawSky(ctx, t);
  // hero island stage
  ctx.fillStyle = '#8fe388';
  ctx.beginPath(); ctx.ellipse(640, 612, 470, 66, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5da85c';
  ctx.beginPath();
  ctx.moveTo(190, 622); ctx.quadraticCurveTo(640, 700, 1090, 622);
  ctx.quadraticCurveTo(640, 790, 190, 622); ctx.fill();
  ctx.fillStyle = '#ffb7d5';
  for (const [tx, ty, r] of [[250, 552, 34], [1030, 557, 30], [340, 580, 22], [950, 584, 20]]) {
    ctx.beginPath(); ctx.arc(tx, ty, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd9ea';
    ctx.beginPath(); ctx.arc(tx - 8, ty - 8, r * 0.55, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffb7d5';
  }
  const parade = ['parcelKnight', 'kiteArcher', 'balloonMedic', 'stormCaller', 'cloudDancer', 'postmaster'];
  parade.forEach((id, i) => {
    const u = dummyUnit(CLASSES[id], 'hero', i + 1);
    drawUnit(ctx, u, 320 + i * 128, 614 + (i % 2) * 14, t, { scale: 1.12, noBars: true });
  });
  const baron = dummyUnit(ENEMIES.baronBora, 'enemy', 99);
  drawUnit(ctx, baron, 1135, 300 + Math.sin(t * 1.6) * 8, t, { scale: 1.25, noBars: true });
  text(ctx, 'Baron Bora', 1135, 176 + Math.sin(t * 1.6) * 8, 14, '#3a2e6b', 800, 'center');

  // logo
  ctx.save();
  ctx.shadowColor = 'rgba(23,58,77,0.45)'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 6;
  ctx.font = '900 118px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 14; ctx.strokeStyle = '#173a4d';
  ctx.strokeText('SKYPOST', 640, 150);
  const lg = ctx.createLinearGradient(0, 95, 0, 205);
  lg.addColorStop(0, '#fff3b0'); lg.addColorStop(0.55, '#ffb703'); lg.addColorStop(1, '#ff7f51');
  ctx.fillStyle = lg; ctx.fillText('SKYPOST', 640, 150);
  ctx.restore();
  text(ctx, '✉  Couriers of the Nimbus Isles  ✉', 640, 228, 27, '#173a4d', 800, 'center');
  text(ctx, 'Turn-based tactics on floating islands — deliver every parcel, rout every pirate.',
    640, 262, 16.5, '#2c5a78', 700, 'center');
  const save = app.save;
  const bw = 340, bx = 640 - bw / 2;
  if (save.route > 0 && save.route < 6) {
    button(ctx, app, 'title:continue', bx, 300, bw, 58,
      `▶ Continue — ${MISSIONS[save.route].name}`, { size: 17 });
    button(ctx, app, 'title:new', bx, 370, bw, 52, '↺ New Campaign', { fill: '#2a9d8f' });
  } else if (save.route >= 6) {
    button(ctx, app, 'title:new', bx, 300, bw, 58, '★ Campaign Complete — Play Again', { size: 16 });
    button(ctx, app, 'title:map', bx, 370, bw, 52, '🗺 Route Map', { fill: '#2a9d8f' });
  } else {
    button(ctx, app, 'title:continue', bx, 300, bw, 58, '▶ Start the Route', { size: 19 });
    button(ctx, app, 'title:map', bx, 370, bw, 52, '🗺 Route Map', { fill: '#2a9d8f' });
  }
  button(ctx, app, 'title:difficulty', bx, 434, bw, 46,
    `⚖ Difficulty: ${save.difficulty[0].toUpperCase() + save.difficulty.slice(1)} (click to change)`,
    { fill: '#7b61c9', size: 14.5 });
  button(ctx, app, 'title:help', bx, 490, bw, 46, '❓ How to Play', { fill: '#3a6ea8', size: 15 });
  text(ctx, '8 courier classes · 22 skills · 10 enemy types · 6 routes · relic drafts · enemy-intent telegraphs',
    640, 690, 15, '#173a4d', 800, 'center');
  text(ctx, 'Mouse + keyboard · M mute · progress saves automatically',
    640, 716, 13.5, '#2c5a78', 600, 'center');
  if (save.wins || save.kills) {
    text(ctx, `Lifetime: ${save.wins} routes delivered · ${save.kills} foes routed`,
      640, 742, 13.5, '#2c5a78', 700, 'center');
  }
}

function drawCampaign(ctx, app, t) {
  drawSky(ctx, t);
  panel(ctx, 240, 26, 800, 64, 'rgba(23,58,77,0.88)');
  text(ctx, '🗺 THE NIMBUS ROUTES', 640, 50, 26, '#ffffff', 800, 'center');
  text(ctx, 'Six deliveries stand between the Post and Baron Bora.', 640, 76, 14, '#bfe9ff', 600, 'center');
  // winding path of islands
  const pts = MISSIONS.map((m, i) => ({
    x: 170 + i * 188, y: 300 + Math.sin(i * 1.25) * 95, m, i,
  }));
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 4;
  ctx.setLineDash([10, 9]); ctx.lineDashOffset = -t * 18;
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.quadraticCurveTo(p.x - 94, p.y - 60, p.x, p.y); });
  ctx.stroke(); ctx.setLineDash([]);
  for (const p of pts) {
    const done = p.i < app.save.route;
    const current = p.i === app.save.route;
    const locked = p.i > app.save.route;
    const bob = Math.sin(t * 1.4 + p.i * 1.9) * 5;
    ctx.fillStyle = locked ? 'rgba(160,180,200,0.8)' : '#8fe388';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + bob, 72, 24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = locked ? 'rgba(120,140,165,0.8)' : '#7a5a3a';
    ctx.beginPath();
    ctx.moveTo(p.x - 66, p.y + 6 + bob); ctx.lineTo(p.x + 66, p.y + 6 + bob);
    ctx.lineTo(p.x, p.y + 62 + bob); ctx.closePath(); ctx.fill();
    // depot house / boss silhouette
    if (p.i === 5) {
      drawUnit(ctx, dummyUnit(ENEMIES.baronBora, 'enemy', 50), p.x, p.y - 8 + bob, t, { scale: 0.95, noBars: true });
    } else {
      ctx.fillStyle = '#fff7ea'; ctx.fillRect(p.x - 17, p.y - 34 + bob, 34, 26);
      ctx.fillStyle = '#e63950';
      ctx.beginPath();
      ctx.moveTo(p.x - 22, p.y - 34 + bob); ctx.lineTo(p.x, p.y - 52 + bob); ctx.lineTo(p.x + 22, p.y - 34 + bob);
      ctx.closePath(); ctx.fill();
      text(ctx, '✉', p.x, p.y - 20 + bob, 15, '#e63950', 800, 'center');
    }
    ctx.fillStyle = done ? '#06b6a0' : current ? '#ffb703' : '#8aa0b3';
    ctx.beginPath(); ctx.arc(p.x, p.y + 84 + bob, 17, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, done ? '✓' : locked ? '🔒' : `${p.i + 1}`, p.x, p.y + 85 + bob, 15, '#ffffff', 800, 'center');
    if (current) {
      ctx.strokeStyle = `rgba(255,183,3,${0.6 + Math.sin(t * 5) * 0.35})`; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + bob, 82, 30, 0, 0, 7); ctx.stroke();
    }
  }
  // route cards
  MISSIONS.forEach((m, i) => {
    const x = 36 + i * 204, y = 548, w = 192, h = 150;
    const done = i < app.save.route, current = i === app.save.route;
    panel(ctx, x, y, w, h, current ? 'rgba(255,248,225,0.97)' : 'rgba(255,255,255,0.88)');
    if (current) { rr(ctx, x, y, w, h, 14); ctx.strokeStyle = '#ffb703'; ctx.lineWidth = 3; ctx.stroke(); }
    text(ctx, m.name, x + 12, y + 20, 13.5, INK, 800);
    text(ctx, m.place, x + 12, y + 39, 11.5, '#5d7a8f', 700);
    text(ctx, `${WEATHER[m.weather].name} · squad ${m.squad} · par ${m.par}`, x + 12, y + 57, 11, '#3a6ea8', 700);
    wrap(ctx, m.intro, x + 12, y + 76, w - 24, 11, '#40586b', 14);
    text(ctx, done ? '✓ Delivered' : current ? '▶ Next delivery' : '🔒 Locked',
      x + 12, y + h - 16, 12.5, done ? '#07856f' : current ? '#e07b39' : '#8aa0b3', 800);
  });
  const route = Math.min(app.save.route, 5);
  button(ctx, app, 'map:start', 470, 716, 340, 56,
    app.save.route >= 6 ? '★ All Routes Delivered' : `▶ Deliver ${MISSIONS[route].name}`,
    { enabled: app.save.route < 6, size: 16 });
  button(ctx, app, 'map:title', 36, 716, 180, 56, '← Title', { fill: '#5d7a8f' });
  if (app.save.relics.length) {
    const names = app.save.relics.map((id) => {
      const r = RELICS.find((v) => v.id === id); return `${r.icon} ${r.name}`;
    }).join('   ');
    text(ctx, `Relics: ${names}`, 640, 522, 14, '#173a4d', 800, 'center');
  }
}

function drawVictory(ctx, app, t) {
  const state = app.battle;
  drawSky(ctx, t);
  // confetti letters
  for (let i = 0; i < 46; i++) {
    const cx = (hash(i, 71) * 1280 + Math.sin(t * 1.7 + i) * 24 + 1280) % 1280;
    const cy = (hash(i, 73) * 800 + t * (26 + hash(i, 79) * 30)) % 830 - 15;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 2.4 + i * 1.3) * 0.7);
    ctx.fillStyle = ['#ffffff', '#ffd166', '#ff8fab', '#a5e8ff'][i % 4];
    rr(ctx, -11, -7, 22, 14, 2); ctx.fill();
    ctx.strokeStyle = 'rgba(23,58,77,0.35)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-11, -7); ctx.lineTo(0, 2); ctx.lineTo(11, -7); ctx.stroke();
    ctx.restore();
  }
  panel(ctx, 290, 56, 700, 210, 'rgba(255,255,255,0.96)');
  text(ctx, '✉ ROUTE DELIVERED!', 640, 104, 42, '#07856f', 800, 'center');
  text(ctx, `${state.mission.name} — ${state.mission.place}`, 640, 142, 17, INK, 700, 'center');
  const stars = app.ui.stars || 1;
  for (let i = 0; i < 3; i++) {
    const sx = 640 + (i - 1) * 74, sy = 192;
    ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.sin(t * 3 + i) * 0.08);
    ctx.font = '900 56px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 7; ctx.strokeStyle = '#173a4d'; ctx.strokeText('★', 0, 0);
    ctx.fillStyle = i < stars ? '#ffb703' : '#c7d3dd'; ctx.fillText('★', 0, 0);
    ctx.restore();
  }
  text(ctx, `Finished in ${state.round} rounds (par ${state.mission.par}) · ${state.kills} foes routed · ` +
    `${heroes(state).length} couriers standing`, 640, 238, 15, '#40586b', 700, 'center');

  if (app.ui.draft && app.ui.draft.length && !app.ui.draftPicked) {
    text(ctx, '🎁 Choose a postal relic for the rest of the campaign:', 640, 300, 19, '#173a4d', 800, 'center');
    app.ui.draft.forEach((r, i) => {
      const x = 190 + i * 310, y = 330, w = 280, h = 196;
      const hover = app.ui.hoverBtn === `relic:${r.id}`;
      panel(ctx, x, y, w, h - (hover ? 8 : 0), 'rgba(255,248,225,0.98)');
      rr(ctx, x, y, w, h - (hover ? 8 : 0), 14);
      ctx.strokeStyle = hover ? '#ffb703' : 'rgba(255,160,0,0.45)'; ctx.lineWidth = hover ? 4 : 2; ctx.stroke();
      text(ctx, r.icon, x + w / 2, y + 52, 46, INK, 800, 'center');
      text(ctx, r.name, x + w / 2, y + 102, 20, INK, 800, 'center');
      wrap(ctx, r.desc, x + 26, y + 132, w - 52, 14.5, '#40586b', 19);
      app.ui.buttons.push({ id: `relic:${r.id}`, x, y, w, h });
    });
  } else {
    const parade = heroes(state).slice(0, 8);
    parade.forEach((u, i) => {
      drawUnit(ctx, u, 640 + (i - (parade.length - 1) / 2) * 116, 452, t, { scale: 1.15, noBars: true });
    });
    if (app.ui.draftPicked) {
      const r = RELICS.find((v) => v.id === app.ui.draftPicked);
      text(ctx, `${r.icon} ${r.name} added to your satchel!`, 640, 316, 19, '#07856f', 800, 'center');
    }
    if (app.save.route >= 6) {
      text(ctx, '★ Baron Bora is beaten — the sky is open and every parcel flies free! ★',
        640, 352, 18, '#e07b39', 800, 'center');
    }
  }
  const canContinue = !app.ui.draft || !app.ui.draft.length || app.ui.draftPicked;
  button(ctx, app, 'victory:continue', 470, 580, 340, 58,
    app.save.route >= 6 ? '🗺 Back to Route Map' : '▶ Next Route',
    { enabled: canContinue, size: 18 });
  button(ctx, app, 'victory:title', 470, 652, 340, 48, '← Title', { fill: '#5d7a8f' });
}

function drawDefeat(ctx, app, t) {
  drawSky(ctx, t, true);
  panel(ctx, 340, 150, 600, 240, 'rgba(255,255,255,0.95)');
  text(ctx, '🌧 THE MAIL IS LOST…', 640, 212, 38, '#c22a44', 800, 'center');
  text(ctx, `${app.battle.mission.name} — the pirates scattered your parcels.`,
    640, 258, 16, INK, 700, 'center');
  wrap(ctx, 'Tip: read the red intent lines before you commit, hold crystal and perch tiles ' +
    'for high ground, soak foes before Chain Bolt, and keep the Balloon Medic behind the knight.',
    420, 296, 440, 14.5, '#40586b', 20);
  button(ctx, app, 'defeat:retry', 470, 430, 340, 58, '↺ Retry This Route', { size: 18 });
  button(ctx, app, 'defeat:title', 470, 502, 340, 48, '← Title', { fill: '#5d7a8f' });
}

function drawHelp(ctx, app) {
  ctx.fillStyle = 'rgba(23,58,77,0.55)'; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(ctx, 290, 70, 700, 660, 'rgba(255,255,255,0.98)');
  text(ctx, '❓ HOW TO PLAY SKYPOST', 640, 112, 28, INK, 800, 'center');
  const rows = [
    ['🎯 Goal', 'Rout every foe (or drop the boss) on each of the 6 routes. Lose if all couriers fall.'],
    ['⏳ Turn order', 'Units act one at a time by SPD — see the rail on the left. Each turn: move once + act once, in any order, then Wait.'],
    ['👣 Move', 'Teal tiles are reachable. Terrain costs movement: groves/ponds/perches cost 2, storm rock and open sky block walkers. Flyers cross anything.'],
    ['⚔ Attack', 'Hover a foe for the exact forecast: damage, hit, crit, counterattack, lethal. High ground (crystal/perch/vent) grants +2 DMG, +10 HIT.'],
    ['🌀 Skills', 'Two per courier, on cooldowns: heals, shields, pushes, roots, chain lightning, area storms. Soaked foes take +50% lightning.'],
    ['☠ Intent', 'Red dashed lines telegraph each foe’s next strike — target, damage and hit chance. Move out of the line or shield the victim.'],
    ['▦ Terrain', 'Blossom groves hide you, depots heal, ponds expose you, vents lift you. Hover any tile to inspect it.'],
    ['🎁 Relics', 'After each route, draft 1 of 3 relics that buff the whole squad for the rest of the campaign.'],
    ['⌨ Keys', 'Arrows/WASD move cursor · Enter confirm · 1 Move · 2 Attack · 3/4 Skills · E Wait · Tab inspect · Esc cancel/menu · M mute.'],
  ];
  let y = 152;
  for (const [label, body] of rows) {
    text(ctx, label, 330, y, 15, '#e07b39', 800);
    y = wrap(ctx, body, 470, y, 470, 13.5, INK, 17.5) + 13;
  }
  button(ctx, app, 'help:close', 520, 652, 240, 52, '✓ Got It', { size: 17 });
}

export function render(ctx, app, t) {
  app.ui.buttons = [];
  if (app.screen === 'title') drawTitle(ctx, app, t);
  else if (app.screen === 'campaign') drawCampaign(ctx, app, t);
  else if (app.screen === 'victory') drawVictory(ctx, app, t);
  else if (app.screen === 'defeat') drawDefeat(ctx, app, t);
  else drawBattle(ctx, app, t);
  if (app.ui.help) drawHelp(ctx, app);
  if (app.ui.toast) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, app.ui.toast.t * 2.5);
    panel(ctx, 440, 726, 400, 46, 'rgba(23,58,77,0.92)');
    text(ctx, app.ui.toast.text, 640, 750, 15, '#ffffff', 800, 'center');
    ctx.restore();
  }
}
