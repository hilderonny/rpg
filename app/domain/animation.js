// Animation of cells (decision 0031): a cell shows its tile and the tiles that follow it in the tileset, in turn.
/** @typedef {import('./game.js').Cell} Cell */

/** Tiles that really take part: a tileset can end earlier. @param {number} count @param {number} start index of the first tile @param {number} length tiles in the tileset */
const stepsOf = (count, start, length) => Math.min(count, length - start);

/**
 * Index of the tile that a cell shows. All cells follow the same clock, so equal ones change together.
 * @param {Cell} cell
 * @param {number} start index of the cell's tile in its tileset
 * @param {number} length tiles in the tileset
 * @param {number} time milliseconds
 */
export const tileIndexAt = ({ count, duration }, start, length, time) =>
  start + (Math.floor(time / duration) % stepsOf(count, start, length));

/** Milliseconds until the cell changes; Infinity without animation. @param {Cell} cell @param {number} time */
export const untilNextStep = ({ count, duration }, time) => (count > 1 ? duration - (time % duration) : Infinity);

/** @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset @returns {(cell: Cell) => boolean} */
export const showsTile = (tilesetId, tileId) => (cell) =>
  cell.tilesetId === tilesetId && (tileId === undefined || cell.tileId === tileId);

/** Ids of the tiles that a cell shows in turn. @param {Cell} cell @param {import('./game.js').Tile[]} tiles of its tileset */
export function tilesInTurn({ tileId, count }, tiles) {
  const start = tiles.findIndex((tile) => tile.id === tileId);
  return start < 0 ? [] : tiles.slice(start, start + count).map((tile) => tile.id);
}

/**
 * Tells of a cell whether its animation shows other tiles after a change of the tileset.
 * @param {import('./game.js').Game} before
 * @param {import('./game.js').Game} after
 * @param {string} tilesetId
 * @returns {(cell: Cell) => boolean}
 */
export function altersAnimation(before, after, tilesetId) {
  const [old, now] = [before, after].map((game) => game.tilesets.find((tileset) => tileset.id === tilesetId)?.tiles ?? []);
  /** Many cells share one object. @type {Map<Cell, boolean>} */
  const known = new Map();
  return (cell) => {
    if (cell.tilesetId !== tilesetId || cell.count === 1) return false;
    if (!known.has(cell)) {
      const shown = tilesInTurn(cell, now);
      known.set(cell, shown.length > 0 && shown.join() !== tilesInTurn(cell, old).join());
    }
    return /** @type {boolean} */ (known.get(cell));
  };
}

/**
 * How far a drifting layer has moved, in pixels of the world; it repeats after the size of the world.
 * @param {Pick<import('./game.js').Layer, 'driftX'|'driftY'>} layer
 * @param {Pick<import('./game.js').World, 'width'|'height'|'cellWidth'|'cellHeight'>} world
 * @param {number} time milliseconds
 */
export const driftAt = ({ driftX, driftY }, { width, height, cellWidth, cellHeight }, time) => ({
  x: ((driftX * time) / 1000) % (width * cellWidth),
  y: ((driftY * time) / 1000) % (height * cellHeight),
});
