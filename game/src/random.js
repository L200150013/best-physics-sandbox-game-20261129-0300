// Tumbleworks — small seeded random number generator.
// The game never needs real randomness: every random choice comes from one of
// these, so a scene built with a seed looks the same on every run. That is
// what makes the screenshots reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A tiny helper object around one generator, so callers read intent instead
// of arithmetic.
export function makeRng(seed) {
  const next = mulberry32(seed);
  return {
    // Float in [0, 1).
    float() {
      return next();
    },
    // Float in [min, max).
    range(min, max) {
      return min + next() * (max - min);
    },
    // Integer in [min, max] inclusive.
    int(min, max) {
      return Math.floor(min + next() * (max - min + 1));
    },
    // One element of an array, uniformly.
    pick(items) {
      return items[Math.floor(next() * items.length)];
    },
    // True with probability p.
    chance(p) {
      return next() < p;
    },
    // A shuffled copy of an array (Fisher-Yates).
    shuffle(items) {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}
