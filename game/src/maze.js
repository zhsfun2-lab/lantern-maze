// Maze generation and route-finding. A maze is a grid of cells; each cell holds wall bits
// (see WALL in config.js). The generator carves one perfect maze — every cell reachable,
// exactly one route between any two cells — so every maze is solvable and every wrong turn
// is a real detour, not a dead wall.

import { DIRS, WALL } from './config.js';
import { randomInt, shuffle } from './random.js';

/** Carve a perfect maze of `cols` by `rows` cells with the seeded generator. */
export function generateMaze(cols, rows, random) {
  const walls = new Uint8Array(cols * rows).fill(WALL.north | WALL.east | WALL.south | WALL.west);
  const seen = new Uint8Array(cols * rows);
  const stack = [{ x: 0, y: 0 }];
  seen[0] = 1;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const closed = shuffle(random, DIRS.filter((d) => {
      const nx = cell.x + d.dx;
      const ny = cell.y + d.dy;
      return nx >= 0 && nx < cols && ny >= 0 && ny < rows && !seen[ny * cols + nx];
    }));
    if (closed.length === 0) {
      stack.pop();
      continue;
    }
    const dir = closed[0];
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    walls[cell.y * cols + cell.x] &= ~dir.wall;
    walls[ny * cols + nx] &= ~dir.opposite;
    seen[ny * cols + nx] = 1;
    stack.push({ x: nx, y: ny });
  }
  return { cols, rows, walls, start: { x: 0, y: 0 }, exit: { x: cols - 1, y: rows - 1 } };
}

/** True when the wall between `cell` and its neighbour in `dir` is open. */
export function isOpen(maze, cell, dir) {
  return (maze.walls[cell.y * maze.cols + cell.x] & dir.wall) === 0;
}

/** The open neighbours of `cell`, each with the direction that reaches it. */
export function openNeighbours(maze, cell) {
  const out = [];
  for (const dir of DIRS) {
    const nx = cell.x + dir.dx;
    const ny = cell.y + dir.dy;
    if (nx < 0 || nx >= maze.cols || ny < 0 || ny >= maze.rows) continue;
    if (isOpen(maze, cell, dir)) out.push({ cell: { x: nx, y: ny }, dir });
  }
  return out;
}

/** Cells with exactly one open neighbour (plus the start): the maze's dead ends. */
export function deadEnds(maze) {
  const out = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if (x === maze.start.x && y === maze.start.y) continue;
      if (x === maze.exit.x && y === maze.exit.y) continue;
      if (openNeighbours(maze, { x, y }).length === 1) out.push({ x, y });
    }
  }
  return out;
}

/**
 * The shortest route from `from` to `to` as a list of cells, start excluded, end included.
 * Breadth-first search; a perfect maze has exactly one route, so this is the only route.
 */
export function shortestPath(maze, from, to) {
  const key = (c) => c.y * maze.cols + c.x;
  const cameFrom = new Map();
  const queue = [from];
  cameFrom.set(key(from), null);
  while (queue.length > 0) {
    const cell = queue.shift();
    if (cell.x === to.x && cell.y === to.y) break;
    for (const { cell: next } of openNeighbours(maze, cell)) {
      if (!cameFrom.has(key(next))) {
        cameFrom.set(key(next), cell);
        queue.push(next);
      }
    }
  }
  if (!cameFrom.has(key(to))) return [];
  const path = [];
  let cell = to;
  while (cell !== null && !(cell.x === from.x && cell.y === from.y)) {
    path.unshift(cell);
    cell = cameFrom.get(key(cell));
  }
  return path;
}

/** Manhattan distance between two cells, used to keep embers away from the start. */
export function cellDistance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

/** Pick `count` dead ends at least `minDistance` from the start, for the hidden embers. */
export function pickEmberCells(maze, count, minDistance, random) {
  const ends = shuffle(random, deadEnds(maze).filter((c) => cellDistance(c, maze.start) >= minDistance));
  return ends.slice(0, count);
}
