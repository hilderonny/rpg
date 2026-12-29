// Game file: one JSON file with the game and its saves (decision 0014).
import {
  MAX_COUNT, MAX_DRIFT, MAX_DURATION, MAX_TILE_SIZE, MAX_WORLD_SIZE, MIN_DURATION, MIN_TILE_SIZE, USAGES,
} from './game.js';
import { PALETTE_SIZE, isColor } from './palette.js';

/** @typedef {import('./game.js').GameWithSaves} GameWithSaves */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {{ format: 'rpg-game', version: number, game: object, saves: object[] }} GameFile  bytes as base64 */

export const FORMAT = 'rpg-game';
export const VERSION = 3;

/**
 * MIGRATIONS[n] turns a file of version n into version n + 1.
 * @type {Record<number, (file: any) => any>}
 */
export const MIGRATIONS = {
  1: (file) => ({ ...file, game: addWorlds(file.game) }),
  2: (file) => ({ ...file, game: addActors(file.game) }),
};

/** Version 1 to 2, also for stored games: worlds are new, stamps are gone. @returns {any} */
export const addWorlds = ({ stamps, ...game }) => ({ ...game, worlds: [], start: null });

/** Version 2 to 3, also for stored games: characters are new. @returns {any} */
export const addActors = (game) => ({ ...game, actors: [], playerId: null });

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
  const worlds = game.worlds.map((world) => ({
    ...world,
    layers: world.layers.map((layer) => ({ ...layer, ...encodeCells(layer.cells) })),
    blocked: toBase64(world.blocked),
  }));
  // The format comes first, so that a cut-off file is still recognised as ours.
  return JSON.stringify({ format: FORMAT, version: VERSION, game: { ...game, tilesets, worlds }, saves });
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

/** Each different cell once, and per position its number in that list from 1 on; 0 is empty. @param {(Cell|null)[]} cells */
function encodeCells(cells) {
  /** @type {Map<string, number>} */
  const numbers = new Map();
  /** @type {Cell[]} */
  const different = [];
  const bytes = new Uint8Array(cells.length * 2);
  cells.forEach((cell, at) => {
    if (!cell) return;
    const key = cellKey(cell);
    if (!numbers.has(key)) numbers.set(key, different.push(cell));
    const number = /** @type {number} */ (numbers.get(key));
    bytes[at * 2] = number & 255;
    bytes[at * 2 + 1] = number >> 8;
  });
  return { cells: different, positions: toBase64(bytes) };
}

/** @param {Cell} cell */
const cellKey = ({ tilesetId, tileId, count, duration }) => [tilesetId, tileId, count, duration].join();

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
  const worlds = readList(game.worlds, (world) => readWorld(world, tilesets));
  const characterTiles = tileIds(tilesets.filter((set) => set.usage === 'character'));
  const actors = readList(game.actors, (actor) => readActor(actor, characterTiles));
  check(actors.length ? actors.some((actor) => actor.id === game.playerId) : game.playerId === null);
  return {
    id: readId(game.id),
    name: readText(game.name),
    palette: [...game.palette],
    tilesets,
    worlds,
    start: readStart(game.start, worlds),
    actors,
    playerId: game.playerId,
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

/** Tile ids by tileset. @param {import('./game.js').Tileset[]} tilesets @returns {Map<string, Set<string>>} */
const tileIds = (tilesets) => new Map(tilesets.map((set) => [set.id, new Set(set.tiles.map((tile) => tile.id))]));

/** @param {any} cell @param {Map<string, Set<string>>} tiles that may be shown @returns {Cell} */
function readCell({ tilesetId, tileId, count, duration }, tiles) {
  check(tiles.get(tilesetId)?.has(tileId));
  return {
    tilesetId, tileId, count: readInt(count, 1, MAX_COUNT), duration: readInt(duration, MIN_DURATION, MAX_DURATION),
  };
}

/** @returns {import('./game.js').Actor} */
function readActor({ id, name, looks }, tiles) {
  const readLook = (look) => (look === null ? null : readCell(look, tiles));
  return {
    id: readId(id),
    name: readText(name),
    looks: { up: readLook(looks.up), right: readLook(looks.right), down: readLook(looks.down), left: readLook(looks.left) },
  };
}

/** @returns {import('./game.js').World} */
function readWorld(world, tilesets) {
  const width = readInt(world.width, 1, MAX_WORLD_SIZE);
  const height = readInt(world.height, 1, MAX_WORLD_SIZE);
  const cellWidth = readInt(world.cellWidth, MIN_TILE_SIZE, MAX_TILE_SIZE);
  const cellHeight = readInt(world.cellHeight, MIN_TILE_SIZE, MAX_TILE_SIZE);
  const tiles = tileIds(
    tilesets.filter((set) => set.usage === 'world' && set.tileWidth === cellWidth && set.tileHeight === cellHeight),
  );
  const layers = readList(world.layers, (layer) => readLayer(layer, width * height, tiles));
  const carrier = layers.find((layer) => layer.id === world.characterLayerId);
  check(carrier && carrier.driftX === 0 && carrier.driftY === 0);
  const blocked = fromBase64(readText(world.blocked));
  check(blocked.length === width * height && blocked.every((value) => value < 2));
  return {
    id: readId(world.id), name: readText(world.name), width, height, cellWidth, cellHeight, layers,
    characterLayerId: carrier.id, blocked,
  };
}

/** @returns {import('./game.js').Layer} */
function readLayer(layer, size, tiles) {
  const different = readList(layer.cells, (cell) => readCell(cell, tiles), cellKey);
  const bytes = fromBase64(readText(layer.positions));
  check(bytes.length === size * 2);
  const cells = Array.from({ length: size }, (_, at) => {
    const number = bytes[at * 2] + bytes[at * 2 + 1] * 256;
    check(number <= different.length);
    return number ? different[number - 1] : null;
  });
  return {
    id: readId(layer.id),
    name: readText(layer.name),
    opacity: readInt(layer.opacity, 0, 100),
    driftX: readInt(layer.driftX, -MAX_DRIFT, MAX_DRIFT),
    driftY: readInt(layer.driftY, -MAX_DRIFT, MAX_DRIFT),
    cells,
  };
}

/** @returns {import('./game.js').Start|null} */
function readStart(start, worlds) {
  if (start === null) return null;
  const world = worlds.find((entry) => entry.id === start.worldId);
  check(world);
  return { worldId: world.id, x: readInt(start.x, 0, world.width - 1), y: readInt(start.y, 0, world.height - 1) };
}

/** In parts, because a call takes only a limited number of arguments. @param {Uint8Array} bytes */
function toBase64(bytes) {
  let text = '';
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return btoa(text);
}

/** @param {string} text */
const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
