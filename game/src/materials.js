// Tumbleworks — what each material is and how it behaves.
// A material is a recipe: how heavy its pieces are, how far its sticks may
// stretch before they snap, how bouncy its balls are, and what it looks like.
// Tools read these recipes; the engine only sees numbers.

export const MATERIALS = {
  wood: {
    name: 'Wood beam',
    kind: 'beam',
    // A wooden stick snaps when stretched 22% past its rest length.
    breakAt: 0.22,
    stiff: 1,
    mass: 1,
    color: '#b07a3f',
    dark: '#8a5c2c',
    light: '#d29a5b',
    blurb: 'Light beams. Snap under strain — build triangles.',
  },
  steel: {
    name: 'Steel beam',
    kind: 'beam',
    // Steel holds until 55% strain, but weighs twice as much.
    breakAt: 0.55,
    stiff: 1,
    mass: 2,
    color: '#7d8a96',
    dark: '#5a6773',
    light: '#a9b6c2',
    blurb: 'Heavy and strong. Holds spans wood cannot.',
  },
  rope: {
    name: 'Rope',
    kind: 'rope',
    // Ropes never snap; they only pull when taut.
    breakAt: Infinity,
    stiff: 1,
    mass: 0.4,
    color: '#c9a86a',
    dark: '#a5824a',
    light: '#e0c48d',
    blurb: 'Holds things up, never pushes. Hang a wrecking ball.',
  },
  ball: {
    name: 'Ball',
    kind: 'ball',
    radius: 16,
    mass: 1,
    bounce: 0.55,
    color: '#d95f4b',
    dark: '#a83a2c',
    light: '#ef8a76',
    blurb: 'Bouncy. Drop it on something fragile.',
  },
  box: {
    name: 'Crate',
    kind: 'box',
    size: 30,
    mass: 1.6,
    color: '#4f7d5a',
    dark: '#37573f',
    light: '#74a37f',
    blurb: 'A heavy square. Stacks into walls and towers.',
  },
  // The solid core inside a crate: an invisible circle as wide as the
  // crate itself. Crates touch each other core-to-core, one clean contact
  // per pair, instead of four frictionless corner pushes that walk a
  // tower apart. Never spawned by a tool; only spawnBox creates it.
  boxCore: {
    name: 'Crate core',
    kind: 'box',
    mass: 0.8,
    color: '#4f7d5a',
    dark: '#37573f',
    light: '#74a37f',
    blurb: 'The solid middle of a crate.',
  },
  wheel: {
    name: 'Wheel',
    kind: 'wheel',
    radius: 18,
    mass: 1.2,
    color: '#3e4c59',
    dark: '#2a333d',
    light: '#5d6f80',
    blurb: 'Rolls. Bolt one under a crate and you have a cart.',
  },
  balloon: {
    name: 'Balloon',
    kind: 'balloon',
    radius: 16,
    mass: 0.5,
    // Lift above 1 means it rises on its own.
    lift: 1.25,
    color: '#e2546e',
    dark: '#b03348',
    light: '#f08396',
    blurb: 'Floats up. Tie it to something heavy.',
  },
  cannonball: {
    name: 'Cannonball',
    kind: 'ball',
    radius: 16,
    mass: 4,
    bounce: 0.2,
    color: '#2b2118',
    dark: '#171008',
    light: '#5a4a38',
    blurb: 'Heavy iron. Fired from the cannon, never placed by hand.',
  },
};

// The order the toolbar shows the materials in.
export const TOOL_ORDER = ['wood', 'steel', 'rope', 'ball', 'box', 'wheel', 'balloon'];

// Every material a tool can spawn, by its tool key.
export const SPAWNABLE = new Set(TOOL_ORDER);
