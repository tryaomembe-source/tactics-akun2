# ✉ SKYPOST — Couriers of the Nimbus Isles

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/tryaomembe-source/tactics-akun2/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete turn-based tactics game on floating sky-islands. You command the
couriers of the Nimbus Post — parcel knights, kite archers, balloon medics —
against parcel pirates and storm sprites who raid the mail routes. Six
routes, one final delivery: defeat **Baron Bora** and reopen the sky.

![SKYPOST battle](screenshots/1-cover.jpg)

## Why it plays differently

- **Enemy-intent telegraphs.** Red dashed lines show exactly who each foe
  will strike next, for how much damage, at what hit chance — recomputed
  after every action with the same forecast the AI uses. Move out of the
  line, shield the victim, or kill the attacker first.
- **Individual initiative.** Units act one at a time by SPD on a visible
  turn-order rail. Each turn is move + act in any order, then Wait.
- **An honest forecast.** Hover any foe: damage, hit, crit, counterattack,
  terrain modifiers and a LETHAL warning — resolution uses identical numbers.
- **Sky terrain that matters.** Blossom groves hide you, crystal shelves and
  sky perches grant high ground (+2 DMG, +10 HIT), depots heal, wind vents
  lift you (+20 EVA), ponds expose you, storm rock and open sky block
  walkers while flyers cross anything. Weather per route: rain soaks
  everyone (lightning +50%), wind and storm bend ranged shots.
- **Relic drafts.** After each route, draft 1 of 3 postal relics (Golden
  Stamp, Tailwind Scarf, Depot Master Key…) that buff the whole squad for
  the rest of the campaign. Hero levels persist between routes.

## Content

- **8 courier classes**, each with 2 signature skills: Parcel Knight, Kite
  Archer, Balloon Medic, Storm Caller, Gear Tinker, Cloud Dancer, Map Sage,
  Cannon Postmaster.
- **22 skills**: chain lightning, rain calls, gust pushes, oil-slick roots,
  cannon mail, squad-wide rallies and sunshine heals, ink sprays, hail
  barrages, a parcel mimic's draining bite, Baron Bora's tempest.
- **10 enemy types** with distinct AI temperaments (chaser, harasser,
  sniper, brute, boss): Puff Pirates, Gust Imps, Ink Squidlets, Rust
  Drones, Hail Brutes, Mirage Foxes, Thunder Rocs, Parcel Mimics, the
  Cumulus Titan and Baron Bora.
- **6 hand-built routes** on 12×9 isometric islands, squad growing from 4
  to 8 couriers, timed reinforcements, par-round star ratings, a campaign
  map, and 3 difficulties (Story / Normal / Master).
- **7 status effects** (Soaked, Gusted, Rooted, Shielded, Inspired, Dazed,
  Regen), XP and level-ups, counterattacks, crits, pushes with crash
  damage, and a full battle log.
- **Procedural WebAudio** sound and music — zero audio files. Every pixel
  is vector-drawn on canvas; the game loads fully offline with no network
  requests and no libraries.

## How to play

Mouse + keyboard. Click **Move** (teal tiles), **Attack** or a **Skill**
(red-ringed targets), then **Wait**. Keys: arrows/WASD move the cursor,
Enter confirms, `1` Move, `2` Attack, `3`/`4` Skills, `E` Wait, `Tab`
inspect next unit, `Esc` cancel/menu, `M` mute. Progress (route, relics,
levels, difficulty) saves automatically in `localStorage`.

## Run it

Static files, no build step:

```sh
node serve.ts          # then open http://localhost:8080
```

or serve `game/` with any static HTTP server and open `game/index.html`
in desktop Chrome. Screenshots regenerate from the real game via
`?shot=cover|forecast|boss|victory` (see `shots.json`).

Hand in the entry (copies `game/` + `screenshots/` to `/output` and writes
the dossier):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Architecture

`game/js/` is modular, one system per file, each with a header explaining
its contract: `classes`, `skills`, `enemies`, `missions`, `terrain`
(+ statuses), `relics`, `engine` (turn order, Dijkstra movement, forecast,
combat, intent telegraphs), `ai` (temperament-scored planning),
`render` (isometric sky-islands, chibi couriers, panels, forecast),
`input`, `audio`, `save`, and `main` (screen flow + battle conductor).
Data tables drive forecast, AI and resolution alike, so the UI can never
promise numbers the engine does not deal.

## License

MIT — see [LICENSE](LICENSE).
