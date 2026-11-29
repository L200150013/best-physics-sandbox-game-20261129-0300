// Tumbleworks — the physics engine.
// A Verlet engine: the world is particles (points with a radius) joined by
// sticks (distance constraints). Nothing here knows about tools or drawing;
// it only moves points, keeps sticks at their rest length, and pushes things
// out of the floor, the walls and each other. Beams break when stretched too
// far, which is what makes structures collapse instead of stretching forever.

import { WORLD, PHYSICS } from './config.js';

let nextId = 1;

export class Engine {
  constructor(hooks = {}) {
    this.particles = [];
    this.sticks = [];
    this.platforms = [];
    this.onBreak = hooks.onBreak || (() => {});
    this.onImpact = hooks.onImpact || (() => {});
    this.time = 0;
    this.quake = 0;
  }

  // --- building blocks -------------------------------------------------

  addParticle(x, y, radius, material, opts = {}) {
    if (this.particles.length >= PHYSICS.maxParticles) return null;
    const p = {
      id: nextId++,
      x, y,
      // vx/vy are pixels per second; the engine steps in substeps, so the
      // per-substep displacement is vx / 60 / substeps.
      px: x - (opts.vx || 0) / 60 / PHYSICS.substeps,
      py: y - (opts.vy || 0) / 60 / PHYSICS.substeps,
      r: radius,
      invMass: opts.pinned ? 0 : 1 / (opts.mass || 1),
      pinned: !!opts.pinned,
      mat: material,
      dead: false,
      // Buoyant bodies (balloons) rise instead of falling.
      lift: opts.lift || 0,
      // Cannonballs fly true: no air damping, so a ballistic launch
      // lands exactly on its target instead of falling short.
      noDamp: !!opts.noDamp,
    };
    this.particles.push(p);
    return p;
  }

  addStick(a, b, opts = {}) {
    if (!a || !b || a === b) return null;
    if (this.sticks.length >= PHYSICS.maxSticks) return null;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const s = {
      a, b,
      rest: opts.rest ?? Math.hypot(dx, dy),
      stiff: opts.stiff ?? 1,
      // Strain past this snaps the stick. Infinity means it never breaks.
      breakAt: opts.breakAt ?? Infinity,
      kind: opts.kind || 'beam',
      mat: opts.mat || 'wood',
      broken: false,
    };
    this.sticks.push(s);
    return s;
  }

  addPlatform(x, y, w, h) {
    this.platforms.push({ x, y, w, h });
    return this.platforms[this.platforms.length - 1];
  }

  removeParticle(p) {
    p.dead = true;
    for (const s of this.sticks) {
      if (s.a === p || s.b === p) s.broken = true;
    }
  }

  aliveParticles() {
    return this.particles.filter((p) => !p.dead);
  }

  aliveSticks() {
    return this.sticks.filter((s) => !s.broken);
  }

  // --- stepping ---------------------------------------------------------

  step(dt) {
    this.time += dt;
    const sub = PHYSICS.substeps;
    const h = dt / sub;
    for (let i = 0; i < sub; i++) {
      this.integrate(h);
      for (let j = 0; j < PHYSICS.iterations; j++) {
        this.solveSticks();
        this.solveCollisions();
      }
      // Beams are solid surfaces: a wheel rolls on a bridge instead of
      // falling between its joints. Once per substep is enough — the
      // sticks barely move inside one.
      this.solveBeamContacts();
    }
    this.sweep();
    if (this.quake > 0) this.quake = Math.max(0, this.quake - dt);
  }

  integrate(h) {
    const g = PHYSICS.gravity * h * h;
    const damp = PHYSICS.damping;
    const shake = this.quake > 0 ? (Math.random() - 0.5) * this.quake * 22 : 0;
    for (const p of this.particles) {
      if (p.dead || p.pinned) continue;
      // Cannonballs skip damping (noDamp) so ballistic launches land
      // on target; everything else loses a little speed to the air.
      const d = p.noDamp ? 1 : damp;
      const vx = (p.x - p.px) * d;
      const vy = (p.y - p.py) * d;
      p.px = p.x;
      p.py = p.y;
      // lift pulls up (balloons), gravity pulls down, quake shakes sideways.
      p.x += vx + shake * h * h;
      p.y += vy + (g - p.lift * g) * 1;
      if (!Number.isFinite(p.x) || !Number.isFinite(p.y)) {
        p.x = WORLD.width / 2;
        p.y = 40;
        p.px = p.x;
        p.py = p.y;
      }
    }
  }

  solveSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const { a, b } = s;
      if (a.dead || b.dead) { s.broken = true; continue; }
      let dx = b.x - a.x;
      let dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      // Coincident ends have no direction; skip this iteration rather than
      // dividing by ~0 and flinging the pair apart.
      if (dist < 0.5) continue;
      // A rope only pulls when taut; it never pushes.
      if (s.kind === 'rope' && dist <= s.rest) continue;
      const strain = Math.abs(dist - s.rest) / s.rest;
      if (strain > s.breakAt) {
        s.broken = true;
        this.onBreak((a.x + b.x) / 2, (a.y + b.y) / 2, s.mat);
        continue;
      }
      const diff = ((dist - s.rest) / dist) * s.stiff;
      const total = a.invMass + b.invMass || 1;
      const wa = a.invMass / total;
      const wb = b.invMass / total;
      // Move each end toward the rest length, split by inverse mass, so a
      // pinned end stays put and a free end takes the whole correction.
      a.x += dx * diff * wa;
      a.y += dy * diff * wa;
      b.x -= dx * diff * wb;
      b.y -= dy * diff * wb;
    }
  }

  solveCollisions() {
    const ps = this.particles;
    // Particle against particle.
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        // Crates touch each other core-to-core only. Corner-to-corner
        // pushes are skipped: they are frictionless point contacts, four
        // per crate pair, and even a soft one walks a tower apart.
        // Core-to-corner pushes are skipped as redundant.
        if (a.mat === 'box' && b.mat === 'box') continue;
        if ((a.mat === 'boxCore' && b.mat === 'box') || (a.mat === 'box' && b.mat === 'boxCore')) continue;
        // Nearly coincident points have no meaningful direction; separate
        // them along a fixed axis instead of dividing by ~0, which would
        // inject enormous energy into the simulation.
        let dist = Math.sqrt(d2);
        let nx = dx;
        let ny = dy;
        if (dist < 1) {
          nx = a.id < b.id ? -1 : 1;
          ny = 0;
          dist = 1;
        }
        const push = Math.min(((min - dist) / dist) * 0.5, 2) * PHYSICS.collideRelax;
        const wa = a.invMass / (a.invMass + b.invMass || 1);
        const wb = b.invMass / (a.invMass + b.invMass || 1);
        a.x -= nx * push * wa * 2;
        a.y -= ny * push * wa * 2;
        b.x += nx * push * wb * 2;
        b.y += ny * push * wb * 2;
        // Friction: damp the relative tangential velocity at the contact.
        // A circle core gives a stack no grip on its own — without this,
        // a crate balanced on two crates below it rolls off, and no tower
        // stands. The factor is small per pass on purpose: the solver
        // runs it many times per frame, and it must grip, not glue.
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const invD = 1 / dist;
        const ux = nx * invD;
        const uy = ny * invD;
        const rvn = rvx * ux + rvy * uy;
        const tvx = rvx - rvn * ux;
        const tvy = rvy - rvn * uy;
        const mu = 0.06;
        a.px -= tvx * mu * wa;
        a.py -= tvy * mu * wa;
        b.px += tvx * mu * wb;
        b.py += tvy * mu * wb;
        const impact = Math.abs((b.x - b.px) - (a.x - a.px)) + Math.abs((b.y - b.py) - (a.y - a.py));
        if (impact > 3.2) this.onImpact((a.x + b.x) / 2, (a.y + b.y) / 2, Math.min(1, impact / 12));
      }
    }
    // Particle against the floor (with a pit), the walls and the ceiling.
    for (const p of ps) {
      if (p.dead || p.pinned) continue;
      if (p.x - p.r < WORLD.wallLeft) p.x = WORLD.wallLeft + p.r;
      if (p.x + p.r > WORLD.wallRight) p.x = WORLD.wallRight - p.r;
      if (p.y - p.r < WORLD.ceilingY) p.y = WORLD.ceilingY + p.r;
      const overPit = p.x > WORLD.pitX0 && p.x < WORLD.pitX1;
      const floor = overPit ? WORLD.pitFloorY : WORLD.floorY;
      if (p.y + p.r > floor) {
        p.y = floor - p.r;
        // Ground friction: drag the previous position toward the current one.
        p.px += (p.x - p.px) * 0.12;
      }
      // Static platforms (circle vs rectangle).
      for (const r of this.platforms) {
        const cx = Math.max(r.x, Math.min(p.x, r.x + r.w));
        const cy = Math.max(r.y, Math.min(p.y, r.y + r.h));
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= p.r * p.r) continue;
        if (d2 === 0) {
          // The particle is inside the rectangle: push it out along the
          // shallowest face. (Spawning inside a platform is a bug in the
          // spawner, but the solver must not answer it with a teleport.)
          const left = p.x - r.x;
          const right = r.x + r.w - p.x;
          const top = p.y - r.y;
          const bottom = r.y + r.h - p.y;
          const m = Math.min(left, right, top, bottom);
          if (m === top) p.y = r.y - p.r;
          else if (m === bottom) p.y = r.y + r.h + p.r;
          else if (m === left) p.x = r.x - p.r;
          else p.x = r.x + r.w + p.r;
          continue;
        }
        const dist = Math.sqrt(d2);
        const push = (p.r - dist) / dist;
        p.x += dx * push;
        p.y += dy * push;
        // Remove the velocity into the beam, so the contact supports the
        // body instead of launching it. A positional push alone becomes
        // outward velocity in Verlet: a wheel resting on a beam would gain
        // speed every substep until it flies off the bridge.
        const nx = dx / dist;
        const ny = dy / dist;
        const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
        if (vn < 0) {
          p.px += vn * nx;
          p.py += vn * ny;
        }
      }
    }
  }

  // Round bodies against beam segments. A beam is a solid surface: a
  // wheel rolls along it instead of falling through the gap between its
  // joints, and a ball bounces off a plank instead of passing through.
  // Only the body moves — the beam is held by the truss behind it.
  // The crate core is NOT here: it sits inside its own crate's frame,
  // exactly touching the frame sticks, and pushing it out of them would
  // tear the crate apart.
  solveBeamContacts() {
    const round = new Set(['ball', 'wheel', 'balloon', 'cannonball']);
    for (const p of this.particles) {
      if (p.dead || p.pinned || !round.has(p.mat)) continue;
      for (const s of this.sticks) {
        if (s.broken || s.kind === 'rope') continue;
        if (s.a.dead || s.b.dead) continue;
        const ax = s.a.x;
        const ay = s.a.y;
        const abx = s.b.x - ax;
        const aby = s.b.y - ay;
        const len2 = abx * abx + aby * aby;
        if (len2 === 0) continue;
        let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= p.r * p.r || d2 === 0) continue;
        const dist = Math.sqrt(d2);
        const push = (p.r - dist) / dist;
        p.x += dx * push;
        p.y += dy * push;
        // Remove the velocity into the beam, so the contact supports the
        // body instead of launching it (same reason as the platform
        // contact above: a bare positional push becomes outward velocity
        // in Verlet, and a resting wheel gains speed until it flies off).
        const nx = dx / dist;
        const ny = dy / dist;
        const vn = (p.x - p.px) * nx + (p.y - p.py) * ny;
        if (vn < 0) {
          p.px += vn * nx;
          p.py += vn * ny;
        }
      }
    }
  }

  // Drop dead bodies and broken sticks for real, so the arrays stay short.
  sweep() {
    if (this.particles.some((p) => p.dead)) {
      this.particles = this.particles.filter((p) => !p.dead);
    }
    if (this.sticks.some((s) => s.broken)) {
      this.sticks = this.sticks.filter((s) => !s.broken);
    }
  }

  // Total kinetic energy, for the HUD and the chaos meter.
  energy() {
    let e = 0;
    for (const p of this.particles) {
      if (p.dead || p.pinned) continue;
      const vx = p.x - p.px;
      const vy = p.y - p.py;
      e += (vx * vx + vy * vy) * (1 / (p.invMass || 1));
    }
    return e;
  }
}
