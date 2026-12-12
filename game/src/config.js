// Every tuning number, colour and difficulty in one place. The maze canvas is a fixed
// 880x720 logical area; the sidebar is DOM, so no rule below depends on the screen size.

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The maze canvas is 880 wide and 720 tall; the sidebar beside it is 400 wide. */
export const MAZE_VIEW = { width: 880, height: 720 };

/** How fast the lantern-bearer walks, in maze cells per second. */
export const WALK_SPEED = 7.5;

/** Difficulty: maze size in cells, lantern radius in cells, par time in seconds, embers hidden. */
export const DIFFICULTIES = {
  easy: { key: 'easy', name: 'Courtyard', label: 'Easy · Courtyard', cols: 15, rows: 11, radius: 3.6, par: 45, embers: 4 },
  medium: { key: 'medium', name: 'Old Town', label: 'Medium · Old Town', cols: 21, rows: 15, radius: 2.8, par: 100, embers: 5 },
  hard: { key: 'hard', name: 'Deep Dark', label: 'Hard · Deep Dark', cols: 27, rows: 19, radius: 2.2, par: 190, embers: 6 },
};

/** The flare: a burst of light that shows the whole maze. It costs time and needs a rest. */
export const FLARE = { revealSeconds: 3, timePenaltySeconds: 10, cooldownSeconds: 20 };

/** Wall bit flags on each maze cell. */
export const WALL = { north: 1, east: 2, south: 4, west: 8 };
export const DIRS = [
  { dx: 0, dy: -1, wall: WALL.north, opposite: WALL.south, key: 'north' },
  { dx: 1, dy: 0, wall: WALL.east, opposite: WALL.west, key: 'east' },
  { dx: 0, dy: 1, wall: WALL.south, opposite: WALL.north, key: 'south' },
  { dx: -1, dy: 0, wall: WALL.west, opposite: WALL.east, key: 'west' },
];

export const PALETTE = {
  backdrop: '#0d0f14',
  floorSeen: '#2b3247',
  floorVisited: '#3d4763',
  floorLine: '#3a4158',
  wall: '#5a6579',
  wallTop: '#8a96b0',
  wallDark: '#171a22',
  unseen: '#05060a',
  player: '#ffd166',
  playerCore: '#fff3c4',
  glow: '#ffb703',
  exit: '#ffd700',
  exitCore: '#fff8d6',
  ember: '#ff8c42',
  trail: '#a8873f',
  text: '#eef1f5',
  muted: '#9aa3b5',
  accent: '#ffb703',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best time per difficulty is kept between visits (this browser only). */
export const BEST_KEY = 'lantern-maze.best.v1';
export const SOUND_KEY = 'lantern-maze.sound.v1';
