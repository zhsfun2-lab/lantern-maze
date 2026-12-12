// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh maze for a fixed share of the solution, steered by the shortest
// route, so the frame is what a real run looks like and the same seed always gives the
// same frame. The start scene shows the title over a fresh maze; the play scene is
// mid-run with the map half filled; the end scene is the win screen.

import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

/** Seconds each walked cell is stamped with, so the staged clocks read like real runs. */
const SECONDS_PER_CELL = 0.42;

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return
 * the screen to draw over it.
 */
export function stageShot(name, world) {
  if (name === 'play') {
    const path = world.solutionPath();
    const walked = path.slice(0, Math.floor(path.length * 0.45));
    world.fastForward(walked, SECONDS_PER_CELL);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    const path = world.solutionPath();
    world.fastForward(path, SECONDS_PER_CELL);
    return { screen: SCREEN_WIN };
  }
  return { screen: SCREEN_TITLE };
}
