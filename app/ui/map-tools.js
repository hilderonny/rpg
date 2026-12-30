// What the maps of the world editor and of the dialog for goals have in common.
import { makeCanvas } from './pictures.js';

/** @typedef {{ x: (index: number) => number, y: (index: number) => number }} Place  canvas pixels of columns and rows, see placeCells */

export const ZOOMS = [1, 2, 3, 4];
/** Opacity of the layers that would hide what matters. */
export const FADED = 0.3;
const FRAME = '#262a52';
/** Colours of the frame around a cell. */
export const CHOSEN = '#ffc64a';
export const FORBIDDEN = '#ef7a5a';
/** Wheel movement that makes one zoom step; touchpads send many small ones. */
const ZOOM_WHEEL = 40;
/** Pixels per line, for browsers that report the wheel in lines. */
const LINE = 40;

/** Ground that shows through empty cells. */
export const checks = makeCanvas(16, 16, (context) => {
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, 16, 16);
  context.fillStyle = '#e3e8f3';
  context.fillRect(0, 0, 8, 8);
  context.fillRect(8, 8, 8, 8);
});

/**
 * The wheel moves the view, with Ctrl it zooms.
 * @param {{ zoom: (step: 1|-1, event: WheelEvent) => void, move: (right: number, down: number) => void }} actions pixels on the screen
 * @returns {(event: WheelEvent) => void}
 */
export function wheelFor({ zoom, move }) {
  let turned = 0;
  return (event) => {
    event.preventDefault();
    const factor = event.deltaMode === 0 ? 1 : LINE;
    const [x, y] = [event.deltaX * factor, event.deltaY * factor];
    if (event.ctrlKey || event.metaKey) {
      if (Math.sign(turned) !== Math.sign(y)) turned = 0;
      turned += y;
      if (Math.abs(turned) < ZOOM_WHEEL) return;
      zoom(turned < 0 ? 1 : -1, event);
      turned = 0;
    } else if (event.shiftKey && x === 0) move(y, 0);
    else move(x, y);
  };
}

/** @param {CanvasRenderingContext2D} context @param {{ width: number, height: number }} world @param {Place} place @param {number} ratio @param {string} color */
export function drawGrid(context, { width, height }, place, ratio, color) {
  const { canvas } = context;
  const line = Math.max(1, Math.round(ratio));
  const [left, top] = [place.x(0), place.y(0)];
  context.fillStyle = color;
  for (let x = 0; x <= width; x++) {
    const at = place.x(x);
    if (at >= 0 && at <= canvas.width) context.fillRect(at, top, line, place.y(height) - top);
  }
  for (let y = 0; y <= height; y++) {
    const at = place.y(y);
    if (at >= 0 && at <= canvas.height) context.fillRect(left, at, place.x(width) - left, line);
  }
}

/** @param {CanvasRenderingContext2D} context @param {Place} place @param {import('../domain/paint.js').Point} cell @param {number} ratio @param {string} color */
export function drawFrame(context, place, { x, y }, ratio, color) {
  for (const [stroke, thick] of /** @type {[string, number][]} */ ([[FRAME, 6], [color, 3]])) {
    context.strokeStyle = stroke;
    context.lineWidth = thick * ratio;
    context.strokeRect(place.x(x), place.y(y), place.x(x + 1) - place.x(x), place.y(y + 1) - place.y(y));
  }
}
