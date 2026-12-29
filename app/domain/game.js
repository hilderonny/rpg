// The game and its parts. Ids and time are always passed in, never read here.
// Types and rules: docs/architecture/data-model.md
import { DEFAULT_PALETTE } from './palette.js';

/** @typedef {{ id: string, pixels: Uint8Array }} Tile  width*height bytes, each a palette slot 0..63 */
/** @typedef {'world'|'character'} TilesetUsage */
/** @typedef {{ id: string, name: string, usage: TilesetUsage, tileWidth: number, tileHeight: number, tiles: Tile[] }} Tileset */
/** @typedef {{ tilesetId: string, tileId: string, count: number, duration: number }} Cell  count 1..16, duration 50..5000 ms */
/** @typedef {{ id: string, name: string, opacity: number, driftX: number, driftY: number, cells: (Cell|null)[] }} Layer  opacity 0..100, drift -200..200 pixels per second, cells row by row */
/** @typedef {{ id: string, name: string, width: number, height: number, cellWidth: number, cellHeight: number, layers: Layer[], characterLayerId: string, blocked: Uint8Array }} World  layers bottom first; blocked: 1 = blocked, 0 = walkable */
/** @typedef {{ worldId: string, x: number, y: number }} Start */
/** @typedef {'up'|'right'|'down'|'left'} Direction */
/** @typedef {{ id: string, name: string, looks: Record<Direction, Cell|null> }} Actor  a template (decision 0020); looks show tiles of character tilesets */
/** @typedef {{ id: string, name: string, palette: string[], tilesets: Tileset[], worlds: World[], start: Start|null, actors: Actor[], playerId: string|null }} Game  palette: 64 x '#rrggbbaa'; playerId: null exactly without actors */
/** @typedef {{ id: string, gameId: string }} Save  filled from M4 on */
/** @typedef {{ game: Game, saves: Save[] }} GameWithSaves  what a file contains */
/** @typedef {() => string} NewId */

export const USAGES = Object.freeze(['world', 'character']);
export const MIN_TILE_SIZE = 8;
export const MAX_TILE_SIZE = 64;
/** Cells per side of a world. */
export const MAX_WORLD_SIZE = 200;
/** Tiles of an animation. */
export const MAX_COUNT = 16;
export const MIN_DURATION = 50;
export const MAX_DURATION = 5000;
/** Milliseconds per tile of an animation (decision 0031). */
export const DEFAULT_DURATION = 250;
/** The same for the looks of characters: two tiles per step. */
export const DEFAULT_LOOK_DURATION = 125;
export const MAX_DRIFT = 200;
export const MAX_NAME_LENGTH = 60;

/**
 * @param {string} name
 * @param {NewId} newId
 * @returns {Game}
 */
export function createGame(name, newId) {
  return {
    id: newId(), name: cleanName(name), palette: [...DEFAULT_PALETTE], tilesets: [], worlds: [], start: null, actors: [],
    playerId: null,
  };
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
export function copyName(name) {
  const suffix = ' (Kopie)';
  return cleanName(name).slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
}

/** @param {string} name */
export const cleanName = (name) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH).trimEnd();
