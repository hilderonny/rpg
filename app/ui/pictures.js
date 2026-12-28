// Pixel arrays to canvas, and the small pictures of the interface.
import {
  fire as fireArt, flowers, grass, path, pathEdges, stone, tree as treeArt, water as waterArt,
} from '../art/world.js';
import { paint } from '../art/picture.js';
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

/** Colours of a palette as numbers in the byte order of ImageData. @type {WeakMap<readonly string[], Uint32Array>} */
const colorNumbers = new WeakMap();

/** @param {readonly string[]} palette */
function numbersOf(palette) {
  let numbers = colorNumbers.get(palette);
  if (!numbers) {
    numbers = new Uint32Array(Uint8Array.from(palette.flatMap(toRgba)).buffer);
    colorNumbers.set(palette, numbers);
  }
  return numbers;
}

/**
 * Draws a pixel array in its own size.
 * @param {CanvasRenderingContext2D} context
 * @param {Picture} picture
 * @param {readonly string[]} palette
 * @param {number} [x]
 * @param {number} [y]
 */
export function putPicture(context, { width, height, pixels }, palette, x = 0, y = 0) {
  const colors = numbersOf(palette);
  const image = context.createImageData(width, height);
  const target = new Uint32Array(image.data.buffer);
  for (let at = 0; at < pixels.length; at++) target[at] = colors[pixels[at]];
  context.putImageData(image, x, y);
}

/** @param {Picture} picture @param {readonly string[]} [palette] */
export const toCanvas = (picture, palette = DEFAULT_PALETTE) =>
  makeCanvas(picture.width, picture.height, (context) => putPicture(context, picture, palette));

export const fire = fireArt.map((step) => toCanvas(step));
export const water = waterArt.map((step) => toCanvas(step));
export const tree = toCanvas(treeArt);
export const hero = toCanvas(heroArt);
export const elder = toCanvas(elderArt);

/** Pictures for the choice of the usage of a tileset. */
export const worldSign = toCanvas(
  paint(64, 16, (pen) => [flowers, pathEdges[2], stone, stone].forEach((tile, index) => pen.draw(tile, index * 16, 0))),
);
export const characterSign = toCanvas(
  paint(32, 16, (pen) => {
    pen.draw(heroArt, 2, 1);
    pen.draw(elderArt, 18, 1);
  }),
);

/** Meadow with a path, a tree and two characters; the middle is free for the tile to preview. */
export const createScene = () =>
  toCanvas(
    paint(86, 58, (pen) => {
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 6; x++) {
          pen.draw((x * 3 + y) % 7 === 5 ? flowers : grass[(x + y) % 3], x * 16 - 5, y * 16 - 2);
        }
      }
      for (let x = 0; x < 6; x++) {
        pen.draw(pathEdges[0], x * 16 - 5, 34);
        pen.draw(path, x * 16 - 5, 48);
      }
      pen.draw(treeArt, -14, -24);
      pen.draw(heroArt, 59, 21);
      pen.draw(elderArt, 20, 24);
    }),
  );
