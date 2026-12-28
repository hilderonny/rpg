// Game file: one JSON file with the game and its saves (decision 0014).
import { MAX_MOTIF_SIZE, MAX_TILE_SIZE, MIN_TILE_SIZE, USAGES } from './game.js';
import { PALETTE_SIZE, isColor } from './palette.js';

/** @typedef {import('./game.js').GameWithSaves} GameWithSaves */
/** @typedef {{ format: 'rpg-game', version: number, game: object, saves: object[] }} GameFile  pixels as base64 */

export const FORMAT = 'rpg-game';
export const VERSION = 1;

/**
 * MIGRATIONS[n] turns a file of version n into version n + 1.
 * @type {Record<number, (file: any) => any>}
 */
export const MIGRATIONS = {};

export const MESSAGES = Object.freeze({
  notAGame: 'Das ist keine Spieldatei.',
  damaged: 'Die Spieldatei ist beschädigt und lässt sich nicht öffnen.',
  newer: 'Die Spieldatei stammt aus einer neueren Version der App. Lade die App neu und versuche es noch einmal.',
});

/** An error whose message is meant for the user. */
export class GameFileError extends Error {}

/**
 * @param {GameWithSaves} content
 * @returns {string} text of the file
 */
export function encodeGame({ game, saves }) {
  const tilesets = game.tilesets.map((tileset) => ({
    ...tileset,
    tiles: tileset.tiles.map((tile) => ({ ...tile, pixels: toBase64(tile.pixels) })),
  }));
  // The format comes first, so that a cut-off file is still recognised as ours.
  return JSON.stringify({ format: FORMAT, version: VERSION, game: { ...game, tilesets }, saves });
}

/**
 * @param {string} text
 * @returns {GameWithSaves}
 * @throws {GameFileError}
 */
export function decodeGame(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new GameFileError(text.includes(`"${FORMAT}"`) ? MESSAGES.damaged : MESSAGES.notAGame);
  }
  if (file?.format !== FORMAT) throw new GameFileError(MESSAGES.notAGame);
  if (!Number.isInteger(file.version) || file.version < 1) throw new GameFileError(MESSAGES.damaged);
  if (file.version > VERSION) throw new GameFileError(MESSAGES.newer);
  try {
    for (let version = file.version; version < VERSION; version++) file = MIGRATIONS[version](file);
    return readContent(file);
  } catch {
    throw new GameFileError(MESSAGES.damaged);
  }
}

/** @param {{ name: string }} game */
export function fileName(game) {
  const safe = game.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/^\.+/, '').trim();
  return `${safe || 'Spiel'}.rpg.json`;
}

// Reading: every function returns a clean copy with known fields only, or throws.

/** @param {unknown} condition */
function check(condition) {
  if (!condition) throw new Error('invalid');
}

/** @returns {string} */
function readText(value) {
  check(typeof value === 'string' && value.trim() !== '');
  return value;
}

/** Ids are part of addresses. @returns {string} */
function readId(value) {
  check(typeof value === 'string' && /^[\w-]{1,100}$/.test(value));
  return value;
}

/** @returns {number} */
function readInt(value, min, max) {
  check(Number.isInteger(value) && value >= min && value <= max);
  return value;
}

/**
 * @template T
 * @param {unknown} value
 * @param {(entry: any) => T} readEntry
 * @param {(entry: T) => string} [keyOf] must be unique in the list
 * @returns {T[]}
 */
function readList(value, readEntry, keyOf = (entry) => /** @type {any} */ (entry).id) {
  check(Array.isArray(value));
  const list = /** @type {any[]} */ (value).map(readEntry);
  check(new Set(list.map(keyOf)).size === list.length);
  return list;
}

/** @returns {GameWithSaves} */
function readContent(file) {
  const game = readGame(file.game);
  const saves = readList(file.saves, (save) => {
    check(save.gameId === game.id);
    return { id: readId(save.id), gameId: game.id };
  });
  return { game, saves };
}

/** @returns {import('./game.js').Game} */
function readGame(game) {
  check(Array.isArray(game.palette) && game.palette.length === PALETTE_SIZE && game.palette.every(isColor));
  const tilesets = readList(game.tilesets, readTileset);
  return {
    id: readId(game.id),
    name: readText(game.name),
    palette: [...game.palette],
    tilesets,
    stamps: readList(game.stamps, (stamp) => readStamp(stamp, tilesets)),
  };
}

/** @returns {import('./game.js').Tileset} */
function readTileset(tileset) {
  check(USAGES.includes(tileset.usage));
  const tileWidth = readInt(tileset.tileWidth, MIN_TILE_SIZE, MAX_TILE_SIZE);
  const tileHeight = readInt(tileset.tileHeight, MIN_TILE_SIZE, MAX_TILE_SIZE);
  return {
    id: readId(tileset.id),
    name: readText(tileset.name),
    usage: tileset.usage,
    tileWidth,
    tileHeight,
    tiles: readList(tileset.tiles, (tile) => {
      const pixels = fromBase64(readText(tile.pixels));
      check(pixels.length === tileWidth * tileHeight && pixels.every((slot) => slot < PALETTE_SIZE));
      return { id: readId(tile.id), pixels };
    }),
  };
}

/** @returns {import('./game.js').Stamp} */
function readStamp(stamp, tilesets) {
  const tileset = tilesets.find((entry) => entry.id === stamp.tilesetId);
  check(tileset);
  const tileIds = new Set(tileset.tiles.map((tile) => tile.id));
  const width = readInt(stamp.width, 1, MAX_MOTIF_SIZE);
  const height = readInt(stamp.height, 1, MAX_MOTIF_SIZE);
  const readCell = (cell) => {
    check(tileIds.has(cell.tileId));
    return { x: readInt(cell.x, 0, width - 1), y: readInt(cell.y, 0, height - 1), tileId: cell.tileId };
  };
  return {
    id: readId(stamp.id),
    name: readText(stamp.name),
    tilesetId: tileset.id,
    width,
    height,
    cells: readList(stamp.cells, readCell, (cell) => `${cell.x},${cell.y}`),
  };
}

/** @param {Uint8Array} bytes */
const toBase64 = (bytes) => btoa(String.fromCharCode(...bytes));

/** @param {string} text */
const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
