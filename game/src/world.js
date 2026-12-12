// The game state: one maze, one lantern-bearer, and the run itself. The world advances in
// fixed steps; the player walks cell to cell with a smooth tween, the lantern lights what is
// near, and the map fills in as the player explores. A wrong turn costs time: the clock runs
// from the first step until the exit, and only visited ground counts as explored.

import { DIFFICULTIES, FLARE, MAZE_VIEW, STEP, WALK_SPEED } from './config.js';
import { generateMaze, isOpen, openNeighbours, pickEmberCells, shortestPath } from './maze.js';
import { createRandom } from './random.js';

export function createWorld(random) {
  const state = {
    difficulty: DIFFICULTIES.medium,
    maze: null,
    cellSize: 32,
    offsetX: 0,
    offsetY: 0,
    player: { x: 0, y: 0, px: 0, py: 0, tx: 0, ty: 0, moving: false },
    queuedDir: null,
    heldDir: null,
    pathQueue: [],
    visited: null,
    seen: null,
    steps: 0,
    elapsedMs: 0,
    started: false,
    running: false,
    won: false,
    embers: [],
    embersTaken: 0,
    flareActiveUntilMs: 0,
    flareCooldownUntilMs: 0,
    flareUsed: 0,
    particles: [],
    bumpMs: 0,
    nowMs: 0,
  };

  /** Lay out the maze in pixels and put the player on the start cell. */
  function layoutMaze() {
    const { cols, rows } = state.maze;
    state.cellSize = Math.max(16, Math.floor(Math.min(MAZE_VIEW.width / cols, MAZE_VIEW.height / rows)));
    state.offsetX = Math.floor((MAZE_VIEW.width - cols * state.cellSize) / 2);
    state.offsetY = Math.floor((MAZE_VIEW.height - rows * state.cellSize) / 2);
  }

  function cellCentre(cell) {
    return {
      x: state.offsetX + (cell.x + 0.5) * state.cellSize,
      y: state.offsetY + (cell.y + 0.5) * state.cellSize,
    };
  }

  /** Light the cells around the player: seen within the lantern's radius. */
  function lightAround() {
    const { cols, rows } = state.maze;
    const radius = state.difficulty.radius;
    const px = state.player.x;
    const py = state.player.y;
    const r = Math.ceil(radius);
    for (let y = Math.max(0, py - r); y <= Math.min(rows - 1, py + r); y += 1) {
      for (let x = Math.max(0, px - r); x <= Math.min(cols - 1, px + r); x += 1) {
        const dx = x - px;
        const dy = y - py;
        if (dx * dx + dy * dy <= radius * radius) state.seen[y * cols + x] = 1;
      }
    }
  }

  function markVisited(cell) {
    const index = cell.y * state.maze.cols + cell.x;
    if (!state.visited[index]) {
      state.visited[index] = 1;
      lightAround();
    }
  }

  function collectEmber(cell) {
    for (const ember of state.embers) {
      if (!ember.taken && ember.x === cell.x && ember.y === cell.y) {
        ember.taken = true;
        state.embersTaken += 1;
        const centre = cellCentre(cell);
        burst(centre.x, centre.y, '#ff8c42', 14);
        return true;
      }
    }
    return false;
  }

  function burst(x, y, colour, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 140;
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: 0.7 + Math.random() * 0.5,
        age: 0,
        colour,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function winBurst() {
    const centre = cellCentre(state.maze.exit);
    for (const colour of ['#ffd700', '#ffb703', '#fff3c4', '#ff8c42', '#4fc3f7']) {
      burst(centre.x, centre.y, colour, 22);
    }
  }

  function arrive() {
    const player = state.player;
    player.x = player.tx;
    player.y = player.ty;
    const centre = cellCentre(player);
    player.px = centre.x;
    player.py = centre.y;
    player.moving = false;
    state.steps += 1;
    markVisited(player);
    const gotEmber = collectEmber(player);
    if (player.x === state.maze.exit.x && player.y === state.maze.exit.y) {
      state.won = true;
      state.running = false;
      winBurst();
      return { won: true, ember: gotEmber };
    }
    return { won: false, ember: gotEmber };
  }

  /** Start walking to the neighbouring cell in `dir`, when its wall is open. */
  function startStep(dir) {
    const player = state.player;
    if (player.moving || state.won) return false;
    if (!isOpen(state.maze, player, dir)) return false;
    player.tx = player.x + dir.dx;
    player.ty = player.y + dir.dy;
    player.moving = true;
    if (!state.started) {
      state.started = true;
      state.running = true;
    }
    return true;
  }

  /** The next step to take: the click-to-move path first, then the held or queued key. */
  function nextStep() {
    if (state.pathQueue.length > 0) {
      const next = state.pathQueue[0];
      const dx = next.x - state.player.x;
      const dy = next.y - state.player.y;
      state.pathQueue.shift();
      const dir = { dx, dy };
      return startStep(dir) ? 'path' : null;
    }
    for (const dir of [state.queuedDir, state.heldDir]) {
      if (dir && startStep(dir)) {
        state.queuedDir = null;
        return 'key';
      }
    }
    state.queuedDir = null;
    return null;
  }

  return {
    state,

    /** Build a fresh maze of `difficultyKey` from `seed`. */
    newMaze(difficultyKey, seed) {
      state.difficulty = DIFFICULTIES[difficultyKey] ?? DIFFICULTIES.medium;
      state.maze = generateMaze(state.difficulty.cols, state.difficulty.rows, createRandom(seed));
      layoutMaze();
      const start = cellCentre(state.maze.start);
      state.player = { x: 0, y: 0, px: start.x, py: start.y, tx: 0, ty: 0, moving: false };
      state.queuedDir = null;
      state.heldDir = null;
      state.pathQueue = [];
      state.visited = new Uint8Array(state.maze.cols * state.maze.rows);
      state.seen = new Uint8Array(state.maze.cols * state.maze.rows);
      state.steps = 0;
      state.elapsedMs = 0;
      state.started = false;
      state.running = false;
      state.won = false;
      state.embersTaken = 0;
      state.flareActiveUntilMs = 0;
      state.flareCooldownUntilMs = 0;
      state.flareUsed = 0;
      state.particles = [];
      state.bumpMs = 0;
      state.nowMs = 0;
      const emberCells = pickEmberCells(state.maze, state.difficulty.embers, 6, createRandom(seed ^ 0x9e3779b9));
      state.embers = emberCells.map((c) => ({ x: c.x, y: c.y, taken: false }));
      markVisited(state.maze.start);
      lightAround();
    },

    /** One fixed simulation step. Returns { won, ember, bumped } for sounds and announcements. */
    step(dt) {
      state.nowMs += dt * 1000;
      if (state.running && !state.won) state.elapsedMs += dt * 1000;
      if (state.bumpMs > 0) state.bumpMs -= dt * 1000;
      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const p = state.particles[i];
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 160 * dt;
        if (p.age >= p.life) state.particles.splice(i, 1);
      }
      const player = state.player;
      if (player.moving) {
        const centre = cellCentre({ x: player.tx, y: player.ty });
        const speed = WALK_SPEED * state.cellSize * dt;
        const dx = centre.x - player.px;
        const dy = centre.y - player.py;
        const dist = Math.hypot(dx, dy);
        if (dist <= speed) {
          const result = arrive();
          if (result.won) return { ...result, arrived: true };
          nextStep();
          return { ...result, arrived: true };
        }
        player.px += (dx / dist) * speed;
        player.py += (dy / dist) * speed;
        return { won: false, ember: false, bumped: false, arrived: false };
      }
      nextStep();
      return { won: false, ember: false, bumped: false, arrived: false };
    },

    /** Queue a direction from the keyboard; a wall bump shakes and thuds. */
    pressDirection(dir) {
      state.pathQueue = [];
      state.heldDir = dir;
      state.queuedDir = dir;
      if (!state.player.moving && !isOpen(state.maze, state.player, dir) && !state.won) {
        state.bumpMs = 160;
        return { bumped: true };
      }
      return { bumped: false };
    },

    releaseDirection(dir) {
      if (state.heldDir === dir) state.heldDir = null;
    },

    /** Walk to `cell` along the shortest route, when it can be reached. */
    clickCell(cell) {
      if (state.won || state.player.moving) {
        // A click while walking re-routes from the cell being walked to.
        if (!state.won) {
          const from = { x: state.player.tx, y: state.player.ty };
          const path = shortestPath(state.maze, from, cell);
          if (path.length > 0) state.pathQueue = path;
          return path.length > 0;
        }
        return false;
      }
      const path = shortestPath(state.maze, state.player, cell);
      if (path.length === 0) return false;
      state.pathQueue = path;
      if (!state.started) {
        state.started = true;
        state.running = true;
      }
      return true;
    },

    /** The flare: the whole maze lights up for a few seconds, at the cost of added time. */
    flare() {
      if (state.won || state.nowMs < state.flareCooldownUntilMs) return false;
      state.flareActiveUntilMs = state.nowMs + FLARE.revealSeconds * 1000;
      state.flareCooldownUntilMs = state.nowMs + FLARE.cooldownSeconds * 1000;
      state.elapsedMs += FLARE.timePenaltySeconds * 1000;
      state.flareUsed += 1;
      const { cols, rows } = state.maze;
      state.seen.fill(1, 0, cols * rows);
      return true;
    },

    /** The one route from the start to the exit, for the autopilot and the tests. */
    solutionPath() {
      return shortestPath(state.maze, state.maze.start, state.maze.exit);
    },

    /** Walk the given path instantly, stamping time as if each cell took `secondsPerCell`. */
    fastForward(path, secondsPerCell) {
      for (const cell of path) {
        state.player.x = cell.x;
        state.player.y = cell.y;
        const centre = cellCentre(cell);
        state.player.px = centre.x;
        state.player.py = centre.y;
        state.player.tx = cell.x;
        state.player.ty = cell.y;
        state.steps += 1;
        state.elapsedMs += secondsPerCell * 1000;
        markVisited(cell);
        collectEmber(cell);
      }
      state.started = true;
      state.running = true;
      if (state.player.x === state.maze.exit.x && state.player.y === state.maze.exit.y) {
        state.won = true;
        state.running = false;
        winBurst();
      }
    },

    /** How much of the maze the player has set foot on, as a percentage. */
    exploredPercent() {
      let visited = 0;
      for (let i = 0; i < state.visited.length; i += 1) visited += state.visited[i];
      return Math.round((visited / state.visited.length) * 100);
    },

    /** Stars for the finished run: fast enough for par, and every ember found. */
    stars() {
      if (!state.won) return 0;
      let stars = 1;
      if (state.elapsedMs <= state.difficulty.par * 1000) stars += 1;
      if (state.embersTaken === state.embers.length) stars += 1;
      return Math.min(3, stars);
    },

    cellCentre,
  };
}
