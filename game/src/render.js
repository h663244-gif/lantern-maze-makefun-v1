// Rendering: the main maze canvas, HUD overlays and win/pause screens.
// One job: draw the current world so walls, exit and player read at a glance.
import { PALETTE, KEY_NAMES } from './config.js';
import { OPEN } from './maze.js';
import { isDoorAt } from './world.js';

export function computeCellSize(canvas, world) {
  const cellW = Math.floor(canvas.width / world.cols);
  const cellH = Math.floor(canvas.height / world.rows);
  const size = Math.max(8, Math.min(cellW, cellH));
  const offsetX = Math.floor((canvas.width - size * world.cols) / 2);
  const offsetY = Math.floor((canvas.height - size * world.rows) / 2);
  return { size, offsetX, offsetY };
}

export function cellFromPoint(canvas, world, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const px = (clientX - rect.left) * scaleX;
  const py = (clientY - rect.top) * scaleY;
  const { size, offsetX, offsetY } = computeCellSize(canvas, world);
  const x = Math.floor((px - offsetX) / size);
  const y = Math.floor((py - offsetY) / size);
  if (x < 0 || x >= world.cols || y < 0 || y >= world.rows) return null;
  return { x, y };
}

function drawStarShape(ctx, cx, cy, radius, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? radius : radius * 0.45;
    const angle = -Math.PI / 2 + (i * Math.PI) / 5;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawKeyShape(ctx, cx, cy, radius, color) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(2, radius * 0.28);
  ctx.beginPath();
  ctx.arc(cx - radius * 0.25, cy - radius * 0.25, radius * 0.42, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + radius * 0.85, cy + radius * 0.85);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + radius * 0.45, cy + radius * 0.45);
  ctx.lineTo(cx + radius * 0.8, cy + radius * 0.1);
  ctx.moveTo(cx + radius * 0.65, cy + radius * 0.65);
  ctx.lineTo(cx + radius * 0.95, cy + radius * 0.35);
  ctx.stroke();
  ctx.restore();
}

function drawWisp(ctx, cx, cy, radius, now) {
  const wobble = Math.sin(now / 160) * radius * 0.12;
  const grad = ctx.createRadialGradient(cx, cy + wobble, 1, cx, cy + wobble, radius * 2.1);
  grad.addColorStop(0, 'rgba(255,77,109,0.75)');
  grad.addColorStop(1, 'rgba(255,77,109,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy + wobble, radius * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.wisp;
  ctx.beginPath();
  ctx.arc(cx, cy + wobble, radius * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - radius * 0.2, cy + wobble - radius * 0.15, radius * 0.16, 0, Math.PI * 2);
  ctx.arc(cx + radius * 0.22, cy + wobble - radius * 0.15, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

export function drawMaze(canvas, world) {
  const ctx = canvas.getContext('2d');
  const { size, offsetX, offsetY } = computeCellSize(canvas, world);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#0a0f1c';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Hint path, drawn under everything else so the route reads clearly.
  if (world.hintPath.length > 0 && world.now < world.hintUntil) {
    ctx.fillStyle = 'rgba(46,229,157,0.30)';
    for (const cell of world.hintPath) {
      ctx.fillRect(offsetX + cell.x * size + 2, offsetY + cell.y * size + 2, size - 4, size - 4);
    }
  }

  for (let y = 0; y < world.rows; y += 1) {
    for (let x = 0; x < world.cols; x += 1) {
      const px = offsetX + x * size;
      const py = offsetY + y * size;
      if (world.grid[y][x] === OPEN) {
        ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
        ctx.fillRect(px, py, size, size);
        ctx.strokeStyle = PALETTE.gridLine;
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
      } else {
        ctx.fillStyle = PALETTE.wall;
        ctx.fillRect(px, py, size, size);
        ctx.fillStyle = PALETTE.wallTop;
        ctx.fillRect(px, py, size, Math.max(3, size * 0.18));
        ctx.fillStyle = PALETTE.wallEdge;
        ctx.fillRect(px, py + size - Math.max(2, size * 0.1), size, Math.max(2, size * 0.1));
      }
    }
  }

  // Bump flash on the wall the player just walked into.
  if (world.bumpCell && world.now < world.bumpUntil) {
    ctx.fillStyle = 'rgba(255,107,129,0.55)';
    ctx.fillRect(offsetX + world.bumpCell.x * size, offsetY + world.bumpCell.y * size, size, size);
  }

  // Exit: a glowing gate, labelled, impossible to miss.
  const ex = offsetX + world.exit.x * size;
  const ey = offsetY + world.exit.y * size;
  const pulse = 0.55 + 0.45 * Math.sin(world.now / 280);
  const glow = ctx.createRadialGradient(
    ex + size / 2, ey + size / 2, 2,
    ex + size / 2, ey + size / 2, size * 1.6,
  );
  glow.addColorStop(0, `rgba(46,229,157,${0.55 * pulse + 0.25})`);
  glow.addColorStop(1, 'rgba(46,229,157,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ex - size, ey - size, size * 3, size * 3);
  ctx.fillStyle = PALETTE.exit;
  ctx.fillRect(ex + 2, ey + 2, size - 4, size - 4);
  ctx.fillStyle = '#06281a';
  ctx.font = `bold ${Math.max(9, Math.floor(size * 0.34))}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', ex + size / 2, ey + size / 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${Math.max(9, Math.floor(size * 0.26))}px sans-serif`;
  ctx.fillText('EXIT', ex + size / 2, ey - Math.max(8, size * 0.22));

  // Gates: solid coloured bars with a keyhole dot.
  for (const door of world.doors) {
    if (world.openedDoors.has(`${door.x},${door.y}`)) continue;
    const px = offsetX + door.x * size;
    const py = offsetY + door.y * size;
    ctx.fillStyle = door.color;
    ctx.fillRect(px + 2, py + 2, size - 4, size - 4);
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.arc(px + size / 2, py + size / 2, Math.max(3, size * 0.14), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px + size / 2, py + size / 2, Math.max(1.5, size * 0.06), 0, Math.PI * 2);
    ctx.fill();
  }

  for (const key of world.keys) {
    if (key.taken) continue;
    const cx = offsetX + (key.x + 0.5) * size;
    const cy = offsetY + (key.y + 0.5) * size;
    drawKeyShape(ctx, cx, cy, size * 0.34, '#8a5a00');
    drawKeyShape(ctx, cx, cy, size * 0.30, key.color);
  }

  for (const star of world.stars) {
    if (star.taken) continue;
    const cx = offsetX + (star.x + 0.5) * size;
    const cy = offsetY + (star.y + 0.5) * size;
    drawStarShape(ctx, cx, cy, size * 0.32, PALETTE.star);
  }

  for (const wisp of world.wisps) {
    const cx = offsetX + (wisp.x + 0.5) * size;
    const cy = offsetY + (wisp.y + 0.5) * size;
    drawWisp(ctx, cx, cy, size * 0.34, world.now);
  }

  // Player: lantern bearer sliding between cells, with a light halo.
  let drawX = world.player.x;
  let drawY = world.player.y;
  if (world.sliding && world.now < world.slideTo && world.slideTo > world.slideFrom) {
    const t = Math.min(1, (world.now - world.slideFrom) / (world.slideTo - world.slideFrom));
    const eased = 1 - (1 - t) * (1 - t);
    drawX = world.previous.x + (world.player.x - world.previous.x) * eased;
    drawY = world.previous.y + (world.player.y - world.previous.y) * eased;
  }
  const pcx = offsetX + (drawX + 0.5) * size;
  const pcy = offsetY + (drawY + 0.5) * size;
  const halo = ctx.createRadialGradient(pcx, pcy, 2, pcx, pcy, size * 1.5);
  halo.addColorStop(0, 'rgba(255,210,63,0.5)');
  halo.addColorStop(1, 'rgba(255,210,63,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(pcx - size * 1.5, pcy - size * 1.5, size * 3, size * 3);
  ctx.fillStyle = PALETTE.player;
  ctx.strokeStyle = PALETTE.playerEdge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(pcx, pcy, size * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Lantern flame and face: two eyes looking in the last move direction.
  ctx.fillStyle = '#fff7cc';
  ctx.beginPath();
  ctx.arc(pcx, pcy - size * 0.08, size * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3a2c00';
  ctx.beginPath();
  ctx.arc(pcx - size * 0.11, pcy + size * 0.08, size * 0.05, 0, Math.PI * 2);
  ctx.arc(pcx + size * 0.11, pcy + size * 0.08, size * 0.05, 0, Math.PI * 2);
  ctx.fill();

  // Red flash when a wisp catches the player.
  if (world.now < world.flashUntil) {
    ctx.fillStyle = 'rgba(255,77,109,0.22)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  // Toast line at the bottom of the maze.
  if (world.toast && world.now < world.toastUntil) {
    const label = world.toast;
    ctx.font = 'bold 17px sans-serif';
    const tw = ctx.measureText(label).width + 28;
    const tx = (canvas.width - tw) / 2;
    const ty = canvas.height - 34;
    ctx.fillStyle = 'rgba(11,18,32,0.88)';
    ctx.beginPath();
    ctx.roundRect(tx, ty, tw, 26, 13);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, ty + 14);
  }
}

export function keyLegendText(world) {
  const held = [...world.heldKeys].map((i) => KEY_NAMES[i]).join(', ');
  const missing = world.keys.filter((k) => !k.taken).map((k) => KEY_NAMES[k.colorIndex]).join(', ');
  if (world.keys.length === 0) return 'No gates on this level.';
  if (held) return `Keys held: ${held}`;
  return `Keys to find: ${missing || 'none'}`;
}
