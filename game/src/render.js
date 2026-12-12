// Everything the player sees: the maze canvas, the minimap, and the sidebar numbers.
// The maze is drawn cell by cell; the lantern cuts a pool of light out of the dark, the
// exit glows gold, and the minimap fills in as the player explores.

import { MAZE_VIEW, PALETTE, WALL } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WIN = 'win';

/** mm:ss.t, the run clock as the player reads it. */
export function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 100));
  const minutes = Math.floor(total / 600);
  const seconds = Math.floor((total % 600) / 10);
  const tenths = total % 10;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function createRenderer(canvas, mapCanvas, hud) {
  const ctx = canvas.getContext('2d');
  const mapCtx = mapCanvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = MAZE_VIEW.width * dpr;
  canvas.height = MAZE_VIEW.height * dpr;
  ctx.scale(dpr, dpr);

  function cellRect(state, cell) {
    return {
      x: state.offsetX + cell.x * state.cellSize,
      y: state.offsetY + cell.y * state.cellSize,
      size: state.cellSize,
    };
  }

  function isLit(state, cell, preview) {
    if (preview) return true;
    const index = cell.y * state.maze.cols + cell.x;
    return state.seen[index] === 1;
  }

  function drawFloorAndWalls(state, preview) {
    const { cols, rows, walls } = state.maze;
    const size = state.cellSize;
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const index = y * cols + x;
        if (!preview && state.seen[index] !== 1) continue;
        const rect = cellRect(state, { x, y });
        ctx.fillStyle = preview
          ? PALETTE.floorSeen
          : state.visited[index] === 1 ? PALETTE.floorVisited : PALETTE.floorSeen;
        ctx.fillRect(rect.x, rect.y, rect.size, rect.size);
        if (!preview && state.visited[index] === 1) {
          ctx.fillStyle = PALETTE.trail;
          ctx.beginPath();
          ctx.arc(rect.x + rect.size / 2, rect.y + rect.size / 2, Math.max(1.5, size * 0.05), 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // Walls: each cell draws its north and west edges once, so shared walls draw once.
    ctx.fillStyle = PALETTE.wall;
    const t = Math.max(3, size * 0.12);
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const index = y * cols + x;
        if (!preview && state.seen[index] !== 1) continue;
        const rect = cellRect(state, { x, y });
        const w = walls[index];
        if (w & WALL.north) {
          ctx.fillStyle = PALETTE.wallTop;
          ctx.fillRect(rect.x, rect.y, rect.size, t);
          ctx.fillStyle = PALETTE.wall;
          ctx.fillRect(rect.x, rect.y + t, rect.size, t * 0.7);
        }
        if (w & WALL.west) {
          ctx.fillStyle = PALETTE.wallTop;
          ctx.fillRect(rect.x, rect.y, t, rect.size);
        }
      }
    }
    // Outer south and east borders.
    ctx.fillStyle = PALETTE.wallTop;
    for (let x = 0; x < cols; x += 1) {
      const index = (rows - 1) * cols + x;
      if (!preview && state.seen[index] !== 1) continue;
      const rect = cellRect(state, { x, y: rows - 1 });
      if (walls[index] & WALL.south) ctx.fillRect(rect.x, rect.y + rect.size - t, rect.size, t);
    }
    for (let y = 0; y < rows; y += 1) {
      const index = y * cols + (cols - 1);
      if (!preview && state.seen[index] !== 1) continue;
      const rect = cellRect(state, { x: cols - 1, y });
      if (walls[index] & WALL.east) ctx.fillRect(rect.x + rect.size - t, rect.y, t, rect.size);
    }
  }

  function drawExit(state, nowMs, preview) {
    const exit = state.maze.exit;
    if (!preview && !isLit(state, exit, false) && state.flareActiveUntilMs <= state.nowMs) return;
    const rect = cellRect(state, exit);
    const cx = rect.x + rect.size / 2;
    const cy = rect.y + rect.size / 2;
    const pulse = 0.75 + 0.25 * Math.sin(nowMs / 300);
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, rect.size * 0.9 * pulse);
    glow.addColorStop(0, 'rgba(255, 215, 0, 0.85)');
    glow.addColorStop(0.5, 'rgba(255, 183, 3, 0.28)');
    glow.addColorStop(1, 'rgba(255, 183, 3, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - rect.size, cy - rect.size, rect.size * 2, rect.size * 2);
    // A golden doorway: an arch with light spilling out.
    const w = rect.size * 0.52;
    const h = rect.size * 0.66;
    ctx.fillStyle = PALETTE.exitCore;
    ctx.beginPath();
    ctx.moveTo(cx - w / 2, cy + h / 2);
    ctx.lineTo(cx - w / 2, cy - h / 4);
    ctx.arc(cx, cy - h / 4, w / 2, Math.PI, 0);
    ctx.lineTo(cx + w / 2, cy + h / 2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.exit;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawEmbers(state, nowMs, preview) {
    for (const ember of state.embers) {
      if (ember.taken || (!preview && !isLit(state, ember, false))) continue;
      const rect = cellRect(state, ember);
      const cx = rect.x + rect.size / 2;
      const cy = rect.y + rect.size / 2;
      const flicker = 0.7 + 0.3 * Math.sin(nowMs / 180 + ember.x * 2 + ember.y);
      const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, rect.size * 0.55);
      glow.addColorStop(0, `rgba(255, 140, 66, ${0.8 * flicker})`);
      glow.addColorStop(1, 'rgba(255, 140, 66, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - rect.size / 2, cy - rect.size / 2, rect.size, rect.size);
      ctx.fillStyle = PALETTE.ember;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(3, rect.size * 0.14), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPlayer(state, nowMs) {
    const player = state.player;
    const radius = state.cellSize * state.difficulty.radius * 1.25;
    const flicker = 1 + 0.06 * Math.sin(nowMs / 140) + 0.04 * Math.sin(nowMs / 47);
    const glow = ctx.createRadialGradient(player.px, player.py, 4, player.px, player.py, radius * flicker);
    glow.addColorStop(0, 'rgba(255, 209, 102, 0.65)');
    glow.addColorStop(0.5, 'rgba(255, 183, 3, 0.22)');
    glow.addColorStop(1, 'rgba(255, 183, 3, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(player.px - radius * 1.1, player.py - radius * 1.1, radius * 2.2, radius * 2.2);
    // The lantern-bearer: a warm core with a bright flame.
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(player.px, player.py, Math.max(6, state.cellSize * 0.24), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.player;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.px, player.py, Math.max(10, state.cellSize * 0.34), 0, Math.PI * 2);
    ctx.stroke();
  }

  // Darkness that deepens with distance from the lantern: transparent near the player,
  // nearly opaque beyond the lantern's reach. It only darkens — the maze beneath stays
  // drawn, so the pool of light always shows the corridors around the player.
  function drawFog(state, preview) {
    if (preview || state.flareActiveUntilMs > state.nowMs) return;
    const player = state.player;
    const radius = state.cellSize * state.difficulty.radius * 1.25;
    const shade = ctx.createRadialGradient(player.px, player.py, radius * 0.35, player.px, player.py, radius);
    shade.addColorStop(0, 'rgba(4, 5, 9, 0)');
    shade.addColorStop(0.7, 'rgba(4, 5, 9, 0.35)');
    shade.addColorStop(1, 'rgba(4, 5, 9, 0.96)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, MAZE_VIEW.width, MAZE_VIEW.height);
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, 1 - p.age / p.life);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(state) {
    const { cols, rows } = state.maze;
    const width = mapCanvas.width;
    const height = mapCanvas.height;
    const cell = Math.floor(Math.min(width / cols, height / rows));
    const ox = Math.floor((width - cols * cell) / 2);
    const oy = Math.floor((height - rows * cell) / 2);
    mapCtx.fillStyle = PALETTE.unseen;
    mapCtx.fillRect(0, 0, width, height);
    for (let y = 0; y < rows; y += 1) {
      for (let x = 0; x < cols; x += 1) {
        const index = y * cols + x;
        if (state.seen[index] !== 1) continue;
        mapCtx.fillStyle = state.visited[index] === 1 ? '#ffb703' : '#3a4158';
        mapCtx.fillRect(ox + x * cell, oy + y * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
      }
    }
    const exitIndex = state.maze.exit.y * cols + state.maze.exit.x;
    if (state.seen[exitIndex] === 1 || state.flareActiveUntilMs > state.nowMs) {
      mapCtx.fillStyle = PALETTE.exit;
      mapCtx.fillRect(ox + state.maze.exit.x * cell - 1, oy + state.maze.exit.y * cell - 1, cell + 2, cell + 2);
    }
    for (const ember of state.embers) {
      if (ember.taken) continue;
      const index = ember.y * cols + ember.x;
      if (state.seen[index] !== 1) continue;
      mapCtx.fillStyle = PALETTE.ember;
      mapCtx.fillRect(ox + ember.x * cell, oy + ember.y * cell, Math.max(1, cell - 1), Math.max(1, cell - 1));
    }
    mapCtx.fillStyle = '#ffffff';
    mapCtx.beginPath();
    mapCtx.arc(ox + (state.player.x + 0.5) * cell, oy + (state.player.y + 0.5) * cell, Math.max(2, cell * 0.45), 0, Math.PI * 2);
    mapCtx.fill();
  }

  function updateHud(state, screen) {
    hud.time.textContent = formatTime(state.elapsedMs);
    hud.steps.textContent = String(state.steps);
    hud.explored.textContent = `${exploredPercent(state)}%`;
    hud.embers.textContent = `${state.embersTaken}/${state.embers.length}`;
    if (state.flareCooldownUntilMs > state.nowMs) {
      const left = Math.ceil((state.flareCooldownUntilMs - state.nowMs) / 1000);
      hud.flareButton.disabled = true;
      hud.flareButton.textContent = `Flare recharging… ${left}s`;
    } else {
      hud.flareButton.disabled = screen !== SCREEN_PLAY;
      hud.flareButton.textContent = 'Flare (F) · +10s';
    }
    hud.newButton.disabled = false;
  }

  function exploredPercent(state) {
    let visited = 0;
    for (let i = 0; i < state.visited.length; i += 1) visited += state.visited[i];
    return Math.round((visited / state.visited.length) * 100);
  }

  return {
    draw(state, screen) {
      const nowMs = state.nowMs;
      // On the title screen the maze is a backdrop: the whole maze shows, dimly, so the
      // game reads at a glance before the run starts. In play the fog hides the unseen.
      const preview = screen === SCREEN_TITLE;
      ctx.save();
      if (state.bumpMs > 0) {
        ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 6);
      }
      ctx.fillStyle = PALETTE.backdrop;
      ctx.fillRect(-10, -10, MAZE_VIEW.width + 20, MAZE_VIEW.height + 20);
      drawFloorAndWalls(state, preview);
      drawExit(state, nowMs, preview);
      drawEmbers(state, nowMs, preview);
      drawPlayer(state, nowMs);
      drawFog(state, preview);
      drawParticles(state);
      ctx.restore();
      drawMinimap(state);
      updateHud(state, screen);
    },
  };
}
