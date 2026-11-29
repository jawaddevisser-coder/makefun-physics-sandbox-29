// Crumble Yard world — bodies, presets, the challenge and the cannon.
// The tower preset is a log cabin: horizontal planks alternate direction
// layer by layer, with short vertical posts at the ends locking each layer
// to the one below, so no plank can slide out sideways on its own.

import { BODY, CANNON, CHALLENGE, FIELD, PALETTE, STEP } from './config.js';
import { explode, makeBody, stepPhysics } from './physics.js';

export const EVENT_STAR = 1;
export const EVENT_WIN = 2;
export const EVENT_LOSE = 4;
export const EVENT_FIRE = 8;

export function createWorld() {
  const state = {
    mode: 'challenge', // 'challenge' | 'sandbox'
    bodies: [],
    springs: [],
    stars: [],
    score: 0,
    ballsLeft: CHALLENGE.balls,
    ballsFired: 0,
    won: false,
    lost: false,
    gravity: 900,
    wind: 0,
    time: 0,
    message: '',
    cannonAngle: -0.5,
    grab: null, // { body, ox, oy } — mouse spring anchor
    springFirst: null, // first body picked for the Spring tool
    shake: 0,
  };

  function add(body) {
    state.bodies.push(body);
    return body;
  }

  function ground() {
    add(makeBody({ shape: 'box', x: FIELD.width / 2, y: FIELD.groundY + 30, hw: FIELD.width / 2 + 40, hh: 30, static: true, friction: 0.9, color: PALETTE.ground }));
  }

  /** One star pedestal: a single static block, never a stack that can topple. */
  function pedestal(x, topY) {
    const h = FIELD.groundY - topY;
    add(makeBody({ shape: 'box', x, y: topY + h / 2, hw: 26, hh: h / 2, static: true, friction: 0.6, color: PALETTE.pedestal }));
    const star = add(
      makeBody({
        shape: 'circle',
        x,
        y: topY - CHALLENGE.starRadius,
        radius: CHALLENGE.starRadius,
        mass: 0.6,
        friction: 0.3,
        restitution: 0.35,
        kind: 'star',
        color: PALETTE.star,
      }),
    );
    state.stars.push(star);
    return star;
  }

  function placeStars() {
    pedestal(880, 470);
    pedestal(1050, 380);
    pedestal(1190, 500);
  }

  function crate(x, y, angle = 0) {
    return add(
      makeBody({
        shape: 'box',
        x,
        y,
        hw: BODY.crate / 2,
        hh: BODY.crate / 2,
        angle,
        mass: 2,
        friction: 0.55,
        color: PALETTE.crate,
      }),
    );
  }

  function plank(x, y, angle = 0, w = BODY.plankW) {
    return add(
      makeBody({
        shape: 'box',
        x,
        y,
        hw: w / 2,
        hh: BODY.plankH / 2,
        angle,
        mass: 1.4,
        friction: 0.6,
        color: PALETTE.plank,
      }),
    );
  }

  function ball(x, y, r = BODY.ballRadius) {
    return add(
      makeBody({
        shape: 'circle',
        x,
        y,
        radius: r,
        mass: 1,
        friction: 0.4,
        restitution: 0.35,
        kind: 'ball',
        color: PALETTE.ball,
      }),
    );
  }

  function wheel(x, y) {
    return add(
      makeBody({
        shape: 'circle',
        x,
        y,
        radius: BODY.wheelRadius,
        mass: 2.5,
        friction: 0.7,
        restitution: 0.2,
        kind: 'wheel',
        color: PALETTE.wheel,
      }),
    );
  }

  /**
   * Brick-bond tower, 6 layers + cap. Even layers are two planks meeting at
   * the centre; odd layers are one plank that bridges the seam below, so
   * the stack interlocks. Every plank is fully supported by the layer
   * below it — no overhang: a plank whose end hangs past its support tips
   * off-centre, because the contact patch can only sit under the part
   * that actually rests on something, and the leftover lever arm leans
   * the whole tower a little more every step.
   */
  function buildTower(cx = 560, baseY = FIELD.groundY) {
    const H = BODY.plankH;
    for (let layer = 0; layer < 6; layer += 1) {
      const y = baseY - H / 2 - layer * H;
      if (layer % 2 === 0) {
        plank(cx - 37.5, y, 0, 75);
        plank(cx + 37.5, y, 0, 75);
      } else {
        plank(cx, y, 0, 150);
      }
    }
    plank(cx, baseY - 6 * H - H / 2, 0, 90);
  }

  function buildBridge() {
    // Deck of five planks on two long beams, the beams carried by two
    // 3-crate stacks. Every deck plank rests on both beams.
    const x0 = 420;
    const x1 = 860;
    for (let i = 0; i < 5; i += 1) {
      const x = x0 + ((x1 - x0) * i) / 4;
      plank(x, 520, 0, 100);
    }
    plank(640, 536, 0, 500);
    plank(640, 552, 0, 500);
    for (const sx of [380, 900]) {
      crate(sx, FIELD.groundY - 22);
      crate(sx, FIELD.groundY - 66);
      crate(sx, FIELD.groundY - 110);
    }
    ball(640, 470, 18);
  }

  function buildCart() {
    const cx = 640;
    const cy = FIELD.groundY - 60;
    const bed = plank(cx, cy - 26, 0, 170);
    const w1 = wheel(cx - 58, cy);
    const w2 = wheel(cx + 58, cy);
    state.springs.push({ a: bed, b: w1, rest: 66 });
    state.springs.push({ a: bed, b: w2, rest: 66 });
    crate(cx - 30, cy - 62);
    crate(cx + 32, cy - 62, 0.15);
    ball(cx, cy - 120, 16);
  }

  function buildRamp() {
    // One long plank leaning on a 3-crate stack: low end near the ground,
    // high end carried by the crates. A ball at the top rolls down it.
    plank(950, 586, -0.39, 280);
    crate(1080, FIELD.groundY - 22);
    crate(1080, FIELD.groundY - 66);
    crate(1080, FIELD.groundY - 110);
    crate(860, FIELD.groundY - 22);
    ball(1060, 470, 18);
    wheel(760, FIELD.groundY - 30);
  }

  function clearProps() {
    state.bodies = state.bodies.filter((b) => b.static || b.kind === 'star');
    state.springs = [];
    state.stars = state.stars.filter((s) => !s.dead);
    state.grab = null;
    state.springFirst = null;
  }

  function reset(mode = state.mode) {
    state.mode = mode;
    state.bodies = [];
    state.springs = [];
    state.stars = [];
    state.score = 0;
    state.ballsLeft = mode === 'challenge' ? CHALLENGE.balls : Infinity;
    state.ballsFired = 0;
    state.won = false;
    state.lost = false;
    state.time = 0;
    state.message = mode === 'challenge' ? 'Knock all 3 stars down — 12 cannonballs.' : 'Sandbox: unlimited balls. Build anything.';
    state.grab = null;
    state.springFirst = null;
    ground();
    placeStars();
    buildTower();
  }

  function fire() {
    if (state.won || state.lost) return 0;
    if (state.mode === 'challenge' && state.ballsLeft <= 0) return 0;
    const a = state.cannonAngle;
    const bx = CANNON.x + Math.cos(a) * (CANNON.barrel + 10);
    const by = CANNON.y + Math.sin(a) * (CANNON.barrel + 10);
    const b = add(
      makeBody({
        shape: 'circle',
        x: bx,
        y: by,
        radius: CANNON.ballRadius,
        mass: 1.6,
        friction: 0.3,
        restitution: 0.25,
        kind: 'cannonball',
        color: '#2b2f3a',
      }),
    );
    b.vx = Math.cos(a) * CANNON.ballSpeed;
    b.vy = Math.sin(a) * CANNON.ballSpeed;
    state.ballsFired += 1;
    if (state.mode === 'challenge') state.ballsLeft -= 1;
    state.shake = 6;
    return EVENT_FIRE;
  }

  function bomb(x, y) {
    return add(
      makeBody({
        shape: 'circle',
        x,
        y,
        radius: BODY.bombRadius,
        mass: 1,
        friction: 0.4,
        restitution: 0.2,
        kind: 'bomb',
        color: '#22242c',
      }),
    );
  }

  function detonate(bomb) {
    bomb.dead = true;
    explode(state.bodies, bomb.x, bomb.y, 260, 26);
    state.shake = 14;
  }

  function step(dt, onImpact) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    // Mouse grab: a stiff spring from the cursor to the grabbed body.
    if (state.grab) {
      const g = state.grab;
      const b = g.body;
      if (b.dead) state.grab = null;
      else {
        const tx = g.x - b.x;
        const ty = g.y - b.y;
        b.vx += tx * 14 * dt * 60 * 0.02;
        b.vy += ty * 14 * dt * 60 * 0.02;
        b.vx *= 0.86;
        b.vy *= 0.86;
        b.angVel *= 0.8;
        if (b.asleep) {
          b.asleep = false;
          b.sleep = 0;
        }
      }
    }
    stepPhysics(state.bodies, state.springs, dt, state.gravity, state.wind, onImpact);
    // Star scoring: a star counts once it has fallen to the ground.
    let events = 0;
    for (const s of state.stars) {
      if (s.dead || s.scored) continue;
      if (s.y > FIELD.groundY - s.radius - 6) {
        s.scored = true;
        s.dead = true;
        state.score += CHALLENGE.starPoints;
        events |= EVENT_STAR;
      }
    }
    // Bombs blow up on a hard hit or after 2.5 s.
    for (const b of state.bodies) {
      if (b.kind === 'bomb' && !b.dead) {
        b.fuse = (b.fuse ?? 2.5) - dt;
        if (b.fuse <= 0) detonate(b);
      }
    }
    state.bodies = state.bodies.filter((b) => !b.dead || b.kind === 'star');
    if (state.mode === 'challenge' && !state.won && !state.lost) {
      const down = state.stars.filter((s) => s.scored).length;
      if (down === 3) {
        state.won = true;
        state.score += state.ballsLeft * CHALLENGE.ballBonus;
        state.message = `You win! ${state.score} points — ${state.ballsLeft} balls to spare.`;
        events |= EVENT_WIN;
      } else if (state.ballsLeft <= 0 && state.ballsFired > 0) {
        const moving = state.bodies.some(
          (b) => !b.static && !b.asleep && Math.hypot(b.vx, b.vy) > 40,
        );
        if (!moving) {
          state.lost = true;
          state.message = `Out of balls — ${down}/3 stars down. Press R to try again.`;
          events |= EVENT_LOSE;
        }
      }
    }
    return events;
  }

  reset('challenge');
  return {
    state,
    reset,
    clearProps,
    buildTower,
    buildBridge,
    buildCart,
    buildRamp,
    crate,
    plank,
    ball,
    wheel,
    bomb,
    fire,
    detonate,
    step,
    add,
    STEP,
  };
}
