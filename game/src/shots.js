// Screenshot scenes behind ?shot=cover|collapse|flight. Each plays the real
// rules forward from a fresh world for a fixed number of steps, so the frame
// is what a short game really looks like, and the same scene always gives
// the same frame (no randomness is used while staging).

import { CANNON, STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';
import { EVENT_STAR } from './world.js';

function settle(world, seconds) {
  for (let i = 0; i < seconds / STEP; i += 1) world.step(STEP, () => {});
}

function aimAt(world, tx, ty) {
  world.state.cannonAngle = Math.atan2(ty - CANNON.y, tx - CANNON.x);
}

/**
 * Set `world` to the named scene (cover, collapse or flight; any other name
 * is cover) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset('challenge');
  if (name === 'collapse') {
    // Tower + a few props, then a cannonball straight into the tower's base.
    world.buildBridge();
    settle(world, 1.5);
    aimAt(world, 560, 620);
    world.fire();
    settle(world, 2.2);
    aimAt(world, 560, 560);
    world.fire();
    settle(world, 2.0);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'flight') {
    // A cannonball mid-flight toward the top pedestal, plus one star already
    // knocked loose and falling.
    settle(world, 1.0);
    aimAt(world, 1050, 380);
    world.fire();
    settle(world, 0.55);
    const star = world.state.stars[1];
    star.x += 30;
    star.y -= 4;
    star.vx = 260;
    star.vy = -60;
    star.asleep = false;
    settle(world, 0.35);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // Cover: the fresh challenge scene — log-cabin tower, three stars on their
  // pedestals, cannon ready — settled so everything is at rest.
  settle(world, 2.0);
  return { screen: SCREEN_PLAY, best: 0 };
}
