// Minimap: the fog-of-war map that fills as the player explores.
// One job: draw explored cells only, plus player, exit, keys and gates.
import { PALETTE } from './config.js';
import { OPEN } from './maze.js';

export function drawMinimap(canvas, world) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#0a0f1c';
  ctx.fillRect(0, 0, width, height);
  const cellW = width / world.cols;
  const cellH = height / world.rows;
  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      const explored = world.visited.has(`${x},${y}`);
      const px = x * cellW;
      const py = y * cellH;
      if (!explored) {
        ctx.fillStyle = '#101827';
        ctx.fillRect(px, py, cellW + 0.5, cellH + 0.5);
        continue;
      }
      if (world.grid[y][x] === OPEN) {
        ctx.fillStyle = PALETTE.floorA;
      } else {
        ctx.fillStyle = PALETTE.wall;
      }
      ctx.fillRect(px, py, cellW + 0.5, cellH + 0.5);
    }
  }
  // Gates stay marked once seen, so the player can plan around them.
  for (const door of world.doors) {
    if (!world.visited.has(`${door.x},${door.y}`)) continue;
    if (world.openedDoors.has(`${door.x},${door.y}`)) continue;
    ctx.fillStyle = door.color;
    ctx.fillRect(door.x * cellW + 1, door.y * cellH + 1, cellW - 2, cellH - 2);
  }
  for (const key of world.keys) {
    if (key.taken || !world.visited.has(`${key.x},${key.y}`)) continue;
    ctx.fillStyle = key.color;
    ctx.beginPath();
    ctx.arc((key.x + 0.5) * cellW, (key.y + 0.5) * cellH, Math.max(2, cellW * 0.28), 0, Math.PI * 2);
    ctx.fill();
  }
  // The exit glows on the map only once its cell has been glimpsed.
  if (world.visited.has(`${world.exit.x},${world.exit.y}`)) {
    const pulse = 0.6 + 0.4 * Math.sin(world.now / 240);
    ctx.fillStyle = `rgba(46,229,157,${0.5 + 0.4 * pulse})`;
    ctx.fillRect(world.exit.x * cellW, world.exit.y * cellH, cellW, cellH);
  }
  // Player dot, ringed so it reads on any cell, even at contact-sheet size.
  const dotX = (world.player.x + 0.5) * cellW;
  const dotY = (world.player.y + 0.5) * cellH;
  const dotR = Math.max(4, cellW * 0.42);
  ctx.fillStyle = '#0b1220';
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotR * 0.78, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(dotX, dotY, dotR * 0.52, 0, Math.PI * 2);
  ctx.fill();
}
