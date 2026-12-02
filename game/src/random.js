// Seeded randomness for Letterbloom: every garden, grid and petal is drawn from one
// mulberry32 stream, so a ?seed= in the URL reproduces the exact same garden (the
// screenshot states rely on this) while a fresh visit blooms somewhere new.

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function next() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function rngInt(rng, lo, hi) { return lo + Math.floor(rng() * (hi - lo + 1)); }
export function rngPick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

export function rngShuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = out[i]; out[i] = out[j]; out[j] = t;
  }
  return out;
}

// Weighted pick: entries are [value, weight] pairs.
export function rngWeighted(rng, pairs) {
  let total = 0;
  for (const p of pairs) total += p[1];
  let roll = rng() * total;
  for (const p of pairs) { roll -= p[1]; if (roll <= 0) return p[0]; }
  return pairs[pairs.length - 1][0];
}
