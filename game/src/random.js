// random.js — deterministic seeded randomness. The whole simulation runs on
// mulberry32 streams derived from the game's seed, so the same seed plus the
// same player actions always replay to the same garden. Rendering and audio
// never consume simulation randomness.

// mulberry32: a small fast seeded PRNG. Returns a function yielding [0, 1).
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

// Derive a stable per-domain, per-day seed from the game seed. Weather and
// pests use different domains, so tuning one stream never re-rolls the other.
export function deriveSeed(seed, domain, day) {
  let h = (seed >>> 0) ^ 0x9e3779b9;
  const text = `${domain}:${day}`;
  for (let i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 2654435761);
    h ^= h >>> 13;
  }
  return h >>> 0;
}

// Pick one key from a weights object, using rng() in [0, 1).
export function weightedPick(weights, rng) {
  const keys = Object.keys(weights);
  let total = 0;
  for (const k of keys) total += weights[k];
  let roll = rng() * total;
  for (const k of keys) {
    roll -= weights[k];
    if (roll <= 0) return k;
  }
  return keys[keys.length - 1];
}
