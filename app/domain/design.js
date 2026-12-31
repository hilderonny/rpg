// The design of the dialogues of a game: frame, colours, font (decisions 0073, 0074). Every function returns a new game.
import { toRgba } from './palette.js';

/** @typedef {import('./game.js').Design} Design */
/** @typedef {import('./game.js').FrameTile} FrameTile */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Tileset} Tileset */

/** Three rows of three: corners, edges, middle. */
export const FRAME_FIELDS = 9;
/** Width and height of the tiles of a frame. */
export const FRAME_TILE = 16;
export const FONTS = Object.freeze(/** @type {const} */ (['round', 'pixel']));

/** @returns {Design} the standard look */
export const createDesign = () => ({ frame: Array(FRAME_FIELDS).fill(null), textSlot: null, markSlot: null, font: 'round' });

/** Whether its tiles can be part of a frame. @param {Pick<Tileset, 'usage'|'tileWidth'|'tileHeight'>} tileset */
export const fitsFrame = ({ usage, tileWidth, tileHeight }) => usage === 'world' && tileWidth === FRAME_TILE && tileHeight === FRAME_TILE;

/** @param {Game} game @param {Partial<Design>} fields @returns {Game} */
export const editDesign = (game, fields) => ({ ...game, design: { ...game.design, ...fields } });

/** @param {Game} game @param {number} field 0 to 8 @param {FrameTile|null} tile */
export const setFrameTile = (game, field, tile) => editDesign(game, { frame: game.design.frame.with(field, tile) });

/** Back to the standard frame; colours and font stay. @param {Game} game */
export const clearFrame = (game) => editDesign(game, { frame: createDesign().frame });

/** Whether the game has a frame of its own. @param {Design} design */
export const hasFrame = ({ frame }) => frame.some((tile) => tile !== null);

/** @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
const shows = (tilesetId, tileId) => (/** @type {FrameTile|null} */ tile) =>
  tile !== null && tile.tilesetId === tilesetId && (tileId === undefined || tile.tileId === tileId);

/** Number of fields of the frame with the tile, or with any of the tileset. @param {Game} game @param {string} tilesetId @param {string} [tileId] */
export const framesWithTile = ({ design }, tilesetId, tileId) => design.frame.filter(shows(tilesetId, tileId)).length;

/** Those fields become empty. @param {Game} game @param {string} tilesetId @param {string} [tileId] @returns {Game} the same one if there are none */
export function emptyFrame(game, tilesetId, tileId) {
  if (!framesWithTile(game, tilesetId, tileId)) return game;
  const matches = shows(tilesetId, tileId);
  return editDesign(game, { frame: game.design.frame.map((tile) => (matches(tile) ? null : tile)) });
}

/** @param {Game} game @param {number} slot */
export const usesSlot = ({ design }, slot) => design.textSlot === slot || design.markSlot === slot;

/** Black or white, whichever has more contrast (WCAG 2). @param {string} color '#rrggbbaa', its opacity does not count */
export function readableOn(color) {
  const [red, green, blue] = toRgba(color).map((part) => (part <= 10 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  const light = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return (light + 0.05) ** 2 >= 1.05 * 0.05 ? '#000000' : '#ffffff';
}
