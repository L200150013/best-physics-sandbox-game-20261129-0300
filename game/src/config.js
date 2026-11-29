// Tumbleworks — shared constants for the whole game.
// One place for every number the physics, the tools and the renderer agree on,
// so a tweak here moves the whole game together.

export const WORLD = {
  width: 1280,
  height: 720,
  floorY: 648,
  pitX0: 560,
  pitX1: 724,
  pitFloorY: 700,
  wallLeft: 8,
  wallRight: 1272,
  ceilingY: 8,
};

// Gravity in pixels per second squared, applied inside the Verlet step.
// collideRelax softens the particle-particle push: a full-strength push
// in one pass injects velocity faster than the damping can remove it,
// so a stack of touching crates explodes. Half-strength, spread over
// the solver's iterations, lets the same stack settle instead.
export const PHYSICS = {
  gravity: 980,
  damping: 0.998,
  substeps: 4,
  iterations: 7,
  collideRelax: 0.5,
  maxParticles: 600,
  maxSticks: 1400,
  breakDust: 6,
};

// How far a dragged beam may stretch, and how close a click must be to snap
// onto an existing joint.
export const TOOLS = {
  beamMin: 24,
  beamMax: 260,
  snapRadius: 24,
  eraseRadius: 26,
  grabRadius: 30,
  cannonSpeed: 900,
  cannonBallRadius: 16,
  ballRadius: 16,
  boxSize: 30,
  wheelRadius: 18,
};

// The three challenges the sandbox offers beyond free play.
export const CHALLENGES = {
  bridge: { id: 'bridge', title: 'Bridge the Gap', stars: 0 },
  tower: { id: 'tower', title: 'Tower High', stars: 0 },
  demo: { id: 'demo', title: 'Demolition', stars: 0 },
};

// Palette: warm workshop paper, deep green felt, rust for spending force.
export const COLORS = {
  skyTop: '#f7ead2',
  skyBottom: '#e8d3a8',
  hillFar: '#cdb98a',
  hillNear: '#b39b62',
  floor: '#8a6b46',
  floorTop: '#a9855a',
  pit: '#5d4126',
  wood: '#b07a3f',
  woodDark: '#8a5c2c',
  steel: '#7d8a96',
  steelDark: '#5a6773',
  rope: '#c9a86a',
  ball: '#d95f4b',
  wheel: '#3e4c59',
  balloon: '#e2546e',
  box: '#4f7d5a',
  ink: '#2b2118',
  paper: '#fdf6e3',
  accent: '#2e6b4f',
  danger: '#c0392b',
};

// Query names the screenshot stager understands.
export const SHOTS = ['cover', 'build', 'flight', 'tower'];

// The seed every staged scene starts from, so a screenshot run is repeatable.
export const DEFAULT_SEED = 20261129;
