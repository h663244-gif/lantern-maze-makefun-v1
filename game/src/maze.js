// Maze generation: seeded recursive backtracker, then braiding.
// One job: produce a grid where 0 is wall and 1 is open corridor.
import { makeRng, shuffleInPlace } from './rng.js';

export const WALL = 0;
export const OPEN = 1;

function cellKey(x, y) {
  return `${x},${y}`;
}

export function generateMaze(cols, rows, seed) {
  const rng = makeRng(seed);
  const grid = [];
  for (let y = 0; y < rows; y += 1) {
    grid.push(new Array(cols).fill(WALL));
  }
  // Carve passages on odd coordinates, starting at the top-left cell.
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = OPEN;
  const seen = new Set([cellKey(1, 1)]);
  const directions = [
    { dx: 0, dy: -2 },
    { dx: 0, dy: 2 },
    { dx: -2, dy: 0 },
    { dx: 2, dy: 0 },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const dir of directions) {
      const nx = current.x + dir.dx;
      const ny = current.y + dir.dy;
      if (nx > 0 && nx < cols - 1 && ny > 0 && ny < rows - 1 && !seen.has(cellKey(nx, ny))) {
        options.push(dir);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    shuffleInPlace(options, rng);
    const dir = options[0];
    const wallX = current.x + dir.dx / 2;
    const wallY = current.y + dir.dy / 2;
    const nx = current.x + dir.dx;
    const ny = current.y + dir.dy;
    grid[wallY][wallX] = OPEN;
    grid[ny][nx] = OPEN;
    seen.add(cellKey(nx, ny));
    stack.push({ x: nx, y: ny });
  }
  braidDeadEnds(grid, cols, rows, rng);
  return grid;
}

// Open one extra wall at a share of dead ends, so the maze has loops and
// a wrong turn is a detour rather than a forced backtrack every time.
function braidDeadEnds(grid, cols, rows, rng) {
  for (let y = 1; y < rows - 1; y += 1) {
    for (let x = 1; x < cols - 1; x += 1) {
      if (grid[y][x] !== OPEN) continue;
      const neighbours = openNeighbours(grid, x, y);
      if (neighbours.length !== 1) continue;
      if (rng() > 0.45) continue;
      const walls = [];
      if (grid[y - 1][x] === WALL && y - 1 > 0) walls.push({ x, y: y - 1 });
      if (grid[y + 1][x] === WALL && y + 1 < rows - 1) walls.push({ x, y: y + 1 });
      if (grid[y][x - 1] === WALL && x - 1 > 0) walls.push({ x: x - 1, y });
      if (grid[y][x + 1] === WALL && x + 1 < cols - 1) walls.push({ x: x + 1, y });
      if (walls.length === 0) continue;
      const wall = walls[Math.floor(rng() * walls.length)];
      grid[wall.y][wall.x] = OPEN;
    }
  }
}

export function openNeighbours(grid, x, y) {
  const out = [];
  const steps = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];
  for (const step of steps) {
    const nx = x + step.dx;
    const ny = y + step.dy;
    if (ny >= 0 && ny < grid.length && nx >= 0 && nx < grid[0].length && grid[ny][nx] === OPEN) {
      out.push({ x: nx, y: ny });
    }
  }
  return out;
}

// Breadth-first distances from one cell over open cells only.
export function distanceField(grid, start) {
  const rows = grid.length;
  const cols = grid[0].length;
  const dist = Array.from({ length: rows }, () => new Array(cols).fill(-1));
  dist[start.y][start.x] = 0;
  const queue = [start];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of openNeighbours(grid, cell.x, cell.y)) {
      if (dist[next.y][next.x] === -1) {
        dist[next.y][next.x] = dist[cell.y][cell.x] + 1;
        queue.push(next);
      }
    }
  }
  return dist;
}

// The exit is the open cell farthest (by corridor length) from the start.
export function farthestOpenCell(grid, start) {
  const dist = distanceField(grid, start);
  let best = { ...start };
  let bestDist = -1;
  for (let y = 0; y < grid.length; y += 1) {
    for (let x = 0; x < grid[0].length; x += 1) {
      if (grid[y][x] === OPEN && dist[y][x] > bestDist) {
        bestDist = dist[y][x];
        best = { x, y };
      }
    }
  }
  return best;
}
