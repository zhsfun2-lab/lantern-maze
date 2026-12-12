// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and win.
//
// ?seed=N fixes the maze. ?shot=start|play|end (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, DIFFICULTIES, SOUND_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_FLARE, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, formatTime } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const difficultyParam = params.get('difficulty');
const difficulty = DIFFICULTIES[difficultyParam] ? difficultyParam : 'medium';

const canvas = document.getElementById('game');
const mapCanvas = document.getElementById('map');
const status = document.getElementById('status');
const hud = {
  time: document.getElementById('hud-time'),
  steps: document.getElementById('hud-steps'),
  explored: document.getElementById('hud-explored'),
  embers: document.getElementById('hud-embers'),
  flareButton: document.getElementById('btn-flare'),
  newButton: document.getElementById('btn-new'),
};
const titleScreen = document.getElementById('screen-title');
const winScreen = document.getElementById('screen-win');
const pauseScreen = document.getElementById('screen-pause');
const winStats = document.getElementById('win-stats');
const winStars = document.getElementById('win-stars');
const titleBest = document.getElementById('title-best');
const difficultySelect = document.getElementById('difficulty');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas, mapCanvas, hud);
const audio = createAudio();
world.newMaze(difficulty, seed);

function readBest(key) {
  try {
    return JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}')[key] ?? null;
  } catch {
    return null;
  }
}

function saveBest(key, ms) {
  try {
    const best = JSON.parse(window.localStorage.getItem(BEST_KEY) ?? '{}');
    if (best[key] === undefined || ms < best[key]) {
      best[key] = ms;
      window.localStorage.setItem(BEST_KEY, JSON.stringify(best));
    }
    return best[key];
  } catch {
    return ms;
  }
}

function readSound() {
  try {
    return window.localStorage.getItem(SOUND_KEY) === 'off';
  } catch {
    return false;
  }
}

function saveSound(off) {
  try {
    window.localStorage.setItem(SOUND_KEY, off ? 'off' : 'on');
  } catch {
    // Storage can be off: the choice then lasts this visit only.
  }
}

audio.setMuted(readSound());
document.getElementById('btn-sound').textContent = audio.isMuted() ? 'Sound: off (M)' : 'Sound: on (M)';
difficultySelect.value = difficulty;

function showOnly(element) {
  for (const screen of [titleScreen, winScreen, pauseScreen]) {
    screen.classList.toggle('hidden', screen !== element);
  }
}

function refreshTitleBest() {
  const best = readBest(world.state.difficulty.key);
  titleBest.textContent = best === null
    ? 'No finished run yet on this difficulty — set the first best time.'
    : `Best on ${world.state.difficulty.name}: ${formatTime(best)}`;
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (scene.screen === SCREEN_TITLE) {
    refreshTitleBest();
    showOnly(titleScreen);
  } else if (scene.screen === SCREEN_WIN) {
    fillWinScreen();
    showOnly(winScreen);
  } else {
    showOnly(null);
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function fillWinScreen() {
  const state = world.state;
  const stars = world.stars();
  winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  const best = saveBest(state.difficulty.key, state.elapsedMs);
  winStats.innerHTML = [
    `Time <strong>${formatTime(state.elapsedMs)}</strong> (best ${formatTime(best)})`,
    `Steps <strong>${state.steps}</strong>`,
    `Embers <strong>${state.embersTaken}/${state.embers.length}</strong>`,
    `Explored <strong>${world.exploredPercent()}%</strong>`,
    `Flares used <strong>${state.flareUsed}</strong>`,
  ].map((line) => `<div>${line}</div>`).join('');
}

function runGame() {
  const input = createInput(canvas, (x, y) => {
    const state = world.state;
    const cellX = Math.floor((x - state.offsetX) / state.cellSize);
    const cellY = Math.floor((y - state.offsetY) / state.cellSize);
    if (cellX < 0 || cellX >= state.maze.cols || cellY < 0 || cellY >= state.maze.rows) return;
    if (screen === SCREEN_PLAY) world.clickCell({ x: cellX, y: cellY });
  });
  let screen = SCREEN_TITLE;
  let activeDir = null;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.newMaze(difficultySelect.value, Math.floor(Math.random() * 4294967296));
    refreshTitleBest();
    showOnly(null);
    screen = SCREEN_PLAY;
    announce(`Playing ${world.state.difficulty.name}. Find the golden exit.`);
  }

  function endGame() {
    screen = SCREEN_WIN;
    fillWinScreen();
    showOnly(winScreen);
    audio.win();
    announce(`Finished in ${formatTime(world.state.elapsedMs)} with ${world.state.steps} steps.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      audio.setMuted(!audio.isMuted());
      saveSound(audio.isMuted());
      document.getElementById('btn-sound').textContent = audio.isMuted() ? 'Sound: off (M)' : 'Sound: on (M)';
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_WIN)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      showOnly(pauseScreen);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      showOnly(null);
      announce('Playing.');
    } else if (actions & ACTION_FLARE && screen === SCREEN_PLAY) {
      if (world.flare()) audio.flare();
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const dir = input.direction();
    if (dir !== activeDir) {
      if (activeDir) world.releaseDirection(activeDir);
      activeDir = dir;
      if (dir) {
        const result = world.pressDirection(dir);
        if (result.bumped) audio.bump();
      }
    }
    const events = world.step(STEP);
    if (events.arrived) audio.step();
    if (events.ember) audio.ember();
    if (events.won) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Off the play screen the world does not step, so the clock that drives the lantern
    // flicker and the exit pulse is advanced here instead; in play, step() advances it.
    if (screen !== SCREEN_PLAY) world.state.nowMs += 16;
    renderer.draw(world.state, screen);
  }

  document.getElementById('btn-start').addEventListener('click', () => {
    audio.unlock();
    startGame();
  });
  document.getElementById('btn-win-again').addEventListener('click', () => startGame());
  document.getElementById('btn-win-new').addEventListener('click', () => {
    showOnly(titleScreen);
    screen = SCREEN_TITLE;
    refreshTitleBest();
  });
  document.getElementById('btn-resume').addEventListener('click', () => {
    screen = SCREEN_PLAY;
    showOnly(null);
  });
  document.getElementById('btn-restart').addEventListener('click', () => startGame());
  hud.newButton.addEventListener('click', () => startGame());
  hud.flareButton.addEventListener('click', () => {
    if (screen === SCREEN_PLAY && world.flare()) audio.flare();
  });
  document.getElementById('btn-sound').addEventListener('click', () => {
    audio.setMuted(!audio.isMuted());
    saveSound(audio.isMuted());
    document.getElementById('btn-sound').textContent = audio.isMuted() ? 'Sound: off (M)' : 'Sound: on (M)';
  });
  difficultySelect.addEventListener('change', () => {
    world.newMaze(difficultySelect.value, Math.floor(Math.random() * 4294967296));
    refreshTitleBest();
  });

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      showOnly(pauseScreen);
      announce('Paused.');
    }
  });

  refreshTitleBest();
  announce('The Lantern Maze. Press Enter or click Start to play.');
  requestAnimationFrame(frame);
}

// A handle for the automated play-test: the world and its solution route.
window.__lantern = { world, formatTime };
if (shot) runShot(shot);
else runGame();
