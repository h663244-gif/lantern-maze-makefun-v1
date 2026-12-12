// World state: keys, gates, stars, wisps, lives, timer and win/lose.
// One job: the rules of a run. Rendering and input live elsewhere.
import { LEVELS, KEY_COLORS, HINT_SECONDS_COST, WISP_SECONDS_COST } from './config.js';
import { generateMaze, farthestOpenCell, openNeighbours, distanceField, OPEN } from './maze.js';
import { makeRng, shuffleInPlace } from './rng.js';

export function createWorld(levelIndex, seedOverride) {
  const level = LEVELS[levelIndex];
  const seed = seedOverride ?? level.seed;
  const grid = generateMaze(level.cols, level.rows, seed);
  const start = { x: 1, y: 1 };
  const exit = farthestOpenCell(grid, start);
  const rng = makeRng(seed + 77);

  const world = {
    levelIndex,
    level,
    grid,
    cols: level.cols,
    rows: level.rows,
    start: { ...start },
    exit: { ...exit },
    player: { ...start },
    previous: { ...start },
    slideFrom: 0,
    slideTo: 0,
    sliding: false,
    keys: [],
    doors: [],
    stars: [],
    wisps: [],
    heldKeys: new Set(),
    openedDoors: new Set(),
    collectedStars: 0,
    totalStars: level.stars,
    moves: 0,
    elapsedMs: 0,
    penaltyMs: 0,
    lives: level.lives,
    maxLives: level.lives,
    started: false,
    won: false,
    lost: false,
    paused: false,
    hintPath: [],
    hintUntil: 0,
    toast: '',
    toastUntil: 0,
    bumpUntil: 0,
    bumpCell: null,
    wispClock: 0,
    visited: new Set(),
    flashUntil: 0,
    now: 0,
  };
  placeObjects(world, rng);
  markVisited(world, start.x, start.y);
  return world;
}

function doorKey(x, y) {
  return `${x},${y}`;
}

// Shortest corridor from start to exit over open cells only, as a list
// of cells after the start, ending at the exit. Doors placed on this
// corridor always gate the exit route, never a dead end.
function corridorPath(grid, start, exit) {
  const dist = distanceField(grid, start);
  if (dist[exit.y][exit.x] < 0) return [];
  const path = [];
  let cur = { ...exit };
  while (!(cur.x === start.x && cur.y === start.y)) {
    path.unshift(cur);
    const d = dist[cur.y][cur.x];
    const prev = openNeighbours(grid, cur.x, cur.y).find((n) => dist[n.y][n.x] === d - 1);
    if (!prev) return [];
    cur = prev;
  }
  return path;
}

// Every cell on any shortest route between two cells in a graph where
// blocked cells are walls: wisps must stay off all of them, since
// pathfinding may take any equally short route.
function shortestPathCellsBlocked(grid, from, to, blocked) {
  const fromDist = distanceFieldBlocked(grid, from, blocked);
  const toDist = distanceFieldBlocked(grid, to, blocked);
  const total = fromDist[to.y][to.x];
  const cells = new Set();
  if (total < 0) return cells;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[0].length; x += 1) {
      if (grid[y][x] !== OPEN) continue;
      if (fromDist[y][x] >= 0 && toDist[y][x] >= 0 && fromDist[y][x] + toDist[y][x] === total) {
        cells.add(doorKey(x, y));
      }
    }
  }
  return cells;
}


// Keys are picked from this field, so every key can be reached before
// any gate opens and no key can sit stranded behind its own gate.
function distanceFieldBlocked(grid, start, blocked) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  dist[start.y][start.x] = 0;
  const queue = [{ ...start }];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(grid, cell.x, cell.y)) {
      if (blocked.has(doorKey(next.x, next.y))) continue;
      if (dist[next.y][next.x] === -1) {
        dist[next.y][next.x] = dist[cell.y][cell.x] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

function placeObjects(world, rng) {
  const dist = distanceField(world.grid, world.start);
  const candidates = [];
  for (let y = 1; y < world.rows - 1; y += 1) {
    for (let x = 1; x < world.cols - 1; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      if ((x === world.start.x && y === world.start.y) || (x === world.exit.x && y === world.exit.y)) continue;
      candidates.push({ x, y, d: dist[y][x] });
    }
  }
  candidates.sort((a, b) => b.d - a.d);
  shuffleInPlace(candidates, rng);
  // Doors sit on the start-to-exit corridor, spread along it, so the
  // route to the exit really passes through them.
  const corridor = corridorPath(world.grid, world.start, world.exit);
  const doorCells = [];
  if (corridor.length > world.level.keys + 1) {
    for (let i = 0; i < world.level.keys; i += 1) {
      let idx = Math.floor((corridor.length * (i + 1)) / (world.level.keys + 1));
      idx = Math.max(3, Math.min(corridor.length - 2, idx));
      while (
        idx < corridor.length - 2 &&
        doorCells.some((d) => d.x === corridor[idx].x && d.y === corridor[idx].y)
      ) {
        idx += 1;
      }
      const cell = corridor[idx];
      if (cell && !doorCells.some((d) => d.x === cell.x && d.y === cell.y)) {
        doorCells.push({ x: cell.x, y: cell.y, d: dist[cell.y][cell.x] });
      }
    }
  }
  // Fallback for a corridor too short to hold every gate: farthest cells.
  for (const cell of candidates) {
    if (doorCells.length >= world.level.keys) break;
    if (!doorCells.some((d) => d.x === cell.x && d.y === cell.y)) doorCells.push(cell);
  }
  const used = new Set(doorCells.map((c) => doorKey(c.x, c.y)));
  used.add(doorKey(world.start.x, world.start.y));
  used.add(doorKey(world.exit.x, world.exit.y));
  world.doors = doorCells.map((cell, i) => ({
    x: cell.x,
    y: cell.y,
    colorIndex: i,
    color: KEY_COLORS[i % KEY_COLORS.length],
  }));
  // Keys sit far from the start, reachable without crossing any gate, and
  // spread apart: collecting one must be a journey, not the first step.
  // (Previously keys were the nearest cells to the start, so the first
  // gate opened on move one and the key hunt cost nothing.)
  const blocked = new Set(doorCells.map((c) => doorKey(c.x, c.y)));
  const reach = distanceFieldBlocked(world.grid, world.start, blocked);
  const keyCandidates = [];
  for (let y = 1; y < world.rows - 1; y += 1) {
    for (let x = 1; x < world.cols - 1; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      if (used.has(doorKey(x, y))) continue;
      if (reach[y][x] < 0) continue;
      keyCandidates.push({ x, y, d: reach[y][x] });
    }
  }
  shuffleInPlace(keyCandidates, rng);
  keyCandidates.sort((a, b) => b.d - a.d);
  let keyCells = [];
  for (const spacing of [4, 2, 0]) {
    keyCells = [];
    for (const cell of keyCandidates) {
      if (keyCells.length >= world.level.keys) break;
      if (keyCells.every((p) => Math.max(Math.abs(p.x - cell.x), Math.abs(p.y - cell.y)) >= spacing)) {
        keyCells.push(cell);
      }
    }
    if (keyCells.length >= world.level.keys) break;
  }
  const farCells = candidates.filter((c) => !used.has(doorKey(c.x, c.y)));
  farCells.sort((a, b) => a.d - b.d);
  world.keys = world.doors.map((door, i) => {
    const spot = keyCells[i] || farCells[i * 2] || farCells[farCells.length - 1 - i] || { x: world.start.x + 1, y: world.start.y };
    used.add(doorKey(spot.x, spot.y));
    return { x: spot.x, y: spot.y, colorIndex: i, color: KEY_COLORS[i % KEY_COLORS.length], taken: false };
  });
  const starSpots = candidates.filter((c) => !used.has(doorKey(c.x, c.y)));
  shuffleInPlace(starSpots, rng);
  world.stars = starSpots.slice(0, world.level.stars).map((c) => ({ x: c.x, y: c.y, taken: false }));
  for (const star of world.stars) used.add(doorKey(star.x, star.y));
  // Wisps patrol open cells away from the start, on their own short loops.
  // They never sit on the mandatory route (start -> key -> exit): a wisp
  // parked on the only corridor turned the finish into a coin flip and
  // broke the staged win scene, which walks the real route. Wisps still
  // guard the side branches where the stars hide, so exploring costs.
  const routeCells = new Set([doorKey(world.start.x, world.start.y), doorKey(world.exit.x, world.exit.y)]);
  // Cover every door-open subset (at most 3 gates, 8 subsets): the walked
  // route to a key or the exit changes as gates open, and a wisp on any
  // of those routes would be stepped on by the shortest-path walk.
  const waypoints = [world.start, ...world.keys, world.exit];
  for (let mask = 0; mask < 1 << world.doors.length; mask += 1) {
    const blocked = new Set(
      world.doors.filter((d, i) => !(mask & (1 << i))).map((d) => doorKey(d.x, d.y)),
    );
    for (const from of waypoints) {
      for (const to of waypoints) {
        for (const keyOf of shortestPathCellsBlocked(world.grid, from, to, blocked)) {
          routeCells.add(keyOf);
        }
      }
    }
  }
  const wispSpots = candidates.filter((c) => !used.has(doorKey(c.x, c.y)) && dist[c.y][c.x] > 4 && !routeCells.has(doorKey(c.x, c.y)));
  const wispPool = wispSpots.length >= world.level.wisps ? wispSpots : candidates.filter((c) => !used.has(doorKey(c.x, c.y)) && dist[c.y][c.x] > 4);
  shuffleInPlace(wispPool, rng);
  world.wisps = wispPool.slice(0, world.level.wisps).map((spot, i) => {
    const home = { x: spot.x, y: spot.y };
    const neighbours = openNeighbours(world.grid, spot.x, spot.y).filter(
      (n) => !routeCells.has(doorKey(n.x, n.y)) && !(n.x === world.exit.x && n.y === world.exit.y),
    );
    const far = neighbours.length > 0 ? neighbours[i % neighbours.length] : home;
    return { x: home.x, y: home.y, ax: home.x, ay: home.y, bx: far.x, by: far.y, headingToB: true };
  });
}

export function markVisited(world, x, y) {
  world.visited.add(`${x},${y}`);
  // The player glimpses the ring around them: the map fills as they move.
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && nx < world.cols && ny >= 0 && ny < world.rows) {
        world.visited.add(`${nx},${ny}`);
      }
    }
  }
}

export function isDoorAt(world, x, y) {
  return world.doors.find((d) => d.x === x && d.y === y && !world.openedDoors.has(doorKey(x, y)));
}

export function canEnterCell(world, x, y) {
  if (x < 0 || x >= world.cols || y < 0 || y >= world.rows) return false;
  if (world.grid[y][x] !== OPEN) return false;
  if (isDoorAt(world, x, y)) return false;
  return true;
}

// Shortest corridor path that respects closed gates. Returns cell list
// excluding the start cell, or [] when no route exists yet.
export function findPath(world, from, to) {
  if (from.x === to.x && from.y === to.y) return [];
  const prev = new Map();
  const startKey = doorKey(from.x, from.y);
  prev.set(startKey, null);
  const queue = [{ ...from }];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(world.grid, cell.x, cell.y)) {
      if (isDoorAt(world, next.x, next.y)) continue;
      const key = doorKey(next.x, next.y);
      if (prev.has(key)) continue;
      prev.set(key, cell);
      if (next.x === to.x && next.y === to.y) {
        const path = [];
        let cur = next;
        while (cur && !(cur.x === from.x && cur.y === from.y)) {
          path.unshift(cur);
          cur = prev.get(doorKey(cur.x, cur.y));
        }
        return path;
      }
      queue.push(next);
    }
  }
  return [];
}

// Hint target: the nearest reachable key whose gate blocks the exit,
// else the nearest star, else the exit itself.
export function hintPathFor(world) {
  const exitPathBlocked = world.doors.some((d) => !world.openedDoors.has(doorKey(d.x, d.y)));
  if (exitPathBlocked) {
    for (const key of world.keys) {
      if (key.taken) continue;
      const path = findPath(world, world.player, key);
      if (path.length > 0) return path;
    }
  }
  const exitPath = findPath(world, world.player, world.exit);
  if (exitPath.length > 0) return exitPath;
  for (const key of world.keys) {
    if (key.taken) continue;
    const path = findPath(world, world.player, key);
    if (path.length > 0) return path;
  }
  return [];
}

export function applyHint(world) {
  const path = hintPathFor(world);
  if (path.length === 0) {
    world.toast = 'No route yet — find a key first!';
    world.toastUntil = world.now + 1800;
    return false;
  }
  world.hintPath = path;
  world.hintUntil = world.now + 2600;
  world.penaltyMs += HINT_SECONDS_COST * 1000;
  world.toast = `Hint shown (+${HINT_SECONDS_COST}s)`;
  world.toastUntil = world.now + 1800;
  return true;
}

export function isDeadEnd(world, x, y) {
  if (x === world.exit.x && y === world.exit.y) return false;
  if (world.stars.some((s) => s.x === x && s.y === y && !s.taken)) return false;
  if (world.keys.some((k) => k.x === x && k.y === y && !k.taken)) return false;
  return openNeighbours(world.grid, x, y).length === 1;
}

// One grid step. Returns 'moved' | 'bump' | 'win' | 'blocked'.
export function stepPlayer(world, dx, dy) {
  if (world.won || world.lost || world.paused) return 'blocked';
  const nx = world.player.x + dx;
  const ny = world.player.y + dy;
  if (!canEnterCell(world, nx, ny)) {
    world.bumpCell = { x: nx, y: ny };
    world.bumpUntil = world.now + 220;
    const outOfBounds = nx < 0 || nx >= world.cols || ny < 0 || ny >= world.rows;
    world.toast = outOfBounds || world.grid[ny][nx] !== OPEN ? 'A wall. Turn back!' : 'A locked gate — find its key!';
    world.toastUntil = world.now + 1200;
    return 'bump';
  }
  world.previous = { ...world.player };
  world.player = { x: nx, y: ny };
  world.slideFrom = world.now;
  world.slideTo = world.now + 110;
  world.sliding = true;
  world.moves += 1;
  world.started = true;
  world.hintPath = [];
  markVisited(world, nx, ny);
  collectAt(world, nx, ny);
  if (nx === world.exit.x && ny === world.exit.y) {
    world.won = true;
    world.toast = 'You found the exit!';
    return 'win';
  }
  if (isDeadEnd(world, nx, ny)) {
    world.toast = 'Dead end — a wrong turn costs time.';
    world.toastUntil = world.now + 1600;
  }
  checkWispCollision(world);
  return 'moved';
}

function collectAt(world, x, y) {
  for (const key of world.keys) {
    if (!key.taken && key.x === x && key.y === y) {
      key.taken = true;
      world.heldKeys.add(key.colorIndex);
      const door = world.doors[key.colorIndex];
      if (door) world.openedDoors.add(doorKey(door.x, door.y));
      world.toast = `${['Amber', 'Teal', 'Violet'][key.colorIndex]} key! Its gate is open.`;
      world.toastUntil = world.now + 1800;
    }
  }
  for (const star of world.stars) {
    if (!star.taken && star.x === x && star.y === y) {
      star.taken = true;
      world.collectedStars += 1;
      world.toast = `Star ${world.collectedStars}/${world.totalStars}`;
      world.toastUntil = world.now + 1200;
    }
  }
}

export function checkWispCollision(world) {
  if (world.won || world.lost) return;
  const hit = world.wisps.some((w) => w.x === world.player.x && w.y === world.player.y);
  if (!hit) return;
  world.lives -= 1;
  world.penaltyMs += WISP_SECONDS_COST * 1000;
  world.flashUntil = world.now + 500;
  if (world.lives <= 0) {
    world.lost = true;
    world.toast = 'The wisps took your light. Press R to try again.';
    world.toastUntil = world.now + 3000;
    return;
  }
  world.toast = `A wisp caught you! -1 light, +${WISP_SECONDS_COST}s`;
  world.toastUntil = world.now + 1800;
  world.player = { ...world.start };
  world.previous = { ...world.start };
  markVisited(world, world.start.x, world.start.y);
}

export function updateWorld(world, now, deltaMs) {
  world.now = now;
  if (world.paused || world.won) return;
  if (world.started && !world.lost) world.elapsedMs += deltaMs;
  world.wispClock += deltaMs;
  if (world.wispClock >= 620) {
    world.wispClock = 0;
    for (const wisp of world.wisps) {
      const target = wisp.headingToB ? { x: wisp.bx, y: wisp.by } : { x: wisp.ax, y: wisp.ay };
      const step = stepToward(world, wisp, target);
      wisp.x = step.x;
      wisp.y = step.y;
      if (wisp.x === target.x && wisp.y === target.y) wisp.headingToB = !wisp.headingToB;
    }
    checkWispCollision(world);
  }
}

function stepToward(world, wisp, target) {
  const options = openNeighbours(world.grid, wisp.x, wisp.y)
    .filter((c) => !isDoorAt(world, c.x, c.y));
  if (options.length === 0) return { x: wisp.x, y: wisp.y };
  options.sort((a, b) => {
    const da = Math.abs(a.x - target.x) + Math.abs(a.y - target.y);
    const db = Math.abs(b.x - target.x) + Math.abs(b.y - target.y);
    return da - db;
  });
  return options[0];
}

export function exploredPercent(world) {
  let open = 0;
  let seen = 0;
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      if (world.grid[y][x] !== OPEN) continue;
      open += 1;
      if (world.visited.has(`${x},${y}`)) seen += 1;
    }
  }
  return open === 0 ? 0 : Math.round((seen / open) * 100);
}

export function displaySeconds(world) {
  return Math.floor((world.elapsedMs + world.penaltyMs) / 1000);
}

export function formatTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
