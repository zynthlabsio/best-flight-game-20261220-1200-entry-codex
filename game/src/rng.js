// Seeded random numbers, so the islands, clouds and squall are the same
// every run of the same sortie — and so a playtest can be repeated exactly.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) { return min + rng() * (max - min); }

export function pick(rng, list) { return list[Math.floor(rng() * list.length) % list.length]; }

// Smooth 1-D noise for the sea swell and the turbulence gusts.
export function makeNoise1D(seed) {
  const rng = mulberry32(seed);
  const knots = [];
  for (let i = 0; i < 64; i++) knots.push(rng() * 2 - 1);
  return function noise(x) {
    const xi = Math.floor(x);
    const xf = x - xi;
    const a = knots[((xi % 64) + 64) % 64];
    const b = knots[(((xi + 1) % 64) + 64) % 64];
    const u = xf * xf * (3 - 2 * xf);
    return a + (b - a) * u;
  };
}
