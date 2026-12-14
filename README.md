# 🔥 Emberfall Tactics: Ashen Crown

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game that plays offline in a desktop browser from static files — no network, no build step, keyboard + mouse.

## The game
Command **7 heroes** (Ember Knight, Ash Archer, Cinder Mage, Dawn Cleric, Smoke Rogue, Storm Lancer, War Bard) across **3 chapters + an endless Arena** on a 14×10 grid against **8 enemy kinds**, up to the Ashen Warlord and his cinder drake.

- **Damage forecast** before every attack: damage, hit %, crit %, counterattack, lethal marker — and *why* (forest cover, high ground, river).
- **Telegraphed enemy intent**: dashed arrows show who each foe will hit next turn, and for how much.
- **Initiative turn-order strip**, movement/attack range overlays that never hide the board.
- **Per-hero abilities** on cooldown: Meteor 3×3 AoE + Burn, Piercing Shot, Shadow Dash strike, Thunder Javelin stun, Dawn Mend heal, Shield Wall, Rallying Horn refresh.
- **Interactive terrain**: explosive powder barrels (chain reactions), healing shrines, lava vents that erupt every 3rd turn with a ⚠ telegraph, forest cover, high ground, rivers and bridges.
- Status effects (Burn/Stun/Shield/buffs), animated attacks, projectiles, particles, floating combat text, screen shake, WebAudio SFX, tutorial/help overlay, and **S/A/B/C rank** at victory.

## Play
Serve `game/` with any static server and open `index.html`, or just open the file in Chrome.
Click a hero → blue tiles move, red tiles attack. `Q` ability · `W` wait · `Space` end turn · arrow keys + `Enter` for full keyboard play.

## Structure
- `game/index.html` + `game/style.css` — page and HUD
- `game/js/data.js` — classes, terrain, chapters, arena waves
- `game/js/engine.js` — battle state, pathfinding, forecast, combat, abilities, enemy AI, rank
- `game/js/render.js` — canvas battlefield: tiles, decor, lighting, overlays, intent arrows, FX
- `game/js/audio.js` — WebAudio synth SFX (no audio files)
- `game/js/app.js` — input, HUD/forecast panels, menus, tutorial
- `main.ts` — copies `game/` + `screenshots/` to `/output` and writes `dossier.json` via `vendor/makefun-game.ts`

## License
MIT (SPDX-License-Identifier: MIT) — see LICENSE.
