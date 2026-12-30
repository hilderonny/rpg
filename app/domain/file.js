// Game file: one JSON file with the game and its saves (decision 0014).
import {
  MAX_COUNT, MAX_DISTANCE, MAX_DRIFT, MAX_DURATION, MAX_TILE_SIZE, MAX_WORLD_SIZE, MIN_DURATION, MIN_TILE_SIZE, USAGES,
} from './game.js';
import {
  MAX_BLOCKS, MAX_DEPTH, MAX_MOVE, MAX_MOVE_TIME, MAX_NUMBER, MAX_TEXT, MIN_MOVE_TIME, allBlocks, countBlocks, templateOf,
  typeOfProperty, cellOfGoal,
} from './logic.js';
import { contains } from './paint.js';
import { PALETTE_SIZE, isColor } from './palette.js';
import { thingOfTarget } from './thing.js';

/** @typedef {import('./game.js').GameWithSaves} GameWithSaves */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {{ format: 'rpg-game', version: number, game: object, saves: object[] }} GameFile  bytes as base64 */

export const FORMAT = 'rpg-game';
export const VERSION = 7;

/**
 * MIGRATIONS[n] turns a file of version n into version n + 1.
 * @type {Record<number, (file: any) => any>}
 */
export const MIGRATIONS = {
  1: (file) => ({ ...file, game: addWorlds(file.game) }),
  2: (file) => ({ ...file, game: addActors(file.game) }),
  3: (file) => ({ ...file, game: addThings(file.game) }),
  4: (file) => file, // since 5 a block can mean all objects of a template; older apps must not read that
  5: (file) => ({ ...file, game: addOrigins(file.game), saves: [] }), // saves had no content
  6: (file) => ({ ...file, saves: file.saves.map(addFollows) }),
};

/** Version 1 to 2, also for stored games: worlds are new, stamps are gone. @returns {any} */
export const addWorlds = ({ stamps, ...game }) => ({ ...game, worlds: [], start: null });

/** Version 2 to 3, also for stored games: characters are new. @returns {any} */
export const addActors = (game) => ({ ...game, actors: [], playerId: null });

/** Version 3 to 4, also for stored games: objects are new. @returns {any} */
export const addThings = (game) => ({ ...game, things: [], worlds: game.worlds.map((world) => ({ ...world, placed: [] })) });

/** Version 5 to 6, also for stored games: places in saves count from the origin. @returns {any} */
export const addOrigins = (game) => ({ ...game, worlds: game.worlds.map((world) => ({ ...world, origin: { x: 0, y: 0 } })) });

/** Version 6 to 7, also for stored saves: a rule can go on in another world. @returns {any} */
export const addFollows = (save) => ({ ...save, runs: save.runs.map((run) => ({ ...run, follows: false })) });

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
 * @param {(entry: T, index: number) => string} [keyOf] must be unique in the list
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
    return readSave(save);
  });
  return { game, saves };
}

/** @returns {import('./game.js').Game} */
function readGame(game) {
  check(Array.isArray(game.palette) && game.palette.length === PALETTE_SIZE && game.palette.every(isColor));
  const tilesets = readList(game.tilesets, readTileset);
  const things = readThings(game.things, tilesets, game.worlds);
  const worlds = readList(game.worlds, (world) => readWorld(world, tilesets, things, game.worlds));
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
    things,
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

/** @param {any} cell @param {Map<string, Set<string>>|null} tiles that may be shown; null: any, also missing ones @returns {Cell} */
function readCell({ tilesetId, tileId, count, duration }, tiles) {
  check(tiles === null || tiles.get(tilesetId)?.has(tileId));
  return {
    tilesetId: readId(tilesetId), tileId: readId(tileId), count: readInt(count, 1, MAX_COUNT), duration: readInt(duration, MIN_DURATION, MAX_DURATION),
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

/** Pictures of objects may be tiles of any world tileset, whatever their size. */
const pictureTiles = (tilesets) => tileIds(tilesets.filter((set) => set.usage === 'world'));

/** @returns {import('./game.js').Thing[]} */
function readThings(list, tilesets, worlds) {
  const tiles = pictureTiles(tilesets);
  const things = readList(list, ({ id, name, picture, isWalkable, properties }) => {
    check(typeof isWalkable === 'boolean');
    return {
      id: readId(id),
      name: readText(name),
      picture: picture === null ? null : readCell(picture, tiles),
      isWalkable,
      properties: readList(properties, (property) => {
        check(!RESERVED.includes(property.id));
        return { id: readId(property.id), name: readText(property.name), initial: readValue(property.initial, typeof property.initial) };
      }),
      rules: [],
    };
  });
  // Rules can mean any template
  return things.map((thing, index) => ({ ...thing, rules: readRules(list[index].rules, { things, thing, world: null, worlds, tiles }) }));
}

const DIRECTIONS = ['up', 'right', 'down', 'left'];

/** Ids with a meaning of their own in blocks. */
const RESERVED = ['self', 'player', 'picture', 'walkable'];

/** Of a property that is no picture. @param {any} value @param {string} type @returns {boolean|number} */
function readValue(value, type) {
  check((type === 'boolean' || type === 'number') && typeof value === type);
  return type === 'number' ? readInt(value, -MAX_NUMBER, MAX_NUMBER) : value;
}

/** @returns {import('./game.js').Placed[]} */
function readPlaced(list, { width, height }, things, tiles, worlds) {
  const placed = readList(list, ({ id, thingId, name, x, y, values }) => {
    const thing = things.find((entry) => entry.id === thingId);
    check(thing && !RESERVED.includes(id) && templateOf(id) === null);
    return {
      id: readId(id),
      thingId: thing.id,
      name: readText(name),
      x: readInt(x, 0, width - 1),
      y: readInt(y, 0, height - 1),
      values: Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, readValue(value, typeof thing.properties.find((entry) => entry.id === key)?.initial)]),
      ),
      rules: null,
    };
  });
  check(new Set(placed.map(({ x, y }) => y * width + x)).size === placed.length);
  return placed.map((entry, index) => {
    const { rules } = list[index];
    const thing = things.find(({ id }) => id === entry.thingId);
    return rules === null ? entry : { ...entry, rules: readRules(rules, { things, thing, world: { placed }, worlds, tiles }) };
  });
}

/** @typedef {{ things: any[], thing: any, world: { placed: any[] }|null, worlds: any[], tiles: Map<string, Set<string>> }} RuleContext  thing: the object of the rules; worlds: as in the file, checked elsewhere */
/** A block of a save may mean something that no longer exists. @typedef {RuleContext|null} BlockContext  null: in a save */

/** @param {any} list @param {RuleContext} context @returns {import('./game.js').Rule[]} */
function readRules(list, context) {
  const rules = readList(list, ({ id, trigger, blocks }) => ({
    id: readId(id), trigger: readTrigger(trigger, context), blocks: readBlocks(blocks, context, 1),
  }));
  check(countBlocks(rules) <= MAX_BLOCKS);
  const ids = [...allBlocks(rules)].map(({ block }) => block.id);
  check(new Set(ids).size === ids.length);
  return rules;
}

/** @returns {import('./game.js').Trigger} */
function readTrigger({ kind, propertyId }, { thing }) {
  if (kind !== 'change') {
    check(['talk', 'enter', 'leave'].includes(kind));
    return { kind };
  }
  check(propertyId === null || thing.properties.some(({ id }) => id === propertyId));
  return { kind, propertyId };
}

/** @param {any} list @param {BlockContext} context @param {number} depth @returns {any[]} */
function readBlocks(list, context, depth) {
  check(depth <= MAX_DEPTH || list.length === 0);
  return readList(list, (block) => {
    check(Object.hasOwn(BLOCKS, block.kind));
    return { id: readId(block.id), kind: block.kind, ...BLOCKS[block.kind](block, context, depth) };
  }, context ? undefined : (_, index) => String(index)); // the text of a save may have the id of another block
}

/** Fields of each kind of block. @type {Record<string, (block: any, context: BlockContext, depth: number) => object>} */
const BLOCKS = {
  if: (block, context, depth) => ({
    ...readChoice(block, context, 'compare', ['is', 'atLeast', 'atMost']),
    then: readBlocks(block.then, context, depth + 1),
    else: readBlocks(block.else, context, depth + 1),
  }),
  set: (block, context) => readChoice(block, context, 'mode', ['to', 'by']),
  say({ text }) {
    check(typeof text === 'string' && text.length <= MAX_TEXT);
    return { text };
  },
  move({ target, direction, count, duration }, context) {
    if (context) check(target === null || target === 'player' || (templateOf(target) === null && thingOfTarget(context.things, context, target)));
    check(DIRECTIONS.includes(direction));
    return { target: readReference(target), direction, count: readInt(count, 1, MAX_MOVE), duration: readInt(duration, MIN_MOVE_TIME, MAX_MOVE_TIME) };
  },
  goto({ worldId, x, y, direction }, context) {
    check(DIRECTIONS.includes(direction));
    if (worldId === null) check(x === 0 && y === 0);
    else if (context) {
      const world = context.worlds.find(({ id }) => id === worldId);
      check(world && contains(world, cellOfGoal(world, { x, y })));
    }
    return { worldId: worldId === null ? null : readId(worldId), ...readPoint({ x, y }), direction };
  },
};

/** Target, property and value. The word between them ("mode" or "compare") offers more than the first one only for numbers. */
function readChoice(block, context, word, words) {
  const { target, property, value } = block;
  if (!context) {
    check(words.includes(block[word]));
    return { target: readReference(target), property: readReference(property), [word]: block[word], value: readAnyValue(value) };
  }
  const thing = thingOfTarget(context.things, context, target);
  check(target === null || (thing && (word === 'mode' || templateOf(target) === null)));
  const type = typeOfProperty(thing, property);
  check(type !== null || (property === null && value === null));
  check(words.includes(block[word]) && (type === 'number' || block[word] === words[0]));
  const picture = () => (value === null ? null : readCell(value, context.tiles));
  return { target, property, [word]: block[word], value: type === null ? null : type === 'picture' ? picture() : readValue(value, type) };
}

/** @returns {import('./game.js').World} */
function readWorld(world, tilesets, things, worlds) {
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
    characterLayerId: carrier.id, blocked, placed: readPlaced(world.placed, { width, height }, things, pictureTiles(tilesets), worlds),
    origin: readPoint(world.origin),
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

// Saves: ranges and types are checked, but not whether something still exists; that is up to resumePlay in save.js

/** Of a block: id, template or null. @returns {string|null} */
function readReference(value) {
  check(value === null || typeof value === 'string');
  return value;
}

/** Of a property of unknown type. @returns {Cell|boolean|number|null} */
const readAnyValue = (value) =>
  value === null ? null : typeof value === 'object' ? readCell(value, null) : readValue(value, typeof value);

/** By id. @template T @param {any} value @param {(entry: any) => T} readEntry @returns {Record<string, T>} */
function readRecord(value, readEntry) {
  check(value !== null && typeof value === 'object' && !Array.isArray(value));
  return Object.fromEntries(Object.entries(value).map(([id, entry]) => [readId(id), readEntry(entry)]));
}

/** @returns {number} */
function readNumber(value, min, max) {
  check(typeof value === 'number' && value >= min && value <= max);
  return value;
}

/** Origin of a world, or a place that counts from it. @returns {{ x: number, y: number }} */
const readPoint = ({ x, y }) => ({ x: readInt(x, -MAX_DISTANCE, MAX_DISTANCE), y: readInt(y, -MAX_DISTANCE, MAX_DISTANCE) });

/** @returns {import('./movement.js').Motion} */
function readMotion({ direction, cellsLeft, progress, stepTime, from }) {
  check(DIRECTIONS.includes(direction));
  return {
    direction,
    cellsLeft: readInt(cellsLeft, 1, MAX_MOVE),
    progress: readNumber(progress, 0, 1),
    stepTime: readNumber(stepTime, MIN_MOVE_TIME / 1000 / MAX_MOVE, MAX_MOVE_TIME / 1000),
    from: readPoint(from),
  };
}

/** @returns {import('./game.js').SavedThing} */
function readSavedThing(saved) {
  /** @type {import('./game.js').SavedThing} */
  const thing = {};
  if ('x' in saved || 'y' in saved || 'motion' in saved) Object.assign(thing, readPoint(saved));
  if ('motion' in saved) thing.motion = readMotion(saved.motion);
  if ('picture' in saved) thing.picture = saved.picture === null ? null : readCell(saved.picture, null);
  if ('isWalkable' in saved) thing.isWalkable = /** @type {boolean} */ (readValue(saved.isWalkable, 'boolean'));
  if ('values' in saved) thing.values = readRecord(saved.values, (value) => readValue(value, typeof value));
  return thing;
}

/** @returns {import('./play.js').Run} */
function readRun({ worldId, placedId, ruleId, follows, waitsFor, mover, rest }) {
  check(waitsFor === null ? mover === null && rest.length > 0 : waitsFor === 'motion');
  return {
    worldId: readId(worldId), placedId: readId(placedId), ruleId: readId(ruleId),
    follows: /** @type {boolean} */ (readValue(follows, 'boolean')), waitsFor, mover: waitsFor === null ? null : readId(mover), rest: readBlocks(rest, null, 1),
  };
}

/** The last moment that a date can show. */
const MAX_TIME = 8.64e15;

/** @returns {import('./game.js').Save} */
function readSave({ id, gameId, savedAt, party, worldId, x, y, facing, motion, worlds, runs }) {
  check(DIRECTIONS.includes(facing));
  return {
    id: readId(id),
    gameId: readId(gameId),
    savedAt: readInt(savedAt, 0, MAX_TIME),
    party: readList(party, ({ actorId }) => ({ actorId: readId(actorId) }), ({ actorId }) => actorId),
    worldId: readId(worldId),
    ...readPoint({ x, y }),
    facing,
    motion: motion === null ? null : readMotion(motion),
    worlds: readRecord(worlds, (things) => readRecord(things, readSavedThing)),
    runs: readList(runs, readRun, (run) => [run.worldId, run.placedId, run.ruleId].join()),
  };
}

/** In parts, because a call takes only a limited number of arguments. @param {Uint8Array} bytes */
function toBase64(bytes) {
  let text = '';
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...bytes.subarray(at, at + 8192));
  return btoa(text);
}

/** @param {string} text */
const fromBase64 = (text) => Uint8Array.from(atob(text), (char) => char.charCodeAt(0));
