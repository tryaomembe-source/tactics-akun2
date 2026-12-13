// main.js — Emberfall Tactics game controller.
// Owns the state, the turn flow (player phase -> animated enemy phase),
// input (mouse + keyboard), ability targeting, chapter progression and
// the deterministic ?shot=1..4 staged states used for screenshots.

import {
  COLS, ROWS, TILE, CHAPTERS, key, inBoard, manhattan, glyphAt,
  movementRange, pathTo, attackTilesFrom, threatTiles,
} from './board.js';
import { makeUnit, HERO_ORDER } from './units.js';
import { forecastStrike, rollStrike, areaTiles, canStrike } from './combat.js';
import { planIntent, planAllIntents } from './enemy-ai.js';
import { drawBoard } from './render.js';
import { renderAll, renderTerrain, pushLog } from './hud.js';
import { sfx, setSound, soundOn } from './audio.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry32(Number(params.get('seed')) || (Date.now() % 2147483647));

const state = {
  chapterIndex: 0,
  chapter: CHAPTERS[0],
  units: [],
  turn: 1,
  phase: 'player',
  busy: false,
  selected: null,
  activeUnit: null,
  hover: null,
  hoverUnit: null,
  hoverTarget: null,
  pendingTarget: null,
  cursor: null,
  moveTiles: null,
  attackTiles: null,
  abilityTiles: null,
  abilityMode: false,
  pathPreview: null,
  intents: new Map(),
  showThreat: null,
  undoSnapshot: null,
  log: [],
  effects: { particles: [], floaters: [], projectiles: [] },
  stats: { turns: 0, heroesLost: 0, foesSlain: 0 },
};

const heroes = () => state.units.filter(u => u.side === 'hero');
const foes = () => state.units.filter(u => u.side === 'foe');
const unitAt = (x, y) => state.units.find(u => u.alive && u.x === x && u.y === y) || null;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

// ---------------------------------------------------------------- setup
function setupChapter(index, keepHeroHp) {
  state.chapterIndex = index;
  state.chapter = CHAPTERS[index];
  state.turn = 1;
  state.phase = 'player';
  state.busy = false;
  state.selected = null;
  state.pendingTarget = null;
  state.undoSnapshot = null;
  state.abilityMode = false;
  const oldHp = keepHeroHp
    ? Object.fromEntries(heroes().map(u => [u.classId, u.alive ? Math.max(1, u.hp) : 0]))
    : null;
  state.units = [];
  HERO_ORDER.forEach((classId, i) => {
    const [x, y] = state.chapter.heroes[i];
    const unit = makeUnit(classId, x, y);
    if (oldHp && oldHp[classId] !== undefined) {
      if (oldHp[classId] <= 0) { unit.alive = false; unit.hp = 0; }
      else unit.hp = Math.min(unit.maxHp, oldHp[classId] + 10); // camp rest
    }
    state.units.push(unit);
  });
  for (const [classId, x, y] of state.chapter.foes) {
    state.units.push(makeUnit(classId, x, y));
  }
  refreshIntents();
  clearOverlays();
  pushLog(state, state.chapter.title + ' — ' + state.chapter.objective);
  renderAll(state);
}

function refreshIntents() {
  state.intents = planAllIntents(state.chapter, state.units);
}

function clearOverlays() {
  state.moveTiles = null;
  state.attackTiles = null;
  state.abilityTiles = null;
  state.pathPreview = null;
  state.pendingTarget = null;
  state.hoverTarget = null;
}

// ------------------------------------------------------- selection model
// Blue = where the hero can walk. Red corners = foes the hero can strike
// this activation (walking first if needed) — one click plans, the
// forecast explains, a second click commits.
function selectHero(unit) {
  state.selected = unit;
  state.abilityMode = false;
  state.pendingTarget = null;
  state.abilityTiles = null;
  if (!unit || unit.acted) {
    state.moveTiles = null;
    state.attackTiles = null;
    renderAll(state);
    return;
  }
  const range = movementRange(state.chapter, unit, state.units);
  unit._range = range;
  state.moveTiles = unit.moved ? new Map([[key(unit.x, unit.y), 0]]) : range.stops;
  state.attackTiles = new Set();
  unit._attackPlan = new Map();
  for (const foe of foes()) {
    if (!foe.alive) continue;
    let bestStop = null;
    for (const k of state.moveTiles.keys()) {
      const [x, y] = k.split(',').map(Number);
      const ghost = { ...unit, x, y };
      if (!canStrike(state.chapter, ghost, foe)) continue;
      const forecast = forecastStrike(state.chapter, ghost, foe, state.units);
      const score = forecast.damage * forecast.hit - (x === unit.x && y === unit.y ? -400 : 0);
      if (!bestStop || score > bestStop.score) bestStop = { x, y, score };
    }
    if (bestStop) {
      unit._attackPlan.set(foe.id, bestStop);
      state.attackTiles.add(key(foe.x, foe.y));
    }
  }
  sfx.select();
  renderAll(state);
}

function deselect() {
  state.selected = null;
  state.abilityMode = false;
  clearOverlays();
  renderAll(state);
}

// ------------------------------------------------------------ animation
function spawnParticles(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const angle = rng() * Math.PI * 2;
    const v = (0.3 + rng() * 0.7) * (speed || 90);
    state.effects.particles.push({
      x, y, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v - 40,
      r: 2 + rng() * 3.4, color, life: 0.7 + rng() * 0.5,
    });
  }
}

function spawnFloater(unit, text, color, size) {
  state.effects.floaters.push({
    x: unit.drawX * TILE + TILE / 2,
    y: unit.drawY * TILE + 6,
    text, color: color || '#fff6e0', size: size || 19, life: 1.25,
  });
}

async function animateMove(unit, path) {
  if (!path.length) return;
  sfx.move();
  for (const step of path) {
    const fromX = unit.drawX, fromY = unit.drawY;
    const started = performance.now();
    await new Promise(resolve => {
      const tick = now => {
        const t = Math.min(1, (now - started) / 150);
        unit.drawX = fromX + (step.x - fromX) * t;
        unit.drawY = fromY + (step.y - fromY) * t;
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    unit.x = step.x;
    unit.y = step.y;
  }
  unit.drawX = unit.x;
  unit.drawY = unit.y;
}

async function animateProjectile(attacker, defender, kind) {
  const colors = { arrow: '#ffe9c9', fire: '#ff8a3d', hex: '#ff7ab6', stone: '#cfc4b2', light: '#ffd166' };
  const projectile = {
    x1: attacker.drawX * TILE + TILE / 2, y1: attacker.drawY * TILE + TILE / 2 - 8,
    x2: defender.drawX * TILE + TILE / 2, y2: defender.drawY * TILE + TILE / 2 - 8,
    t: 0, arc: kind === 'arrow' || kind === 'stone' ? 46 : 14,
    r: kind === 'fire' ? 8 : 4.5, color: colors[kind] || '#fff',
  };
  state.effects.projectiles.push(projectile);
  const started = performance.now();
  await new Promise(resolve => {
    const tick = now => {
      projectile.t = Math.min(1, (now - started) / 300);
      if (projectile.t < 1) requestAnimationFrame(tick);
      else resolve();
    };
    requestAnimationFrame(tick);
  });
  state.effects.projectiles = state.effects.projectiles.filter(p => p !== projectile);
}

async function animateLunge(attacker, defender) {
  const dx = Math.sign(defender.x - attacker.x) * 15;
  const dy = Math.sign(defender.y - attacker.y) * 15;
  for (const [lx, ly, ms] of [[dx, dy, 110], [0, 0, 140]]) {
    const fromX = attacker.lungeX, fromY = attacker.lungeY;
    const started = performance.now();
    await new Promise(resolve => {
      const tick = now => {
        const t = Math.min(1, (now - started) / ms);
        attacker.lungeX = fromX + (lx - fromX) * t;
        attacker.lungeY = fromY + (ly - fromY) * t;
        if (t < 1) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
  }
}

function projectileKind(attacker) {
  if (attacker.classId === 'archer') return 'arrow';
  if (attacker.classId === 'pyro') return 'fire';
  if (attacker.classId === 'hexer') return 'hex';
  if (attacker.classId === 'slinger') return 'stone';
  if (attacker.classId === 'cleric') return 'light';
  return null;
}

// --------------------------------------------------------------- combat
async function performStrike(attacker, defender, allowCounter) {
  const forecast = forecastStrike(state.chapter, attacker, defender, state.units);
  const kind = projectileKind(attacker);
  if (kind) {
    if (kind === 'arrow') sfx.arrow(); else if (kind === 'fire' || kind === 'hex') sfx.fire(); else sfx.sword();
    await animateProjectile(attacker, defender, kind);
  } else {
    sfx.sword();
    await animateLunge(attacker, defender);
  }
  const result = rollStrike(rng, forecast);
  if (!result.hit) {
    sfx.miss();
    spawnFloater(defender, result.text, '#cfe8ff', 16);
    pushLog(state, attacker.name + ' missed ' + defender.name + ' — ' + forecast.missReason + '.');
  } else {
    defender.hp = Math.max(0, defender.hp - result.damage);
    defender.flash = 0.8;
    spawnFloater(defender, result.text, result.crit ? '#ffd166' : '#ffffff', result.crit ? 25 : 20);
    spawnParticles(
      defender.drawX * TILE + TILE / 2, defender.drawY * TILE + TILE / 2,
      result.crit ? '#ffd166' : '#ff8a6b', result.crit ? 22 : 12, 110);
    sfx.hurt();
    pushLog(state, attacker.name + ' hit ' + defender.name + ' for ' + result.damage +
      (result.crit ? ' (critical!)' : '') + '.');
    if (defender.hp <= 0 && defender.alive) {
      defender.alive = false;
      sfx.death();
      spawnParticles(defender.drawX * TILE + TILE / 2, defender.drawY * TILE + TILE / 2,
        defender.color, 30, 140);
      spawnFloater(defender, 'Fallen', '#ffb0b0', 18);
      pushLog(state, defender.name + ' has fallen.');
      if (defender.side === 'foe') state.stats.foesSlain++;
      else state.stats.heroesLost++;
    }
  }
  renderAll(state);
  await wait(280);
  if (allowCounter && defender.alive && canStrike(state.chapter, defender, attacker)) {
    pushLog(state, defender.name + ' counterattacks!');
    await performStrike(defender, attacker, false);
  }
}

function endActivation(unit) {
  unit.acted = true;
  state.undoSnapshot = null;
  if (glyphAt(state.chapter, unit.x, unit.y) === '*') {
    unit.hp = Math.max(0, unit.hp - 4);
    spawnFloater(unit, 'Burn −4', '#ff8a3d', 16);
    pushLog(state, unit.name + ' is burned by the ember crack (−4 HP).');
    if (unit.hp <= 0) { unit.alive = false; pushLog(state, unit.name + ' has fallen.'); }
  }
  refreshIntents();
  deselect();
  if (checkBattleEnd()) return;
  const next = heroes().find(u => u.alive && !u.acted);
  if (next && state.phase === 'player') selectHero(next);
}

// ------------------------------------------------------------- abilities
function abilityTargets(unit) {
  const targets = new Set();
  const name = unit.ability.name;
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const d = manhattan(unit.x, unit.y, x, y);
      if (name === 'Fireball' && d >= 2 && d <= 3) targets.add(key(x, y));
      if (name === 'Volley' && d >= 2 && d <= 4) targets.add(key(x, y));
      if (name === 'Mend' && d <= 3 && unitAt(x, y) && unitAt(x, y).side === 'hero') targets.add(key(x, y));
      if (name === 'Mark' && d <= 4 && unitAt(x, y) && unitAt(x, y).side === 'foe') targets.add(key(x, y));
    }
  }
  return targets;
}

async function useAbility(unit, tx, ty) {
  const name = unit.ability.name;
  unit.cooldown = unit.ability.cooldown;
  state.abilityMode = false;
  state.abilityTiles = null;
  if (name === 'Shieldwall') {
    unit.guarded = 2;
    for (const ally of heroes()) {
      if (ally.alive && manhattan(unit.x, unit.y, ally.x, ally.y) === 1) ally.guarded = 2;
    }
    spawnFloater(unit, 'Shieldwall!', '#9fd6ff', 19);
    spawnParticles(unit.drawX * TILE + 36, unit.drawY * TILE + 36, '#9fd6ff', 18, 80);
    sfx.heal();
    pushLog(state, 'Branna raises the Shieldwall — nearby Wardens take 4 less damage.');
  } else if (name === 'Mend') {
    const ally = unitAt(tx, ty);
    const healed = Math.min(14, ally.maxHp - ally.hp);
    ally.hp += healed;
    spawnFloater(ally, '+' + healed + ' HP', '#7ed957', 20);
    spawnParticles(ally.drawX * TILE + 36, ally.drawY * TILE + 30, '#ffd166', 20, 70);
    sfx.heal();
    pushLog(state, 'Sister Ansel mends ' + ally.name + ' for ' + healed + ' HP.');
  } else if (name === 'Mark') {
    const foe = unitAt(tx, ty);
    foe.marked = 2;
    spawnFloater(foe, 'MARKED', '#ffd166', 18);
    sfx.select();
    pushLog(state, 'Wren marks ' + foe.name + ' — Wardens gain +25 hit and +4 damage against it.');
  } else if (name === 'Fireball' || name === 'Volley') {
    const kind = name === 'Fireball' ? 'fireball' : 'volley';
    const fake = { drawX: tx, drawY: ty };
    if (name === 'Fireball') sfx.fire(); else sfx.arrow();
    await animateProjectile(unit, fake, name === 'Fireball' ? 'fire' : 'arrow');
    for (const tile of areaTiles(kind, tx, ty)) {
      if (!inBoard(tile.x, tile.y)) continue;
      spawnParticles(tile.x * TILE + 36, tile.y * TILE + 36,
        name === 'Fireball' ? '#ff8a3d' : '#ffe9c9', 14, 120);
      const victim = unitAt(tile.x, tile.y);
      if (victim && victim.side === 'foe') {
        const forecast = forecastStrike(state.chapter, unit, victim, state.units);
        const dmg = Math.max(1, Math.round(forecast.damage * tile.power));
        if (rng() * 100 < forecast.hit + 10) {
          victim.hp = Math.max(0, victim.hp - dmg);
          victim.flash = 0.8;
          spawnFloater(victim, '−' + dmg, '#ffb37a', 19);
          pushLog(state, name + ' hits ' + victim.name + ' for ' + dmg + '.');
          if (victim.hp <= 0) {
            victim.alive = false;
            state.stats.foesSlain++;
            pushLog(state, victim.name + ' has fallen.');
          }
        } else {
          spawnFloater(victim, 'Missed!', '#cfe8ff', 15);
        }
      }
    }
  }
  renderAll(state);
  await wait(320);
  endActivation(unit);
}

// ------------------------------------------------------------ turn flow
function phaseStartEffects(side) {
  for (const unit of state.units) {
    if (!unit.alive || unit.side !== side) continue;
    if (glyphAt(state.chapter, unit.x, unit.y) === 'K' && unit.hp < unit.maxHp) {
      const healed = Math.min(5, unit.maxHp - unit.hp);
      unit.hp += healed;
      spawnFloater(unit, 'Fort +' + healed, '#7ed957', 15);
    }
  }
}

async function runEnemyPhase() {
  state.phase = 'enemy';
  state.busy = true;
  deselect();
  sfx.turn();
  pushLog(state, 'Enemy phase — the raiders move with intent.');
  phaseStartEffects('foe');
  renderAll(state);
  await wait(650);
  for (const foe of foes()) {
    if (!foe.alive) continue;
    if (!heroes().some(u => u.alive)) break;
    state.activeUnit = foe;
    const intent = planIntent(state.chapter, foe, state.units);
    const path = pathTo(intent.range, foe, intent.x, intent.y);
    await animateMove(foe, path);
    // Strike the best hero in reach from the destination.
    let target = null, bestScore = -Infinity;
    for (const hero of heroes()) {
      if (!hero.alive || !canStrike(state.chapter, foe, hero)) continue;
      const f = forecastStrike(state.chapter, foe, hero, state.units);
      const score = f.damage * f.hit + (f.lethal ? 5000 : 0);
      if (score > bestScore) { bestScore = score; target = hero; }
    }
    if (target) await performStrike(foe, target, true);
    if (foe.alive && glyphAt(state.chapter, foe.x, foe.y) === '*') {
      foe.hp = Math.max(0, foe.hp - 4);
      spawnFloater(foe, 'Burn −4', '#ff8a3d', 15);
      if (foe.hp <= 0) { foe.alive = false; state.stats.foesSlain++; }
    }
    refreshIntents();
    renderAll(state);
    if (checkBattleEnd()) { state.busy = false; return; }
    await wait(240);
  }
  state.activeUnit = null;
  state.turn++;
  state.stats.turns++;
  state.phase = 'player';
  state.busy = false;
  for (const hero of heroes()) {
    hero.acted = false;
    hero.moved = false;
    if (hero.cooldown > 0) hero.cooldown--;
    if (hero.guarded > 0) hero.guarded--;
  }
  for (const foe of foes()) if (foe.marked > 0) foe.marked--;
  phaseStartEffects('hero');
  refreshIntents();
  sfx.turn();
  pushLog(state, 'Player phase, turn ' + state.turn + '.');
  const first = heroes().find(u => u.alive);
  if (first) selectHero(first);
  renderAll(state);
}

function checkBattleEnd() {
  const heroesAlive = heroes().some(u => u.alive);
  const foesAlive = foes().some(u => u.alive);
  if (heroesAlive && foesAlive) return false;
  state.phase = 'over';
  const overlay = document.getElementById('overlay');
  const title = document.getElementById('overlay-title');
  const body = document.getElementById('overlay-body');
  const stats = document.getElementById('overlay-stats');
  const button = document.getElementById('overlay-button');
  const totalTurns = state.stats.turns + state.turn;
  if (!heroesAlive) {
    title.textContent = 'Defeat';
    body.textContent = 'The Wardens fall and the ember river takes the vale. Study the enemy intent lines, hold the bridge, and try again.';
    button.textContent = 'Retry chapter';
    button.onclick = () => { overlay.hidden = true; setupChapter(state.chapterIndex, false); };
    sfx.defeat();
  } else if (state.chapterIndex === 0) {
    title.textContent = 'Chapter Won!';
    body.textContent = 'The ford is held, but smoke rises from the Warlord\'s Kiln beyond the ridge. The Wardens rest, mend, and march on.';
    button.textContent = 'Chapter 2 — The Warlord\'s Kiln';
    button.onclick = () => { overlay.hidden = true; setupChapter(1, true); };
    sfx.victory();
  } else {
    const rating = state.stats.heroesLost === 0 && totalTurns <= 16 ? 'S'
      : state.stats.heroesLost <= 1 ? 'A' : 'B';
    title.textContent = 'Victory! Rank ' + rating;
    body.textContent = 'Warlord Kharz is broken and the Ashen Vale breathes again. Ember ash settles like first snow over a free ford.';
    button.textContent = 'Play again';
    button.onclick = () => {
      overlay.hidden = true;
      state.stats = { turns: 0, heroesLost: 0, foesSlain: 0 };
      setupChapter(0, false);
    };
    sfx.victory();
  }
  stats.innerHTML =
    '<div><b>' + totalTurns + '</b>turns</div>' +
    '<div><b>' + state.stats.foesSlain + '</b>raiders felled</div>' +
    '<div><b>' + heroes().filter(u => u.alive).length + '/5</b>Wardens standing</div>';
  overlay.hidden = false;
  renderAll(state);
  return true;
}

// ---------------------------------------------------------------- input
function tileFromEvent(event) {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor((event.clientX - rect.left) / rect.width * COLS);
  const y = Math.floor((event.clientY - rect.top) / rect.height * ROWS);
  return inBoard(x, y) ? { x, y } : null;
}

async function handleTileClick(x, y) {
  if (state.busy || state.phase !== 'player') return;
  const clicked = unitAt(x, y);
  const sel = state.selected;

  if (state.abilityMode && sel) {
    if (abilityTargets(sel).has(key(x, y))) {
      state.busy = true;
      await useAbility(sel, x, y);
      state.busy = false;
      renderAll(state);
    } else {
      state.abilityMode = false;
      state.abilityTiles = null;
      selectHero(sel);
    }
    return;
  }

  if (sel && !sel.acted && clicked && clicked.side === 'foe' && sel._attackPlan?.has(clicked.id)) {
    if (state.pendingTarget === clicked) {
      state.busy = true;
      state.pendingTarget = null;
      await performStrike(sel, clicked, true);
      state.busy = false;
      endActivation(sel);
      renderAll(state);
      return;
    }
    // First click: walk into striking position if needed, then forecast.
    const stop = sel._attackPlan.get(clicked.id);
    if (stop.x !== sel.x || stop.y !== sel.y) {
      state.undoSnapshot = { unit: sel, x: sel.x, y: sel.y };
      state.busy = true;
      await animateMove(sel, pathTo(sel._range, sel, stop.x, stop.y));
      sel.moved = true;
      state.busy = false;
    }
    state.pendingTarget = clicked;
    state.hoverTarget = clicked;
    selectHeroKeepPending(sel, clicked);
    return;
  }

  if (clicked && clicked.side === 'hero') {
    if (!clicked.acted) selectHero(clicked);
    else { state.selected = clicked; clearOverlays(); renderAll(state); }
    return;
  }

  if (sel && !sel.acted && !sel.moved && state.moveTiles?.has(key(x, y)) && !clicked) {
    state.undoSnapshot = { unit: sel, x: sel.x, y: sel.y };
    state.busy = true;
    await animateMove(sel, pathTo(sel._range, sel, x, y));
    sel.moved = true;
    state.busy = false;
    refreshIntents();
    selectHero(sel);
    return;
  }

  if (clicked && clicked.side === 'foe') {
    state.selected = clicked;
    clearOverlays();
    renderAll(state);
    return;
  }
  deselect();
}

function selectHeroKeepPending(unit, target) {
  selectHero(unit);
  state.pendingTarget = target;
  state.hoverTarget = target;
  renderAll(state);
}

canvas.addEventListener('click', event => {
  const tile = tileFromEvent(event);
  if (tile) handleTileClick(tile.x, tile.y);
});

canvas.addEventListener('mousemove', event => {
  const tile = tileFromEvent(event);
  state.hover = tile;
  state.hoverUnit = tile ? unitAt(tile.x, tile.y) : null;
  if (tile) renderTerrain(state, tile.x, tile.y);
  const sel = state.selected;
  state.hoverTarget = null;
  state.pathPreview = null;
  if (tile && sel && sel.side === 'hero' && !sel.acted) {
    if (state.abilityMode) {
      const name = sel.ability.name;
      if (name === 'Fireball' || name === 'Volley') {
        state.abilityTiles = areaTiles(name === 'Fireball' ? 'fireball' : 'volley', tile.x, tile.y)
          .filter(t => inBoard(t.x, t.y));
      }
    } else if (state.hoverUnit && state.hoverUnit.side === 'foe' && sel._attackPlan?.has(state.hoverUnit.id)) {
      state.hoverTarget = state.hoverUnit;
    } else if (!sel.moved && state.moveTiles?.has(key(tile.x, tile.y))) {
      state.pathPreview = pathTo(sel._range, sel, tile.x, tile.y);
    }
  }
  renderAll(state);
});

canvas.addEventListener('mouseleave', () => {
  state.hover = null;
  state.hoverUnit = null;
  state.hoverTarget = null;
  state.pathPreview = null;
  renderAll(state);
});

document.getElementById('end-turn').addEventListener('click', () => {
  if (state.phase === 'player' && !state.busy) runEnemyPhase();
});
const endTurnBtn = document.getElementById('end-turn');
endTurnBtn.addEventListener('mouseenter', () => {
  state.showThreat = threatTiles(state.chapter, foes(), state.units);
});
endTurnBtn.addEventListener('mouseleave', () => { state.showThreat = null; });

document.getElementById('wait-button').addEventListener('click', () => {
  const sel = state.selected;
  if (sel && sel.side === 'hero' && !sel.acted && !state.busy) {
    pushLog(state, sel.name + ' holds position.');
    endActivation(sel);
  }
});

document.getElementById('undo-button').addEventListener('click', () => {
  const snap = state.undoSnapshot;
  if (!snap || state.busy) return;
  snap.unit.x = snap.x;
  snap.unit.y = snap.y;
  snap.unit.drawX = snap.x;
  snap.unit.drawY = snap.y;
  snap.unit.moved = false;
  state.undoSnapshot = null;
  refreshIntents();
  selectHero(snap.unit);
});

document.getElementById('ability-button').addEventListener('click', async () => {
  const sel = state.selected;
  if (!sel || !sel.ability || sel.cooldown > 0 || sel.acted || state.busy) return;
  if (sel.ability.name === 'Shieldwall') {
    state.busy = true;
    await useAbility(sel, sel.x, sel.y);
    state.busy = false;
    renderAll(state);
    return;
  }
  state.abilityMode = true;
  state.pendingTarget = null;
  state.moveTiles = null;
  state.attackTiles = null;
  state.abilityTiles = [...abilityTargets(sel)].map(k => {
    const [x, y] = k.split(',').map(Number);
    return { x, y, power: 1 };
  });
  pushLog(state, sel.name + ' prepares ' + sel.ability.name + ' — choose a target.');
  renderAll(state);
});

document.getElementById('restart-button').addEventListener('click', () => {
  if (!state.busy) {
    document.getElementById('overlay').hidden = true;
    setupChapter(state.chapterIndex, false);
  }
});

document.getElementById('sound-button').addEventListener('click', event => {
  setSound(!soundOn());
  event.target.textContent = 'Sound: ' + (soundOn() ? 'on' : 'off');
});

document.getElementById('tutorial-button').addEventListener('click', () => {
  document.getElementById('tutorial').hidden = true;
});

window.addEventListener('keydown', event => {
  if (state.busy) return;
  const k = event.key.toLowerCase();
  if (k === 'e' && state.phase === 'player') { runEnemyPhase(); return; }
  if (k === 'escape') { deselect(); return; }
  if (k === 'tab') {
    event.preventDefault();
    const ready = heroes().filter(u => u.alive && !u.acted);
    if (!ready.length) return;
    const idx = ready.indexOf(state.selected);
    selectHero(ready[(idx + 1) % ready.length]);
    return;
  }
  if (k === ' ' && state.selected?.side === 'hero' && !state.selected.acted) {
    event.preventDefault();
    endActivation(state.selected);
    return;
  }
  const arrows = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] };
  if (arrows[k]) {
    event.preventDefault();
    if (!state.cursor) state.cursor = state.selected
      ? { x: state.selected.x, y: state.selected.y } : { x: 0, y: 0 };
    state.cursor.x = Math.max(0, Math.min(COLS - 1, state.cursor.x + arrows[k][0]));
    state.cursor.y = Math.max(0, Math.min(ROWS - 1, state.cursor.y + arrows[k][1]));
    state.hover = state.cursor;
    state.hoverUnit = unitAt(state.cursor.x, state.cursor.y);
    renderTerrain(state, state.cursor.x, state.cursor.y);
    renderAll(state);
    return;
  }
  if (k === 'enter' && state.cursor) handleTileClick(state.cursor.x, state.cursor.y);
});

// ------------------------------------------------------- screenshot stage
// Deterministic mid-battle tableaux so the four screenshots show a complete
// tactics game at a glance: ranges, forecast, area ability, victory.
function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.drawX = x; unit.drawY = y;
  if (hp !== undefined) unit.hp = hp;
}
const byClass = classId => state.units.find(u => u.classId === classId);
const foesOf = classId => state.units.filter(u => u.classId === classId);

function stageShot(n) {
  document.getElementById('tutorial').hidden = true;
  if (n === 4) {
    setupChapter(1, false);
    place(byClass('knight'), 9, 4, 26);
    place(byClass('archer'), 8, 3, 19);
    place(byClass('pyro'), 8, 5, 22);
    place(byClass('cleric'), 7, 4, 24);
    place(byClass('scout'), 10, 3, 17);
    for (const foe of foes()) { foe.alive = false; foe.hp = 0; }
    state.turn = 7;
    state.stats = { turns: 7, heroesLost: 0, foesSlain: 15 };
    state.log = [];
    pushLog(state, 'Warlord Kharz has fallen — the Ashen Vale is free!');
    checkBattleEnd();
    return;
  }
  setupChapter(0, false);
  place(byClass('knight'), 5, 3, 29);
  place(byClass('archer'), 4, 5, 24);
  place(byClass('pyro'), 3, 4, 19);
  place(byClass('cleric'), 4, 2, 26);
  place(byClass('scout'), 5, 4, 21);
  place(foesOf('raider')[0], 7, 3, 17);
  place(foesOf('raider')[1], 8, 5, 24);
  place(foesOf('brute')[0], 8, 4, 31);
  place(foesOf('hexer')[0], 10, 2, 20);
  place(foesOf('slinger')[0], 9, 1, 21);
  place(foesOf('wolf')[0], 8, 6, 14);
  place(foesOf('wolf')[1], 9, 7, 20);
  foesOf('brute')[0].marked = 2;
  byClass('knight').guarded = 1;
  state.turn = 3;
  state.log = [];
  pushLog(state, 'Wren marked the Cinder Brute — Tovin, loose!');
  pushLog(state, 'Branna holds the bridge under Shieldwall.');
  pushLog(state, 'Player phase, turn 3.');
  refreshIntents();
  if (n === 1) {
    selectHero(byClass('knight'));
    state.hover = { x: 7, y: 3 };
    state.hoverUnit = foesOf('raider')[0];
    state.hoverTarget = foesOf('raider')[0];
  } else if (n === 2) {
    const archer = byClass('archer');
    place(archer, 5, 4, 24);
    place(byClass('scout'), 5, 6, 21);
    selectHero(archer);
    state.pendingTarget = foesOf('brute')[0];
    state.hoverTarget = foesOf('brute')[0];
    state.hover = { x: 8, y: 4 };
    state.hoverUnit = foesOf('brute')[0];
  } else if (n === 3) {
    const pyro = byClass('pyro');
    place(pyro, 5, 4, 19);
    place(byClass('scout'), 5, 6, 21);
    selectHero(pyro);
    state.abilityMode = true;
    state.moveTiles = null;
    state.attackTiles = null;
    state.abilityTiles = areaTiles('fireball', 8, 4).filter(t => inBoard(t.x, t.y));
    state.hover = { x: 8, y: 4 };
    state.hoverUnit = foesOf('brute')[0];
    spawnFloater(foesOf('brute')[0], 'MARKED', '#ffd166', 18);
    state.effects.floaters[state.effects.floaters.length - 1].life = 3;
  }
  renderAll(state);
}

// ------------------------------------------------------------------ loop
let lastFrame = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  const fx = state.effects;
  for (const p of fx.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    p.life -= dt;
  }
  fx.particles = fx.particles.filter(p => p.life > 0);
  for (const f of fx.floaters) {
    f.y -= 34 * dt;
    f.life -= dt * 0.8;
  }
  fx.floaters = fx.floaters.filter(f => f.life > 0);
  for (const unit of state.units) {
    if (unit.flash > 0) unit.flash = Math.max(0, unit.flash - dt * 2.4);
  }
  drawBoard(ctx, state, now);
  requestAnimationFrame(frame);
}

setupChapter(0, false);
const shot = Number(params.get('shot'));
if (shot >= 1 && shot <= 4) stageShot(shot);
else document.getElementById('tutorial').hidden = false;
requestAnimationFrame(frame);
