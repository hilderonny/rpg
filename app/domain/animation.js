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

/** Ids of the tiles that a cell shows in turn. @param {Cell} cell @param {import('./game.js').Tile[]} tiles of its tileset */
export function tilesInTurn({ tileId, count }, tiles) {
  const start = tiles.findIndex((tile) => tile.id === tileId);
  return start < 0 ? [] : tiles.slice(start, start + count).map((tile) => tile.id);
}
