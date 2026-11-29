// Crumble Yard physics — a small original rigid-body engine, no library.
// Bodies are circles and boxes. Collisions use SAT with impulse + friction;
// a box-vs-box contact sits at the centroid of the penetrating corners —
// the centre of the contact patch — so a flat stack's impulse holds the
// load instead of spinning it off a far corner. Contacts are speculative
// (bodies within 2 px count), so ground support reaches the top of a stack
// inside one step instead of one layer per step. Six collision passes run
// per step, slow bodies have their spin damped, and bodies that stay still
// fall asleep so towers settle instead of jittering.

import { FIELD } from './config.js';

const SLEEP_SPEED = 9; // px/s below which a body starts counting toward sleep
const SLEEP_ANG = 0.06; // rad/s below which a body starts counting toward sleep
const SLEEP_TIME = 0.5; // seconds still before a body sleeps
const SLOW_SPEED = 60; // below this, spin is damped hard each step

let nextId = 1;

export function makeBody(opts) {
  const b = {
    id: nextId++,
    shape: opts.shape, // 'circle' | 'box'
    x: opts.x,
    y: opts.y,
    vx: 0,
    vy: 0,
    angle: opts.angle ?? 0,
    angVel: 0,
    radius: opts.radius ?? 0,
    hw: opts.hw ?? 0, // box half width
    hh: opts.hh ?? 0, // box half height
    mass: opts.mass ?? 1,
    static: !!opts.static,
    friction: opts.friction ?? 0.45,
    restitution: opts.restitution ?? 0.12,
    kind: opts.kind ?? 'prop', // prop | star | ball | bomb | wheel | cannonball
    color: opts.color ?? '#c98a3d',
    sleep: 0, // seconds spent still; >= SLEEP_TIME means asleep
    asleep: false,
    dead: false,
    grabbed: false,
  };
  b.invMass = b.static ? 0 : 1 / b.mass;
  // Moment of inertia: disc 0.5*m*r^2, box m*(w^2+h^2)/12.
  const inertia =
    b.shape === 'circle'
      ? 0.5 * b.mass * b.radius * b.radius
      : (b.mass * ((2 * b.hw) ** 2 + (2 * b.hh) ** 2)) / 12;
  b.invInertia = b.static ? 0 : 1 / inertia;
  return b;
}

export function boxCorners(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  const pts = [
    [-b.hw, -b.hh],
    [b.hw, -b.hh],
    [b.hw, b.hh],
    [-b.hw, b.hh],
  ];
  return pts.map(([px, py]) => ({
    x: b.x + px * c - py * s,
    y: b.y + px * s + py * c,
  }));
}

function boxAxes(b) {
  const c = Math.cos(b.angle);
  const s = Math.sin(b.angle);
  return [
    { x: c, y: s },
    { x: -s, y: c },
  ];
}

function projectBox(b, axis) {
  const corners = boxCorners(b);
  let min = Infinity;
  let max = -Infinity;
  for (const p of corners) {
    const d = p.x * axis.x + p.y * axis.y;
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return { min, max };
}

// Bodies that merely touch (or sit within SPEC px of each other) still make
// a contact. Without this "speculative" skin, a stack under uniform gravity
// never forms a contact between its layers inside one step — every layer
// sinks by the same amount, so no layer penetrates the one below, and the
// support from the ground propagates upward only one layer per step while
// gravity re-adds 15 px/s to every body each step. With the skin, the
// solver's later passes see the upper layers' contacts and the support
// reaches the top of the stack in a single step.
const SPEC = 2;

/** SAT overlap of two boxes; returns { depth, nx, ny } or null. */
function satBoxBox(a, b) {
  const axes = [...boxAxes(a), ...boxAxes(b)];
  let bestDepth = Infinity;
  let bestAxis = null;
  for (const axis of axes) {
    const pa = projectBox(a, axis);
    const pb = projectBox(b, axis);
    const overlap = Math.min(pa.max, pb.max) - Math.max(pa.min, pb.min);
    if (overlap <= -SPEC) return null;
    if (overlap < bestDepth) {
      bestDepth = overlap;
      bestAxis = axis;
    }
  }
  // Normal must point from a toward b.
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (bestAxis.x * dx + bestAxis.y * dy < 0) bestAxis = { x: -bestAxis.x, y: -bestAxis.y };
  return { depth: Math.max(bestDepth, 0), nx: bestAxis.x, ny: bestAxis.y };
}

function circleCircle(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 0.0001;
  const depth = a.radius + b.radius - dist;
  if (depth <= -SPEC) return null;
  return { depth: Math.max(depth, 0), nx: dx / dist, ny: dy / dist, px: a.x + (dx / dist) * a.radius, py: a.y + (dy / dist) * a.radius };
}

function circleBox(circle, box) {
  const c = Math.cos(-box.angle);
  const s = Math.sin(-box.angle);
  const rel = { x: circle.x - box.x, y: circle.y - box.y };
  const lx = rel.x * c - rel.y * s;
  const ly = rel.x * s + rel.y * c;
  const cx = Math.max(-box.hw, Math.min(box.hw, lx));
  const cy = Math.max(-box.hh, Math.min(box.hh, ly));
  const inside = lx === cx && ly === cy;
  let dx;
  let dy;
  let depth;
  if (inside) {
    const px = box.hw - Math.abs(lx);
    const py = box.hh - Math.abs(ly);
    if (px < py) {
      dx = (lx >= 0 ? 1 : -1) * (px + circle.radius);
      dy = 0;
      depth = px + circle.radius;
    } else {
      dx = 0;
      dy = (ly >= 0 ? 1 : -1) * (py + circle.radius);
      depth = py + circle.radius;
    }
  } else {
    dx = lx - cx;
    dy = ly - cy;
    const d = Math.hypot(dx, dy);
    depth = circle.radius - d;
    if (depth <= -SPEC) return null;
  }
  // Rotate the separation vector back to world space.
  const wc = Math.cos(box.angle);
  const ws = Math.sin(box.angle);
  const wx = dx * wc - dy * ws;
  const wy = dx * ws + dy * wc;
  const len = Math.hypot(wx, wy) || 0.0001;
  const nx = wx / len;
  const ny = wy / len;
  return {
    depth: Math.max(depth, 0),
    nx,
    ny,
    px: circle.x - nx * circle.radius,
    py: circle.y - ny * circle.radius,
  };
}

/** Corners of `inner` that lie inside `outer`, with their penetration along `n`. */
function penetratingCorners(inner, outer, n) {
  const corners = boxCorners(inner);
  const axes = boxAxes(outer);
  const out = [];
  for (const p of corners) {
    const rel = { x: p.x - outer.x, y: p.y - outer.y };
    const lx = rel.x * axes[0].x + rel.y * axes[0].y;
    const ly = rel.x * axes[1].x + rel.y * axes[1].y;
    if (Math.abs(lx) > outer.hw || Math.abs(ly) > outer.hh) continue;
    const pen = Math.min(outer.hw - Math.abs(lx), outer.hh - Math.abs(ly));
    // How far this corner has sunk along the collision normal.
    const along = (p.x - inner.x) * n.x + (p.y - inner.y) * n.y;
    out.push({ p, pen, along });
  }
  return out;
}

/**
 * Find the contacts between two bodies, or null. Normals point from a to b.
 * Box-vs-box returns one contact (the deepest corner) or two (when two
 * corners penetrate almost equally — a flat box resting on another — so the
 * two impulses cancel each other's torque instead of spinning the stack).
 * A single corner contact for a flat resting box bleeds the impulse into
 * spin and the whole stack sinks; two contacts hold it still.
 */
export function collide(a, b) {
  if (a.shape === 'circle' && b.shape === 'circle') {
    const c = circleCircle(a, b);
    return c ? [c] : null;
  }
  if (a.shape === 'box' && b.shape === 'box') {
    const sat = satBoxBox(a, b);
    if (!sat) return null;
    const n = { x: sat.nx, y: sat.ny };
    // The contact point is the centroid of the penetrating corners — the
    // centre of the contact patch. (A single corner at the far edge of a
    // wide plank turns most of the impulse into torque: the lever arm is
    // 60 px, so only ~19% of it cancels velocity and a stack sinks. The
    // centroid sits under the load, so the impulse actually holds it.)
    const cands = [
      ...penetratingCorners(a, b, n),
      ...penetratingCorners(b, a, n),
    ];
    if (cands.length === 0) {
      // Edge-to-edge overlap: no corner sits inside the other box.
      return [{ depth: sat.depth, nx: n.x, ny: n.y, px: (a.x + b.x) / 2, py: (a.y + b.y) / 2 }];
    }
    const px = cands.reduce((sum, c) => sum + c.p.x, 0) / cands.length;
    const py = cands.reduce((sum, c) => sum + c.p.y, 0) / cands.length;
    return [{ depth: sat.depth, nx: n.x, ny: n.y, px, py }];
  }
  if (a.shape === 'circle') {
    const hit = circleBox(a, b);
    if (!hit) return null;
    return [{ depth: hit.depth, nx: -hit.nx, ny: -hit.ny, px: hit.px, py: hit.py }];
  }
  const hit = circleBox(b, a);
  if (!hit) return null;
  return [hit];
}

function wake(b) {
  b.asleep = false;
  b.sleep = 0;
}

/** Apply an impulse at a point; wakes sleeping bodies. Returns the impact speed. */
export function applyImpulse(b, ix, iy, px, py) {
  if (b.static) return 0;
  wake(b);
  b.vx += ix * b.invMass;
  b.vy += iy * b.invMass;
  const rx = px - b.x;
  const ry = py - b.y;
  b.angVel += b.invInertia * (rx * iy - ry * ix);
  return Math.hypot(ix, iy);
}

function resolveContact(a, b, c) {
  const invSum = a.invMass + b.invMass;
  if (invSum === 0) return 0;
  // Positional correction (split by inverse mass, small slop).
  const slop = 0.4;
  const corr = Math.max(c.depth - slop, 0) / invSum;
  a.x -= c.nx * corr * a.invMass * 0.8;
  a.y -= c.ny * corr * a.invMass * 0.8;
  b.x += c.nx * corr * b.invMass * 0.8;
  b.y += c.ny * corr * b.invMass * 0.8;

  const rax = c.px - a.x;
  const ray = c.py - a.y;
  const rbx = c.px - b.x;
  const rby = c.py - b.y;
  const rvx = b.vx + -b.angVel * rby - (a.vx + -a.angVel * ray);
  const rvy = b.vy + b.angVel * rbx - (a.vy + a.angVel * rax);
  const vn = rvx * c.nx + rvy * c.ny;
  if (vn > 0) return 0;
  const raCn = rax * c.ny - ray * c.nx;
  const rbCn = rbx * c.ny - rby * c.nx;
  const kn =
    invSum + raCn * raCn * a.invInertia + rbCn * rbCn * b.invInertia;
  const rest = Math.min(a.restitution, b.restitution);
  const jn = (-(1 + rest) * vn) / kn;
  const ix = c.nx * jn;
  const iy = c.ny * jn;
  applyImpulse(a, -ix, -iy, c.px, c.py);
  applyImpulse(b, ix, iy, c.px, c.py);

  // Friction along the tangent.
  const tx = -c.ny;
  const ty = c.nx;
  const rvx2 = b.vx + -b.angVel * rby - (a.vx + -a.angVel * ray);
  const rvy2 = b.vy + b.angVel * rbx - (a.vy + a.angVel * rax);
  const vt = rvx2 * tx + rvy2 * ty;
  const raCt = rax * ty - ray * tx;
  const rbCt = rbx * ty - rby * tx;
  const kt = invSum + raCt * raCt * a.invInertia + rbCt * rbCt * b.invInertia;
  const mu = Math.sqrt(a.friction * b.friction);
  let jt = -vt / kt;
  jt = Math.max(-Math.abs(jn) * mu, Math.min(Math.abs(jn) * mu, jt));
  applyImpulse(a, -tx * jt, -ty * jt, c.px, c.py);
  applyImpulse(b, tx * jt, ty * jt, c.px, c.py);
  return Math.abs(vn);
}

/** One fixed step of the world: gravity, wind, springs, integrate, collide twice. */
export function stepPhysics(bodies, springs, dt, gravity, wind, onImpact) {
  for (const b of bodies) {
    if (b.static || b.asleep || b.dead) continue;
    b.vy += gravity * dt;
    b.vx += wind * dt;
    // Air drag, tiny so thrown balls still fly far.
    b.vx *= 1 - 0.02 * dt * 60 * 0.016;
    b.vy *= 1 - 0.005 * dt * 60 * 0.016;
  }

  // Springs pull their two bodies together toward their rest length.
  for (const s of springs) {
    const a = s.a;
    const c = s.b;
    if (a.dead || c.dead || a.static) continue;
    const dx = c.x - a.x;
    const dy = c.y - a.y;
    const dist = Math.hypot(dx, dy) || 0.0001;
    const stretch = dist - s.rest;
    const k = 0.9;
    const fx = (dx / dist) * stretch * k;
    const fy = (dy / dist) * stretch * k;
    if (!a.static) {
      a.vx += fx * a.invMass * dt * 60;
      a.vy += fy * a.invMass * dt * 60;
      wake(a);
    }
    if (!c.static) {
      c.vx -= fx * c.invMass * dt * 60;
      c.vy -= fy * c.invMass * dt * 60;
      wake(c);
    }
  }

  for (const b of bodies) {
    if (b.static || b.asleep || b.dead) continue;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.angle += b.angVel * dt;
    // Damp spin every step (a resting stack must not creep into a spin);
    // damp it hard when the body is slow.
    const speed = Math.hypot(b.vx, b.vy);
    b.angVel *= 0.985;
    if (speed < SLOW_SPEED) b.angVel *= 0.9;
    b.angVel *= 0.995;
  }

  // Walls and floor.
  for (const b of bodies) {
    if (b.static || b.dead) continue;
    const r = b.shape === 'circle' ? b.radius : Math.max(b.hw, b.hh);
    if (b.y + r > FIELD.groundY && b.vy > 0) {
      // Boxes rest on their lowest corner; circles on their radius.
      const floorY = b.shape === 'circle' ? FIELD.groundY - b.radius : FIELD.groundY - lowestCornerDrop(b);
      if (b.y > floorY) {
        b.y = floorY;
        if (Math.abs(b.vy) > 30 && onImpact) onImpact(b, Math.abs(b.vy));
        b.vy = -b.vy * b.restitution;
        if (Math.abs(b.vy) < 12) b.vy = 0;
        b.vx *= 0.985;
        b.angVel *= 0.9;
      }
    }
    if (b.x - r < 0 && b.vx < 0) {
      b.x = r;
      b.vx = -b.vx * b.restitution;
    }
    if (b.x + r > FIELD.width && b.vx > 0) {
      b.x = FIELD.width - r;
      b.vx = -b.vx * b.restitution;
    }
    if (b.y - r < -400) {
      b.y = -400 + r;
      b.vy = Math.abs(b.vy) * 0.2;
    }
  }

  // Ten collision passes: each pass only removes part of a stack's velocity
  // (a corner contact's lever arm bleeds impulse into spin), so one or two
  // passes let a tall stack sink at a steady speed — each layer falling
  // faster than the one below. Ten passes settle a stack within a step
  // (six still let a 7-layer tower sink ~70 px in 10 s).
  for (let pass = 0; pass < 10; pass += 1) {
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.dead) continue;
      for (let j = i + 1; j < bodies.length; j += 1) {
        const b = bodies[j];
        if (b.dead || (a.static && b.static)) continue;
        if (a.asleep && b.asleep) continue;
        // Broad phase: bounding circles.
        const ra = a.shape === 'circle' ? a.radius : Math.hypot(a.hw, a.hh);
        const rb = b.shape === 'circle' ? b.radius : Math.hypot(b.hw, b.hh);
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        if (dx * dx + dy * dy > (ra + rb) * (ra + rb)) continue;
        const contacts = collide(a, b);
        if (!contacts) continue;
        for (const c of contacts) {
          const impact = resolveContact(a, b, c);
          if (impact > 140 && onImpact) onImpact(impact > 400 ? b : a, impact);
        }
      }
    }
  }

  // Sleep bookkeeping: still bodies doze off; anything moving stays awake.
  for (const b of bodies) {
    if (b.static || b.dead) continue;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed < SLEEP_SPEED && Math.abs(b.angVel) < SLEEP_ANG) {
      b.sleep += dt;
      if (b.sleep >= SLEEP_TIME) {
        b.asleep = true;
        b.vx = 0;
        b.vy = 0;
        b.angVel = 0;
      }
    } else {
      b.sleep = 0;
      b.asleep = false;
    }
  }
}

function lowestCornerDrop(b) {
  const corners = boxCorners(b);
  let maxY = -Infinity;
  for (const p of corners) if (p.y > maxY) maxY = p.y;
  return maxY - b.y;
}

/** Radial explosion: shove everything nearby away from (x, y). */
export function explode(bodies, x, y, radius, power) {
  for (const b of bodies) {
    if (b.static || b.dead) continue;
    const dx = b.x - x;
    const dy = b.y - y;
    const d = Math.hypot(dx, dy) || 0.0001;
    if (d > radius + (b.shape === 'circle' ? b.radius : Math.hypot(b.hw, b.hh))) continue;
    const fall = 1 - d / (radius + 120);
    const f = power * Math.max(fall, 0.15);
    wake(b);
    b.vx += (dx / d) * f * b.invMass * 60;
    b.vy += (dy / d) * f * b.invMass * 60 - 140 * b.invMass;
    b.angVel += (Math.random() - 0.5) * 6;
  }
}
