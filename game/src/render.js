// Tumbleworks — the renderer: everything the eye sees.
// One canvas, one draw call per frame. The order is fixed: sky, hills, grid,
// the pit and the ledges, then the sticks, then the bodies, then the dust
// and sparks, then the drag preview. Materials are drawn to look like what
// they are: wood has grain, steel has rivets, rope sags, wheels spin.

import { WORLD, COLORS } from './config.js';
import { MATERIALS } from './materials.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dust = [];
    this.sparks = [];
    this.shake = 0;
  }

  spawnDust(x, y, n, color = '#c9b18a') {
    for (let i = 0; i < n; i++) {
      this.dust.push({
        x, y,
        vx: (Math.random() - 0.5) * 90,
        vy: -Math.random() * 60 - 10,
        life: 0.5 + Math.random() * 0.5,
        max: 1,
        size: 3 + Math.random() * 6,
        color,
      });
    }
  }

  spawnSparks(x, y, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 180;
      this.sparks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: 0.25 + Math.random() * 0.25,
        max: 0.5,
      });
    }
  }

  updateEffects(dt) {
    for (const d of this.dust) {
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 40 * dt;
      d.life -= dt;
    }
    this.dust = this.dust.filter((d) => d.life > 0);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 300 * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
  }

  draw(state) {
    const { ctx } = this;
    const { engine, world, tools, time } = state;
    const W = WORLD.width;
    const H = WORLD.height;
    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake * 10, (Math.random() - 0.5) * this.shake * 10);
    }
    this.drawSky(ctx, W, H, time);
    this.drawGround(ctx, W, H);
    this.drawTowerLine(ctx);
    this.drawSticks(ctx, engine);
    this.drawBodies(ctx, engine, world);
    this.drawEffects(ctx);
    this.drawDragPreview(ctx, tools);
    ctx.restore();
  }

  drawSky(ctx, W, H, time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, COLORS.skyTop);
    g.addColorStop(1, COLORS.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Distant hills, drifting almost too slowly to notice.
    ctx.fillStyle = COLORS.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 560);
    for (let x = 0; x <= W; x += 80) {
      ctx.lineTo(x, 540 + Math.sin((x + time * 4) * 0.004) * 22);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = COLORS.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 600);
    for (let x = 0; x <= W; x += 64) {
      ctx.lineTo(x, 592 + Math.sin((x + time * 7) * 0.006 + 2) * 14);
    }
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fill();
    // Faint build grid.
    ctx.strokeStyle = 'rgba(43,33,24,0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 40) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
    for (let y = 0; y <= H; y += 40) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
    ctx.stroke();
  }

  drawGround(ctx, W, H) {
    // The pit: a dark hole between the two floor slabs.
    ctx.fillStyle = COLORS.pit;
    ctx.fillRect(WORLD.pitX0, WORLD.floorY, WORLD.pitX1 - WORLD.pitX0, WORLD.pitFloorY - WORLD.floorY + 24);
    ctx.fillStyle = COLORS.floorTop;
    ctx.fillRect(0, WORLD.floorY, WORLD.pitX0, 10);
    ctx.fillRect(WORLD.pitX1, WORLD.floorY, W - WORLD.pitX1, 10);
    ctx.fillStyle = COLORS.floor;
    ctx.fillRect(0, WORLD.floorY + 10, WORLD.pitX0, H - WORLD.floorY - 10);
    ctx.fillRect(WORLD.pitX1, WORLD.floorY + 10, W - WORLD.pitX1, H - WORLD.floorY - 10);
    ctx.fillRect(WORLD.pitX0, WORLD.pitFloorY, WORLD.pitX1 - WORLD.pitX0, H - WORLD.pitFloorY);
    // The two ledges.
    for (const r of [{ x: 64, y: 580, w: 260, h: 68 }, { x: 960, y: 580, w: 260, h: 68 }]) {
      ctx.fillStyle = COLORS.floorTop;
      ctx.fillRect(r.x, r.y, r.w, 8);
      ctx.fillStyle = COLORS.floor;
      ctx.fillRect(r.x, r.y + 8, r.w, r.h - 8);
    }
    // Pit warning stripes.
    ctx.fillStyle = '#c0392b';
    for (let x = WORLD.pitX0 + 6; x < WORLD.pitX1 - 10; x += 24) {
      ctx.fillRect(x, WORLD.floorY - 4, 12, 4);
    }
  }

  drawTowerLine(ctx) {
    ctx.save();
    ctx.strokeStyle = COLORS.danger;
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 340);
    ctx.lineTo(324, 340);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = COLORS.danger;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText('TOWER LINE', 70, 332);
    ctx.restore();
  }

  drawSticks(ctx, engine) {
    for (const s of engine.sticks) {
      if (s.broken) continue;
      const { a, b } = s;
      if (a.dead || b.dead) continue;
      if (s.kind === 'rope') {
        ctx.strokeStyle = MATERIALS.rope.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
        continue;
      }
      const m = MATERIALS[s.mat] || MATERIALS.wood;
      ctx.strokeStyle = m.color;
      ctx.lineWidth = s.kind === 'frame' ? 5 : 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Grain: a thin darker line along the beam.
      ctx.strokeStyle = m.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Rivets at the joints.
      ctx.fillStyle = m.dark;
      for (const p of [a, b]) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawBodies(ctx, engine, world) {
    this.drawBoxes(ctx, world);
    for (const p of engine.particles) {
      if (p.dead) continue;
      if (p.mat === 'boxCore') continue; // the solid core inside a crate is invisible
      const m = MATERIALS[p.mat] || MATERIALS.ball;
      if (p.mat === 'ball' || p.mat === 'cannonball' || p.mat === 'wheel' || p.mat === 'balloon') {
        this.drawRound(ctx, p, m);
      } else if (p.mat === 'box') {
        this.drawJoint(ctx, p, m);
      } else {
        // Beam joints and rope links: small dots.
        ctx.fillStyle = m.dark;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Crates read as one solid piece: a quad through the four corner joints,
  // with a pale cross so the eye sees it as a box, not a blob.
  drawBoxes(ctx, world) {
    const m = MATERIALS.box;
    for (const corners of world.boxes) {
      if (corners.some((p) => p.dead)) continue;
      const [a, b, c, d] = corners;
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = m.dark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.25)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(c.x, c.y);
      ctx.moveTo(b.x, b.y);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }
  }

  drawRound(ctx, p, m) {
    ctx.save();
    if (p.mat === 'balloon') {
      // A balloon: an ellipse with a knot, floating above its tie point.
      ctx.fillStyle = m.color;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.r, p.r * 1.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = m.dark;
      ctx.beginPath();
      ctx.moveTo(p.x - 4, p.y + p.r * 1.2);
      ctx.lineTo(p.x + 4, p.y + p.r * 1.2);
      ctx.lineTo(p.x, p.y + p.r * 1.2 + 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.ellipse(p.x - p.r * 0.35, p.y - p.r * 0.45, p.r * 0.28, p.r * 0.4, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    const g = ctx.createRadialGradient(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.1, p.x, p.y, p.r);
    g.addColorStop(0, m.light);
    g.addColorStop(1, m.color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = 2;
    ctx.stroke();
    if (p.mat === 'wheel') {
      // Spokes, angled by how far the wheel has rolled.
      const ang = p.x / p.r;
      ctx.strokeStyle = m.light;
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        const a = ang + (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (p.r - 3), p.y + Math.sin(a) * (p.r - 3));
        ctx.stroke();
      }
      ctx.fillStyle = m.dark;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawJoint(ctx, p, m) {
    ctx.fillStyle = m.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = m.dark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  drawEffects(ctx) {
    for (const d of this.dust) {
      ctx.globalAlpha = Math.max(0, d.life / d.max);
      ctx.fillStyle = d.color;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.max);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;
  }

  drawDragPreview(ctx, tools) {
    const pv = tools.dragPreview();
    if (!pv) return;
    ctx.save();
    ctx.strokeStyle = pv.ok ? COLORS.accent : COLORS.danger;
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(pv.x0, pv.y0);
    ctx.lineTo(pv.x1, pv.y1);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = pv.ok ? COLORS.accent : COLORS.danger;
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`${Math.round(pv.len)} px`, (pv.x0 + pv.x1) / 2 + 8, (pv.y0 + pv.y1) / 2 - 8);
    ctx.restore();
    if (tools.hoverJoint) {
      ctx.save();
      ctx.strokeStyle = COLORS.accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(tools.hoverJoint.x, tools.hoverJoint.y, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
}
