[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/lantern-maze-makefun-v1/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/h663244-gif/lantern-maze-makefun-v1/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Lantern Maze

Carry the light through 6 seeded mazes. Find keys, open matching coloured
gates, dodge the red wisps, gather stars — and reach the glowing green EXIT.

## How to play

- The maze is fully visible. The glowing green square marked EXIT is the way out.
- The live map in the right-hand panel starts dark and fills in only where
  you have walked (fog of war). The exit glows on the map once glimpsed.
- Your run is timed and counted from your first step: time, moves, stars,
  lights (lives) and map percentage are always visible in the top bar.
- Keys open the gate of the same colour. A gate blocks the corridor until
  its key is collected.
- Red wisps patrol the corridors. Touching one costs a light and adds
  10 seconds. Lose all lights and the level restarts.
- A wrong turn costs time: dead ends are announced, and the Hint button
  shows the route for +5 seconds.
- Levels get harder for a reason: bigger mazes, more keys and gates, more
  wisps, and fewer spare lights on the later levels.

## Controls

- Arrow keys or WASD: move one cell (smooth slide).
- Click any reachable square: the lantern walks the shortest route there.
- R: restart the level. N: new maze (new seed). H: hint. P: pause.
- Buttons: New Maze, Hint, Restart, Pause, Sound on/off.

## Features

- 6 levels, seeded recursive-backtracker mazes with braided loops.
- Keys and coloured gates, collectible stars, patrolling hazards.
- Fog-of-war minimap, HUD timer / move / star / life counters.
- Click-to-walk pathfinding, dead-end feedback, bump feedback, pause.
- WebAudio oscillator sounds only — no audio files, no network requests.
- Deterministic screenshot scenes via `?shot=start|play|map|win`.

## How to run

Serve `game/` with any static server and open `index.html` in desktop
Chrome, for example:

```
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080/ in the browser. No build step.

## How the screenshots were taken

Each screenshot is a real render of this game's own code in headless
Chrome at 1280×720, driven over the Chrome DevTools Protocol by a capture
script that loads `game/index.html?shot=...` for each scene, waits for the
game to draw, and saves the viewport as a JPEG. The scenes stage a fresh
seeded world and play the real rules forward (scripted moves through the
same step function real play uses), so each frame is what real play looks
like. No screenshot was edited or composited.

## How to run main.ts locally

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` there with the kit's `buildDossier` library.

## Structure

- `game/index.html` — page, layout, HUD, panels and buttons.
- `game/src/config.js` — levels, palette and tuning.
- `game/src/rng.js` — seeded random numbers.
- `game/src/maze.js` — maze generation (recursive backtracker + braid).
- `game/src/world.js` — rules: keys, gates, stars, wisps, win/lose, hints.
- `game/src/input.js` — keyboard, click-to-walk and buttons.
- `game/src/render.js` — main maze canvas drawing.
- `game/src/minimap.js` — fog-of-war map drawing.
- `game/src/audio.js` — WebAudio oscillator sounds.
- `game/src/shots.js` — deterministic `?shot=` scenes.
- `game/src/main.js` — boot, game loop and screen wiring.
- `main.ts` — hand-in program: copies the game and screenshots, writes the dossier.
- `vendor/makefun-game.ts` — the kit's dossier library, copied unchanged.
