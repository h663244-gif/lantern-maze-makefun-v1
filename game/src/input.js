// Input: keyboard steps, click-to-walk pathfinding, on-screen buttons.
// One job: turn presses and clicks into queued moves.
import { stepPlayer, findPath } from './world.js';

const DIRECTIONS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  w: { dx: 0, dy: -1 },
  s: { dx: 0, dy: 1 },
  a: { dx: -1, dy: 0 },
  d: { dx: 1, dy: 0 },
  W: { dx: 0, dy: -1 },
  S: { dx: 0, dy: 1 },
  A: { dx: -1, dy: 0 },
  D: { dx: 1, dy: 0 },
};

export function createInput(getWorld, callbacks) {
  const input = {
    walkQueue: [],
    lastStepAt: 0,
  };

  function queuePath(path) {
    input.walkQueue = path.map((cell) => ({ x: cell.x, y: cell.y }));
  }

  function queueStep(dx, dy, now) {
    const world = getWorld();
    const result = stepPlayer(world, dx, dy);
    callbacks.onStep(result, world);
    input.lastStepAt = now;
  }

  function drainWalkQueue(now) {
    const world = getWorld();
    if (input.walkQueue.length === 0) return;
    if (now - input.lastStepAt < 110) return;
    const target = input.walkQueue[0];
    const dx = Math.sign(target.x - world.player.x);
    const dy = Math.sign(target.y - world.player.y);
    if (dx === 0 && dy === 0) {
      input.walkQueue.shift();
      return;
    }
    const before = { ...world.player };
    const result = stepPlayer(world, dx, dy);
    callbacks.onStep(result, world);
    input.lastStepAt = now;
    if (world.player.x === before.x && world.player.y === before.y) {
      input.walkQueue = [];
    } else {
      input.walkQueue.shift();
    }
  }

  function handleKey(event) {
    const world = getWorld();
    const key = event.key;
    if (key === 'p' || key === 'P') {
      callbacks.onPause();
      event.preventDefault();
      return;
    }
    if (key === 'r' || key === 'R') {
      callbacks.onRestart();
      event.preventDefault();
      return;
    }
    if (key === 'h' || key === 'H') {
      callbacks.onHint();
      event.preventDefault();
      return;
    }
    if (key === 'n' || key === 'N') {
      callbacks.onNewMaze();
      event.preventDefault();
      return;
    }
    const dir = DIRECTIONS[key];
    if (!dir) return;
    event.preventDefault();
    input.walkQueue = [];
    queueStep(dir.dx, dir.dy, performance.now());
  }

  function handleCanvasClick(cell, now) {
    const world = getWorld();
    if (!cell || world.won || world.paused) return;
    if (cell.x === world.player.x && cell.y === world.player.y) return;
    const path = findPath(world, world.player, cell);
    if (path.length === 0) {
      callbacks.onUnreachable();
      return;
    }
    queuePath(path);
    input.lastStepAt = now;
  }

  return { input, handleKey, handleCanvasClick, drainWalkQueue, queuePath };
}
