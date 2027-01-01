// Tilesets, tiles and palette of a game. Every function returns a new game.
import { emptyLooks } from './actor.js';
import { emptyDesign } from './design.js';
import { cleanName } from './game.js';
import { emptyItems } from './item.js';
import { changeEntry, moveEntry } from './list.js';
import { createImage } from './paint.js';
import { emptyPictures } from './thing.js';
import { emptyCells } from './world.js';

/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./game.js').Tile} Tile */
/** @typedef {import('./game.js').Tileset} Tileset */
/** @typedef {import('./paint.js').Image} Image */

/** Suggested tile size per usage: [width, height]. */
export const SUGGESTED_SIZE = Object.freeze({ world: [16, 16], character: [16, 32] });

/** @param {Game} game @param {string} id @returns {Tileset} */
const tilesetOf = (game, id) => /** @type {Tileset} */ (game.tilesets.find((tileset) => tileset.id === id));

/** @param {Game} game @param {string} id @param {(tiles: Tile[]) => Tile[]} change @returns {Game} */
const changeTiles = (game, id, change) => ({
  ...game,
  tilesets: changeEntry(game.tilesets, id, (tileset) => ({ ...tileset, tiles: change(tileset.tiles) })),
});

/** @param {Tile} tile @param {Tileset} tileset @returns {Image} */
export const tileImage = (tile, { tileWidth, tileHeight }) => ({ width: tileWidth, height: tileHeight, pixels: tile.pixels });

// Tilesets

/**
 * A tileset with one empty tile.
 * @param {Pick<Tileset, 'name'|'usage'|'tileWidth'|'tileHeight'>} fields
 * @param {NewId} newId
 * @returns {Tileset}
 */
export function createTileset({ name, usage, tileWidth, tileHeight }, newId) {
  const { pixels } = createImage(tileWidth, tileHeight);
  return { id: newId(), name: cleanName(name), usage, tileWidth, tileHeight, tiles: [{ id: newId(), pixels }] };
}

/** @param {Game} game @param {Tileset} tileset @returns {Game} */
export const addTileset = (game, tileset) => ({ ...game, tilesets: [...game.tilesets, tileset] });

/** @param {Game} game @param {string} id @param {string} name @returns {Game} */
export const renameTileset = (game, id, name) => ({
  ...game,
  tilesets: changeEntry(game.tilesets, id, (tileset) => ({ ...tileset, name: cleanName(name) })),
});

/** Cells, looks, pictures of objects and items, and fields of the frame and buttons that show the tile, or any of the tileset, become empty. @param {Game} game @param {string} tilesetId @param {string} [tileId] @returns {Game} */
function emptyEverywhere(game, tilesetId, tileId) {
  const next = emptyDesign(emptyItems(emptyPictures(game, tilesetId, tileId), tilesetId, tileId), tilesetId, tileId);
  return { ...next, worlds: emptyCells(next.worlds, tilesetId, tileId), actors: emptyLooks(next.actors, tilesetId, tileId) };
}

/** Everything with its tiles becomes empty. @param {Game} game @param {string} id @returns {Game} */
export const removeTileset = (game, id) => ({
  ...emptyEverywhere(game, id),
  tilesets: game.tilesets.filter((tileset) => tileset.id !== id),
});

// Tiles

/** Appends an empty tile. @param {Game} game @param {string} tilesetId @param {string} tileId @returns {Game} */
export function addTile(game, tilesetId, tileId) {
  const { tileWidth, tileHeight } = tilesetOf(game, tilesetId);
  return changeTiles(game, tilesetId, (tiles) => [...tiles, { id: tileId, pixels: createImage(tileWidth, tileHeight).pixels }]);
}

/** Puts a copy right behind the original. @param {Game} game @param {string} tilesetId @param {string} tileId @param {string} copyId @returns {Game} */
export const duplicateTile = (game, tilesetId, tileId, copyId) =>
  changeTiles(game, tilesetId, (tiles) =>
    tiles.flatMap((tile) => (tile.id === tileId ? [tile, { id: copyId, pixels: tile.pixels }] : [tile])),
  );

/** Everything with the tile becomes empty. The last tile stays. @param {Game} game @param {string} tilesetId @param {string} tileId @returns {Game} */
export const removeTile = (game, tilesetId, tileId) =>
  tilesetOf(game, tilesetId)?.tiles.length === 1
    ? game
    : emptyEverywhere(changeTiles(game, tilesetId, (tiles) => tiles.filter((tile) => tile.id !== tileId)), tilesetId, tileId);

/** @param {Game} game @param {string} tilesetId @param {string} tileId @param {number} gap see moveEntry @returns {Game} */
export const moveTile = (game, tilesetId, tileId, gap) =>
  changeTiles(game, tilesetId, (tiles) => moveEntry(tiles, tileId, gap));

/** @param {Game} game @param {string} tilesetId @param {string} tileId @param {Uint8Array} pixels @returns {Game} */
export const paintTile = (game, tilesetId, tileId, pixels) =>
  changeTiles(game, tilesetId, (tiles) => changeEntry(tiles, tileId, (tile) => ({ ...tile, pixels })));

// Palette

/** @param {Game} game @param {number} slot @param {string} color '#rrggbbaa' @returns {Game} */
export const setColor = (game, slot, color) => ({ ...game, palette: game.palette.with(slot, color) });

/** Number of tiles in the whole game that use a slot. @param {Game} game @param {number} slot */
export const countTilesWithSlot = (game, slot) =>
  game.tilesets.flatMap((tileset) => tileset.tiles).filter((tile) => tile.pixels.includes(slot)).length;
