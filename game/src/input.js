// Keyboard and mouse input. Arrow keys and WASD walk; a click on a maze cell walks the
// shortest route there. Enter or Space confirms, Escape or P pauses, F lights the flare,
// M mutes. Actions are taken once per press; directions are held.

import { DIRS } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_FLARE = 4;
export const ACTION_MUTE = 8;

const KEY_DIRS = {
  ArrowUp: DIRS[0], KeyW: DIRS[0],
  ArrowRight: DIRS[1], KeyD: DIRS[1],
  ArrowDown: DIRS[2], KeyS: DIRS[2],
  ArrowLeft: DIRS[3], KeyA: DIRS[3],
};

export function createInput(canvas, onCellClick) {
  let actions = 0;
  const heldDirs = new Set();
  let lastDir = null;

  function pressDirection(dir) {
    heldDirs.add(dir.key);
    lastDir = dir;
    return dir;
  }

  function onKeyDown(event) {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      event.preventDefault();
      if (!event.repeat) pressDirection(dir);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (event.code === 'Escape' || event.code === 'KeyP') {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyF') {
      if (!event.repeat) actions |= ACTION_FLARE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    }
  }

  function onKeyUp(event) {
    const dir = KEY_DIRS[event.code];
    if (dir) {
      heldDirs.delete(dir.key);
      if (lastDir === dir) {
        lastDir = null;
        for (const key of heldDirs) {
          lastDir = DIRS.find((d) => d.key === key) ?? null;
        }
      }
    }
  }

  function onClick(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    onCellClick(x, y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('click', onClick);

  return {
    /** The direction to walk now: the latest held key, or null. */
    direction() {
      return lastDir;
    },
    /** Actions pressed since the last read, each reported once. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
