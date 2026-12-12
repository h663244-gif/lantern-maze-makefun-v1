// Game boot and loop: screens, HUD, buttons, animation frames.
// One job: wire the world, input, rendering, minimap and sound together.
import { GAME_NAME, GAME_TAGLINE, LEVELS, PALETTE } from './config.js';
import { createWorld, updateWorld, stepPlayer, applyHint, exploredPercent, displaySeconds, formatTime, findPath } from './world.js';
import { createInput } from './input.js';
import { drawMaze, cellFromPoint, keyLegendText } from './render.js';
import { drawMinimap } from './minimap.js';
import { createAudio } from './audio.js';
import { stageShot, shotLevelIndex } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const isShot = shotName === 'start' || shotName === 'play' || shotName === 'map' || shotName === 'win';

let levelIndex = isShot ? shotLevelIndex(shotName) : 0;
let seedBump = 0;
let world = createWorld(levelIndex);
if (isShot) {
  world = stageShot(world, shotName);
  // Screenshot scenes hold still: no ticking timer, no wandering wisps.
  // Reset animation clocks to real time so the slide interpolation in
  // drawMaze (which uses performance.now()) draws the player in place.
  world.paused = false;
  world.started = false;
  world.now = 0;
  world.sliding = false;
  world.slideFrom = 0;
  world.slideTo = 0;
  world.bumpUntil = 0;
  world.flashUntil = 0;
  world.wispClock = 0;
}
const audio = createAudio();

const canvas = document.getElementById('maze-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const hudLevel = document.getElementById('hud-level');
const hudTime = document.getElementById('hud-time');
const hudMoves = document.getElementById('hud-moves');
const hudStars = document.getElementById('hud-stars');
const hudLives = document.getElementById('hud-lives');
const hudMap = document.getElementById('hud-map');
const levelNote = document.getElementById('level-note');
const keyLegend = document.getElementById('key-legend');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayBody = document.getElementById('overlay-body');
const overlayButton = document.getElementById('overlay-button');
const pauseBadge = document.getElementById('pause-badge');
const startScreen = document.getElementById('start-screen');

function resizeCanvases() {
  const stage = document.getElementById('stage');
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.max(320, Math.floor(rect.width * dpr));
  canvas.height = Math.max(240, Math.floor(rect.height * dpr));
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;
  const mapBox = document.getElementById('minimap-box');
  const mapRect = mapBox.getBoundingClientRect();
  minimapCanvas.width = Math.floor(mapRect.width * dpr);
  minimapCanvas.height = Math.floor(mapRect.width * dpr);
  minimapCanvas.style.width = `${mapRect.width}px`;
  minimapCanvas.style.height = `${mapRect.width}px`;
}

function refreshHud() {
  const level = LEVELS[world.levelIndex];
  hudLevel.textContent = `LEVEL ${world.levelIndex + 1} / ${LEVELS.length}`;
  hudTime.textContent = formatTime(displaySeconds(world));
  hudMoves.textContent = String(world.moves);
  hudStars.textContent = `${world.collectedStars}/${world.totalStars}`;
  hudLives.textContent = '●'.repeat(Math.max(0, world.lives)) + '○'.repeat(Math.max(0, world.maxLives - world.lives));
  hudMap.textContent = `${exploredPercent(world)}%`;
  levelNote.textContent = `Level ${world.levelIndex + 1}: ${level.note} — ${level.cols}×${level.rows} maze, ${level.keys} key${level.keys === 1 ? '' : 's'}, ${level.wisps} wisp${level.wisps === 1 ? '' : 's'}.`;
  keyLegend.textContent = keyLegendText(world);
  pauseBadge.style.display = world.paused && !world.won ? 'block' : 'none';
}

function showOverlay(title, body, buttonLabel, onButton) {
  overlayTitle.textContent = title;
  overlayBody.textContent = body;
  overlayButton.textContent = buttonLabel;
  overlay.style.display = 'flex';
  overlayButton.onclick = () => {
    audio.unlock();
    audio.click();
    onButton();
  };
}

function hideOverlay() {
  overlay.style.display = 'none';
}

function showWinOverlay() {
  const seconds = displaySeconds(world);
  if (world.levelIndex >= LEVELS.length - 1) {
    showOverlay(
      'ALL MAZES CLEARED!',
      `You carried the light through all ${LEVELS.length} mazes. Final run: ${formatTime(seconds)} · ${world.moves} moves · ${world.collectedStars}/${world.totalStars} stars. Play again from Level 1?`,
      'PLAY AGAIN',
      () => {
        hideOverlay();
        loadLevel(0, 0);
      },
    );
  } else {
    showOverlay(
      'MAZE CLEARED!',
      `Exit found in ${formatTime(seconds)} · ${world.moves} moves · ${world.collectedStars}/${world.totalStars} stars · map ${exploredPercent(world)}% explored. Ready for Level ${world.levelIndex + 2}?`,
      'NEXT LEVEL →',
      () => {
        hideOverlay();
        loadLevel(world.levelIndex + 1, 0);
      },
    );
  }
}

function showLoseOverlay() {
  showOverlay(
    'YOUR LIGHT WENT OUT',
    'The wisps caught you too many times. The maze resets — your stars and keys start over, but the maze stays the same until you press New Maze.',
    'TRY AGAIN (R)',
    () => {
      hideOverlay();
      loadLevel(world.levelIndex, seedBump);
    },
  );
}

function loadLevel(index, bump) {
  levelIndex = index;
  seedBump = bump;
  const seed = LEVELS[index].seed + bump * 7919;
  world = createWorld(index, seed);
  hideOverlay();
  if (startScreen) startScreen.style.display = 'none';
  refreshHud();
}

function restartLevel() {
  loadLevel(world.levelIndex, seedBump);
  audio.click();
}

function newMaze() {
  loadLevel(world.levelIndex, seedBump + 1);
  audio.click();
}

function togglePause() {
  if (world.won) return;
  world.paused = !world.paused;
  if (world.paused) {
    showOverlay('PAUSED', 'Press P or the button below to keep carrying the light.', 'RESUME', () => {
      hideOverlay();
      world.paused = false;
      refreshHud();
    });
  } else {
    hideOverlay();
  }
  refreshHud();
}

const inputApi = createInput(
  () => world,
  {
    onStep(result, nextWorld) {
      world = nextWorld;
      if (result === 'moved') audio.step();
      if (result === 'bump') audio.bump();
      if (result === 'win') {
        audio.win();
        showWinOverlay();
      }
      if (world.lost && !world.won) {
        audio.hurt();
        showLoseOverlay();
      }
      // A wisp hit replays the hurt sound through the toast check.
      if (result === 'moved' && world.flashUntil > world.now) audio.hurt();
      refreshHud();
    },
    onPause() {
      togglePause();
    },
    onRestart() {
      restartLevel();
    },
    onNewMaze() {
      newMaze();
    },
    onHint() {
      if (world.won || world.paused) return;
      const before = world.collectedStars;
      const ok = applyHint(world);
      if (ok) audio.key();
      refreshHud();
      void before;
    },
    onUnreachable() {
      world.toast = 'That cell cannot be reached yet.';
      world.toastUntil = world.now + 1500;
    },
  },
);

window.addEventListener('keydown', (event) => {
  audio.unlock();
  if (startScreen && startScreen.style.display !== 'none') {
    if (event.key === 'Enter' || event.key === ' ') {
      startScreen.style.display = 'none';
      event.preventDefault();
      return;
    }
  }
  inputApi.handleKey(event);
  refreshHud();
});

canvas.addEventListener('click', (event) => {
  audio.unlock();
  if (startScreen && startScreen.style.display !== 'none') return;
  const cell = cellFromPoint(canvas, world, event.clientX, event.clientY);
  inputApi.handleCanvasClick(cell, performance.now());
});

document.getElementById('btn-new').addEventListener('click', () => newMaze());
document.getElementById('btn-hint').addEventListener('click', () => {
  audio.unlock();
  if (!world.won && !world.paused) applyHint(world);
  refreshHud();
});
document.getElementById('btn-restart').addEventListener('click', () => restartLevel());
document.getElementById('btn-pause').addEventListener('click', () => togglePause());
document.getElementById('btn-sound').addEventListener('click', (event) => {
  audio.unlock();
  const on = audio.toggle();
  event.currentTarget.textContent = on ? 'SOUND: ON' : 'SOUND: OFF';
});
document.getElementById('btn-start').addEventListener('click', () => {
  audio.unlock();
  audio.click();
  startScreen.style.display = 'none';
});
const startButton2 = document.getElementById('btn-start2');
if (startButton2) {
  startButton2.addEventListener('click', () => {
    audio.unlock();
    audio.click();
    startScreen.style.display = 'none';
  });
}
overlayButton.addEventListener('click', () => refreshHud());

window.addEventListener('resize', resizeCanvases);
resizeCanvases();

let lastNow = performance.now();
function frame(now) {
  const delta = Math.min(100, now - lastNow);
  lastNow = now;
  if (!isShot) {
    updateWorld(world, now, delta);
    inputApi.drainWalkQueue(now);
    if (world.won && overlay.style.display !== 'flex') showWinOverlay();
    if (world.lost && overlay.style.display !== 'flex') showLoseOverlay();
  } else {
    world.now = now;
    // Keep screenshot scenes frozen in their staged moment.
    world.hintUntil = Math.max(world.hintUntil, now + 30000);
    world.toastUntil = Math.max(world.toastUntil, now + 30000);
  }
  drawMaze(canvas, world);
  drawMinimap(minimapCanvas, world);
  refreshHud();
  requestAnimationFrame(frame);
}

// Expose the live world for scripted play-testing only.
window.LANTERN_MAZE = {
  getWorld: () => world,
  loadLevel,
  stepPlayer,
  findPath: (from, to) => findPath(world, from, to),
  name: GAME_NAME,
  tagline: GAME_TAGLINE,
  palette: PALETTE,
};
requestAnimationFrame(frame);
refreshHud();
if (isShot && startScreen) startScreen.style.display = 'none';
if (isShot && shotName === 'win') showWinOverlay();
if (!isShot && startScreen) startScreen.style.display = 'flex';
