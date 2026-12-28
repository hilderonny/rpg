// Pictures as pixel arrays with palette slots, drawn by code. No browser needed.
import { EMPTY_SLOT, nearestSlot } from '../domain/palette.js';

/** @typedef {{ width: number, height: number, pixels: Uint8Array }} Picture  each byte a slot of the default palette */

/**
 * @typedef {object} Pen
 * @property {(color: string, x: number, y: number, width?: number, height?: number) => void} fill  '#rrggbb'
 * @property {(picture: Picture, x: number, y: number) => void} draw  empty pixels leave the ground visible
 */

/** @type {Map<string, number>} */
const slots = new Map();

/** @param {string} color '#rrggbb' */
function slotOf(color) {
  if (!slots.has(color)) slots.set(color, nearestSlot(color));
  return /** @type {number} */ (slots.get(color));
}

/**
 * @param {number} width
 * @param {number} height
 * @param {(pen: Pen) => void} drawWith
 * @returns {Picture}
 */
export function paint(width, height, drawWith) {
  const pixels = new Uint8Array(width * height).fill(EMPTY_SLOT);
  const set = (x, y, slot) => {
    if (x >= 0 && y >= 0 && x < width && y < height) pixels[y * width + x] = slot;
  };
  drawWith({
    fill(color, x, y, w = 1, h = 1) {
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, slotOf(color));
    },
    draw(picture, x, y) {
      picture.pixels.forEach((slot, at) => {
        if (slot !== EMPTY_SLOT) set(x + (at % picture.width), y + Math.floor(at / picture.width), slot);
      });
    },
  });
  return { width, height, pixels };
}

/**
 * A part of a picture, for example one tile of a large motif.
 * @param {Picture} picture
 * @param {number} x
 * @param {number} y
 * @param {number} width
 * @param {number} height
 */
export const cut = (picture, x, y, width, height) => paint(width, height, (pen) => pen.draw(picture, -x, -y));

/**
 * @param {string[]} rows one character per pixel
 * @param {Record<string, string>} colors character to '#rrggbb'; others stay empty
 * @param {number} [width]
 */
export const fromRows = (rows, colors, width = rows[0].length) =>
  paint(width, rows.length, (pen) =>
    rows.forEach((row, y) => [...row].forEach((char, x) => colors[char] && pen.fill(colors[char], x, y))),
  );

/** Repeatable random numbers from 0 to 1. @param {number} seed whole number from 1 */
export function randomFrom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
