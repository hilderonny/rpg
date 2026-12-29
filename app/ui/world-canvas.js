// Draws the visible part of a world, for the editor and for the game. Nothing of the editor belongs in here.
import { tileIndexAt, untilNextStep } from '../domain/animation.js';
import { makeCanvas, putPicture } from './pictures.js';

/** @typedef {import('../domain/game.js').Cell} Cell */
/** @typedef {import('../domain/game.js').Layer} Layer */
/** @typedef {import('../domain/game.js').Tileset} Tileset */
/** @typedef {{ canvas: HTMLCanvasElement, indexes: Map<string, number>, palette: readonly string[] }} Sheet  all tiles of a tileset */

const COLUMNS = 32;
const STILL = Object.freeze({ x: 0, y: 0 });

/** The sheet of the last palette per tileset; a changed tileset is a new object. @type {WeakMap<Tileset, Sheet>} */
const sheets = new WeakMap();

/** @param {Tileset} tileset @param {readonly string[]} palette @returns {Sheet} */
export function sheetOf(tileset, palette) {
  let sheet = sheets.get(tileset);
  if (sheet?.palette !== palette) {
    const { tiles, tileWidth: width, tileHeight: height } = tileset;
    const canvas = makeCanvas(COLUMNS * width, Math.ceil(tiles.length / COLUMNS) * height, (context) =>
      tiles.forEach(({ pixels }, index) => {
        const { x, y } = placeOnSheet(tileset, index);
        putPicture(context, { width, height, pixels }, palette, x, y);
      }),
    );
    sheet = { canvas, palette, indexes: new Map(tiles.map((tile, index) => [tile.id, index])) };
    sheets.set(tileset, sheet);
  }
  return sheet;
}

/** Where a tile lies on the sheet of its tileset. @param {Tileset} tileset @param {number} index */
export const placeOnSheet = ({ tileWidth, tileHeight }, index) => ({
  x: (index % COLUMNS) * tileWidth, y: Math.floor(index / COLUMNS) * tileHeight,
});

/**
 * Where columns or rows lie on the canvas: always on whole canvas pixels, so that no seams appear.
 * @param {number} from corner of the view in pixels of the world
 * @param {number} cell size of a cell
 * @param {number} scale canvas pixels per pixel of the world
 */
export const placeCells = (from, cell, scale) => (index) => Math.round((index * cell - from) * scale);

/** @param {number} index @param {number} length */
const wrap = (index, length) => ((index % length) + length) % length;

/** Shifted cells must not reach beyond the edge of the world. */
function clipToWorld(context, { width, height, cellWidth, cellHeight }, view, scale) {
  const [left, top] = [placeCells(view.x, cellWidth, scale), placeCells(view.y, cellHeight, scale)];
  context.beginPath();
  context.rect(left(0), top(0), left(width) - left(0), top(height) - top(0));
  context.clip();
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {import('../domain/game.js').World} options.world
 * @param {Tileset[]} options.tilesets
 * @param {readonly string[]} options.palette
 * @param {{ x: number, y: number }} options.view upper left corner in pixels of the world
 * @param {number} options.scale canvas pixels per pixel of the world
 * @param {number} options.time milliseconds, for animations
 * @param {(layer: Layer) => number} options.opacityOf 0 to 1; 0 leaves the layer out
 * @param {(layer: Layer) => { x: number, y: number }} [options.shiftOf] pixels of the world; a shifted layer repeats without an edge
 * @param {(layer: Layer) => void} [options.drawAfter] draws on top of a layer, for the figures
 * @returns {number} milliseconds until something visible changes by itself, Infinity if nothing does
 */
export function drawWorld(context, { world, tilesets, palette, view, scale, time, opacityOf, shiftOf = () => STILL, drawAfter = () => {} }) {
  const { width, height, cellWidth, cellHeight } = world;
  /** Visible part of the world in its pixels. */
  const [fromX, fromY] = [Math.max(0, view.x), Math.max(0, view.y)];
  const toX = Math.min(width * cellWidth, view.x + context.canvas.width / scale);
  const toY = Math.min(height * cellHeight, view.y + context.canvas.height / scale);
  let wait = Infinity;

  /** Many cells share one object, so each picture is looked up once. @type {Map<Cell, { canvas: HTMLCanvasElement, x: number, y: number }>} */
  const pictures = new Map();
  const pictureOf = (cell) => {
    let picture = pictures.get(cell);
    if (!picture) {
      const tileset = /** @type {Tileset} */ (tilesets.find((entry) => entry.id === cell.tilesetId));
      const { canvas, indexes } = sheetOf(tileset, palette);
      const index = tileIndexAt(cell, /** @type {number} */ (indexes.get(cell.tileId)), tileset.tiles.length, time);
      picture = { canvas, ...placeOnSheet(tileset, index) };
      pictures.set(cell, picture);
      wait = Math.min(wait, untilNextStep(cell, time));
    }
    return picture;
  };

  context.imageSmoothingEnabled = false;
  /** @param {Layer} layer @param {{ x: number, y: number }} shift */
  function drawLayer(layer, shift) {
    const left = placeCells(view.x - shift.x, cellWidth, scale);
    const top = placeCells(view.y - shift.y, cellHeight, scale);
    const [firstX, endX] = [Math.floor((fromX - shift.x) / cellWidth), Math.ceil((toX - shift.x) / cellWidth)];
    const [firstY, endY] = [Math.floor((fromY - shift.y) / cellHeight), Math.ceil((toY - shift.y) / cellHeight)];
    for (let y = firstY; y < endY; y++) {
      const [rowTop, rowEnd] = [top(y), top(y + 1)];
      const row = wrap(y, height) * width;
      for (let x = firstX; x < endX; x++) {
        const cell = layer.cells[row + wrap(x, width)];
        if (!cell) continue;
        const picture = pictureOf(cell);
        const at = left(x);
        context.drawImage(picture.canvas, picture.x, picture.y, cellWidth, cellHeight, at, rowTop, left(x + 1) - at, rowEnd - rowTop);
      }
    }
  }

  for (const layer of world.layers) {
    const opacity = opacityOf(layer);
    if (opacity > 0) {
      const shift = shiftOf(layer);
      context.save();
      context.globalAlpha = opacity;
      if (shift.x || shift.y) clipToWorld(context, world, view, scale);
      drawLayer(layer, shift);
      context.restore();
    }
    drawAfter(layer);
  }
  return wait;
}

/** White cross on a cell of 16 x 16. */
const cross = makeCanvas(16, 16, (context) => {
  context.fillStyle = '#ffffff';
  for (let step = 0; step < 7; step++) {
    context.fillRect(4 + step, 4 + step, 2, 2);
    context.fillRect(10 - step, 4 + step, 2, 2);
  }
});

/**
 * Marks the visible blocked cells red with a cross.
 * @param {CanvasRenderingContext2D} context
 * @param {{ world: import('../domain/game.js').World, view: { x: number, y: number }, scale: number }} options as for drawWorld
 */
export function drawBlocked(context, { world, view, scale }) {
  const { width, height, cellWidth, cellHeight, blocked } = world;
  const left = placeCells(view.x, cellWidth, scale);
  const top = placeCells(view.y, cellHeight, scale);
  const endX = Math.min(width, Math.ceil((view.x + context.canvas.width / scale) / cellWidth));
  const endY = Math.min(height, Math.ceil((view.y + context.canvas.height / scale) / cellHeight));
  context.imageSmoothingEnabled = false;
  context.fillStyle = '#d6432b78';
  for (let y = Math.max(0, Math.floor(view.y / cellHeight)); y < endY; y++) {
    for (let x = Math.max(0, Math.floor(view.x / cellWidth)); x < endX; x++) {
      if (!blocked[y * width + x]) continue;
      const [atX, atY, boxWidth, boxHeight] = [left(x), top(y), left(x + 1) - left(x), top(y + 1) - top(y)];
      const side = Math.min(boxWidth, boxHeight);
      context.fillRect(atX, atY, boxWidth, boxHeight);
      context.drawImage(cross, atX + Math.floor((boxWidth - side) / 2), atY + Math.floor((boxHeight - side) / 2), side, side);
    }
  }
}
