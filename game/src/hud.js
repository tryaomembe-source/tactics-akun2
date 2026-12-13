// hud.js — every DOM panel around the board: turn-order strip, unit card,
// combat forecast, enemy intent list, terrain inspector and battle log.
// The canvas shows the fight; the HUD explains it before you commit.

import { terrainAt } from './board.js';
import { forecastExchange } from './combat.js';

const $ = id => document.getElementById(id);

export function renderTurnOrder(state) {
  const strip = $('turn-order');
  strip.innerHTML = '';
  const ordered = [...state.units].sort((a, b) =>
    (a.side === b.side ? a.id - b.id : a.side === 'hero' ? -1 : 1));
  for (const unit of ordered) {
    const chip = document.createElement('div');
    chip.className = 'turn-chip ' + unit.side;
    if (!unit.alive) chip.classList.add('dead');
    else if (state.selected === unit || state.activeUnit === unit) chip.classList.add('active');
    else if (unit.side === 'hero' && unit.acted) chip.classList.add('spent');
    chip.title = unit.name + ' — ' + unit.title;
    chip.innerHTML = '<span class="chip-face" style="color:' + unit.color + '">' + unit.glyph + '</span>' +
      unit.name.split(' ').pop().slice(0, 7);
    strip.appendChild(chip);
  }
}

export function renderPhase(state) {
  const banner = $('phase-banner');
  banner.textContent = state.phase === 'player' ? 'Player Phase'
    : state.phase === 'enemy' ? 'Enemy Phase' : 'Battle Over';
  banner.className = state.phase === 'enemy' ? 'enemy' : '';
  $('turn-count').textContent = 'Turn ' + state.turn;
  $('chapter-line').textContent = state.chapter.title;
  $('objective-text').textContent = state.chapter.objective;
  const heroes = state.units.filter(u => u.alive && u.side === 'hero').length;
  const foes = state.units.filter(u => u.alive && u.side === 'foe').length;
  $('army-count').textContent = 'Wardens ' + heroes + ' · Raiders ' + foes;
  $('end-turn').disabled = state.phase !== 'player' || state.busy;
}

export function renderUnitPanel(state) {
  const unit = state.selected || state.hoverUnit;
  const name = $('unit-name'), cls = $('unit-class');
  const fill = $('unit-hpfill'), hptext = $('unit-hptext');
  const stats = $('unit-stats'), ability = $('unit-ability');
  if (!unit) {
    name.textContent = 'Select a Warden';
    cls.textContent = 'Five heroes hold the vale. Click one to see movement (blue) and attack range (red).';
    fill.style.width = '100%';
    fill.className = '';
    hptext.textContent = '';
    stats.innerHTML = '';
    ability.textContent = 'Tip: hover any raider to read its intent — the dashed line shows who it will strike.';
  } else {
    name.textContent = unit.glyph + ' ' + unit.name;
    cls.textContent = unit.title + ' · ' + unit.weapon +
      (unit.marked > 0 ? ' · MARKED' : '') + (unit.guarded > 0 ? ' · Shieldwalled' : '');
    const frac = Math.max(0, unit.hp / unit.maxHp);
    fill.style.width = (frac * 100) + '%';
    fill.className = frac < 0.32 ? 'low' : '';
    hptext.textContent = 'HP ' + unit.hp + ' / ' + unit.maxHp;
    const rows = [
      ['ATK', unit.atk], ['DEF', unit.def], ['MOVE', unit.move],
      ['RANGE', unit.range[0] + '–' + unit.range[1]],
      ['HIT', unit.hit + '%'], ['CRIT', unit.crit + '%'],
      ['STATE', !unit.alive ? 'Fallen' : unit.acted ? 'Acted' : unit.moved ? 'Moved' : 'Ready'],
      ['SIDE', unit.side === 'hero' ? 'Warden' : 'Raider'],
    ];
    stats.innerHTML = rows.map(([k, v]) => '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>').join('');
    if (unit.ability) {
      ability.textContent = (unit.cooldown > 0
        ? unit.ability.name + ' recharging (' + unit.cooldown + ' turns). '
        : '') + unit.ability.text;
    } else if (unit.side === 'foe' && state.intents) {
      const intent = state.intents.get(unit.id);
      ability.textContent = intent && intent.target
        ? 'Intent: strike ' + intent.target.name + ' for about ' + intent.forecast.damage +
          ' damage at ' + intent.forecast.hit + '% hit.'
        : 'Intent: advance toward the nearest Warden.';
    } else {
      ability.textContent = '';
    }
  }
  const sel = state.selected;
  const canAct = sel && sel.side === 'hero' && !sel.acted && state.phase === 'player' && !state.busy;
  const abilityBtn = $('ability-button');
  abilityBtn.disabled = !(canAct && sel.ability && sel.cooldown === 0);
  abilityBtn.textContent = sel && sel.ability
    ? sel.ability.name + (sel.cooldown > 0 ? ' (' + sel.cooldown + ')' : '')
    : 'Ability';
  $('wait-button').disabled = !canAct;
  $('undo-button').disabled = !(canAct && state.undoSnapshot);
}

export function renderForecast(state) {
  const body = $('forecast-body');
  const attacker = state.selected;
  const defender = state.pendingTarget || state.hoverTarget;
  if (!attacker || !defender || attacker.side === defender.side) {
    body.innerHTML = 'Hover or click an enemy in range to preview damage, hit chance and the counterattack before you commit.';
    return;
  }
  const plan = attacker._attackPlan ? attacker._attackPlan.get(defender.id) : null;
  const atkGhost = plan ? { ...attacker, x: plan.x, y: plan.y } : attacker;
  const { strike, counter } = forecastExchange(state.chapter, atkGhost, defender, state.units);
  const side = (unit, f, label) =>
    '<div class="forecast-side ' + unit.side + '">' +
    '<div class="who">' + unit.glyph + ' ' + unit.name + '</div>' +
    '<div class="big">' + f.damage + '</div>' +
    '<div class="sub">' + label + ' · ' + f.hit + '% hit · ' + f.crit + '% crit</div>' +
    '<div class="sub">HP ' + unit.hp + '/' + unit.maxHp + (f.lethal ? ' · <b style="color:#ffd166">LETHAL</b>' : '') + '</div>' +
    '</div>';
  let html = '<div class="forecast-grid">' + side(attacker, strike, 'damage') +
    '<div class="forecast-vs">VS</div>';
  html += counter
    ? side(defender, counter, 'counter')
    : '<div class="forecast-side foe"><div class="who">' + defender.glyph + ' ' + defender.name + '</div>' +
      '<div class="big">—</div><div class="sub">cannot counter<br>at this range</div></div>';
  html += '</div>';
  const notes = [...strike.notes];
  if (state.pendingTarget === defender) notes.push('Click again to strike!');
  if (notes.length) html += '<div class="forecast-note">' + notes.join(' · ') + '</div>';
  body.innerHTML = html;
}

export function renderIntents(state) {
  const list = $('intent-list');
  const rows = [];
  for (const foe of state.units) {
    if (!foe.alive || foe.side !== 'foe') continue;
    const intent = state.intents ? state.intents.get(foe.id) : null;
    if (intent && intent.target && intent.target.alive) {
      rows.push('<li><b>' + foe.name + '</b> <span class="arrow">➜</span> ' + intent.target.name +
        ' <span>(' + intent.forecast.damage + ' dmg, ' + intent.forecast.hit + '%)</span></li>');
    } else {
      rows.push('<li><b>' + foe.name + '</b> <span class="arrow">➜</span> advancing</li>');
    }
  }
  list.innerHTML = rows.length ? rows.join('') : '<li>The vale is quiet.</li>';
}

export function renderTerrain(state, x, y) {
  if (x === null || x === undefined) return;
  const terrain = terrainAt(state.chapter, x, y);
  $('terrain-name').textContent = terrain.name;
  $('terrain-text').textContent = terrain.blurb;
}

export function pushLog(state, text) {
  state.log.unshift(text);
  state.log = state.log.slice(0, 4);
  $('battle-log').innerHTML = state.log.map(line => '<li>' + line + '</li>').join('');
}

export function renderAll(state) {
  renderTurnOrder(state);
  renderPhase(state);
  renderUnitPanel(state);
  renderForecast(state);
  renderIntents(state);
}
