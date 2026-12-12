// Lantern Maze: level shapes, palette and tuning. One job: constants.
export const GAME_NAME = 'LANTERN MAZE';
export const GAME_TAGLINE = 'Carry the light. Find the glowing exit.';

// Six levels. Each step up is harder for a stated reason: a bigger maze,
// more keys and gates, more wandering wisps, and fewer spare lives.
export const LEVELS = [
  { cols: 13, rows: 11, keys: 1, stars: 4, wisps: 1, lives: 4, seed: 101, note: 'Learn the maze' },
  { cols: 17, rows: 13, keys: 1, stars: 5, wisps: 2, lives: 3, seed: 202, note: 'Bigger maze, two wisps' },
  { cols: 21, rows: 15, keys: 2, stars: 6, wisps: 2, lives: 3, seed: 303, note: 'Two keys, two gates' },
  { cols: 25, rows: 17, keys: 2, stars: 7, wisps: 3, lives: 3, seed: 404, note: 'Longer corridors' },
  { cols: 29, rows: 19, keys: 3, stars: 8, wisps: 3, lives: 3, seed: 505, note: 'Three keys, three gates' },
  { cols: 31, rows: 21, keys: 3, stars: 9, wisps: 4, lives: 2, seed: 606, note: 'The grand maze' },
];

export const PALETTE = {
  page: '#0b1220',
  panel: '#131f36',
  panelEdge: '#2b3f66',
  floorA: '#f6df9e',
  floorB: '#eed488',
  floorSeen: '#e9cd7d',
  wall: '#22355c',
  wallTop: '#3a558c',
  wallEdge: '#16233d',
  gridLine: 'rgba(27,42,74,0.18)',
  player: '#ffd23f',
  playerEdge: '#b8860b',
  exit: '#2ee59d',
  exitGlow: 'rgba(46,229,157,0.55)',
  key: '#ffb703',
  doorAmber: '#f59e0b',
  doorTeal: '#22d3ee',
  doorViolet: '#c084fc',
  star: '#ffe45e',
  wisp: '#ff4d6d',
  wispGlow: 'rgba(255,77,109,0.5)',
  text: '#f8f1de',
  muted: '#aebdd8',
  accent: '#ffd23f',
  danger: '#ff6b81',
};

export const KEY_COLORS = ['#f59e0b', '#22d3ee', '#c084fc'];
export const KEY_NAMES = ['Amber', 'Teal', 'Violet'];

// Movement and hazard pacing, in milliseconds.
export const STEP_MS = 110;
export const WISP_STEP_MS = 620;
export const HINT_SECONDS_COST = 5;
export const WISP_SECONDS_COST = 10;
export const HINT_FLASH_MS = 2600;
