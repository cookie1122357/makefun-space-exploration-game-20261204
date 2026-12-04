# makefun-space-exploration-game-20261204

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/cookie1122357/makefun-space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/cookie1122357/makefun-space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Stardrift Survey （星渊勘测） — a complete original space exploration game: one procedurally-drawn star system, 8 planets to survey, a fuel-and-clock expedition where the route is the decision, a discovery log where every find changes the next move, and two anomaly chains (a derelict relay, a wandering comet) that pay for going further. No assets: every pixel is drawn in code and every sound is synthesized with WebAudio.

## The expedition

You have 390 seconds and a full tank. Survey all 8 planets and make it home before the clock runs out. Fuel is a decision: thrust is cheap, drifting is free, and the tank only holds 100. Refuel at Home Station or at the fuel depots your discoveries reveal — or refine minerals into fuel on the fly.

- **Scan (E)** — reveals a planet's survey time and value within 900u.
- **Anchor** — hold still in the green survey band (1.3–2.8 radii, slow and steady) and the survey channel opens by itself.
- **Survey** — each planet pays points, minerals, data and sometimes a relic, plus one unique discovery that rewrites the rules: faster scans, a smaller corona, cheaper refining, a wider anchor band, a revealed depot, a comet intercept window.
- **Anomalies** — the Hollow Relay offers a real choice (drain its reactor for fuel, or download its nav core); the Wanderer comet can be ridden for fuel and data, or its slipstream for the flight home.
- **Dock** — refuel, sell cargo, repair hull. Depots pay 80% of home prices.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Mouse steers, W thrusts, S reverses, A/D strafe, E scans, hold R to refine fuel, P pauses, M mutes. Click empty space to drop a nav marker.

## Files

- `game/` — the playable game, static files only (classic scripts, one global `SD` namespace, no network requests).
- `game/src/` — one file per job: config (every number), rng, worldgen, physics, collision, ship, scanning, discoveries, progression, input, render_world, render_ship_fx, ui_hud, main, shots.
- `screenshots/` — four real renders of the game's own code (cover, star chart, survey, expedition complete).
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's vendored library.

## Verification

- `node test/test.mjs` — headless logic tests, including a scripted autopilot that flies the full expedition (scan + survey all 8, refuel, return home) and checks the score band.
- `node test/shots.mjs` — takes the four screenshots in headless Chromium; zero console/page errors.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
