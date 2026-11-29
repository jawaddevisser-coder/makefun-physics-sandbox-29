// Crumble Yard boot and loop: fixed 1/60 s steps, toolbar + sliders wired to
// the world, tools applied on pointer input. ?shot=cover|collapse|flight
// stages a scene instead of running the loop, paints it and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, BODY, CANNON, CHALLENGE, FIELD, STEP } from './config.js';
import { createWorld, EVENT_FIRE, EVENT_LOSE, EVENT_STAR, EVENT_WIN } from './world.js';
import { ACTION_CLEAR, ACTION_CONFIRM, ACTION_FIRE, ACTION_PAUSE, ACTION_RESTART, TOOLS, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 1;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld();
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  // The toolbar is DOM, not canvas: build it here too so the cover shot
  // shows the tools, with clicks only toggling the active button.
  const lite = createInput(canvas, {
    onPointerDown() {},
    onPointerMove() {},
    onPointerUp() {},
    onTool(id) {
      for (const b of document.querySelectorAll('#toolbar button[data-tool]')) {
        b.classList.toggle('active', b.dataset.tool === id);
      }
    },
  });
  buildToolbar(lite, world.state, () => {});
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, 'Grab');
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

/** Build the toolbar, sliders, preset and mode buttons (DOM, above the canvas). */
function buildToolbar(input, state, announce, onMode = null) {
  const toolbar = document.getElementById('toolbar');
  const buttons = {};
  for (const t of TOOLS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = `${t.key} ${t.name}`;
    b.dataset.tool = t.id;
    b.addEventListener('click', () => input.setTool(t.id));
    toolbar.appendChild(b);
    buttons[t.id] = b;
  }
  const presets = [
    ['Tower', () => world.buildTower()],
    ['Bridge', () => world.buildBridge()],
    ['Cart', () => world.buildCart()],
    ['Ramp', () => world.buildRamp()],
  ];
  for (const [label, build] of presets) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.className = 'preset';
    b.addEventListener('click', () => {
      build();
      audio.pop();
      announce(`${label} built.`);
    });
    toolbar.appendChild(b);
  }
  const modeBtn = document.createElement('button');
  modeBtn.type = 'button';
  modeBtn.textContent = 'Mode: Challenge';
  modeBtn.className = 'preset';
  modeBtn.addEventListener('click', () => {
    const next = state.mode === 'challenge' ? 'sandbox' : 'challenge';
    world.reset(next);
    modeBtn.textContent = next === 'challenge' ? 'Mode: Challenge' : 'Mode: Sandbox';
    announce(state.message);
    if (onMode) onMode();
  });
  toolbar.appendChild(modeBtn);
  const soundBtn = document.createElement('button');
  soundBtn.type = 'button';
  soundBtn.textContent = 'Sound: on';
  soundBtn.className = 'preset';
  soundBtn.addEventListener('click', () => {
    soundBtn.textContent = audio.toggle() ? 'Sound: on' : 'Sound: off';
  });
  toolbar.appendChild(soundBtn);

  const gravitySlider = document.getElementById('gravity');
  const windSlider = document.getElementById('wind');
  gravitySlider.addEventListener('input', () => {
    state.gravity = Number(gravitySlider.value);
    document.getElementById('gravityVal').textContent = `${state.gravity}`;
  });
  windSlider.addEventListener('input', () => {
    state.wind = Number(windSlider.value);
    document.getElementById('windVal').textContent = `${state.wind}`;
  });
  return buttons;
}

function runGame() {
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let toolName = 'Grab';
  const state = world.state;

  function announce(message) {
    status.textContent = message;
  }

  function markTool(id) {
    toolName = TOOLS.find((t) => t.id === id)?.name ?? id;
    for (const [key, b] of Object.entries(buttons)) b.classList.toggle('active', key === id);
  }

  // ---- pointer tools ----
  function pickBody(x, y) {
    let found = null;
    let foundD = Infinity;
    for (const b of state.bodies) {
      if (b.static || b.dead) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      const r = b.shape === 'circle' ? b.radius : Math.hypot(b.hw, b.hh);
      if (d < r + 14 && d < foundD) {
        found = b;
        foundD = d;
      }
    }
    return found;
  }

  function applyTool(x, y) {
    const tool = input.tool();
    if (tool === 'grab') {
      const b = pickBody(x, y);
      if (b) state.grab = { body: b, x, y };
      return;
    }
    if (tool === 'ball') {
      world.ball(x, y);
      audio.pop();
    } else if (tool === 'crate') {
      world.crate(x, y);
      audio.pop();
    } else if (tool === 'plank') {
      world.plank(x, y, 0);
      audio.pop();
    } else if (tool === 'wheel') {
      world.wheel(x, y);
      audio.pop();
    } else if (tool === 'spring') {
      const b = pickBody(x, y);
      if (!b) return;
      if (!state.springFirst) {
        state.springFirst = b;
        state.message = 'Spring: pick a second body.';
      } else {
        const a = state.springFirst;
        state.springFirst = null;
        if (a !== b) {
          state.springs.push({ a, b, rest: Math.hypot(b.x - a.x, b.y - a.y) });
          state.message = 'Spring attached.';
          audio.pop();
        }
      }
    } else if (tool === 'cannon') {
      state.cannonAngle = Math.atan2(y - CANNON.y, x - CANNON.x);
      const ev = world.fire();
      if (ev) audio.fire();
    } else if (tool === 'bomb') {
      world.bomb(x, y);
      audio.pop();
    } else if (tool === 'eraser') {
      const b = pickBody(x, y);
      if (b && b.kind !== 'star') {
        b.dead = true;
        state.bodies = state.bodies.filter((item) => !item.dead);
        audio.pop();
      }
    }
  }

  const input = createInput(canvas, {
    onPointerDown(x, y) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) return;
      applyTool(x, y);
    },
    onPointerMove(x, y) {
      if (state.grab) {
        state.grab.x = x;
        state.grab.y = y;
      }
      // Aim the cannon at the cursor while the Cannon tool is active.
      if (input.tool() === 'cannon' && screen === SCREEN_PLAY) {
        state.cannonAngle = Math.atan2(y - CANNON.y, x - CANNON.x);
      }
    },
    onPointerUp() {
      state.grab = null;
    },
    onTool(id) {
      markTool(id);
      state.springFirst = null;
    },
  });
  const buttons = buildToolbar(input, state, announce, () => {
    screen = SCREEN_PLAY;
  });
  markTool('grab');

  function startGame() {
    world.reset(state.mode);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce(state.message);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }
    announce(state.won ? `You win! Score ${state.score}.` : `Game over. Score ${state.score}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_FIRE && screen === SCREEN_PLAY) {
      const ev = world.fire();
      if (ev) audio.fire();
    } else if (actions & ACTION_FIRE && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_RESTART) {
      startGame();
    }
    if (actions & ACTION_CLEAR && screen === SCREEN_PLAY) {
      world.clearProps();
      announce('Cleared.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, () => {});
      return;
    }
    const events = world.step(STEP, (body, strength) => audio.thud(strength));
    if (events & EVENT_STAR) audio.star();
    if (events & EVENT_FIRE) audio.fire();
    if (events & EVENT_WIN) {
      audio.win();
      endGame();
    } else if (events & EVENT_LOSE) {
      endGame();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, best, toolName);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Test hooks: the play-test drives these from the console.
  window.__crumble = {
    state,
    world,
    fire: () => world.fire(),
    screen: () => screen,
    tool: (id) => input.setTool(id),
    applyTool,
  };

  announce('Crumble Yard. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
