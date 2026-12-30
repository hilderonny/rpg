// Painting on pixel arrays. Every function returns a new image and leaves the original alone.
import { EMPTY_SLOT } from './palette.js';

/** @typedef {{ width: number, height: number, pixels: Uint8Array }} Image  each byte a palette slot */
/** @typedef {{ x: number, y: number }} Point */
/** @typedef {{ x: number, y: number, width: number, height: number }} Rect */

/** @param {number} width @param {number} height @returns {Image} */
export const createImage = (width, height) => ({ width, height, pixels: new Uint8Array(width * height).fill(EMPTY_SLOT) });

/** @param {{ width: number, height: number }} area @param {Point} point */
export const contains = ({ width, height }, { x, y }) => x >= 0 && y >= 0 && x < width && y < height;

/**
 * A copy to paint on; pixels outside are ignored.
 * @param {Image} image
 * @param {(set: (x: number, y: number, slot: number) => void) => void} paintWith
 * @returns {Image}
 */
function painted(image, paintWith) {
  const pixels = image.pixels.slice();
  paintWith((x, y, slot) => {
    if (contains(image, { x, y })) pixels[y * image.width + x] = slot;
  });
  return { ...image, pixels };
}

/** Every place on the way through all points, without gaps. @param {Point[]} points @returns {Generator<Point>} */
export function* linePoints(points) {
  for (const [index, end] of points.entries()) {
    let { x, y } = points[Math.max(0, index - 1)];
    const dx = Math.abs(end.x - x);
    const dy = -Math.abs(end.y - y);
    const stepX = x < end.x ? 1 : -1;
    const stepY = y < end.y ? 1 : -1;
    let error = dx + dy;
    yield { x, y };
    while (x !== end.x || y !== end.y) {
      const twice = 2 * error;
      if (twice >= dy) {
        error += dy;
        x += stepX;
      }
      if (twice <= dx) {
        error += dx;
        y += stepY;
      }
      yield { x, y };
    }
  }
}

/**
 * Line without gaps through all points; a single point is a dot.
 * @param {Image} image
 * @param {Point[]} points
 * @param {number} slot
 */
export const drawLine = (image, points, slot) =>
  painted(image, (set) => {
    for (const { x, y } of linePoints(points)) set(x, y, slot);
  });

/**
 * Fills the connected pixels with the same slot, not diagonally.
 * @param {Image} image
 * @param {Point} start
 * @param {number} slot
 * @returns {Image}
 */
export function fill(image, start, slot) {
  const { width, height } = image;
  const from = image.pixels[start.y * width + start.x];
  if (!contains(image, start) || from === slot) return image;
  const pixels = image.pixels.slice();
  const waiting = [start.y * width + start.x];
  while (waiting.length) {
    const at = /** @type {number} */ (waiting.pop());
    if (pixels[at] !== from) continue;
    pixels[at] = slot;
    const x = at % width;
    if (x > 0) waiting.push(at - 1);
    if (x < width - 1) waiting.push(at + 1);
    if (at >= width) waiting.push(at - width);
    if (at < width * (height - 1)) waiting.push(at + width);
  }
  return { ...image, pixels };
}

/** The rectangle between two corners, both included. @param {Point} a @param {Point} b @returns {Rect} */
export const rectBetween = (a, b) => ({
  x: Math.min(a.x, b.x),
  y: Math.min(a.y, b.y),
  width: Math.abs(a.x - b.x) + 1,
  height: Math.abs(a.y - b.y) + 1,
});

/** The part of a rectangle inside the image; null if there is none. @param {Image} image @param {Rect} rect @returns {Rect|null} */
export function clipRect(image, rect) {
  const x = Math.max(0, rect.x);
  const y = Math.max(0, rect.y);
  const width = Math.min(image.width, rect.x + rect.width) - x;
  const height = Math.min(image.height, rect.y + rect.height) - y;
  return width > 0 && height > 0 ? { x, y, width, height } : null;
}

/** @param {Image} image @param {Rect} rect @param {number} slot @param {boolean} [outline] only the border */
export const drawRect = (image, rect, slot, outline = false) =>
  painted(image, (set) => {
    const right = rect.x + rect.width - 1;
    const bottom = rect.y + rect.height - 1;
    for (let y = rect.y; y <= bottom; y++) {
      for (let x = rect.x; x <= right; x++) {
        if (!outline || x === rect.x || x === right || y === rect.y || y === bottom) set(x, y, slot);
      }
    }
  });

/** @param {Image} image @param {Rect} rect */
export const clear = (image, rect) => drawRect(image, rect, EMPTY_SLOT);

/** @param {number} width @param {number} height @param {(x: number, y: number) => number} slotAt @returns {Image} */
function build(width, height, slotAt) {
  const pixels = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) pixels[y * width + x] = slotAt(x, y);
  return { width, height, pixels };
}

/** Pixels outside the image are empty. @param {Image} image @param {Rect} rect */
export const copy = (image, rect) =>
  build(rect.width, rect.height, (x, y) => {
    const point = { x: rect.x + x, y: rect.y + y };
    return contains(image, point) ? image.pixels[point.y * image.width + point.x] : EMPTY_SLOT;
  });

/** Empty pixels of the piece leave the ground visible. @param {Image} image @param {Image} piece @param {Point} at */
export const paste = (image, piece, at) =>
  painted(image, (set) => {
    const rect = clipRect(image, { x: at.x, y: at.y, width: piece.width, height: piece.height });
    if (!rect) return;
    for (let y = rect.y; y < rect.y + rect.height; y++) {
      for (let x = rect.x; x < rect.x + rect.width; x++) {
        const slot = piece.pixels[(y - at.y) * piece.width + x - at.x];
        if (slot !== EMPTY_SLOT) set(x, y, slot);
      }
    }
  });

/** Left to right. @param {Image} image */
export const mirror = ({ width, height, pixels }) =>
  build(width, height, (x, y) => pixels[y * width + (width - 1 - x)]);

/** 90 degrees clockwise. @param {Image} image */
export const rotate = ({ width, height, pixels }) =>
  build(height, width, (x, y) => pixels[(height - 1 - x) * width + y]);

/** @param {{ pixels: Uint8Array }} image */
export const isEmpty = ({ pixels }) => pixels.every((slot) => slot === EMPTY_SLOT);

/** @param {Uint8Array} a @param {Uint8Array} b */
export const samePixels = (a, b) => a === b || (a.length === b.length && a.every((slot, at) => slot === b[at]));

/** The image without empty borders; an empty image stays as it is. @param {Image} image */
export function trim(image) {
  if (isEmpty(image)) return image;
  let [left, top, right, bottom] = [image.width, image.height, 0, 0];
  image.pixels.forEach((slot, at) => {
    if (slot === EMPTY_SLOT) return;
    const x = at % image.width;
    const y = Math.floor(at / image.width);
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  });
  return copy(image, rectBetween({ x: left, y: top }, { x: right, y: bottom }));
}
