// Crumble Yard renderer — canvas 2D, warm dusk yard, chunky shapes, HUD.
// Draws the world, the cannon, springs, the grab line and the toolbar hint.

import { CANNON, FIELD, FONT, PALETTE } from './config.js';
import { boxCorners } from './physics.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const W = FIELD.width;
  const H = FIELD.height;

  function fit() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  fit();
  window.addEventListener('resize', fit);

  function drawBox(b) {
    const corners = boxCorners(b);
    ctx.beginPath();
    ctx.moveTo(corners[0].x, corners[0].y);
    for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
    ctx.closePath();
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Wood grain for planks, cross brace for crates.
    if (b.kind === 'prop' && b.hh <= 10) {
      ctx.beginPath();
      ctx.moveTo(corners[0].x, corners[0].y);
      ctx.lineTo(corners[2].x, corners[2].y);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)';
      ctx.stroke();
    }
  }

  function drawStarShape(x, y, r, angle) {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = angle + (i * Math.PI) / 5 - Math.PI / 2;
      const rr = i % 2 === 0 ? r : r * 0.45;
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = PALETTE.star;
    ctx.fill();
    ctx.strokeStyle = PALETTE.starEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawBody(b) {
    if (b.dead) return;
    if (b.shape === 'box') {
      // The ground slab is drawn as part of the scenery, not as a body.
      if (b.static && b.hw > 500) return;
      drawBox(b);
      return;
    }
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    if (b.kind === 'star') {
      drawStarShape(b.x, b.y, b.radius + 4, b.angle);
      return;
    }
    ctx.fillStyle = b.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.kind === 'wheel') {
      ctx.beginPath();
      ctx.arc(b.x, b.y, 8, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.wheelHub;
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(b.x + Math.cos(b.angle) * b.radius, b.y + Math.sin(b.angle) * b.radius);
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.stroke();
    } else if (b.kind === 'bomb') {
      ctx.beginPath();
      ctx.moveTo(b.x, b.y - b.radius);
      ctx.lineTo(b.x + 4, b.y - b.radius - 8);
      ctx.strokeStyle = '#c9a86a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x + 5, b.y - b.radius - 10, 3, 0, Math.PI * 2);
      ctx.fillStyle = '#ff9d2e';
      ctx.fill();
    } else if (b.kind === 'cannonball') {
      ctx.beginPath();
      ctx.arc(b.x - 4, b.y - 4, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fill();
    }
  }

  function draw(state, screen, best, toolName) {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    // Sky.
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, W + 40, H + 40);
    // Moon + yard fence line.
    ctx.beginPath();
    ctx.arc(1140, 96, 44, 0, Math.PI * 2);
    ctx.fillStyle = '#f4ead0';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(1124, 84, 40, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.skyTop;
    ctx.fill();
    ctx.fillStyle = PALETTE.yardLine;
    for (let x = 0; x < W; x += 90) ctx.fillRect(x, 560, 8, 104);
    ctx.fillRect(0, 590, W, 6);
    ctx.fillRect(0, 628, W, 6);
    // Ground.
    ctx.fillStyle = PALETTE.ground;
    ctx.fillRect(0, FIELD.groundY, W, H - FIELD.groundY);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, FIELD.groundY, W, 8);

    // Springs.
    for (const s of state.springs) {
      ctx.beginPath();
      ctx.moveTo(s.a.x, s.a.y);
      ctx.lineTo(s.b.x, s.b.y);
      ctx.strokeStyle = PALETTE.spring;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const b of state.bodies) drawBody(b);

    // Cannon.
    const a = state.cannonAngle;
    ctx.save();
    ctx.translate(CANNON.x, CANNON.y);
    ctx.rotate(a);
    ctx.fillStyle = PALETTE.cannon;
    ctx.fillRect(0, -13, CANNON.barrel, 26);
    ctx.strokeStyle = PALETTE.cannonEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(0, -13, CANNON.barrel, 26);
    ctx.restore();
    ctx.beginPath();
    ctx.arc(CANNON.x, CANNON.y, 24, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.cannon;
    ctx.fill();
    ctx.strokeStyle = PALETTE.cannonEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CANNON.x, CANNON.y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#59617a';
    ctx.fill();

    // Aim preview: dotted arc of where the next ball will fly (point-mass
    // flight under the current gravity, no collisions). The arc is steep —
    // gravity bends it a lot over this distance — so the preview is what
    // makes the stars hittable at all.
    if (screen === SCREEN_PLAY) {
      let px = CANNON.x + Math.cos(a) * (CANNON.barrel + 10);
      let py = CANNON.y + Math.sin(a) * (CANNON.barrel + 10);
      let pvx = Math.cos(a) * CANNON.ballSpeed;
      let pvy = Math.sin(a) * CANNON.ballSpeed;
      ctx.fillStyle = 'rgba(242,240,230,0.55)';
      for (let i = 0; i < 26; i += 1) {
        pvy += state.gravity * 0.05;
        px += pvx * 0.05;
        py += pvy * 0.05;
        if (px > FIELD.width || py > FIELD.groundY) break;
        ctx.beginPath();
        ctx.arc(px, py, i % 3 === 0 ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Grab line.
    if (state.grab) {
      ctx.beginPath();
      ctx.moveTo(state.grab.x, state.grab.y);
      ctx.lineTo(state.grab.body.x, state.grab.body.y);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // HUD.
    ctx.textBaseline = 'top';
    ctx.font = `700 26px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`Score ${state.score}`, 20, 16);
    ctx.font = `600 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`Best ${best}`, 20, 48);
    const starsDown = state.stars.filter((s) => s.scored).length;
    ctx.fillStyle = PALETTE.star;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(`★ ${starsDown}/3`, 20, 78);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 20px ${FONT}`;
    const balls = state.mode === 'challenge' ? `Balls ${state.ballsLeft}` : 'Balls ∞';
    ctx.fillText(balls, 20, 108);
    ctx.fillText(state.mode === 'challenge' ? 'CHALLENGE' : 'SANDBOX', 20, 136);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `500 16px ${FONT}`;
    ctx.fillText(`Tool: ${toolName}`, 20, 166);

    if (state.message) {
      ctx.font = `600 19px ${FONT}`;
      ctx.fillStyle = 'rgba(242,240,230,0.92)';
      ctx.fillText(state.message, 20, H - 88);
    }
    ctx.font = `500 15px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('1–9 tools · Space fire · P pause · R restart · C clear', 20, H - 58);

    if (screen === SCREEN_TITLE) {
      ctx.fillStyle = 'rgba(10,14,24,0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.accent;
      ctx.font = `800 64px ${FONT}`;
      ctx.fillText('CRUMBLE YARD', W / 2, 190);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 24px ${FONT}`;
      ctx.fillText('A physics sandbox. Stack it, spring it, blow it up.', W / 2, 280);
      ctx.fillText('Knock all 3 stars off their pedestals to win.', W / 2, 316);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `500 20px ${FONT}`;
      ctx.fillText('Click or press Space to play', W / 2, 380);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(10,14,24,0.6)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.text;
      ctx.font = `800 48px ${FONT}`;
      ctx.fillText('PAUSED', W / 2, 300);
      ctx.textAlign = 'left';
    } else if (screen === SCREEN_OVER) {
      ctx.fillStyle = 'rgba(10,14,24,0.72)';
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = 'center';
      ctx.fillStyle = state.won ? PALETTE.accent : PALETTE.danger;
      ctx.font = `800 52px ${FONT}`;
      ctx.fillText(state.won ? 'YOU WIN!' : 'OUT OF BALLS', W / 2, 260);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 24px ${FONT}`;
      ctx.fillText(`Score ${state.score} · Best ${best}`, W / 2, 340);
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `500 20px ${FONT}`;
      ctx.fillText('Press R to play again', W / 2, 384);
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  return { draw, fit };
}
