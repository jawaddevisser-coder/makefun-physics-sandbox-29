// Crumble Yard input — mouse tools, keyboard shortcuts, cannon aiming.
// Pointer coordinates are mapped from the canvas box into the 1280x720 field.

import { FIELD } from './config.js';

export const TOOLS = [
  { key: '1', id: 'grab', name: 'Grab' },
  { key: '2', id: 'ball', name: 'Ball' },
  { key: '3', id: 'crate', name: 'Crate' },
  { key: '4', id: 'plank', name: 'Plank' },
  { key: '5', id: 'wheel', name: 'Wheel' },
  { key: '6', id: 'spring', name: 'Spring' },
  { key: '7', id: 'cannon', name: 'Cannon' },
  { key: '8', id: 'bomb', name: 'Bomb' },
  { key: '9', id: 'eraser', name: 'Eraser' },
];

export const ACTION_FIRE = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_CLEAR = 8;
export const ACTION_CONFIRM = 16;

export function createInput(canvas, hooks) {
  let actions = 0;
  let mouse = { x: 0, y: 0, down: false };
  let tool = 'grab';

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const p = toField(event);
    mouse = { x: p.x, y: p.y, down: true };
    hooks.onPointerDown(p.x, p.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toField(event);
    mouse = { x: p.x, y: p.y, down: mouse.down };
    hooks.onPointerMove(p.x, p.y);
  });
  window.addEventListener('pointerup', () => {
    mouse.down = false;
    hooks.onPointerUp();
  });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const t = TOOLS.find((item) => item.key === event.key);
    if (t) {
      tool = t.id;
      hooks.onTool(t.id);
      return;
    }
    if (event.code === 'Space') {
      actions |= ACTION_FIRE;
      event.preventDefault();
    } else if (event.key === 'p' || event.key === 'P') actions |= ACTION_PAUSE;
    else if (event.key === 'r' || event.key === 'R') actions |= ACTION_RESTART;
    else if (event.key === 'c' || event.key === 'C') actions |= ACTION_CLEAR;
    else if (event.key === 'Enter') actions |= ACTION_CONFIRM;
  });

  return {
    takeActions() {
      const out = actions;
      actions = 0;
      return out;
    },
    mouse() {
      return mouse;
    },
    tool() {
      return tool;
    },
    setTool(id) {
      tool = id;
      hooks.onTool(id);
    },
  };
}
