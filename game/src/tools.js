// Tumbleworks — the tools: what the mouse does.
// One class turns pointer events into world changes. A tool is either a
// spawner (click to drop a ball, a crate, a wheel, a balloon), a dragger
// (pull a beam, a steel beam or a rope between two points), a grabber (hold
// a joint and pull it), an eraser, or the cannon. The toolbar and the
// keyboard both talk to this class, never to the engine directly.

import { TOOLS, WORLD } from './config.js';
import { MATERIALS } from './materials.js';

export const TOOL_KEYS = {
  '1': 'wood', '2': 'steel', '3': 'rope', '4': 'ball',
  '5': 'box', '6': 'wheel', '7': 'balloon',
  g: 'grab', e: 'erase', c: 'cannon',
};

export class Tools {
  constructor(world, engine, audio) {
    this.world = world;
    this.engine = engine;
    this.audio = audio;
    this.tool = 'wood';
    this.down = false;
    this.startX = 0;
    this.startY = 0;
    this.x = 0;
    this.y = 0;
    this.grabbed = null;
    this.hoverJoint = null;
  }

  setTool(name) {
    this.tool = name;
    this.grabbed = null;
  }

  pointerDown(x, y) {
    this.down = true;
    this.startX = x;
    this.startY = y;
    this.x = x;
    this.y = y;
    const w = this.world;
    switch (this.tool) {
      case 'ball':
        w.spawnBall(x, y);
        this.audio.blip(520, 0.05);
        break;
      case 'box':
        w.spawnBox(x, y);
        this.audio.blip(300, 0.06);
        break;
      case 'wheel':
        w.spawnWheel(x, y);
        this.audio.blip(380, 0.05);
        break;
      case 'balloon':
        w.spawnBalloon(x, y);
        this.audio.blip(660, 0.08);
        break;
      case 'grab': {
        this.grabbed = this.nearestParticle(x, y, TOOLS.grabRadius);
        break;
      }
      case 'erase':
        this.eraseAt(x, y);
        break;
      case 'cannon':
        if (w.fireCannon(x, y)) this.audio.boom();
        break;
      default:
        break;
    }
  }

  pointerMove(x, y) {
    this.x = x;
    this.y = y;
    if (this.tool === 'erase' && this.down) this.eraseAt(x, y);
    if (this.tool === 'wood' || this.tool === 'steel' || this.tool === 'rope') {
      this.hoverJoint = this.world.nearestJoint(x, y);
    } else {
      this.hoverJoint = null;
    }
  }

  pointerUp(x, y) {
    this.down = false;
    if (this.tool === 'wood' || this.tool === 'steel') {
      const len = Math.hypot(x - this.startX, y - this.startY);
      if (len >= TOOLS.beamMin && len <= TOOLS.beamMax) {
        if (this.world.spawnBeam(this.startX, this.startY, x, y, this.tool)) {
          this.audio.blip(440, 0.04);
        }
      }
    } else if (this.tool === 'rope') {
      const len = Math.hypot(x - this.startX, y - this.startY);
      if (len >= TOOLS.beamMin && len <= TOOLS.beamMax * 1.6) {
        this.world.spawnRope(this.startX, this.startY, x, y);
        this.audio.blip(500, 0.04);
      }
    }
    this.grabbed = null;
  }

  // While the grabber holds a joint, pull it toward the pointer, a little
  // each frame, so heavy things feel heavy and light things feel light.
  update() {
    if (!this.grabbed || this.grabbed.dead) { this.grabbed = null; return; }
    const p = this.grabbed;
    if (p.pinned) { this.grabbed = null; return; }
    const dx = this.x - p.x;
    const dy = this.y - p.y;
    const d = Math.hypot(dx, dy);
    const step = Math.min(d, 26);
    if (d > 0.01) {
      p.x += (dx / d) * step;
      p.y += (dy / d) * step;
    }
  }

  nearestParticle(x, y, radius) {
    let best = null;
    let bestD = radius;
    for (const p of this.engine.particles) {
      if (p.dead || p.pinned) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  eraseAt(x, y) {
    let removed = false;
    for (const p of this.engine.particles) {
      if (p.dead) continue;
      if (Math.hypot(p.x - x, p.y - y) < TOOLS.eraseRadius) {
        this.engine.removeParticle(p);
        removed = true;
      }
    }
    if (removed) this.audio.blip(180, 0.03);
  }

  // The drag preview the renderer draws: start point, end point, length.
  dragPreview() {
    if (!this.down) return null;
    if (this.tool !== 'wood' && this.tool !== 'steel' && this.tool !== 'rope') return null;
    const len = Math.hypot(this.x - this.startX, this.y - this.startY);
    return {
      x0: this.startX, y0: this.startY,
      x1: this.x, y1: this.y,
      len,
      ok: len >= TOOLS.beamMin && len <= TOOLS.beamMax,
      mat: this.tool,
    };
  }

  // Clamp a point into the playable area, so tools never spawn off-screen.
  static clampPoint(x, y) {
    return {
      x: Math.max(WORLD.wallLeft + 4, Math.min(WORLD.wallRight - 4, x)),
      y: Math.max(WORLD.ceilingY + 4, Math.min(WORLD.floorY + 40, y)),
    };
  }
}

export function toolLabel(name) {
  if (name === 'grab') return 'Grab';
  if (name === 'erase') return 'Erase';
  if (name === 'cannon') return 'Cannon';
  return MATERIALS[name] ? MATERIALS[name].name : name;
}
