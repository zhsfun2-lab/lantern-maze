# The Lantern Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/zhsfun2-lab/lantern-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/zhsfun2-lab/lantern-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

A complete original maze game that runs in a desktop browser from static files —
no network requests, no libraries, no copied assets. Night has swallowed the old
town and only your lantern is lit: walk the dark corridors, let the map fill in as
you explore, gather the glowing embers, and find the golden gate.

## How to play

Open `game/index.html` in a desktop browser (or serve `game/` with any static
server). Pick a difficulty, press **Start the run**, and find the golden exit.

- **Move** — Arrow keys or WASD. You walk cell to cell with a smooth tween; a wall
  bump shakes the view and thuds.
- **Click to walk** — Click any maze cell and the lantern-bearer walks the shortest
  route there. Clicking again re-routes mid-walk.
- **Flare (F)** — Lights the whole maze for 3 seconds so you can plan your route.
  It adds 10 seconds to your time and needs 20 seconds to recharge: a shortcut
  that costs you.
- **Pause (Esc / P)**, **Mute (M)**.
- **New Maze** — A fresh maze every time; the same seed always gives the same maze
  (`?seed=N` fixes it, which is how the screenshots were staged).

## What a run looks like

- **The maze** is generated fresh every run (recursive backtracker, one perfect
  maze: every cell reachable, exactly one route between any two cells), so every
  wrong turn is a real detour.
- **The lantern** lights only a pool of ground around you. Ground you have never
  seen stays black; ground you have seen stays dimly lit. The **minimap** in the
  sidebar fills in as you explore — visited ground bright amber, seen ground dim,
  unseen ground dark — with the golden exit marked once you have seen it and a
  white dot for where you are.
- **The run is timed and counted**: the clock starts on your first step and stops
  at the exit; steps, explored percentage and embers are always visible in the
  sidebar. Best times are kept per difficulty in the browser.
- **Embers** hide in dead ends (4–6 per maze, by difficulty). Each one chimes and
  counts toward your star rating: finish under par time and with every ember for
  three stars.
- **Difficulties** — Courtyard (15×11, wide lantern), Old Town (21×15), Deep Dark
  (27×19, narrow lantern). Bigger mazes, tighter light, longer par times.
- **The finish** — Reaching the golden gate bursts into confetti and a fanfare,
  then a results screen with time, steps, embers, explored percentage, flares
  used, and stars.

## How it meets the competition spec

| Spec point | Where it is |
|---|---|
| A maze you can see | `game/src/maze.js` generates a fresh perfect maze every run; `game/src/render.js` draws its floors and walls |
| A way out marked or worth finding | The exit is a pulsing golden doorway (`render.js` `drawExit`); it also appears on the minimap once seen |
| A map that fills as you go | The sidebar minimap (`render.js` `drawMinimap`) reveals visited and seen cells as you explore; explored % in the HUD |
| A run that is timed and counted | Clock, steps, explored % and embers in the sidebar (`render.js` `updateHud`); timer starts on the first step |
| Keyboard and mouse | Arrows/WASD plus click-to-walk with shortest-route pathfinding (`input.js`, `world.js` `clickCell`) |
| Static files, desktop browser | `game/index.html` + ES modules under `game/src/`, no dependencies, no network |
| Original | Own idea, art, sounds and names; every sound is synthesised with WebAudio (`audio.js`), every visual drawn in canvas |
| Screenshots | `screenshots/` holds 3 real renders of the game's own code, staged by `game/src/shots.js` (`?shot=start\|play\|end&seed=1`, see `shots.json`) |

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with the vendored library.
- `vendor/makefun-game.ts` — the kit's library, copied unchanged.
- `game/index.html` — the page: maze canvas, sidebar, title/win/pause overlays.
- `game/src/config.js` — tuning numbers, palette, difficulties.
- `game/src/random.js` — seeded random (mulberry32).
- `game/src/maze.js` — maze generation, dead ends, shortest route.
- `game/src/world.js` — the run: movement, fog of war, embers, flare, timer, win.
- `game/src/input.js` — keyboard and mouse.
- `game/src/audio.js` — synthesised sounds.
- `game/src/render.js` — maze, fog, player, exit, minimap, HUD.
- `game/src/shots.js` — the three screenshot scenes.
- `game/src/main.js` — boot, the one loop, the four screens.
- `shots.json` — which URL stages each screenshot.
- `screenshots/` — `1-start.jpg` (title over a fresh maze), `2-play.jpg`
  (mid-run, map half filled), `3-end.jpg` (win screen with stars and stats).

## Check it locally

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies the game and screenshots and writes `out/dossier.json`; it refuses
the entry with the reasons if a cap is over (screenshots: at most 4, each at most
256 KiB, long side at most 1280, short side at least 480).

## License

MIT (see `LICENSE`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
