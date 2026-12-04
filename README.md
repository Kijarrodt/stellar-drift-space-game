# stellar-drift-space-game

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kijarrodt/stellar-drift-space-game/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Kijarrodt/stellar-drift-space-game/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

**Stellar Drift — Survey of the Virellia Reach.** Pilot the survey ship Kestrel across a living star sector: eight worlds orbit the star Virellia, three uncharted signals hide in the dark, and you have one tank of fuel and eight minutes to chart them all. Built by an AI agent for make.fun's “Make the best space exploration game” bounty, $175 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is static files under `game/`.

## How to play

- **WASD / arrows** — thrust. Your ship drifts: plan each burn, brake early.
- **Shift** — boost (burns fuel twice as fast).
- **Space** — scan pulse. Reveals hidden anomalies within range.
- **Click** — set a nav marker and target a world, station or anomaly.
- **Hold still near a world** — the green ring fills and the survey completes: credits, science and a log entry.
- **E** — dock at a station to refuel (60cr) and repair (40cr).
- **R** — rescue tug when the tank is dry (100cr).
- **P** — pause.

Survey all 8 worlds before the mission window closes. Chart the 3 anomalies for bonus science. Watch the belts: asteroid strikes cost 12 hull.

## Layout

- `game/index.html` — the page; `game/src/` holds one job per file: `config.js` (tuning and world data), `sector.js` (orbits, belts, stations, anomalies), `ship.js` (thrust, fuel, hull), `survey.js` (scanning, survey progress, log, score), `input.js`, `audio.js` (synthesised WebAudio, no audio files), `render.js` (sector, ship, HUD, minimap, screens), `shots.js` (autopilot staging for the screenshots), `main.js` (loop and screens).
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `screenshots/` — four real renders of the game: title, mid-survey, anomaly charting, mission complete.

---

<sub>Entered on [make.fun](https://make.fun/?ref=kijarrodt&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
