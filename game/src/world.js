// Tumbleworks — the world: what is in it, and the three challenges.
// This module owns the scene: the floor and its pit, the ledges, the starter
// build the player finds on load, and the spawners every tool calls. The
// engine moves the pieces; this file decides which pieces exist.

import { WORLD, TOOLS, PHYSICS } from './config.js';
import { MATERIALS } from './materials.js';

export class World {
  constructor(engine) {
    this.engine = engine;
    this.built = 0;
    this.cart = null;
    this.demoTower = [];
    this.boxes = [];
    this.challenges = {
      bridge: { title: 'Bridge the Gap', status: 'idle', stars: 0, note: 'Span the pit, then run the cart.' },
      tower: { title: 'Tower High', status: 'idle', stars: 0, note: 'Reach the red line, then survive the quake.' },
      demo: { title: 'Demolition', status: 'idle', stars: 0, note: 'Flatten the tower with 3 cannonballs.' },
    };
    this.cannonLeft = 3;
    this.quakeAt = -1;
    this.setupGround();
  }

  setupGround() {
    // The tower ledge on the left and the flat yard on the right.
    this.engine.addPlatform(64, 580, 260, 68);
    this.engine.addPlatform(960, 580, 260, 68);
  }

  // --- spawners ----------------------------------------------------------

  spawnBall(x, y, radius = TOOLS.ballRadius, mat = 'ball') {
    const m = MATERIALS[mat];
    const p = this.engine.addParticle(x, y, radius, mat, { mass: m.mass });
    if (p) this.built++;
    return p;
  }

  // A crate: four corner joints joined by a rigid frame (edges + both
  // diagonals), plus a solid core — an invisible circle as wide as the
  // crate, spoked to the corners. The core is what makes crates stack:
  // two crates touch core-to-core, one clean contact per pair, while the
  // corners only touch the ground, balls and beams. Four corner-to-corner
  // pushes per crate pair are frictionless point contacts; they fight
  // the frame and walk a tower apart, so the solver skips them (engine).
  spawnBox(x, y, size = TOOLS.boxSize) {
    const m = MATERIALS.box;
    const h = size / 2;
    const corners = [
      this.engine.addParticle(x - h, y - h, 3, 'box', { mass: m.mass * 0.125 }),
      this.engine.addParticle(x + h, y - h, 3, 'box', { mass: m.mass * 0.125 }),
      this.engine.addParticle(x + h, y + h, 3, 'box', { mass: m.mass * 0.125 }),
      this.engine.addParticle(x - h, y + h, 3, 'box', { mass: m.mass * 0.125 }),
    ];
    if (corners.some((c) => !c)) return null;
    const [a, b, c, d] = corners;
    const edge = (p, q) => this.engine.addStick(p, q, { stiff: 1, breakAt: 0.35, mat: 'box', kind: 'frame' });
    edge(a, b); edge(b, c); edge(c, d); edge(d, a);
    edge(a, c); edge(b, d);
    const core = this.engine.addParticle(x, y, h, 'boxCore', { mass: m.mass * 0.5 });
    if (core) {
      for (const p of corners) {
        this.engine.addStick(core, p, { stiff: 1, breakAt: Infinity, mat: 'box', kind: 'frame' });
      }
    }
    this.boxes.push(corners);
    this.built++;
    return { corners, core, center: { x, y } };
  }

  spawnWheel(x, y) {
    const m = MATERIALS.wheel;
    const p = this.engine.addParticle(x, y, TOOLS.wheelRadius, 'wheel', { mass: m.mass });
    if (p) this.built++;
    return p;
  }

  spawnBalloon(x, y) {
    const m = MATERIALS.balloon;
    const p = this.engine.addParticle(x, y, TOOLS.ballRadius, 'balloon', { mass: m.mass, lift: m.lift });
    if (p) this.built++;
    return p;
  }

  // A beam between two points. Snaps onto nearby joints so beams connect.
  spawnBeam(x0, y0, x1, y1, mat = 'wood') {
    const m = MATERIALS[mat];
    const a = this.nearestJoint(x0, y0) || this.engine.addParticle(x0, y0, 4, mat, { mass: m.mass / 2 });
    const b = this.nearestJoint(x1, y1) || this.engine.addParticle(x1, y1, 4, mat, { mass: m.mass / 2 });
    if (!a || !b || a === b) return null;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < TOOLS.beamMin || len > TOOLS.beamMax) return null;
    const s = this.engine.addStick(a, b, { stiff: 1, breakAt: m.breakAt, mat, kind: 'beam' });
    if (s) this.built++;
    return s;
  }

  // A rope is a chain of small links between two points.
  spawnRope(x0, y0, x1, y1) {
    const m = MATERIALS.rope;
    const len = Math.hypot(x1 - x0, y1 - y0);
    const links = Math.max(2, Math.min(10, Math.round(len / 22)));
    let prev = this.nearestJoint(x0, y0) || this.engine.addParticle(x0, y0, 3, 'rope', { mass: m.mass });
    const start = prev;
    for (let i = 1; i <= links; i++) {
      const t = i / links;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      const p = i === links
        ? (this.nearestJoint(px, py) || this.engine.addParticle(px, py, 3, 'rope', { mass: m.mass }))
        : this.engine.addParticle(px, py, 3, 'rope', { mass: m.mass });
      if (!p) return null;
      this.engine.addStick(prev, p, { stiff: 1, breakAt: Infinity, mat: 'rope', kind: 'rope' });
      prev = p;
    }
    this.built++;
    return { start, end: prev };
  }

  // A cart: a crate body on two wheels, ready to roll. The wheels sit just
  // below the body (their tops clear the body's bottom edge) so no two
  // parts start overlapped.
  spawnCart(x, y) {
    const body = this.spawnBox(x, y - 26, 34);
    if (!body) return null;
    const [a, b, c, d] = body.corners;
    const w1 = this.spawnWheel(x - 12, y + 12);
    const w2 = this.spawnWheel(x + 12, y + 12);
    if (w1) this.engine.addStick(d, w1, { stiff: 1, breakAt: 0.5, mat: 'steel', kind: 'frame' });
    if (w2) this.engine.addStick(c, w2, { stiff: 1, breakAt: 0.5, mat: 'steel', kind: 'frame' });
    const cart = { body, wheels: [w1, w2].filter(Boolean), x0: x };
    this.cart = cart;
    return cart;
  }

  // The demolition tower: a stack of crates on the right ledge. It stands
  // ON the ledge (its top is y=580), never inside it: a body spawned
  // inside a platform gets ejected by the collision solver. The rows are
  // aligned (no brick offset) and carry no cap beams — that is the recipe
  // that settles narrow instead of walking itself apart.
  buildDemoTower() {
    this.demoTower = [];
    const baseX = 1010;
    const baseY = 580;
    for (let row = 0; row < 4; row++) {
      const y = baseY - 17 - row * 32;
      for (let col = -1; col <= 1; col++) {
        const box = this.spawnBox(baseX + col * 32, y);
        if (!box) continue;
        this.demoTower.push(...box.corners);
        // The bottom row is pinned to the ledge. A fully free 4-high
        // crate stack slowly spreads and slumps on its own (gone in
        // ~5 s), which would flatten the demolition target before the
        // player fires a single cannonball. One pinned row holds the
        // tower up; the three free rows above it are still knockable.
        // (Two pinned rows made it too rigid — cannonballs only nudged
        // it and the challenge could never complete.)
        if (row === 0) {
          for (const p of [...box.corners, box.core]) {
            if (p) { p.pinned = true; p.invMass = 0; }
          }
        }
      }
    }
    // A flag on top so the eye finds the tower's height at a glance.
    const top = this.engine.addParticle(baseX, baseY - 17 - 3 * 32 - 32, 4, 'steel', { mass: 0.5 });
    if (top) this.demoTower.push(top);
  }

  nearestJoint(x, y, radius = TOOLS.snapRadius) {
    let best = null;
    let bestD = radius;
    for (const p of this.engine.particles) {
      if (p.dead || p.mat === 'ball' || p.mat === 'wheel' || p.mat === 'balloon' || p.mat === 'boxCore') continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  // --- the opening scene ---------------------------------------------------

  buildStarter(rng) {
    // A half-built bridge over the pit, inviting the player to finish it.
    this.spawnBeam(520, 620, 600, 600, 'wood');
    this.spawnBeam(600, 600, 680, 620, 'wood');
    this.spawnBeam(520, 620, 600, 648, 'wood');
    // A small tower started on the left ledge: a 2-by-2 block of crates.
    this.spawnBox(134, 552);
    this.spawnBox(166, 552);
    this.spawnBox(134, 520);
    this.spawnBox(166, 520);
    // Loose balls and a balloon tied to a crate, already in motion.
    this.spawnBall(420, 300);
    this.spawnBall(460, 200);
    const crate = this.spawnBox(880, 600);
    const balloon = this.spawnBalloon(880, 520);
    if (crate && balloon) {
      this.engine.addStick(crate.corners[0], balloon, { stiff: 1, breakAt: Infinity, mat: 'rope', kind: 'rope' });
    }
    this.spawnWheel(320, 620);
    // The demolition tower waits on the right yard.
    this.buildDemoTower();
    void rng;
  }

  // --- challenges ----------------------------------------------------------

  testBridge() {
    if (this.cart) return false;
    const cart = this.spawnCart(470, WORLD.floorY - 30);
    if (!cart) return false;
    for (const w of cart.wheels) {
      w.px = w.x - 2;
    }
    this.challenges.bridge.status = 'running';
    return true;
  }

  bridgeResult() {
    if (!this.cart || this.challenges.bridge.status !== 'running') return;
    const xs = this.cart.wheels.map((w) => w.x);
    const front = Math.max(...xs);
    if (front > WORLD.pitX1 + 60) {
      this.challenges.bridge.status = 'done';
      const beams = this.engine.aliveSticks().filter((s) => s.kind === 'beam').length;
      this.challenges.bridge.stars = beams <= 8 ? 3 : beams <= 14 ? 2 : 1;
    } else if (Math.min(...this.cart.wheels.map((w) => w.y)) > WORLD.pitFloorY - 30) {
      this.challenges.bridge.status = 'idle';
      this.challenges.bridge.note = 'The cart fell in. Strengthen the bridge.';
    }
  }

  towerTopY() {
    let top = Infinity;
    for (const p of this.engine.particles) {
      if (p.dead) continue;
      if (p.x < 64 || p.x > 324) continue;
      if (p.y < top) top = p.y;
    }
    return top;
  }

  testQuake() {
    this.engine.quake = 1.6;
    this.quakeAt = this.engine.time;
    this.challenges.tower.status = 'running';
  }

  quakeResult() {
    if (this.challenges.tower.status !== 'running') return;
    if (this.engine.time - this.quakeAt < 2.5) return;
    const top = this.towerTopY();
    if (top < 340) {
      this.challenges.tower.status = 'done';
      this.challenges.tower.stars = top < 260 ? 3 : 2;
    } else {
      this.challenges.tower.status = 'idle';
      this.challenges.tower.note = 'The tower fell. Build taller and braced.';
    }
  }

  fireCannon(tx, ty) {
    if (this.cannonLeft <= 0) return false;
    this.cannonLeft--;
    // The muzzle sits high on the left (y=470), above the crate block
    // on the ledge (tops out at y~504): a ball fired from the floor
    // would go straight into the ledge's face, and a low flat shot
    // would stop dead on the crates the player starts with.
    const fromX = 60;
    const fromY = 470;
    // Ballistic aim: solve for the launch velocity that lands the ball
    // on the clicked point after flight time T. A fixed speed cannot do
    // it — at 900 px/s the longest possible throw is ~826 px, short of
    // the 950 px to the tower, so a flat shot always fell in the pit.
    // With y down, gravity adds 0.5*g*T^2 of drop, so the launch must
    // start that much upward: vy = (ty - y0)/T - 0.5*g*T.
    const dx = tx - fromX;
    const dy = ty - fromY;
    const dist = Math.hypot(dx, dy) || 1;
    const T = Math.max(0.5, Math.min(1.2, dist / 900));
    const vx = dx / T;
    const vy = dy / T - 0.5 * PHYSICS.gravity * T;
    const p = this.engine.addParticle(fromX, fromY, TOOLS.cannonBallRadius, 'cannonball', {
      mass: 8,
      vx,
      vy,
      noDamp: true,
    });
    if (this.challenges.demo.status === 'idle') this.challenges.demo.status = 'running';
    return !!p;
  }

  demoResult() {
    if (this.challenges.demo.status !== 'running') return;
    if (this.demoTower.length === 0) return;
    let top = Infinity;
    for (const p of this.demoTower) {
      if (!p.dead && p.y < top) top = p.y;
    }
    if (top > 500) {
      this.challenges.demo.status = 'done';
      this.challenges.demo.stars = this.cannonLeft === 2 ? 3 : this.cannonLeft === 1 ? 2 : 1;
    } else if (this.cannonLeft === 0) {
      this.challenges.demo.status = 'idle';
      this.challenges.demo.note = 'Out of cannonballs. The tower still stands.';
    }
  }

  // Empty the world without rebuilding the starter scene.
  clearWorld() {
    this.engine.particles = [];
    this.engine.sticks = [];
    this.boxes = [];
    this.built = 0;
    this.cart = null;
    this.demoTower = [];
    this.cannonLeft = 3;
    this.challenges.bridge.status = 'idle';
    this.challenges.tower.status = 'idle';
    this.challenges.demo.status = 'idle';
  }

  reset() {
    this.clearWorld();
    this.buildStarter(null);
  }
}
