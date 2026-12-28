// Pixel arrays to canvas, and the small pictures of the interface.
import { fire as fireArt, tree as treeArt, water as waterArt } from '../art/world.js';
import { elder as elderArt, hero as heroArt } from '../art/characters.js';
import { DEFAULT_PALETTE, toRgba } from '../domain/palette.js';

/** @typedef {import('../art/picture.js').Picture} Picture */

/**
 * @param {number} width
 * @param {number} height
 * @param {(context: CanvasRenderingContext2D) => void} drawWith
 */
export function makeCanvas(width, height, drawWith) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  drawWith(/** @type {CanvasRenderingContext2D} */ (canvas.getContext('2d')));
  return canvas;
}

/**
 * Draws a pixel array in its own size.
 * @param {CanvasRenderingContext2D} context
 * @param {Picture} picture
 * @param {readonly string[]} palette
 */
export function putPicture(context, { width, height, pixels }, palette) {
  const colors = palette.map(toRgba);
  const image = context.createImageData(width, height);
  pixels.forEach((slot, at) => image.data.set(colors[slot], at * 4));
  context.putImageData(image, 0, 0);
}

/** @param {Picture} picture */
const toCanvas = (picture) =>
  makeCanvas(picture.width, picture.height, (context) => putPicture(context, picture, DEFAULT_PALETTE));

export const fire = fireArt.map(toCanvas);
export const water = waterArt.map(toCanvas);
export const tree = toCanvas(treeArt);
export const hero = toCanvas(heroArt);
export const elder = toCanvas(elderArt);
