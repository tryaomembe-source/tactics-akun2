// main.js — SKYPOST application shell and battle conductor.
// Owns screen flow (title → route map → battle → victory draft), player
// action modes (move / attack / skill targeting with live forecast),
// enemy AI turn sequencing with readable pauses, save integration,
// sound triggers, and the deterministic ?shot= staging used to capture
// the entry screenshots from the real game.

import {
  newBattle, active, endTurn, startTurn, moveTiles, inRange, dist,
  resolveAttack, resolveAoE, resolveSupport, applyStatus, computeIntents,
  checkEnd, heroes, foes, W, H,
} from './engine.js';
import { SKILLS } from './skills.js';
import { MISSIONS } from './missions.js';
import { draftFor } from './relics.js';
import { planTurn } from './ai.js';
import { render } from './render.js';
import { attachInput } from './input.js';
import { loadSave, storeSave, wipeSave } from './save.js';
import { initAudio, sfx, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const app = {
  screen: 'title',
  save: loadSave(),
  battle: null,
  ui: {
    buttons: [], hoverBtn: null, cursor: null, mode: 'idle', skillId: null,
    moveSet: null, rangeSet: null, targetIds: null, forecast: null,
    selectedId: null, busy: false, help: false, banner: null, toast: null,
    draft: null, draftPicked: null, stars: 1,
  },
};
window.__skypost = app;

const toast = (text) => { app.ui.toast = { text, t: 0 }; };
const banner = (text, sub = '') => { app.ui.banner = { text, sub, t: 0 }; };

// ---- battle setup -----------------------------------------------------------
function startBattle(routeIndex) {
  app.battle = newBattle(routeIndex, {
    difficulty: app.save.difficulty,
    relics: app.save.relics,
    levels: app.save.levels,
    seed: (Date.now() % 100000000) + routeIndex * 7919,
  });
  app.screen = 'battle';
  app.ui.mode = 'idle'; app.ui.skillId = null; app.ui.busy = false;
  app.ui.draft = null; app.ui.draftPicked = null;
  const first = active(app.battle);
  startTurn(app.battle, first);
  app.ui.cursor = { x: first.x, y: first.y };
  app.ui.selectedId = first.id;
  banner(app.battle.mission.name, app.battle.mission.intro);
  refreshTargeting();
  if (first.side === 'enemy') scheduleAi();
}

function refreshTargeting() {
  const state = app.battle;
  const ui = app.ui;
  ui.moveSet = null; ui.rangeSet = null; ui.targetIds = null; ui.forecast = null;
  if (!state || state.over) return;
  const act = active(state);
  if (!act || act.side !== 'hero' || ui.busy) return;
  if (ui.mode === 'move' && !act.moved) {
    ui.moveSet = new Set(moveTiles(state, act).map((t) => `${t.x},${t.y}`));
  } else if (ui.mode === 'attack' && !act.acted) {
    ui.rangeSet = tilesInRange(act, act.range);
    ui.targetIds = foes(state).filter((e) => inRange(act.range, dist(act, e))).map((e) => e.id);
  } else if (ui.mode === 'skill' && !act.acted && ui.skillId) {
    const sk = SKILLS[ui.skillId];
    ui.rangeSet = tilesInRange(act, sk.range);
    const pool = (sk.kind === 'heal' || sk.kind === 'buff') ? heroes(state) : foes(state);
    ui.targetIds = pool.filter((u) => inRange(sk.range, dist(act, u))).map((u) => u.id);
  }
  updateForecast();
}

function tilesInRange(unit, range) {
  const set = new Set();
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) {
    const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
    if (inRange(range, d)) set.add(`${x},${y}`);
  }
  return set;
}

function updateForecast() {
  const state = app.battle;
  const ui = app.ui;
  ui.forecast = null;
  if (!state || !ui.cursor || ui.busy) return;
  const act = active(state);
  if (!act || act.side !== 'hero' || act.acted) return;
  const target = state.units.find((u) => u.alive && u.x === ui.cursor.x && u.y === ui.cursor.y);
  if (!target || target.side === 'hero') return;
  if (ui.mode === 'attack' && inRange(act.range, dist(act, target))) {
    ui.forecast = { attacker: act, defender: target, skillId: null };
  } else if (ui.mode === 'skill' && ui.skillId) {
    const sk = SKILLS[ui.skillId];
    if ((sk.kind === 'dmg' || sk.kind === 'drain' || sk.kind === 'push' || sk.kind === 'aoe') &&
        inRange(sk.range, dist(act, target))) {
      ui.forecast = { attacker: act, defender: target, skillId: ui.skillId };
    }
  }
}

function setMode(mode, skillId = null) {
  const state = app.battle;
  const act = state && active(state);
  if (!act || act.side !== 'hero' || app.ui.busy || state.over) return;
  if (mode === 'move' && act.moved) { toast('Already moved this turn.'); return; }
  if ((mode === 'attack' || mode === 'skill') && act.acted) { toast('Already acted this turn.'); return; }
  if (mode === 'skill') {
    if ((act.cds[skillId] || 0) > 0) { toast(`${SKILLS[skillId].name} is on cooldown.`); return; }
    const sk = SKILLS[skillId];
    if (sk.allAllies) { // squad-wide skills fire immediately
      resolveSupport(state, act, act, skillId);
      act.cds[skillId] = sk.cd + 1;
      act.acted = true;
      sfx.heal();
      afterPlayerAction();
      return;
    }
  }
  app.ui.mode = mode;
  app.ui.skillId = skillId;
  sfx.select();
  refreshTargeting();
}

// ---- player actions -----------------------------------------------------------
function clickTile(x, y) {
  const state = app.battle;
  if (app.screen !== 'battle' || !state || state.over || app.ui.busy) return;
  app.ui.cursor = { x, y };
  const act = active(state);
  const clicked = state.units.find((u) => u.alive && u.x === x && u.y === y);
  if (clicked) app.ui.selectedId = clicked.id;
  if (!act || act.side !== 'hero') { refreshTargeting(); return; }
  const ui = app.ui;

  if (ui.mode === 'move' && !act.moved) {
    const tiles = moveTiles(state, act);
    if (tiles.some((t) => t.x === x && t.y === y)) {
      act.x = x; act.y = y; act.moved = true;
      sfx.move();
      ui.mode = act.acted ? 'idle' : 'attack';
      computeIntents(state);
      afterPlayerAction(false);
      return;
    }
  }
  if (ui.mode === 'attack' && !act.acted && clicked && clicked.side === 'enemy' &&
      inRange(act.range, dist(act, clicked))) {
    resolveAttack(state, act, clicked, null);
    act.acted = true;
    sfx.hit();
    ui.mode = act.moved ? 'idle' : 'move';
    afterPlayerAction(false);
    return;
  }
  if (ui.mode === 'skill' && !act.acted && ui.skillId) {
    const sk = SKILLS[ui.skillId];
    if (sk.kind === 'aoe' && inRange(sk.range, Math.abs(x - act.x) + Math.abs(y - act.y))) {
      resolveAoE(state, act, x, y, ui.skillId);
      act.cds[ui.skillId] = sk.cd + 1;
      act.acted = true;
      sfx.zap();
      ui.mode = act.moved ? 'idle' : 'move';
      afterPlayerAction(false);
      return;
    }
    if (clicked && inRange(sk.range, dist(act, clicked))) {
      const wantsAlly = sk.kind === 'heal' || sk.kind === 'buff';
      if (wantsAlly && clicked.side === 'hero') {
        resolveSupport(state, act, clicked, ui.skillId);
        sfx.heal();
      } else if (!wantsAlly && clicked.side === 'enemy') {
        if (sk.kind === 'debuff') {
          applyStatus(state, clicked, sk.status);
          state.log.push(`${act.name} uses ${sk.name} on ${clicked.name}.`);
        } else {
          resolveAttack(state, act, clicked, ui.skillId);
          sfx.hit();
        }
      } else { refreshTargeting(); return; }
      act.cds[ui.skillId] = sk.cd + 1;
      act.acted = true;
      ui.mode = act.moved ? 'idle' : 'move';
      afterPlayerAction(false);
      return;
    }
  }
  refreshTargeting();
}

function afterPlayerAction(autoEnd = true) {
  const state = app.battle;
  computeIntents(state);
  checkEnd(state);
  refreshTargeting();
  if (state.over) { finishBattle(); return; }
  const act = active(state);
  if (autoEnd || (act && act.side === 'hero' && act.moved && act.acted)) {
    advanceTurn();
  }
}

function advanceTurn() {
  const state = app.battle;
  app.ui.mode = 'idle'; app.ui.skillId = null;
  const next = endTurn(state);
  if (!next || state.over) { if (state.over) finishBattle(); return; }
  app.ui.cursor = { x: next.x, y: next.y };
  app.ui.selectedId = next.id;
  if (next.side === 'hero') {
    sfx.turn();
    banner(`${next.name} to act`, 'Move + act, in any order');
    refreshTargeting();
  } else {
    refreshTargeting();
    scheduleAi();
  }
}

// ---- enemy AI turns -------------------------------------------------------------
function scheduleAi() {
  if (shot) return;
  app.ui.busy = true;
  refreshTargeting();
  setTimeout(runAiTurn, 620);
}

function runAiTurn() {
  const state = app.battle;
  if (!state || state.over || app.screen !== 'battle') { app.ui.busy = false; return; }
  const unit = active(state);
  if (!unit || unit.side !== 'enemy') { app.ui.busy = false; refreshTargeting(); return; }
  const plan = planTurn(state, unit);
  if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
    unit.x = plan.moveTo.x; unit.y = plan.moveTo.y;
    unit.moved = true;
    sfx.move();
  }
  computeIntents(state);
  setTimeout(() => {
    if (app.screen !== 'battle') { app.ui.busy = false; return; }
    if (plan.action && unit.alive && !state.over) {
      const a = plan.action;
      const target = a.targetId ? state.units.find((u) => u.id === a.targetId && u.alive) : null;
      if (a.type === 'aoe') { resolveAoE(state, unit, a.x, a.y, a.skillId); sfx.zap(); }
      else if (a.type === 'debuff' && target) applyStatus(state, target, SKILLS[a.skillId].status);
      else if (a.type === 'attack' && target) { resolveAttack(state, unit, target, a.skillId); sfx.hit(); }
      if (a.skillId) unit.cds[a.skillId] = SKILLS[a.skillId].cd + 1;
      unit.acted = true;
    } else {
      state.log.push(`${unit.name} waits, watching the mail.`);
    }
    computeIntents(state);
    checkEnd(state);
    setTimeout(() => {
      app.ui.busy = false;
      if (state.over) { finishBattle(); return; }
      advanceTurn();
    }, 620);
  }, 560);
}

// ---- battle end -------------------------------------------------------------------
function finishBattle() {
  const state = app.battle;
  app.ui.busy = false;
  app.ui.mode = 'idle';
  refreshTargeting();
  setTimeout(() => {
    if (state.over === 'victory') {
      const par = state.mission.par;
      app.ui.stars = state.round <= par ? 3 : state.round <= par + 3 ? 2 : 1;
      app.save.wins += 1;
      app.save.kills += state.kills;
      app.save.bestRounds[state.mission.id] = Math.min(
        app.save.bestRounds[state.mission.id] || 99, state.round);
      for (const u of heroes(state)) app.save.levels[u.defId] = u.level;
      if (app.save.route === state.routeIndex) app.save.route = state.routeIndex + 1;
      app.ui.draft = draftFor(app.save.relics, state.routeIndex);
      app.ui.draftPicked = null;
      storeSave(app.save);
      app.screen = 'victory';
      sfx.win();
    } else {
      app.save.losses += 1;
      storeSave(app.save);
      app.screen = 'defeat';
      sfx.lose();
    }
  }, shot ? 0 : 1100);
}

// ---- buttons / keys ------------------------------------------------------------------
function onButton(id) {
  const [head, arg] = [id.split(':')[0], id.split(':').slice(1).join(':')];
  sfx.select();
  if (head === 'title') {
    if (arg === 'continue') startBattle(Math.min(app.save.route, 5));
    else if (arg === 'new') {
      const difficulty = app.save.difficulty;
      app.save = wipeSave(); app.save.difficulty = difficulty; storeSave(app.save);
      app.screen = 'campaign'; toast('A fresh route book. Good luck, courier!');
    } else if (arg === 'map') app.screen = 'campaign';
    else if (arg === 'difficulty') {
      const order = ['story', 'normal', 'master'];
      app.save.difficulty = order[(order.indexOf(app.save.difficulty) + 1) % 3];
      storeSave(app.save);
    } else if (arg === 'help') app.ui.help = true;
  } else if (head === 'map') {
    if (arg === 'start') startBattle(Math.min(app.save.route, 5));
    else if (arg === 'title') app.screen = 'title';
  } else if (head === 'act') {
    if (arg === 'move') setMode(app.ui.mode === 'move' ? 'idle' : 'move');
    else if (arg === 'attack') setMode(app.ui.mode === 'attack' ? 'idle' : 'attack');
    else if (arg.startsWith('skill:')) setMode('skill', arg.slice(6));
    else if (arg === 'wait') {
      const act = active(app.battle);
      if (act && act.side === 'hero' && !app.ui.busy) {
        app.battle.log.push(`${act.name} waits.`);
        advanceTurn();
      }
    } else if (arg === 'menu') { app.screen = 'title'; app.ui.busy = false; }
  } else if (head === 'relic') {
    if (!app.save.relics.includes(arg)) app.save.relics.push(arg);
    app.ui.draftPicked = arg;
    storeSave(app.save);
    sfx.level();
  } else if (head === 'victory') {
    if (arg === 'continue') {
      if (app.save.route >= 6) app.screen = 'campaign';
      else startBattle(app.save.route);
    } else if (arg === 'title') app.screen = 'title';
  } else if (head === 'defeat') {
    if (arg === 'retry') startBattle(app.battle.routeIndex);
    else if (arg === 'title') app.screen = 'title';
  } else if (head === 'help') {
    app.ui.help = false;
  }
}

function onKey(key, ev) {
  if (key === 'm') { toast(toggleMute() ? '🔇 Sound off' : '🔊 Sound on'); return true; }
  if (app.ui.help) {
    if (key === 'escape' || key === 'enter') app.ui.help = false;
    return true;
  }
  if (app.screen !== 'battle' || !app.battle) {
    if (key === 'enter' && app.screen === 'title') onButton('title:continue');
    if (key === 'enter' && app.screen === 'campaign') onButton('map:start');
    return key === 'enter';
  }
  const ui = app.ui;
  const cursor = ui.cursor || { x: 0, y: 0 };
  const moves = {
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
  };
  if (moves[key]) {
    const [dx, dy] = moves[key];
    ui.cursor = {
      x: Math.max(0, Math.min(W - 1, cursor.x + dx)),
      y: Math.max(0, Math.min(H - 1, cursor.y + dy)),
    };
    const u = app.battle.units.find((v) => v.alive && v.x === ui.cursor.x && v.y === ui.cursor.y);
    if (u) ui.selectedId = u.id;
    updateForecast();
    return true;
  }
  if (key === 'enter' || key === ' ') { clickTile(cursor.x, cursor.y); return true; }
  if (key === '1') { setMode('move'); return true; }
  if (key === '2') { setMode('attack'); return true; }
  if (key === '3' || key === '4') {
    const act = active(app.battle);
    if (act && act.side === 'hero' && act.skills[Number(key) - 3]) {
      setMode('skill', act.skills[Number(key) - 3]);
    }
    return true;
  }
  if (key === 'e') { onButton('act:wait'); return true; }
  if (key === 'tab') {
    const list = app.battle.units.filter((u) => u.alive);
    const idx = list.findIndex((u) => u.id === ui.selectedId);
    const next = list[(idx + 1) % list.length];
    ui.selectedId = next.id;
    ui.cursor = { x: next.x, y: next.y };
    updateForecast();
    return true;
  }
  if (key === 'escape') {
    if (ui.mode !== 'idle') { ui.mode = 'idle'; ui.skillId = null; refreshTargeting(); }
    else { app.screen = 'title'; ui.busy = false; }
    return true;
  }
  return false;
}

attachInput(canvas, app, {
  gesture: () => initAudio(),
  button: onButton,
  clickTile,
  clickOutside: () => {},
  hoverTile: (x, y) => {
    if (app.screen !== 'battle') return;
    if (!app.ui.cursor || app.ui.cursor.x !== x || app.ui.cursor.y !== y) {
      app.ui.cursor = { x, y };
      updateForecast();
    }
  },
  cancel: () => {
    app.ui.mode = 'idle'; app.ui.skillId = null; refreshTargeting();
  },
  key: onKey,
});

// ---- deterministic screenshot staging ------------------------------------------------
// ?shot=cover|forecast|boss|victory builds a rich mid-battle tableau from the
// real engine so screenshots show the game exactly as it plays.
function stageShot(name) {
  const place = (state, side, defId, x, y, hpFrac, statuses = {}) => {
    const u = state.units.find((v) => v.side === side && v.defId === defId);
    if (!u) return null;
    u.x = x; u.y = y;
    u.hp = Math.max(1, Math.round(u.maxhp * hpFrac));
    u.statuses = { ...statuses };
    return u;
  };
  const setActive = (state, unit) => {
    state.queue = state.units.filter((u) => u.alive)
      .sort((a, b) => b.spd - a.spd || a.id - b.id).map((u) => u.id);
    state.qi = state.queue.indexOf(unit.id);
    unit.moved = false; unit.acted = false;
    app.ui.cursor = { x: unit.x, y: unit.y };
    app.ui.selectedId = unit.id;
  };

  if (name === 'cover' || name === 'forecast') {
    app.save = { ...app.save, difficulty: 'normal', relics: ['goldenStamp', 'silkScarf'] };
    app.battle = newBattle(2, { difficulty: 'normal', relics: app.save.relics, seed: 424242 });
    const s = app.battle;
    s.round = 4;
    const knight = place(s, 'hero', 'parcelKnight', 4, 4, 0.82, { shielded: 2 });
    knight.level = 4;
    place(s, 'hero', 'kiteArcher', 2, 2, 1.0, { inspired: 2 }).level = 4;
    place(s, 'hero', 'balloonMedic', 5, 2, 0.74).level = 3;
    const storm = place(s, 'hero', 'stormCaller', 2, 6, 0.9, { inspired: 1 });
    storm.level = 4;
    place(s, 'hero', 'cloudDancer', 6, 4, 0.66, { regen: 2 }).level = 3;
    place(s, 'hero', 'gearTinker', 1, 4, 1.0).level = 3;
    place(s, 'enemy', 'mirageFox', 9, 2, 0.71);
    place(s, 'enemy', 'parcelMimic', name === 'forecast' ? 3 : 7, 4, 0.63, { soaked: 2 });
    place(s, 'enemy', 'gustImp', 10, 3, 1.0);
    place(s, 'enemy', 'inkSquidlet', 8, 6, 0.85);
    place(s, 'enemy', 'puffPirate', 10, 5, 0.55, { dazed: 1 });
    place(s, 'enemy', 'mirageFox', 9, 7, 1.0);
    s.log = [
      'Rain! Every unit starts Soaked (-15 EVA).',
      'Kite Archer Kite Shot → Mirage Fox: 11 CRIT!',
      'Balloon Medic Balloon Mend → Cloud Dancer: +14',
      'Parcel Mimic is Soaked. Chain Bolt would hurt…',
      'Round 4 — hold the depots, couriers!',
    ];
    s.kills = 2;
    app.screen = 'battle';
    computeIntents(s);
    if (name === 'cover') {
      setActive(s, knight);
      app.ui.mode = 'move';
      app.ui.cursor = { x: 6, y: 3 };
    } else {
      setActive(s, storm);
      app.ui.mode = 'skill';
      app.ui.skillId = 'chainBolt';
      app.ui.cursor = { x: 3, y: 4 };
    }
    refreshTargeting();
  } else if (name === 'boss') {
    app.save = { ...app.save, difficulty: 'normal', relics: ['goldenStamp', 'waxSeal', 'compassRose'] };
    app.battle = newBattle(5, { difficulty: 'normal', relics: app.save.relics, seed: 777 });
    const s = app.battle;
    s.round = 6;
    place(s, 'hero', 'parcelKnight', 4, 4, 0.68, { shielded: 2 }).level = 6;
    place(s, 'hero', 'kiteArcher', 3, 3, 0.88).level = 6;
    place(s, 'hero', 'balloonMedic', 3, 5, 0.79, { regen: 2 }).level = 5;
    place(s, 'hero', 'stormCaller', 3, 6, 0.61, { inspired: 2 }).level = 6;
    place(s, 'hero', 'cloudDancer', 7, 2, 0.83).level = 5;
    place(s, 'hero', 'gearTinker', 2, 4, 0.92).level = 5;
    place(s, 'hero', 'mapSage', 2, 6, 1.0).level = 5;
    const post = place(s, 'hero', 'postmaster', 5, 5, 0.9, { inspired: 1 });
    post.level = 6;
    place(s, 'enemy', 'baronBora', 9, 4, 0.57, { soaked: 1 });
    place(s, 'enemy', 'thunderRoc', 10, 2, 0.8);
    place(s, 'enemy', 'hailBrute', 8, 3, 0.74);
    place(s, 'enemy', 'hailBrute', 8, 5, 0.95);
    place(s, 'enemy', 'mirageFox', 10, 6, 0.66, { dazed: 1 });
    place(s, 'enemy', 'rustDrone', 11, 4, 1.0);
    place(s, 'enemy', 'gustImp', 9, 1, 1.0);
    place(s, 'enemy', 'gustImp', 9, 7, 0.7);
    s.log = [
      'Baron Bora unleashes Bora Tempest!',
      'Storm Caller Rain Call → Baron Bora: Soaked!',
      'Cannon Postmaster rallies the squad: Inspired!',
      'Round 6 — finish the final delivery!',
    ];
    s.kills = 5;
    app.screen = 'battle';
    computeIntents(s);
    setActive(s, post);
    app.ui.mode = 'skill';
    app.ui.skillId = 'cannonMail';
    app.ui.cursor = { x: 9, y: 4 };
    refreshTargeting();
  } else if (name === 'victory') {
    app.save = { ...app.save, route: 6, relics: ['goldenStamp', 'silkScarf', 'waxSeal'] };
    app.battle = newBattle(5, { difficulty: 'normal', relics: app.save.relics, seed: 99 });
    const s = app.battle;
    s.round = 8; s.kills = 10; s.over = 'victory';
    heroes(s).forEach((u, i) => { u.level = 5 + (i % 3); u.hp = Math.round(u.maxhp * (0.55 + (i % 4) * 0.12)); });
    app.ui.stars = 3;
    app.ui.draft = draftFor(app.save.relics, 5);
    app.ui.draftPicked = null;
    app.screen = 'victory';
  } else if (name === 'title') {
    app.screen = 'title';
  }
}

// ---- main loop -------------------------------------------------------------------------
let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  const t = shot ? 2.35 : elapsed;
  if (app.battle) {
    for (const f of app.battle.floaters) f.t += shot ? 0 : dt;
    app.battle.floaters = app.battle.floaters.filter((f) => f.t < 1.5);
  }
  if (app.ui.banner) {
    app.ui.banner.t += shot ? 0 : dt;
    if (app.ui.banner.t > 2.4) app.ui.banner = null;
  }
  if (app.ui.toast) {
    app.ui.toast.t += dt;
    if (app.ui.toast.t > 2.6) app.ui.toast = null;
  }
  render(ctx, app, t);
  if (shot && !window.__shotReady) window.__shotReady = true;
  requestAnimationFrame(frame);
}

if (shot) stageShot(shot);
requestAnimationFrame(frame);
