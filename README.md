[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/Dekarizq/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/Dekarizq/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
# Astral Cartographer

**Chart five lost systems. Bring the map home.**

A 2D canvas top-down space exploration game for the make.fun Best Space
Exploration Game bounty. Pilot the survey ship **SV Lantern** across five
linked star systems, scan planets and anomalies, mine asteroids, dodge pirate
drones and solar flares, and find the lost **Aurora Vault** relic.

## Goal

Chart **12 survey targets** (planets + anomalies) and then find the **Aurora
Vault** in the final system, Aurora Terminus. Charting all 12 unlocks the
Vault as your final objective; scanning it wins the game. If your hull hits
0% — or your fuel runs dry far from a station — the mission is lost.

## Controls

| Key / input | Action |
| --- | --- |
| W / A / S / D or arrow keys | Thrust (inertia flight) |
| Mouse click | Set an autopilot waypoint |
| E or Space | Scan the nearest planet / anomaly in scanner range |
| F (or hold mouse) | Fire the mining laser (asteroids and pirate drones) |
| 1–5 near a station | Refuel / repair / engine / shield / scanner upgrades |
| P or Esc | Pause |
| R | Restart |
| M | Mute / unmute |
| Enter / click | Launch from the title screen, restart after the end |

## Resources

- **Helium-3** — mined from golden asteroids; auto-refines into fuel when your tanks run dry.
- **Ferrite** — mined from grey asteroids; the workhorse ore.
- **Xenocrystals** — mined from green asteroids and salvaged from pirate drones; the valuable score resource.
- **Credits** — earned by charting targets (+30cr), mining, and destroying pirates; spent at stations on fuel, repairs, and upgrades.

## Features

- Five procedurally generated star systems (seeded RNG — same seed, same galaxy), linked by jump gates including a shortcut.
- 15 planets (rocky, ocean, desert, ice, gas giants with rings and atmospheres), 10 anomalies plus the hidden Aurora Vault, asteroid fields, derelict signals, and stations.
- Hazards: pirate drones that chase and shoot, solar-flare zones that burn your hull, asteroid collisions, and the star itself.
- Docking economy: refuel, repair, and buy engine / shield / scanner upgrades at stations.
- HUD with credits and resources, fuel and hull bars, scanner range, objective tracker, mission clock, minimap, and a discovery log.
- Polish: parallax starfield, nebula clouds, thruster particles and engine trails, screen shake, procedural WebAudio synth sounds (no audio files), title / pause / game-over / victory screens.
- Deterministic screenshot modes: `?shot=start|play|scan|end&seed=1`.

## How to run

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a browser. No build step, no libraries, no
network requests — the game loads only files under `game/`.

## Build the dossier (make.fun entry)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json`.

## Files

- `game/index.html` — page shell, canvas `#game`.
- `game/src/main.js` — bootstrap, loop, physics, scanning, mining, pirates, docking, state machine.
- `game/src/world.js` — seeded star-map generation (systems, planets, anomalies, asteroids, stations, gates, flares).
- `game/src/render.js` — all canvas drawing: world, ship, HUD, minimap, log, screens.
- `game/src/input.js` — keyboard + mouse.
- `game/src/audio.js` — procedural WebAudio synth.
- `game/src/random.js` — seeded RNG helpers.
- `game/src/route.js` — fuel-and-time route planner: prices a direct burn vs swinging by a station, so every waypoint is a fuel-vs-time decision.
- `game/src/shots.js` — deterministic staged scenes for screenshots.
- `shots.json` — the four screenshot definitions.
- `vendor/makefun-game.ts` — vendored make.fun dossier library (unchanged from the kit).
