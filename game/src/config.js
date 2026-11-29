// Crumble Yard — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to
// the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** Fixed simulation step, in seconds: 60 updates a second whatever the display rate. */
export const STEP = 1 / 60;

/** Challenge rules: knock the stars off their pedestals with cannonballs. */
export const CHALLENGE = {
  balls: 12,
  starPoints: 100,
  ballBonus: 25,
  starRadius: 22,
};

export const CANNON = { x: 96, y: 596, barrel: 64, ballRadius: 14, ballSpeed: 1600 };

export const BODY = {
  ballRadius: 16,
  crate: 44,
  plankW: 120,
  plankH: 16,
  wheelRadius: 30,
  bombRadius: 18,
};

export const PALETTE = {
  skyTop: '#1d2b4a',
  skyBottom: '#0e1526',
  ground: '#3a2f26',
  groundTop: '#574433',
  yardLine: '#2c2438',
  crate: '#c98a3d',
  crateEdge: '#8a5a22',
  plank: '#b5773a',
  plankEdge: '#7d4f1f',
  ball: '#e8e4da',
  wheel: '#3d4a5c',
  wheelHub: '#d8b25a',
  star: '#f6c945',
  starEdge: '#a67c1a',
  pedestal: '#6b7280',
  pedestalEdge: '#454b57',
  cannon: '#2f3542',
  cannonEdge: '#171b24',
  bomb: '#22242c',
  spring: '#7ee081',
  panel: '#141a29',
  panelEdge: '#2c3550',
  text: '#f2f0e6',
  muted: '#9aa3b8',
  accent: '#f6c945',
  danger: '#e5534b',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Best score kept between visits (this browser only). */
export const BEST_KEY = 'crumble-yard.best';
