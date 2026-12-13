// render.js — the Ashen Vale at dusk, drawn entirely with canvas vectors.
// Terrain reads at a glance (charwood, cinder hills, ember river, the stone
// bridge, warden forts), range overlays tint without hiding the board, and
// every class has its own silhouette: plume, hood, pointed hat, circlet,
// wolf ears, brute bulk, hexer horns, warlord crown.

import { COLS, ROWS, TILE, glyphAt, key } from './board.js';

function hash(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967295;
}

const TILE_COLORS = {
  '.': ['#8a6a52', '#7d5f49'],
  'F': ['#5d6b45', '#52613d'],
  'H': ['#9c7a54', '#8f6f4c'],
  '~': ['#b84a26', '#a83f20'],
  '=': ['#9a8d7d', '#8d8071'],
  'K': ['#a08b62', '#937f58'],
  '*': ['#6b4a3d', '#5f4134'],
  'R': ['#6e6259', '#62574f'],
};

function drawTerrain(ctx, chapter, time) {
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const g = glyphAt(chapter, x, y);
      const px = x * TILE, py = y * TILE;
      const [c1, c2] = TILE_COLORS[g];
      const grad = ctx.createLinearGradient(px, py, px, py + TILE);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.fillRect(px, py, TILE, TILE);
      // Ash speckle, stable per tile.
      ctx.fillStyle = 'rgba(255,240,220,0.10)';
      for (let i = 0; i < 5; i++) {
        const sx = px + 6 + hash(x, y, i) * (TILE - 12);
        const sy = py + 6 + hash(x, y, i + 9) * (TILE - 12);
        ctx.fillRect(sx, sy, 2.4, 2.4);
      }
      if (g === 'F') drawCharwood(ctx, px, py, x, y);
      else if (g === 'H') drawHill(ctx, px, py);
      else if (g === '~') drawEmberRiver(ctx, px, py, x, y, time);
      else if (g === '=') drawBridge(ctx, px, py);
      else if (g === 'K') drawFort(ctx, px, py, time);
      else if (g === '*') drawEmberCrack(ctx, px, py, x, y, time);
      else if (g === 'R') drawBasalt(ctx, px, py, x, y);
      ctx.strokeStyle = 'rgba(30,18,14,0.28)';
      ctx.lineWidth = 1;
      ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
    }
  }
  // Dusk vignette so the board edges fall into shadow.
  const vg = ctx.createRadialGradient(432, 324, 260, 432, 324, 640);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(24,8,16,0.34)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
}

function drawCharwood(ctx, px, py, x, y) {
  for (let i = 0; i < 3; i++) {
    const tx = px + 14 + hash(x, y, i + 20) * 44;
    const ty = py + 16 + hash(x, y, i + 30) * 40;
    const s = 0.8 + hash(x, y, i + 40) * 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath(); ctx.ellipse(tx, ty + 13 * s, 12 * s, 4 * s, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#3a2a1c';
    ctx.fillRect(tx - 2 * s, ty, 4 * s, 13 * s);
    for (let layer = 0; layer < 3; layer++) {
      const w = (17 - layer * 4) * s;
      const ly = ty - layer * 10 * s;
      ctx.fillStyle = ['#2f4a2c', '#3a5c34', '#47703f'][layer];
      ctx.beginPath();
      ctx.moveTo(tx - w, ly + 4 * s);
      ctx.lineTo(tx, ly - 15 * s);
      ctx.lineTo(tx + w, ly + 4 * s);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,150,70,0.75)';
    ctx.beginPath(); ctx.arc(tx + 5 * s, ty - 6 * s, 1.8 * s, 0, 6.29); ctx.fill();
  }
}

function drawHill(ctx, px, py) {
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 52, 27, 8, 0, 0, 6.29); ctx.fill();
  const grad = ctx.createLinearGradient(px, py + 12, px, py + 56);
  grad.addColorStop(0, '#c49a68');
  grad.addColorStop(1, '#8a6844');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(px + 7, py + 54);
  ctx.quadraticCurveTo(px + 36, py + 6, px + 65, py + 54);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,190,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px + 24, py + 34);
  ctx.quadraticCurveTo(px + 36, py + 16, px + 48, py + 34);
  ctx.stroke();
  ctx.fillStyle = '#ffe9c9';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▲', px + 36, py + 24);
}

function drawEmberRiver(ctx, px, py, x, y, time) {
  const flow = (time / 900 + hash(x, y, 3)) % 1;
  ctx.fillStyle = 'rgba(255,120,40,0.35)';
  for (let i = 0; i < 3; i++) {
    const ly = py + ((i / 3 + flow) % 1) * TILE;
    ctx.beginPath();
    ctx.ellipse(px + 18 + hash(x, y, i + 50) * 36, ly, 13, 3.4, 0, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,220,150,0.8)';
  for (let i = 0; i < 4; i++) {
    const sx = px + 8 + hash(x, y, i + 60) * 56;
    const sy = py + ((hash(x, y, i + 70) + time / 2600) % 1) * TILE;
    ctx.beginPath(); ctx.arc(sx, sy, 1.7, 0, 6.29); ctx.fill();
  }
  ctx.fillStyle = 'rgba(60,20,10,0.35)';
  ctx.fillRect(px, py, 4, TILE);
  ctx.fillRect(px + TILE - 4, py, 4, TILE);
}

function drawBridge(ctx, px, py) {
  ctx.fillStyle = '#7d6f5f';
  ctx.fillRect(px, py + 8, TILE, TILE - 16);
  ctx.strokeStyle = 'rgba(40,28,20,0.55)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(px + i * TILE / 4, py + 8);
    ctx.lineTo(px + i * TILE / 4, py + TILE - 8);
    ctx.stroke();
  }
  ctx.fillStyle = '#5d5044';
  ctx.fillRect(px, py + 2, TILE, 7);
  ctx.fillRect(px, py + TILE - 9, TILE, 7);
  ctx.fillStyle = '#a89a86';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(px + 6 + i * 18, py, 8, 11);
    ctx.fillRect(px + 6 + i * 18, py + TILE - 11, 8, 11);
  }
}

function drawFort(ctx, px, py, time) {
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 58, 26, 7, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#b8a888';
  ctx.fillRect(px + 13, py + 26, 46, 30);
  ctx.fillStyle = '#cbbd9c';
  for (let i = 0; i < 4; i++) ctx.fillRect(px + 13 + i * 13, py + 18, 9, 10);
  ctx.fillStyle = '#4a3626';
  ctx.beginPath();
  ctx.moveTo(px + 29, py + 56);
  ctx.lineTo(px + 29, py + 40);
  ctx.quadraticCurveTo(px + 36, py + 33, px + 43, py + 40);
  ctx.lineTo(px + 43, py + 56);
  ctx.closePath(); ctx.fill();
  // Banner with a breathing ember flame.
  ctx.strokeStyle = '#3a2a1c';
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(px + 36, py + 26); ctx.lineTo(px + 36, py + 6); ctx.stroke();
  const wave = Math.sin(time / 240) * 2;
  ctx.fillStyle = '#b83a2e';
  ctx.beginPath();
  ctx.moveTo(px + 36, py + 6);
  ctx.quadraticCurveTo(px + 47, py + 8 + wave, px + 55, py + 11 + wave);
  ctx.quadraticCurveTo(px + 46, py + 15 + wave, px + 36, py + 17);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(px + 43, py + 11.5 + wave * 0.6, 2.6, 0, 6.29); ctx.fill();
}

function drawEmberCrack(ctx, px, py, x, y, time) {
  const glow = 0.55 + Math.sin(time / 380 + x * 1.7 + y) * 0.3;
  ctx.strokeStyle = 'rgba(255,' + Math.floor(110 + glow * 90) + ',40,' + (0.55 + glow * 0.4) + ')';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  let cx = px + 8 + hash(x, y, 80) * 10;
  let cy = py + 10;
  ctx.moveTo(cx, cy);
  for (let i = 0; i < 4; i++) {
    cx += 10 + hash(x, y, 81 + i) * 12;
    cy += 11 + hash(x, y, 85 + i) * 6;
    ctx.lineTo(cx, cy);
  }
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,210,130,' + glow + ')';
  ctx.lineWidth = 1.3;
  ctx.stroke();
}

function drawBasalt(ctx, px, py, x, y) {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(px + 36, py + 56, 25, 7, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const bx = px + 16 + i * 17 + hash(x, y, i + 90) * 5;
    const bh = 26 + hash(x, y, i + 95) * 22;
    const grad = ctx.createLinearGradient(bx, py + 56 - bh, bx + 14, py + 56);
    grad.addColorStop(0, '#8d8078');
    grad.addColorStop(1, '#574c44');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(bx, py + 56);
    ctx.lineTo(bx + 3, py + 56 - bh);
    ctx.lineTo(bx + 12, py + 50 - bh);
    ctx.lineTo(bx + 15, py + 56);
    ctx.closePath(); ctx.fill();
  }
}

function drawOverlays(ctx, state, time) {
  const pulse = 0.5 + Math.sin(time / 300) * 0.5;
  if (state.showThreat) {
    ctx.fillStyle = 'rgba(255,60,60,0.16)';
    for (const k of state.showThreat) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  if (state.moveTiles) {
    for (const k of state.moveTiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(70,160,255,' + (0.20 + pulse * 0.07) + ')';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(160,215,255,0.75)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(x * TILE + 2.5, y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (state.attackTiles) {
    for (const k of state.attackTiles) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(255,70,60,0.20)';
      ctx.fillRect(x * TILE + 2, y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,120,100,0.85)';
      ctx.lineWidth = 2;
      const px = x * TILE, py = y * TILE, c = 13;
      ctx.beginPath();
      for (const [cx, cy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1], [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
        ctx.moveTo(cx + dx * c, cy);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx, cy + dy * c);
      }
      ctx.stroke();
    }
  }
  if (state.abilityTiles) {
    for (const t of state.abilityTiles) {
      ctx.fillStyle = 'rgba(255,170,60,' + (0.25 + t.power * 0.3) + ')';
      ctx.fillRect(t.x * TILE + 2, t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = 'rgba(255,209,102,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(t.x * TILE + 2.5, t.y * TILE + 2.5, TILE - 5, TILE - 5);
    }
  }
  if (state.pathPreview && state.pathPreview.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const p of state.pathPreview) {
      ctx.beginPath();
      ctx.arc(p.x * TILE + TILE / 2, p.y * TILE + TILE / 2, 4.5, 0, 6.29);
      ctx.fill();
    }
  }
  // Telegraphed enemy intent: dashed line foe -> intended victim.
  if (state.intents && state.phase === 'player') {
    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -time / 40;
    for (const foe of state.units) {
      if (!foe.alive || foe.side !== 'foe') continue;
      const intent = state.intents.get(foe.id);
      if (!intent || !intent.target || !intent.target.alive) continue;
      const hot = state.hoverUnit === foe || state.selected === foe;
      ctx.strokeStyle = hot ? 'rgba(255,90,80,0.95)' : 'rgba(255,90,80,0.34)';
      ctx.lineWidth = hot ? 2.6 : 1.6;
      ctx.beginPath();
      ctx.moveTo(foe.drawX * TILE + TILE / 2, foe.drawY * TILE + TILE / 2);
      ctx.lineTo(intent.target.drawX * TILE + TILE / 2, intent.target.drawY * TILE + TILE / 2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (state.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(state.hover.x * TILE + 2, state.hover.y * TILE + 2, TILE - 4, TILE - 4);
  }
  if (state.cursor) {
    ctx.strokeStyle = 'rgba(255,209,102,0.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.strokeRect(state.cursor.x * TILE + 5, state.cursor.y * TILE + 5, TILE - 10, TILE - 10);
    ctx.setLineDash([]);
  }
}

// One vector sprite per class — silhouette first, detail second.
function drawUnitSprite(ctx, unit, cx, cy, time) {
  const c = unit.color, d = unit.dark;
  const bob = Math.sin(time / 420 + unit.bobSeed) * 1.6;
  const baseY = cy + 20;
  const bodyY = cy + 2 + bob;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, baseY + 6, 19, 6, 0, 0, 6.29); ctx.fill();
  const big = unit.classId === 'brute' || unit.classId === 'warlord';
  const w = big ? 21 : 16;
  // Cloak / body
  const grad = ctx.createLinearGradient(cx, bodyY - 16, cx, baseY);
  grad.addColorStop(0, c);
  grad.addColorStop(1, d);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - w, baseY + 4);
  ctx.quadraticCurveTo(cx - w - 2, bodyY - 8, cx - 8, bodyY - 15);
  ctx.lineTo(cx + 8, bodyY - 15);
  ctx.quadraticCurveTo(cx + w + 2, bodyY - 8, cx + w, baseY + 4);
  ctx.quadraticCurveTo(cx, baseY + 9, cx - w, baseY + 4);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,8,0.55)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Belt + chest emblem
  ctx.fillStyle = 'rgba(255,233,201,0.9)';
  ctx.fillRect(cx - 7, bodyY + 3, 14, 3.4);
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff6e0';
  ctx.fillText(unit.glyph, cx, bodyY - 1);
  // Head
  const headY = bodyY - 24;
  ctx.fillStyle = unit.classId === 'wolf' ? '#8a5a40' : '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, headY, big ? 10.5 : 9.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(20,10,8,0.4)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Eyes
  ctx.fillStyle = '#241612';
  ctx.beginPath(); ctx.arc(cx - 3.4, headY + 0.5, 1.5, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3.4, headY + 0.5, 1.5, 0, 6.29); ctx.fill();
  drawClassHeadgear(ctx, unit, cx, headY, c, d, time);
  drawClassWeapon(ctx, unit, cx, bodyY, c, d, time);
  if (unit.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,' + Math.min(0.75, unit.flash) + ')';
    ctx.beginPath(); ctx.arc(cx, cy + 2, 27, 0, 6.29); ctx.fill();
  }
}

function drawClassHeadgear(ctx, unit, cx, headY, c, d, time) {
  ctx.lineWidth = 2.4;
  if (unit.classId === 'knight') {
    ctx.fillStyle = '#cfd8e3';
    ctx.beginPath(); ctx.arc(cx, headY - 1, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 10.5, headY - 2, 21, 3.4);
    ctx.strokeStyle = '#57b8ff';
    ctx.beginPath();
    ctx.moveTo(cx, headY - 11);
    ctx.quadraticCurveTo(cx + 9, headY - 18, cx + 15, headY - 9);
    ctx.stroke();
  } else if (unit.classId === 'archer' || unit.classId === 'raider') {
    ctx.fillStyle = d;
    ctx.beginPath();
    ctx.moveTo(cx - 11, headY + 3);
    ctx.quadraticCurveTo(cx, headY - 17, cx + 11, headY + 3);
    ctx.quadraticCurveTo(cx, headY - 4, cx - 11, headY + 3);
    ctx.closePath(); ctx.fill();
  } else if (unit.classId === 'pyro' || unit.classId === 'hexer') {
    ctx.fillStyle = d;
    ctx.beginPath();
    ctx.moveTo(cx - 13, headY - 4);
    ctx.quadraticCurveTo(cx - 2, headY - 30, cx + 7, headY - 33);
    ctx.quadraticCurveTo(cx + 4, headY - 18, cx + 13, headY - 4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.ellipse(cx, headY - 4, 14, 3.6, 0, 0, 6.29); ctx.fill();
    if (unit.classId === 'hexer') {
      ctx.strokeStyle = '#ffd9ec';
      ctx.beginPath();
      ctx.moveTo(cx - 10, headY - 8); ctx.quadraticCurveTo(cx - 17, headY - 16, cx - 14, headY - 22);
      ctx.moveTo(cx + 10, headY - 8); ctx.quadraticCurveTo(cx + 17, headY - 16, cx + 14, headY - 22);
      ctx.stroke();
    }
  } else if (unit.classId === 'cleric') {
    ctx.strokeStyle = '#ffd166';
    ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.ellipse(cx, headY - 13, 9, 3.4, 0, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#fff3d6';
    ctx.beginPath(); ctx.arc(cx, headY - 6, 10, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  } else if (unit.classId === 'scout' || unit.classId === 'wolf') {
    ctx.fillStyle = d;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 5, headY - 7);
      ctx.lineTo(cx + s * 11, headY - 19);
      ctx.lineTo(cx + s * 12.5, headY - 5);
      ctx.closePath(); ctx.fill();
    }
    if (unit.classId === 'wolf') {
      ctx.fillStyle = '#a8744e';
      ctx.beginPath(); ctx.ellipse(cx, headY + 5, 6.5, 4.6, 0, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#241612';
      ctx.beginPath(); ctx.arc(cx, headY + 3.4, 2, 0, 6.29); ctx.fill();
    }
  } else if (unit.classId === 'slinger') {
    ctx.fillStyle = d;
    ctx.beginPath(); ctx.arc(cx, headY - 2, 10, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 13, headY - 3, 26, 3);
  } else if (unit.classId === 'brute') {
    ctx.fillStyle = '#3d2c22';
    ctx.beginPath(); ctx.arc(cx, headY - 3, 10.5, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#e8dcc8';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + s * 9, headY - 4);
      ctx.quadraticCurveTo(cx + s * 17, headY - 8, cx + s * 16, headY - 15);
      ctx.stroke();
    }
  } else if (unit.classId === 'warlord') {
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(cx - 11, headY - 6);
    ctx.lineTo(cx - 11, headY - 16); ctx.lineTo(cx - 5.5, headY - 10);
    ctx.lineTo(cx, headY - 19); ctx.lineTo(cx + 5.5, headY - 10);
    ctx.lineTo(cx + 11, headY - 16); ctx.lineTo(cx + 11, headY - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff3d5e';
    ctx.beginPath(); ctx.arc(cx, headY - 9.5, 2.6, 0, 6.29); ctx.fill();
  }
}

function drawClassWeapon(ctx, unit, cx, bodyY, c, d, time) {
  const hx = cx + 17, hy = bodyY + 2;
  ctx.lineCap = 'round';
  if (unit.classId === 'knight' || unit.classId === 'warlord') {
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 11, hy - 20); ctx.stroke();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - 3, hy - 3); ctx.lineTo(hx + 5, hy + 3); ctx.stroke();
    // Shield on the other arm
    ctx.fillStyle = d;
    ctx.beginPath();
    ctx.moveTo(cx - 24, bodyY - 8);
    ctx.lineTo(cx - 11, bodyY - 8);
    ctx.lineTo(cx - 11, bodyY + 8);
    ctx.quadraticCurveTo(cx - 17.5, bodyY + 16, cx - 24, bodyY + 8);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.stroke();
  } else if (unit.classId === 'archer') {
    ctx.strokeStyle = '#6b4a2c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(hx + 2, hy - 8, 16, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,246,224,0.85)'; ctx.lineWidth = 1.3;
    const bx = hx + 2 + Math.cos(1.25) * 16, by = hy - 8 + Math.sin(1.25) * 16;
    const tx = hx + 2 + Math.cos(-1.25) * 16, ty = hy - 8 + Math.sin(-1.25) * 16;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(bx, by); ctx.stroke();
  } else if (unit.classId === 'pyro' || unit.classId === 'hexer') {
    ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 14); ctx.lineTo(hx + 6, hy - 22); ctx.stroke();
    const glow = 0.7 + Math.sin(time / 200 + unit.bobSeed) * 0.3;
    const orb = ctx.createRadialGradient(hx + 7, hy - 26, 1, hx + 7, hy - 26, 10);
    orb.addColorStop(0, 'rgba(255,240,200,' + glow + ')');
    orb.addColorStop(0.45, c);
    orb.addColorStop(1, 'rgba(255,90,40,0)');
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(hx + 7, hy - 26, 10, 0, 6.29); ctx.fill();
  } else if (unit.classId === 'cleric') {
    ctx.strokeStyle = '#8a6a3d'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 10); ctx.lineTo(hx + 5, hy - 12); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(hx + 6, hy - 16, 6.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = 'bold 10px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('✚', hx + 6, hy - 12.5);
  } else if (unit.classId === 'scout' || unit.classId === 'raider') {
    ctx.strokeStyle = '#e8eef5'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + 10, hy - 13); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 17, hy + 2); ctx.lineTo(cx - 26, hy - 9); ctx.stroke();
  } else if (unit.classId === 'slinger') {
    ctx.strokeStyle = '#c9b896'; ctx.lineWidth = 2;
    const swing = Math.sin(time / 300 + unit.bobSeed) * 4;
    ctx.beginPath(); ctx.moveTo(hx, hy - 4); ctx.lineTo(hx + 12, hy - 16 + swing); ctx.stroke();
    ctx.fillStyle = '#8d8078';
    ctx.beginPath(); ctx.arc(hx + 13, hy - 17 + swing, 4, 0, 6.29); ctx.fill();
  } else if (unit.classId === 'brute') {
    ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(hx, hy + 8); ctx.lineTo(hx + 9, hy - 16); ctx.stroke();
    ctx.fillStyle = '#6e6259';
    ctx.fillRect(hx + 2, hy - 28, 17, 13);
    ctx.fillStyle = 'rgba(255,140,60,0.85)';
    ctx.fillRect(hx + 2, hy - 17, 17, 2.4);
  }
}

function drawUnitBadges(ctx, state, unit, cx, cy, time) {
  const top = cy - 42;
  // HP bar
  const w = 46, frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = 'rgba(10,6,8,0.72)';
  ctx.fillRect(cx - w / 2 - 1, top - 1, w + 2, 8);
  ctx.fillStyle = unit.side === 'hero' ? '#57b8ff' : '#ff5d5d';
  if (frac < 0.32) ctx.fillStyle = '#ffb03d';
  ctx.fillRect(cx - w / 2, top, w * frac, 6);
  ctx.fillStyle = '#fff6e0';
  ctx.font = 'bold 9.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, cx, top + 5.6);
  // Side pip + status icons
  ctx.beginPath();
  ctx.arc(cx - w / 2 - 8, top + 3, 5, 0, 6.29);
  ctx.fillStyle = unit.side === 'hero' ? '#2e7fc2' : '#c23b2e';
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 8px sans-serif';
  ctx.fillText(unit.side === 'hero' ? 'W' : '!', cx - w / 2 - 8, top + 6);
  let ix = cx + w / 2 + 9;
  if (unit.marked > 0) {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ix, top + 3, 5.5, 0, 6.29); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ix - 8, top + 3); ctx.lineTo(ix - 3, top + 3);
    ctx.moveTo(ix + 3, top + 3); ctx.lineTo(ix + 8, top + 3);
    ctx.moveTo(ix, top - 5); ctx.lineTo(ix, top - 1);
    ctx.moveTo(ix, top + 7); ctx.lineTo(ix, top + 11);
    ctx.stroke();
    ix += 17;
  }
  if (unit.guarded > 0) {
    ctx.fillStyle = '#9fd6ff';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText('⛨', ix, top + 7);
  }
  if (unit.side === 'foe' && state.phase === 'player' && state.intents) {
    const intent = state.intents.get(unit.id);
    if (intent && intent.target) {
      const bounce = Math.abs(Math.sin(time / 260 + unit.bobSeed)) * 3;
      ctx.fillStyle = '#ff5d5d';
      ctx.font = 'bold 16px sans-serif';
      ctx.fillText('!', cx + 24, cy - 30 - bounce);
    }
  }
}

export function drawBoard(ctx, state, time) {
  ctx.clearRect(0, 0, COLS * TILE, ROWS * TILE);
  drawTerrain(ctx, state.chapter, time);
  drawOverlays(ctx, state, time);
  const sorted = [...state.units].filter(u => u.alive).sort((a, b) => a.drawY - b.drawY);
  for (const unit of sorted) {
    const cx = unit.drawX * TILE + TILE / 2 + unit.lungeX;
    const cy = unit.drawY * TILE + TILE / 2 + unit.lungeY;
    if (state.selected === unit) {
      const pulse = 0.6 + Math.sin(time / 220) * 0.4;
      ctx.strokeStyle = 'rgba(255,209,102,' + (0.55 + pulse * 0.45) + ')';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 27, 27, 10, 0, 0, 6.29); ctx.stroke();
    }
    if (state.pendingTarget === unit) {
      ctx.strokeStyle = 'rgba(255,70,60,0.95)';
      ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(cx, cy + 27, 27, 10, 0, 0, 6.29); ctx.stroke();
    }
    ctx.save();
    if (unit.side === 'hero' && unit.acted && state.phase === 'player') {
      ctx.globalAlpha = 0.55;
      ctx.filter = 'grayscale(0.65)';
    }
    drawUnitSprite(ctx, unit, cx, cy, time);
    ctx.restore();
    drawUnitBadges(ctx, state, unit, cx, cy, time);
  }
  // Projectiles
  for (const p of state.effects.projectiles) {
    const t = p.t;
    const x = p.x1 + (p.x2 - p.x1) * t;
    const y = p.y1 + (p.y2 - p.y1) * t - Math.sin(t * Math.PI) * p.arc;
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.moveTo(x - (p.x2 - p.x1) * 0.06, y - (p.y2 - p.y1) * 0.06 + Math.cos(t * Math.PI) * p.arc * 0.06);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Particles
  for (const p of state.effects.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Floating combat text
  ctx.textAlign = 'center';
  for (const f of state.effects.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = '800 ' + f.size + 'px sans-serif';
    ctx.strokeStyle = 'rgba(20,8,8,0.85)';
    ctx.lineWidth = 4;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
  if (state.phase === 'enemy') {
    ctx.fillStyle = 'rgba(120,20,30,0.10)';
    ctx.fillRect(0, 0, COLS * TILE, ROWS * TILE);
  }
}

export { key };
