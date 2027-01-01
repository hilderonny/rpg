// The design of a game: frame, colours and font of the dialogues (decisions 0073, 0074), buttons on the screen (0091). Every function returns a new game.
import { toRgba } from './palette.js';

/** @typedef {import('./game.js').Design} Design */
/** @typedef {import('./game.js').ButtonName} ButtonName */
/** @typedef {import('./game.js').FrameTile} FrameTile */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Tileset} Tileset */

/** Three rows of three: corners, edges, middle. */
export const FRAME_FIELDS = 9;
/** Width and height of the tiles of a frame and of the buttons. */
export const FRAME_TILE = 16;
export const FONTS = Object.freeze(/** @type {const} */ (['round', 'pixel']));

/** In the order in which they get their tiles. @type {readonly ButtonName[]} */
export const BUTTONS = Object.freeze(['up', 'left', 'right', 'down', 'a', 'bag']);

/** @returns {Design['buttons']} */
export const createButtons = () => ({ up: null, left: null, right: null, down: null, a: null, bag: null });

/** @returns {Design} the standard look */
export const createDesign = () => ({ frame: Array(FRAME_FIELDS).fill(null), textSlot: null, markSlot: null, font: 'round', buttons: createButtons() });

/** Whether its tiles can be part of a frame or buttons. @param {Pick<Tileset, 'usage'|'tileWidth'|'tileHeight'>} tileset */
export const fitsFrame = ({ usage, tileWidth, tileHeight }) => usage === 'world' && tileWidth === FRAME_TILE && tileHeight === FRAME_TILE;

/** @param {Game} game @param {Partial<Design>} fields @returns {Game} */
export const editDesign = (game, fields) => ({ ...game, design: { ...game.design, ...fields } });

/** @param {Game} game @param {number} field 0 to 8 @param {FrameTile|null} tile */
export const setFrameTile = (game, field, tile) => editDesign(game, { frame: game.design.frame.with(field, tile) });

/** @param {Game} game @param {ButtonName} name @param {FrameTile|null} tile null: the standard look */
export const setButtonTile = (game, name, tile) => editDesign(game, { buttons: { ...game.design.buttons, [name]: tile } });

/** Back to the standard frame; colours and font stay. @param {Game} game */
export const clearFrame = (game) => editDesign(game, { frame: createDesign().frame });

/** Whether the game has a frame of its own. @param {Design} design */
export const hasFrame = ({ frame }) => frame.some((tile) => tile !== null);

/** @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
const shows = (tilesetId, tileId) => (/** @type {FrameTile|null} */ tile) =>
  tile !== null && tile.tilesetId === tilesetId && (tileId === undefined || tile.tileId === tileId);

/** Number of fields of the frame with the tile, or with any of the tileset. @param {Game} game @param {string} tilesetId @param {string} [tileId] */
export const framesWithTile = ({ design }, tilesetId, tileId) => design.frame.filter(shows(tilesetId, tileId)).length;

/** The same for the buttons. @param {Game} game @param {string} tilesetId @param {string} [tileId] */
export const buttonsWithTile = ({ design }, tilesetId, tileId) => Object.values(design.buttons).filter(shows(tilesetId, tileId)).length;

/** Those fields and buttons become empty. @param {Game} game @param {string} tilesetId @param {string} [tileId] @returns {Game} the same one if there are none */
export function emptyDesign(game, tilesetId, tileId) {
  if (!framesWithTile(game, tilesetId, tileId) && !buttonsWithTile(game, tilesetId, tileId)) return game;
  const matches = shows(tilesetId, tileId);
  const kept = (/** @type {FrameTile|null} */ tile) => (matches(tile) ? null : tile);
  const buttons = createButtons();
  for (const name of BUTTONS) buttons[name] = kept(game.design.buttons[name]);
  return editDesign(game, { frame: game.design.frame.map(kept), buttons });
}

/** @param {Game} game @param {number} slot */
export const usesSlot = ({ design }, slot) => design.textSlot === slot || design.markSlot === slot;

/** Black or white, whichever has more contrast (WCAG 2). @param {string} color '#rrggbbaa', its opacity does not count */
export function readableOn(color) {
  const [red, green, blue] = toRgba(color).map((part) => (part <= 10 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4));
  const light = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  return (light + 0.05) ** 2 >= 1.05 * 0.05 ? '#000000' : '#ffffff';
}
