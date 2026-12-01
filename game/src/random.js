// Seeded randomness (mulberry32) so the staged screenshot scenes play the
// exact same world every time, while a real game rolls a fresh seed.

// A tiny deterministic PRNG: given the same seed it returns the same stream.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [min, max] from `rng`. */
export function randInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

/** Pick a float in [min, max) from `rng`. */
export function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

/** Pick one element of `items` from `rng`. */
export function randPick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
