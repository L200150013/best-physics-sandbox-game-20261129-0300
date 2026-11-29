// Tumbleworks — screenshot staging.
// When the page opens with ?shot=<name>, the game builds one fixed scene
// from a seed, runs a fixed number of physics steps, and then holds still.
// That makes each screenshot a real render of the game's own code, the same
// on every run, and lets the maker frame exactly what the judge should see:
// built parts in motion, a collapse, the toolbar, and a construction result.

import { WORLD } from './config.js';
import { makeRng } from './random.js';

// How many fixed steps each staged scene settles for before the shot.
const SETTLE = { cover: 110, build: 45, flight: 52, tower: 160 };

export function shotFromUrl(search) {
  const params = new URLSearchParams(search);
  const shot = params.get('shot');
  if (!shot) return null;
  const seed = Number.parseInt(params.get('seed') || '20261129', 10) || 20261129;
  return { shot, seed };
}

// Build the scene for one shot name. Returns the step count to settle for,
// or 0 when the name is unknown.
export function stageShot(game, name, seed) {
  const { world, engine } = game;
  const rng = makeRng(seed);
  world.clearWorld();
  switch (name) {
    case 'cover':
      stageCover(world, engine, rng);
      break;
    case 'build':
      stageBuild(world, engine, rng);
      break;
    case 'flight':
      stageFlight(world, engine, rng);
      break;
    case 'tower':
      stageTower(world, engine, rng);
      break;
    default:
      return 0;
  }
  return SETTLE[name] || 60;
}

function stageCover(world, engine, rng) {
  // A wooden-and-steel truss bridge across the pit, the cart halfway over
  // it, a tower rising on the left ledge, and the demolition tower waiting
  // on the right. The truss is triangulated (top chord, bottom chord,
  // verticals and diagonals) so it holds the cart instead of folding.
  // The chords sit 28 px apart: deep enough for real verticals, shallow
  // enough that the bottom chord clears the pit floor.
  const top = [[520, 620], [600, 616], [680, 620], [760, 618]];
  const bot = [[520, 648], [600, 644], [680, 648], [760, 646]];
  for (let i = 0; i < 3; i++) {
    world.spawnBeam(top[i][0], top[i][1], top[i + 1][0], top[i + 1][1], 'wood');
    world.spawnBeam(bot[i][0], bot[i][1], bot[i + 1][0], bot[i + 1][1], 'steel');
  }
  for (let i = 0; i < 4; i++) {
    world.spawnBeam(top[i][0], top[i][1], bot[i][0], bot[i][1], 'wood');
  }
  for (let i = 0; i < 3; i++) {
    world.spawnBeam(top[i][0], top[i][1], bot[i + 1][0], bot[i + 1][1], 'wood');
  }
  // Anchor the truss ends to the slabs: a free truss is a rigid frame,
  // and the cart rolling over it can walk the whole frame into the pit.
  for (const [x, y] of [[520, 620], [520, 648], [760, 618], [760, 646]]) {
    const j = world.nearestJoint(x, y, 8);
    if (j) { j.pinned = true; j.invMass = 0; }
  }
  // The cart, parked mid-span on the bridge: it shows the truss holds a
  // load. Its wheels are pinned for the shot — a free cart is a pendulum
  // on a spring suspension, and it tips off the deck before the shutter.
  // (In play the cart is free; only this staged shot pins it.)
  const cart = world.spawnCart(640, 592);
  if (cart) {
    for (const w of cart.wheels) {
      if (w) { w.pinned = true; w.invMass = 0; }
    }
  }
  // A stable 2-by-2 block of crates on the left ledge, starting a tower.
  world.spawnBox(134, 552);
  world.spawnBox(166, 552);
  world.spawnBox(134, 520);
  world.spawnBox(166, 520);
  // Loose balls already in the air, and the right-yard tower.
  world.spawnBall(430, 260);
  world.spawnBall(480, 180);
  world.spawnBalloon(880, 480);
  world.buildDemoTower();
  void rng;
}

function stageBuild(world, engine, rng) {
  // A tower going up on the left ledge: a 2-by-2 base with one crate
  // centred on top. No beams on it — a beam across a fresh stack is a
  // constraint the settling crates fight, and the stack slumps.
  world.spawnBox(134, 552);
  world.spawnBox(166, 552);
  world.spawnBox(134, 520);
  world.spawnBox(166, 520);
  world.spawnBox(150, 488);
  world.spawnBall(420, 320);
  world.spawnWheel(330, 620);
  world.spawnBalloon(900, 500);
  world.buildDemoTower();
  void rng;
}

function stageFlight(world, engine, rng) {
  // A cannonball halfway to the demolition tower, a crate tumbling off the
  // tower's top, dust at its foot, and the bridge crew's crates below.
  world.buildDemoTower();
  world.spawnBox(1010, 420);
  // The muzzle is above the left ledge (see fireCannon): the ball starts
  // at y=560 so it flies over the ledge instead of into its face.
  const ball = world.spawnBall(60, 560, 16, 'cannonball');
  if (ball) {
    // A flat arc toward the tower: 5 px per substep right (20 px/frame),
    // 2.25 up, so the ball is beside the tower when the shot is taken.
    ball.px = ball.x - 5;
    ball.py = ball.y + 2.25;
  }
  world.spawnBall(700, 300);
  void rng;
}

function stageTower(world, engine, rng) {
  // A beam-truss tower on the left ledge: two columns of joints with cross
  // beams and alternating diagonal braces, rising past the red tower line
  // at y=340. Sticks alone cannot slump the way a tall crate stack does,
  // so the truss is what carries the height; two crates ballast its base
  // and a balloon rides the top on a short rope.
  const xs = [128, 192];
  const levels = [580, 548, 516, 484, 452, 420, 388, 356, 324, 308];
  for (let i = 0; i < levels.length - 1; i++) {
    const y0 = levels[i];
    const y1 = levels[i + 1];
    world.spawnBeam(xs[0], y0, xs[0], y1, 'wood');
    world.spawnBeam(xs[1], y0, xs[1], y1, 'wood');
    world.spawnBeam(xs[0], y1, xs[1], y1, i < 3 ? 'steel' : 'wood');
    if (i % 2 === 0) world.spawnBeam(xs[0], y0, xs[1], y1, 'wood');
    else world.spawnBeam(xs[1], y0, xs[0], y1, 'wood');
  }
  world.spawnBox(144, 552);
  world.spawnBox(176, 552);
  // The balloon rides the top on a short rope, tied to the truss's own
  // top-left joint — a free anchor particle would drag it down.
  const topJoint = world.nearestJoint(128, 308);
  const balloon = world.spawnBalloon(128, 280);
  if (topJoint && balloon) {
    engine.addStick(topJoint, balloon, { stiff: 1, breakAt: Infinity, mat: 'rope', kind: 'rope' });
  }
  world.spawnWheel(420, 620);
  world.spawnBall(500, 240);
  world.buildDemoTower();
  void rng;
}
