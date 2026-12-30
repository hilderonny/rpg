// Randomness as plain data: the same seed gives the same numbers, so a running game can be repeated in tests.

/** The next seed and a number from 0 to below 1 (mulberry32). @param {number} seed whole, 32 bits @returns {{ seed: number, value: number }} */
export function nextRandom(seed) {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let mixed = Math.imul(next ^ (next >>> 15), 1 | next);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return { seed: next, value: ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32 };
}
