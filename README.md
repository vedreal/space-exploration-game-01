# space-exploration-game-01

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/vedreal/space-exploration-game-01/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/vedreal/space-exploration-game-01/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Build a complete, original space exploration game that plays offline in a desktop browser from its own files; an AI judge compares the games two at a time, places go by win rate, and the 50 best share $175; the board's top 10 games are playable on makefun.gg. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

## The game

**Ember Reach** — survey skiff *Kestrel*, alone in a system that has never been charted. Fly to nine sites across a 3600 by 2400 star map, hold E to scan them, and bring the data home before the 5-minute mission clock runs out.

- **Fuel is a decision.** Every burn spends it. Dock at Lantern Anchorage to refuel and repair, or crack Thessa ice for fuel on the far side of the map.
- **Discoveries change the next move.** The wreck of the Halcyon hides a log buoy that reveals the ninth site, the Shroud, an anomaly that hums back and adds 45 seconds to the clock.
- **Hazards.** An asteroid belt around Marn's Hollow, solar flare zones near the star Ember, and the sun itself.
- **A living log.** Every survey writes to the mission log with its clock time, and the chart (minimap) fills in as sites are found.
- **Controls.** WASD / arrows to thrust, hold E to scan, click to set a waypoint, P to pause, M to mute. Synthesised WebAudio bleeps, no audio files. Deterministic: a seeded map, a fixed clock, no wall-clock time in gameplay.

## Layout

- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — opens in desktop Chrome and plays, no network requests, no build step.
- `game/src/` — one clear job per file: `config.js` (tuning and places), `random.js` (seeded RNG), `world.js` (rules and state), `input.js` (keyboard and pointer), `render.js` (canvas drawing, HUD, log, minimap), `audio.js` (synthesised sound), `shots.js` (screenshot scenes and autopilot), `main.js` (boot and loop).
- `screenshots/` — four real renders of the game running: the cover mid-survey, a scan in progress, docked at Lantern Anchorage, and the survey complete.
- `serve.ts` — a tiny static server for local play-testing.

---

<sub>Entered on [make.fun](https://make.fun/?ref=f2pdfak6&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
