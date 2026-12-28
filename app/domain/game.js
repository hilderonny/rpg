// The game and its parts. Ids and time are always passed in, never read here.
// Types and rules: docs/architecture/data-model.md
import { DEFAULT_PALETTE } from './palette.js';

/** @typedef {{ id: string, pixels: Uint8Array }} Tile  width*height bytes, each a palette slot 0..63 */
/** @typedef {'world'|'character'} TilesetUsage */
/** @typedef {{ id: string, name: string, usage: TilesetUsage, tileWidth: number, tileHeight: number, tiles: Tile[] }} Tileset */
/** @typedef {{ x: number, y: number, tileId: string }} StampCell */
/** @typedef {{ id: string, name: string, tilesetId: string, width: number, height: number, cells: StampCell[] }} Stamp */
/** @typedef {{ id: string, name: string, palette: string[], tilesets: Tileset[], stamps: Stamp[] }} Game  palette: 64 x '#rrggbbaa' */
/** @typedef {{ id: string, gameId: string }} Save  filled from M4 on */
/** @typedef {{ game: Game, saves: Save[] }} GameWithSaves  what a file contains */
/** @typedef {() => string} NewId */

export const USAGES = Object.freeze(['world', 'character']);
export const MIN_TILE_SIZE = 8;
export const MAX_TILE_SIZE = 64;
/** Tiles per side of a large motif and its stamp. */
export const MAX_MOTIF_SIZE = 8;
export const MAX_NAME_LENGTH = 60;

/**
 * @param {string} name
 * @param {NewId} newId
 * @returns {Game}
 */
export function createGame(name, newId) {
  return { id: newId(), name: cleanName(name), palette: [...DEFAULT_PALETTE], tilesets: [], stamps: [] };
}

/**
 * @param {Game} game
 * @param {string} name
 * @returns {Game}
 */
export const renameGame = (game, name) => ({ ...game, name: cleanName(name) });

/**
 * A copy with new ids for the game and its saves; ids inside the game stay.
 * @param {GameWithSaves} content
 * @param {NewId} newId
 * @returns {GameWithSaves}
 */
export function copyGame({ game, saves }, newId) {
  const id = newId();
  return {
    game: { ...structuredClone(game), id, name: copyName(game.name) },
    saves: saves.map((save) => ({ ...structuredClone(save), id: newId(), gameId: id })),
  };
}

/** @param {string} name */
function copyName(name) {
  const suffix = ' (Kopie)';
  return cleanName(name).slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
}

/** @param {string} name */
export const cleanName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trimEnd();
