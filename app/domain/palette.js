// Colour palette of a game: 64 slots, each '#rrggbbaa' (decision 0038).

export const PALETTE_SIZE = 64;
/** Slot of the empty colour: new tiles are filled with it. */
export const EMPTY_SLOT = 0;

const OPAQUE = `000000 1f1a24 4a4553 5d626b 8b8f96 a4a8ae c9ccd1 ffffff
3a2418 5f3a20 744526 8a5630 c19c60 d8b67a e5c78f f0dcae
4a2a20 7a4a30 a0623f c88a5c e0a878 f0c090 f8d8b4 fff0dc
4a1420 7c2a1f a23b2c d6432b ef7a5a f08a24 ffb347 ffd84d
2d5230 3b6f33 4c8a3c 6fae52 83bf63 a9d46b d4e88a fff3b0
12383c 1c5a58 2a7d74 3fa08c 63c2a4 96dcbc c6f0d6 e8fbf0
16264f 1f4470 2f6ba6 3f86c6 5fb4e8 9fd0ee c4e6f8 e6f5ff
2b2054 55387a 8a5cb0 b488d4 b0447c d9699c e79ab0 f6cddb`;

/** @type {readonly string[]} */
export const DEFAULT_PALETTE = Object.freeze(
  OPAQUE.split(/\s+/).map((rgb, slot) => `#${rgb}${slot === EMPTY_SLOT ? '00' : 'ff'}`),
);

/** @param {unknown} value */
export const isColor = (value) => typeof value === 'string' && /^#[0-9a-f]{8}$/.test(value);

/**
 * @param {string} color '#rrggbb' or '#rrggbbaa'
 * @returns {[number, number, number, number]} 0 to 255 each
 */
export function toRgba(color) {
  const part = (at) => parseInt(color.slice(at, at + 2), 16);
  return [part(1), part(3), part(5), color.length > 7 ? part(7) : 255];
}

/** @param {readonly number[]} rgba 0 to 255 each @returns {string} '#rrggbbaa' */
export const fromRgba = (rgba) => `#${rgba.map((part) => part.toString(16).padStart(2, '0')).join('')}`;

/**
 * A colour typed by the user.
 * @param {string} text 'rrggbb' or 'rrggbbaa', with or without '#'
 * @returns {string|null} '#rrggbbaa'
 */
export function parseColor(text) {
  const match = text.trim().toLowerCase().match(/^#?([0-9a-f]{6})([0-9a-f]{2})?$/);
  return match && `#${match[1]}${match[2] ?? 'ff'}`;
}

/** Colour as shown to the user: opaque ones without alpha. @param {string} color '#rrggbbaa' */
export const colorText = (color) => color.replace(/ff$/, (alpha, at) => (at === 7 ? '' : alpha)).toUpperCase();

/**
 * The slot of the default palette closest to an opaque colour; never the empty slot.
 * @param {string} color '#rrggbb'
 */
export function nearestSlot(color) {
  const [r, g, b] = toRgba(color);
  let best = 1;
  let bestDistance = Infinity;
  for (let slot = 1; slot < PALETTE_SIZE; slot++) {
    const [r2, g2, b2] = toRgba(DEFAULT_PALETTE[slot]);
    const distance = (r - r2) ** 2 + (g - g2) ** 2 + (b - b2) ** 2;
    if (distance < bestDistance) [best, bestDistance] = [slot, distance];
  }
  return best;
}
