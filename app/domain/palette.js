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

/** A colour in front of black and in front of white, so that transparency counts. @param {readonly number[]} rgba */
function onGrounds([r, g, b, a]) {
  const light = 255 - a;
  const dark = [r, g, b].map((part) => (part * a) / 255);
  return [...dark, ...dark.map((part) => part + light)];
}

/**
 * Finds the slot closest to a colour. Fully transparent colours get the empty slot, opaque ones an opaque slot.
 * @param {readonly string[]} palette
 * @returns {(rgba: readonly number[]) => number}
 */
export function slotFinder(palette) {
  const all = palette
    .map((color, slot) => ({ slot, rgba: toRgba(color) }))
    // Pasting leaves out the empty slot, so it only stands for "nothing"
    .filter(({ slot, rgba }) => slot !== EMPTY_SLOT || rgba[3] === 0)
    .map(({ slot, rgba }) => ({ slot, isOpaque: rgba[3] === 255, parts: onGrounds(rgba) }));
  const opaque = all.filter(({ isOpaque }) => isOpaque);
  return (rgba) => {
    if (rgba[3] === 0) return EMPTY_SLOT;
    const parts = onGrounds(rgba);
    let best = EMPTY_SLOT;
    let bestDistance = Infinity;
    for (const entry of rgba[3] === 255 && opaque.length ? opaque : all) {
      let distance = 0;
      for (let at = 0; at < 6; at++) distance += (parts[at] - entry.parts[at]) ** 2;
      if (distance < bestDistance) [best, bestDistance] = [entry.slot, distance];
    }
    return best;
  };
}

const findDefaultSlot = slotFinder(DEFAULT_PALETTE);
/** The slot of the default palette closest to an opaque colour; never the empty slot. @param {string} color '#rrggbb' */
export const nearestSlot = (color) => findDefaultSlot(toRgba(color));

/**
 * Turns the colours of a picture into slots of a palette.
 * @param {Uint8ClampedArray} bytes R, G, B, A of each pixel
 * @param {readonly string[]} palette
 * @returns {Uint8Array}
 */
export function toSlots(bytes, palette) {
  const find = slotFinder(palette);
  /** @type {Map<number, number>} */
  const known = new Map();
  const slots = new Uint8Array(bytes.length / 4);
  for (let at = 0; at < slots.length; at++) {
    const [r, g, b, a] = [bytes[at * 4], bytes[at * 4 + 1], bytes[at * 4 + 2], bytes[at * 4 + 3]];
    const key = ((r << 24) | (g << 16) | (b << 8) | a) >>> 0;
    let slot = known.get(key);
    if (slot === undefined) known.set(key, (slot = find([r, g, b, a])));
    slots[at] = slot;
  }
  return slots;
}
