# Starforge Salvage

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Boyoke-Encok/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Boyoke-Encok/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original top-down arcade shooter built for the
[make.fun "Make the best arcade game" bounty](https://make.fun/bounty/best-arcade-game-20261201-2000)
(`best-arcade-game-20261201-2000`, $100, top 50): fly the salvage ship
*Kestrel* through a debris field, scrap the rogue drones, collect the
star-cores they drop, and survive wave after wave. Kills chained within
2.5 seconds build a combo up to x8 — the riskier the run, the richer the
pay.

## How to play

| Key | Action |
| --- | --- |
| W A S D / arrows | Fly |
| Mouse | Aim |
| Hold click / Space | Fire |
| P / Esc | Pause |
| R | Restart the run |
| M | Mute |

Four rogue drones hunt you: **Scuttlers** drift in, **Darters** zigzag
fast, **Spitters** keep their distance and fire plasma orbs, and
**Broods** split into two **Mites** when scrapped. Drones drop star-cores
(+25) and sometimes power-ups: **Tri-Shot**, **Overdrive** (double fire
rate), **Aegis** shield, and **Repair** (+1 life). Each cleared wave pays
a bonus and the next wave comes faster and meaner. Three lives — a hit
costs one, a shield absorbs one instead.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no dependencies — plain static files
under `game/`, served by any static HTTP server. All art is drawn on
canvas and all sound is synthesised with WebAudio.

To hand the game in (what the grader runs):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to `out/` and writes
`out/dossier.json`. Running it twice produces byte-identical output.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with the vendored make.fun library.
- `game/index.html` — the page; `game/src/` holds the game, one job per file:
  `config.js` (tuning + palette), `random.js` (seeded generator),
  `world.js` (ship, drones, waves, cores, power-ups, scoring),
  `render.js` (scene, HUD, panels), `audio.js` (synth sound + music),
  `input.js` (keyboard + mouse), `shots.js` (deterministic screenshot
  scenes + autopilot), `main.js` (loop + screens).
- `screenshots/` — real renders of the game's own code in headless Chrome.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## License

MIT — see [LICENSE](LICENSE).
