# Aurelion Tactics — Ember Crown

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

The Ember Tyrant stole the crown — and the dawn with it. **Aurelion Tactics —
Ember Crown** is an original turn-based tactics game: lead six exiled heroes
across river, ruin and lava in a three-chapter campaign and win back the sunrise.

![Cover battle at the Emberwood crossing](screenshots/01-cover.png)

## The campaign

| Chapter | Objective | Battlefield |
| --- | --- | --- |
| I — The Emberwood Crossing | Rout all enemies | Forest, river and twin stone bridges |
| II — Ruins of the Sun Court | Defeat Warlord Grumsh | Broken pillars, forts, war-bell reinforcements |
| III — The Ember Throne | Seize the throne | Lava flows, aether crystals, a two-phase tyrant |

Each chapter ends with a scored victory screen — enemies defeated, heroes
standing, remaining HP and speed bonus combine into a **rank S / A / B** and a
running campaign score.

## The six exiles

- **Kael, Ember Blade** — exiled prince; *Whirlwind* strikes every adjacent foe.
- **Lyra, Dawn Archer** — *Starfall Shot*: a sure-hit snipe at range 2–5.
- **Mira, Sun Cleric** — *Radiant Mend* heals allies and grants Shield.
- **Sorin, Pyromancer** — *Meteor*: a heavy area blast from three tiles away.
- **Nyx, Umbral Rogue** — *Shadowstep* teleport; her blades poison.
- **Bram, Aegis Paladin** — *Aegis Roar* buffs allies and can stun foes.

Against them: goblins, orc brutes, cult pyromancers, bandit archers, wraiths,
healing shamans, Warlord Grumsh, and Malachar the Ember Tyrant — whose true
form ignites at half health with surging attack and speed.

## How it plays

- **Isometric 14×10 battlefields** with ten terrain types. Forest and ruins
  grant cover (DEF/avoid), peaks are slow but safe, bridges cross rivers,
  aether crystals boost ATK, lava scorches 4 HP a turn, forts heal.
- **Full combat forecast** before you commit: damage, hit%, crit% (×1.7),
  enemy counterattack, terrain bonuses and adjacent-ally support bonuses.
- **Telegraphed enemy intent** — dashed red lines show exactly who each enemy
  is hunting, so every turn is a readable puzzle.
- **Smart enemy AI** targets the weakest hero, prefers killing blows and
  cover, avoids lava; shamans heal wounded allies; bosses unleash area
  skills; reinforcements arrive on schedule.
- **Status effects**: poison, stun, shield bubbles and defense buffs.
- **Juice everywhere**: particles, arcing projectiles, damage numbers, screen
  shake, phase banners, ambient embers, floating isles and a dusk sky.
- **Complete UI**: unit detail panel, minimap, battle log, terrain tooltips,
  interactive tutorial, undo move, animation speed toggle, localStorage save.
- **Procedural WebAudio** music loop and sound effects (move, hit, crit,
  heal, meteor, victory fanfare) with a mute toggle. No audio files.
- **Keyboard + mouse**: arrows/WASD cursor, Enter select/confirm, Tab cycles
  heroes, Esc cancels, Space ends the turn, U undoes, M mutes, H helps.

## Screenshots

| | |
| --- | --- |
| ![Cover](screenshots/01-cover.png) | ![Boss](screenshots/02-boss.png) |
| ![Meteor](screenshots/03-meteor.png) | ![Victory rank S](screenshots/04-victory.png) |

## Running it

Open `game/index.html` in desktop Chrome — it plays fully offline with no
network requests and no build step. The submission entrypoint `main.ts`
copies `game/` and `screenshots/` into the output directory
(`MAKEFUN_OUTPUT_DIR` or `/output`) and writes `dossier.json`.

## Design notes

The game is built around *readable danger*: movement uses Dijkstra over
per-terrain costs, attack tiles and forecasts are shown before any commitment,
and enemy intent lines make the coming enemy phase legible — losses feel like
your decisions, wins feel earned. Support bonuses reward keeping the party
together, while skills on cooldowns (Meteor, Whirlwind, Shadowstep…) reward
timing the big turns. Bosses break the pattern on purpose: Grumsh's war roar
punishes clustering, and Malachar's ignition phase plus Ember Rain force a
mid-fight re-plan before the throne can be seized.

All rendering is hand-drawn canvas 2D — isometric extruded tiles, gradient
armor, class-specific weapons, capes, horns and crowns — with a deterministic
`?shot=1..4` preset that only sets the opening state for screenshots; the
frames above are the real game rendering itself.

Everything — story, names, art, music and code — is original to this entry.
Licensed under MIT (see `LICENSE`).
