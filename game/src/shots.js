// The screenshot scenes behind ?shot=start|play|wave|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, steered by a simple autopilot, so
// the frame is what a short game really looks like and the same seed always gives the same
// frame. The play pilot chases cores, keeps its distance and shoots the nearest drone; the
// play and wave scenes keep the busiest frame seen. The end pilot first plays well, then
// freezes and never fires, so the drones close in as they would on a hurried player.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 24;
const WAVE_SECONDS = 52;
const END_LIMIT_SECONDS = 300;
const SAMPLE = STEP;

function nearestEnemy(state) {
  let best = null;
  let bestD = Infinity;
  for (const enemy of state.enemies) {
    const d = Math.hypot(enemy.x - state.player.x, enemy.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = enemy;
    }
  }
  return { enemy: best, dist: bestD };
}

function nearestCore(state) {
  let best = null;
  let bestD = Infinity;
  for (const core of state.cores) {
    const d = Math.hypot(core.x - state.player.x, core.y - state.player.y);
    if (d < bestD) {
      bestD = d;
      best = core;
    }
  }
  return { core: best, dist: bestD };
}

/** A decent player: chase cores, keep clear of drones, shoot the nearest one. */
function autopilotPlay(state) {
  const player = state.player;
  const { enemy, dist: enemyDist } = nearestEnemy(state);
  const { core, dist: coreDist } = nearestCore(state);
  let tx = FIELD.width / 2;
  let ty = FIELD.height / 2;
  if (core && coreDist < 320) {
    tx = core.x;
    ty = core.y;
  } else if (enemy) {
    tx = enemy.x;
    ty = enemy.y;
  }
  let mx = tx - player.x;
  let my = ty - player.y;
  if (enemy && enemyDist < 110) {
    // Back away from the nearest drone.
    mx = player.x - enemy.x;
    my = player.y - enemy.y;
  }
  const len = Math.hypot(mx, my) || 1;
  const moveVec = { x: mx / len, y: my / len };
  const aimPoint = enemy ? { x: enemy.x, y: enemy.y } : { x: player.x, y: player.y - 100 };
  const firing = enemy !== null && enemyDist < 560;
  return { move: () => moveVec, aim: () => aimPoint, firing: () => firing };
}

function autopilotEnd(state) {
  const zero = { x: 0, y: 0 };
  return {
    move: () => zero,
    aim: () => ({ x: state.player.x, y: state.player.y - 100 }),
    firing: () => false,
  };
}

/** A still player: no input at all (used only to settle the title backdrop). */
function autopilotStill() {
  const zero = { x: 0, y: 0 };
  return {
    move: () => zero,
    aim: () => ({ x: FIELD.width / 2, y: FIELD.height / 2 - 100 }),
    firing: () => false,
  };
}

/**
 * Set `world` to the named scene (start, play, wave or end; any other name is start) and
 * return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'wave' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) world.step(SAMPLE, autopilotStill(), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'wave' ? WAVE_SECONDS : PLAY_SECONDS;
  if (name === 'end') {
    // Score first like a real player, then fall apart: the game-over panel must show a
    // real final score, not 0.
    for (let index = 0; index < 18 / SAMPLE; index += 1) {
      if (world.step(SAMPLE, autopilotPlay(world.state), false) & EVENT_OVER) break;
    }
    for (let index = 0; index < END_LIMIT_SECONDS / SAMPLE; index += 1) {
      if (world.step(SAMPLE, autopilotEnd(world.state), false) & EVENT_OVER) break;
    }
  } else {
    // Play it out with the good pilot, but keep the busiest frame seen: the frame with
    // the most drones on screen mid-wave, bullets in the air — a real fight, not a mop-up
    // or a wave banner. The state is plain data, so the snapshot restores exactly.
    let bestCount = -1;
    let bestSnap = null;
    for (let index = 0; index < limit / SAMPLE; index += 1) {
      if (world.step(SAMPLE, autopilotPlay(world.state), false) & EVENT_OVER) break;
      const state = world.state;
      if (state.elapsed > 8 && state.waveState === 'active' && state.enemies.length > bestCount) {
        bestCount = state.enemies.length;
        bestSnap = structuredClone(state);
      }
    }
    if (bestSnap !== null) {
      for (const key of Object.keys(world.state)) delete world.state[key];
      Object.assign(world.state, bestSnap);
    }
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
