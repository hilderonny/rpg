// Draws the visible part of a world, for the editor and for the game. Nothing of the editor belongs in here.
import { tileIndexAt, untilNextStep } from '../domain/animation.js';
import { makeCanvas, putPicture } from './pictures.js';

/** @typedef {import('../domain/game.js').Cell} Cell */
/** @typedef {import('../domain/game.js').Tileset} Tileset */
/** @typedef {{ canvas: HTMLCanvasElement, indexes: Map<string, number>, palette: readonly string[] }} Sheet  all tiles of a tileset */

const COLUMNS = 32;

/** The sheet of the last palette per tileset; a changed tileset is a new object. @type {WeakMap<Tileset, Sheet>} */
const sheets = new WeakMap();

/** @param {Tileset} tileset @param {readonly string[]} palette */
function sheetOf(tileset, palette) {
  let sheet = sheets.get(tileset);
  if (sheet?.palette !== palette) {
    const { tiles, tileWidth: width, tileHeight: height } = tileset;
    const canvas = makeCanvas(COLUMNS * width, Math.ceil(tiles.length / COLUMNS) * height, (context) =>
      tiles.forEach(({ pixels }, index) =>
        putPicture(context, { width, height, pixels }, palette, (index % COLUMNS) * width, Math.floor(index / COLUMNS) * height),
      ),
    );
    sheet = { canvas, palette, indexes: new Map(tiles.map((tile, index) => [tile.id, index])) };
    sheets.set(tileset, sheet);
  }
  return sheet;
}

/**
 * Where columns or rows lie on the canvas: always on whole canvas pixels, so that no seams appear.
 * @param {number} from corner of the view in pixels of the world
 * @param {number} cell size of a cell
 * @param {number} scale canvas pixels per pixel of the world
 */
export const placeCells = (from, cell, scale) => (index) => Math.round((index * cell - from) * scale);

/**
 * @param {CanvasRenderingContext2D} context
 * @param {object} options
 * @param {import('../domain/game.js').World} options.world
 * @param {Tileset[]} options.tilesets
 * @param {readonly string[]} options.palette
 * @param {{ x: number, y: number }} options.view upper left corner in pixels of the world
 * @param {number} options.scale canvas pixels per pixel of the world
 * @param {number} options.time milliseconds, for animations
 * @param {(layer: import('../domain/game.js').Layer) => number} options.opacityOf 0 to 1; 0 leaves the layer out
 * @returns {number} milliseconds until something visible changes by itself, Infinity if nothing does
 */
export function drawWorld(context, { world, tilesets, palette, view, scale, time, opacityOf }) {
  const { width, height, cellWidth, cellHeight } = world;
  const left = placeCells(view.x, cellWidth, scale);
  const top = placeCells(view.y, cellHeight, scale);
  const firstX = Math.max(0, Math.floor(view.x / cellWidth));
  const firstY = Math.max(0, Math.floor(view.y / cellHeight));
  const endX = Math.min(width, Math.ceil((view.x + context.canvas.width / scale) / cellWidth));
  const endY = Math.min(height, Math.ceil((view.y + context.canvas.height / scale) / cellHeight));
  let wait = Infinity;

  /** Many cells share one object, so each picture is looked up once. @type {Map<Cell, { canvas: HTMLCanvasElement, x: number, y: number }>} */
  const pictures = new Map();
  const pictureOf = (cell) => {
    let picture = pictures.get(cell);
    if (!picture) {
      const tileset = /** @type {Tileset} */ (tilesets.find((entry) => entry.id === cell.tilesetId));
      const { canvas, indexes } = sheetOf(tileset, palette);
      const index = tileIndexAt(cell, /** @type {number} */ (indexes.get(cell.tileId)), tileset.tiles.length, time);
      picture = { canvas, x: (index % COLUMNS) * cellWidth, y: Math.floor(index / COLUMNS) * cellHeight };
      pictures.set(cell, picture);
      wait = Math.min(wait, untilNextStep(cell, time));
    }
    return picture;
  };

  context.imageSmoothingEnabled = false;
  for (const layer of world.layers) {
    const opacity = opacityOf(layer);
    if (opacity === 0) continue;
    context.globalAlpha = opacity;
    for (let y = firstY; y < endY; y++) {
      const [rowTop, rowEnd] = [top(y), top(y + 1)];
      for (let x = firstX; x < endX; x++) {
        const cell = layer.cells[y * width + x];
        if (!cell) continue;
        const picture = pictureOf(cell);
        const at = left(x);
        context.drawImage(picture.canvas, picture.x, picture.y, cellWidth, cellHeight, at, rowTop, left(x + 1) - at, rowEnd - rowTop);
      }
    }
  }
  context.globalAlpha = 1;
  return wait;
}
