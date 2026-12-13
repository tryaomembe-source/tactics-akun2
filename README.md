# Emberfall Tactics — Wardens of the Ashen Vale

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop
browser from static files. Five Wardens — Knight, Archer, Pyromancer, Cleric
and Scout — hold a broken ford against ash raiders across two chapters,
ending with Warlord Kharz and his kiln warband.

Open `game/index.html` through any static server (for example
`python3 -m http.server -d game`) and play with mouse and keyboard.

## How it plays

- **Grid & ranges** — 12×9 board; selecting a hero paints movement in blue
  and every foe it can strike this activation with red corner brackets.
  One click walks into position and shows the forecast; a second commits.
- **Forecast you can trust** — damage, hit %, crit % and the counterattack
  are shown before you strike, and a miss always names its reason
  ("Missed — forest cover!").
- **Terrain is a plan** — charwood forest hides (+25 avoid), cinder hills
  extend bows and spells, warden forts defend and heal, the ember river
  funnels everyone over one stone bridge, ember cracks burn lingerers.
- **Abilities combine** — the Scout's Mark (+25 hit, +4 damage for allies)
  sets up the Archer; the Knight's Shieldwall shelters the line; the
  Pyromancer's Fireball and the Archer's Volley punish clusters; the
  Cleric mends. Cooldowns keep every button a decision.
- **Readable enemy intent** — raiders plan openly: the HUD lists who each
  foe will strike and dashed lines draw the same plan on the board. The AI
  values kills, cover, and not standing where three heroes can answer.
- **A map that ends** — two chapters, victory rating (S/A/B), defeat and
  retry, undo move, turn-order strip, battle log, procedural WebAudio
  effects, full keyboard play (Tab / Space / E / Esc / arrows / Enter).

## Layout

- `game/index.html`, `game/styles.css` — page and dusk ash-and-ember HUD.
- `game/src/board.js` — terrain, chapter maps, movement ranges and paths.
- `game/src/units.js` — hero and raider classes, stats, abilities.
- `game/src/combat.js` — forecasts, honest dice, area abilities.
- `game/src/enemy-ai.js` — intent planning the player can read.
- `game/src/render.js` — canvas-vector terrain, class silhouettes, effects.
- `game/src/hud.js` — turn order, unit card, forecast, intent, log panels.
- `game/src/audio.js` — procedural WebAudio sound, no audio files.
- `game/src/main.js` — turn flow, input, chapters, screenshot staging.
- `main.ts` — hand-in: copies `game/` + `screenshots/` out and writes
  `dossier.json` via `vendor/makefun-game.ts` (kit copy, unchanged).
- `screenshots/` — four real renders of the game at 1280×800.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed; see `LICENSE`.
