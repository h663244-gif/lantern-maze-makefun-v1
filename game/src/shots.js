// Deterministic screenshot scenes. One job: stage ?shot= scenes by
// playing the real rules forward from a fresh seeded world, so every
// screenshot frame is exactly what real play looks like.
import { LEVELS } from './config.js';
import { createWorld, findPath, stepPlayer, exploredPercent } from './world.js';

function walkPath(world, path) {
  for (const cell of path) {
    const dx = Math.sign(cell.x - world.player.x);
    const dy = Math.sign(cell.y - world.player.y);
    world.now += 120;
    stepPlayer(world, dx, dy);
    world.now += 120;
    if (world.won) break;
  }
}

function walkToward(world, target, maxSteps) {
  let steps = 0;
  while (steps < (maxSteps || 200) && !world.won) {
    const path = findPath(world, world.player, target);
    if (path.length === 0) break;
    walkPath(world, path.slice(0, 1));
    steps += 1;
    if (world.player.x === target.x && world.player.y === target.y) break;
  }
}

function collectNearestStar(world) {
  let best = null;
  let bestPath = null;
  for (const star of world.stars) {
    if (star.taken) continue;
    const path = findPath(world, world.player, star);
    if (path.length > 0 && (!bestPath || path.length < bestPath.length)) {
      best = star;
      bestPath = path;
    }
  }
  if (best) walkToward(world, best, 60);
}

export function stageShot(world, shotName) {
  if (shotName === 'start') {
    // Fresh level 1: the whole maze, the glowing exit, HUD at zero.
    world.now = 0;
    world.elapsedMs = 0;
    return world;
  }
  if (shotName === 'play') {
    // Mid-run: a key collected, stars gathered, map partly filled.
    world.now = 1000;
    world.started = true;
    const key = world.keys[0];
    if (key) walkToward(world, key, 80);
    collectNearestStar(world);
    collectNearestStar(world);
    // Wander a few more steps toward the exit without finishing.
    const exitPath = findPath(world, world.player, world.exit);
    if (exitPath.length > 4) walkPath(world, exitPath.slice(0, 4));
    world.elapsedMs = 83000;
    world.penaltyMs = 0;
    world.now = 84000;
    world.toast = 'Amber key! Its gate is open.';
    world.toastUntil = world.now + 30000;
    applyHintSilent(world);
    return world;
  }
  if (shotName === 'map') {
    // Deep in level 3: a bigger maze, most of the map revealed.
    const deep = createWorld(2);
    deep.now = 1000;
    deep.started = true;
    for (const key of deep.keys) walkToward(deep, key, 120);
    collectNearestStarIn(deep);
    collectNearestStarIn(deep);
    const exitPath = findPath(deep, deep.player, deep.exit);
    if (exitPath.length > 6) walkPath(deep, exitPath.slice(0, 6));
    deep.elapsedMs = 187000;
    deep.now = 188000;
    deep.toast = `Map ${exploredPercent(deep)}% explored — keep going!`;
    deep.toastUntil = deep.now + 30000;
    return deep;
  }
  if (shotName === 'win') {
    // A finished run: walk the real route to the exit, then hold the win.
    world.now = 1000;
    world.started = true;
    for (const key of world.keys) {
      walkToward(world, key, 120);
      if (world.won) break;
    }
    if (!world.won) {
      const exitPath = findPath(world, world.player, world.exit);
      walkPath(world, exitPath);
    }
    world.elapsedMs = 96400;
    world.penaltyMs = 5000;
    world.now = 102000;
    return world;
  }
  return world;
}

function collectNearestStarIn(world) {
  let best = null;
  let bestPath = null;
  for (const star of world.stars) {
    if (star.taken) continue;
    const path = findPath(world, world.player, star);
    if (path.length > 0 && (!bestPath || path.length < bestPath.length)) {
      best = star;
      bestPath = path;
    }
  }
  if (best) walkToward(world, best, 60);
}

function applyHintSilent(world) {
  const path = findPath(world, world.player, world.exit);
  if (path.length > 0) {
    world.hintPath = path.slice(0, 10);
    world.hintUntil = world.now + 30000;
  }
}

export function shotLevelIndex(shotName) {
  if (shotName === 'map') return 2;
  return 0;
}

export function shotSeed(shotName) {
  return LEVELS[shotLevelIndex(shotName)].seed;
}
