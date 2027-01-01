// Game file: one JSON file with the game and its saves (decision 0014).
import { BUTTONS, FONTS, FRAME_FIELDS, createButtons, createDesign, fitsFrame } from './design.js';
import {
  DIRECTIONS, MAX_COUNT, MAX_DISTANCE, MAX_DRIFT, MAX_DURATION, MAX_STEP_TIME, MAX_TILE_SIZE, MAX_WORLD_SIZE, MIN_DURATION, MIN_STEP_TIME, MIN_TILE_SIZE, USAGES, isActor,
} from './game.js';
import {
  FIXED_IDS, MAX_ANSWER, MAX_ANSWERS, MAX_BLOCKS, MAX_DEPTH, MAX_ITEM_COUNT, MAX_MOVE, MAX_MOVE_TIME, MAX_NUMBER, MAX_WAIT, MIN_MOVE_TIME, MIN_WAIT, NO_SONG, allBlocks, cellOfGoal,
  countBlocks, isText, itemOf, mapBlocks, templateOf, typeFor, typeOfProperty,
} from './logic.js';
import { readMidi } from './midi.js';
import { ticksOf } from './movement.js';
import { grantable } from './item.js';
import { contains } from './paint.js';
import { PALETTE_SIZE, isColor } from './palette.js';
import { DUTIES, LIMITS, MAX_SONG_SIZE, MAX_STEPS, MIN_RANGE, lengthOf } from './sound.js';
import { startFacing } from './start.js';
import { fixedProperties, templateById, templateOfTarget } from './template.js';

/** @typedef {import('./game.js').GameWithSaves} GameWithSaves */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {{ format: 'rpg-game', version: number, game: object, saves: object[] }} GameFile  bytes as base64 */

export const FORMAT = 'rpg-game';
export const VERSION = 18;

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
  7: (file) => ({ ...file, game: addActorLogic(file.game), saves: file.saves.map(addRepeats) }),
  8: (file) => ({ ...file, saves: file.saves.map(addPartyValues) }),
  9: (file) => ({ ...file, game: addStartFacing(file.game) }),
  10: (file) => ({ ...file, game: addDesign(file.game) }),
  11: (file) => ({ ...file, game: addItems(file.game), saves: file.saves.map(addPartyItems) }),
  12: (file) => ({ ...file, game: addLooks(file.game), saves: file.saves.map(addManner) }),
  13: (file) => ({ ...file, game: addStanding(file.game) }),
  14: (file) => ({ ...file, game: addButtons(file.game) }),
  15: (file) => ({ ...file, game: addSounds(file.game), saves: file.saves.map(addSavedSong) }),
  16: (file) => ({ ...file, saves: file.saves.map(addMark) }),
  17: (file) => ({ ...file, game: addRanges(file.game) }),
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

/** Version 7 to 8, also for stored games: characters can be placed and have logic. @returns {any} */
export const addActorLogic = (game) => ({
  ...game, actors: game.actors.map((actor) => ({ ...actor, facing: 'down', isVisible: true, properties: [], rules: [] })),
});

/** Version 7 to 8, also for stored saves: rules can repeat and wait, movements know which way was wanted. @returns {any} */
export function addRepeats(save) {
  const withWay = (motion) => motion && { ...motion, way: motion.direction };
  const change = (values, edit) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, edit(value)]));
  return {
    ...save,
    motion: withWay(save.motion),
    worlds: change(save.worlds, (things) => change(things, (thing) => ('motion' in thing ? { ...thing, motion: withWay(thing.motion) } : thing))),
    runs: save.runs.map((run) => ({ ...run, repeats: false, ticks: 0 })),
  };
}

/** Version 8 to 9, also for stored saves: the player character has values. @returns {any} */
export const addPartyValues = (save) => ({ ...save, party: save.party.map((member) => ({ ...member, values: {} })) });

/** Version 9 to 10, also for stored games: the flag has a direction; until then that of the player character counted. @returns {any} */
export const addStartFacing = (game) => ({ ...game, start: game.start && { ...game.start, facing: startFacing(game) } });

/** Version 10 to 11, also for stored games: dialogues have a design, at first the standard one. @returns {any} */
export const addDesign = (game) => ({ ...game, design: createDesign() });

/** Version 11 to 12, also for stored games: items are new. @returns {any} */
export const addItems = (game) => ({ ...game, items: [] });

/** Version 11 to 12, also for stored saves: the player has a bag. @returns {any} */
export const addPartyItems = (save) => ({ ...save, party: save.party.map((member) => ({ ...member, items: {} })) });

/** Movements walk; until version 12 there was nothing else. */
const walking = (blocks) => mapBlocks(blocks, (block) => (block.kind === 'move' ? { ...block, manner: 'walk' } : block));
const withWalkingRules = (owner) => (owner.rules ? { ...owner, rules: owner.rules.map((rule) => ({ ...rule, blocks: walking(rule.blocks) })) } : owner);

/** Version 12 to 13, also for stored games: characters have several looks, movements can jump. @returns {any} */
export const addLooks = (game) => ({
  ...game,
  actors: game.actors.map((actor) => withWalkingRules({ ...actor, looks: [{ id: 'gehen', name: 'Gehen', stepTime: 250, directions: actor.looks }] })),
  things: game.things.map(withWalkingRules),
  worlds: game.worlds.map((world) => ({ ...world, placed: world.placed.map(withWalkingRules) })),
});

/** Version 13 to 14, also for stored games: looks can be animated while standing. @returns {any} */
export const addStanding = (game) => ({
  ...game, actors: game.actors.map((actor) => ({ ...actor, looks: actor.looks.map((look) => ({ ...look, movesStanding: false })) })),
});

/** Version 12 to 13, also for stored saves: movements can jump. @returns {any} */
export function addManner(save) {
  const withManner = (motion) => motion && { ...motion, manner: 'walk' };
  const change = (values, edit) => Object.fromEntries(Object.entries(values).map(([key, value]) => [key, edit(value)]));
  return {
    ...save,
    motion: withManner(save.motion),
    worlds: change(save.worlds, (things) => change(things, (thing) => ('motion' in thing ? { ...thing, motion: withManner(thing.motion) } : thing))),
    runs: save.runs.map((run) => ({ ...run, rest: walking(run.rest) })),
  };
}

/** Version 14 to 15, also for stored games: buttons can have tiles, at first none. @returns {any} */
export const addButtons = (game) => ({ ...game, design: { ...game.design, buttons: createButtons() } });

/** Version 15 to 16, also for stored games: sounds and music are new. @returns {any} */
export const addSounds = (game) => ({ ...game, sounds: [], songs: [], worlds: game.worlds.map((world) => ({ ...world, songId: null })) });

/** Version 15 to 16, also for stored saves: a block can have changed the music. @returns {any} */
export const addSavedSong = (save) => ({ ...save, song: null });

/** Version 17 to 18, also for stored games: a part of a song can be chosen. @returns {any} */
export const addRanges = (game) => ({ ...game, songs: game.songs.map((song) => ({ ...song, range: null })) });

/** Version 16 to 17, also for stored saves: a save can be a bookmark. @returns {any} */
export const addMark = (save) => ({ ...save, mark: null });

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
  const songs = game.songs.map((song) => ({ ...song, midi: toBase64(song.midi) }));
  // The format comes first, so that a cut-off file is still recognised as ours.
  return JSON.stringify({ format: FORMAT, version: VERSION, game: { ...game, tilesets, worlds, songs }, saves });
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
  const sounds = readList(game.sounds, readSound);
  const songs = readList(game.songs, readSong);
  check(!songs.some(({ id }) => sounds.some((sound) => sound.id === id))); // the editor looks for both together
  const templates = readTemplates(game, tilesets);
  const { things, actors, items } = templates;
  const worlds = readList(game.worlds, (world) => readWorld(world, tilesets, templates, game));
  check(worlds.every(({ songId }) => songId === null || songs.some(({ id }) => id === songId)));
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
    items,
    sounds,
    songs,
    design: readDesign(game.design, tilesets),
  };
}

/** @returns {import('./game.js').Sound} */
function readSound({ id, name, steps, duty, ...fields }) {
  const read = (key) => readInt(fields[key], LIMITS[key].min, LIMITS[key].max);
  check(Array.isArray(steps) && steps.length >= 1 && steps.length <= MAX_STEPS && DUTIES.includes(duty));
  return {
    id: readId(id), name: readText(name), pitch: read('pitch'), length: read('length'), slide: read('slide'), noise: read('noise'), volume: read('volume'),
    steps: steps.map((step) => readInt(step, LIMITS.slide.min, LIMITS.slide.max)), duty,
  };
}

/** @returns {import('./game.js').Song} */
function readSong({ id, name, volume, midi: text, range }) {
  const midi = fromBase64(readText(text));
  check(id !== NO_SONG && midi.length <= MAX_SONG_SIZE);
  const length = lengthOf(readMidi(midi)); // throws if nothing can be played
  check(range === null || (typeof range === 'object' && readInt(range.to, MIN_RANGE, length) - readInt(range.from, 0, length) >= MIN_RANGE));
  return { id: readId(id), name: readText(name), volume: readInt(volume, LIMITS.volume.min, LIMITS.volume.max), midi, range: range && { from: range.from, to: range.to } };
}

/** @returns {import('./game.js').Design} */
function readDesign({ frame, textSlot, markSlot, font, buttons }, tilesets) {
  const tiles = tileIds(tilesets.filter(fitsFrame));
  const readSlot = (slot) => (slot === null ? null : readInt(slot, 0, PALETTE_SIZE - 1));
  const readTile = (tile) => {
    if (tile === null) return null;
    check(tiles.get(tile.tilesetId)?.has(tile.tileId));
    return { tilesetId: tile.tilesetId, tileId: tile.tileId };
  };
  check(Array.isArray(frame) && frame.length === FRAME_FIELDS && FONTS.includes(font));
  const read = createButtons();
  for (const name of BUTTONS) read[name] = readTile(buttons[name]);
  return {
    frame: frame.map(readTile),
    textSlot: readSlot(textSlot),
    markSlot: readSlot(markSlot),
    font,
    buttons: read,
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

/** Pictures of objects may be tiles of any world tileset, whatever their size. */
const pictureTiles = (tilesets) => tileIds(tilesets.filter((set) => set.usage === 'world'));

/** @returns {import('./template.js').Templates} */
function readTemplates(game, tilesets) {
  const tiles = pictureTiles(tilesets);
  const characterTiles = tileIds(tilesets.filter((set) => set.usage === 'character'));
  const templates = {
    playerId: game.playerId, // checked with the rest of the game
    things: readList(game.things, (thing) => readThing(thing, tiles)),
    actors: readList(game.actors, (actor) => readActor(actor, characterTiles)),
    items: /** @type {import('./game.js').Item[]} */ ([]),
  };
  const { things, actors } = templates;
  const granted = new Set(grantable(templates).map(({ id }) => id));
  templates.items = readList(game.items, (item) => readItem(item, tiles, granted));
  check(!things.some(({ id }) => actors.some((actor) => actor.id === id)));
  // Rules can mean any template
  const withRules = (list, source) =>
    list.map((template, index) => ({ ...template, rules: readRules(source[index].rules, { templates, template, world: null, worlds: game.worlds, source: game, tiles }) }));
  return { ...templates, things: withRules(things, game.things), actors: withRules(actors, game.actors) };
}

/** Without its rules. @returns {import('./game.js').Actor} */
function readActor({ id, name, looks, facing, isVisible, properties }, tiles) {
  check(Array.isArray(looks) && looks.length > 0);
  const readTile = (cell) => (cell === null ? null : readCell(cell, tiles));
  return {
    id: readId(id),
    name: readText(name),
    looks: readList(looks, (look) => ({
      id: readId(look.id), name: readText(look.name), stepTime: readInt(look.stepTime, MIN_STEP_TIME, MAX_STEP_TIME),
      movesStanding: /** @type {boolean} */ (readValue(look.movesStanding, 'boolean')),
      directions: { up: readTile(look.directions.up), right: readTile(look.directions.right), down: readTile(look.directions.down), left: readTile(look.directions.left) },
    })),
    facing: readDirection(facing),
    isVisible: /** @type {boolean} */ (readValue(isVisible, 'boolean')),
    properties: readProperties(properties),
    rules: [],
  };
}

/** Without its rules. @returns {import('./game.js').Thing} */
const readThing = ({ id, name, picture, isWalkable, properties }, tiles) => ({
  id: readId(id),
  name: readText(name),
  picture: picture === null ? null : readCell(picture, tiles),
  isWalkable: /** @type {boolean} */ (readValue(isWalkable, 'boolean')),
  properties: readProperties(properties),
  rules: [],
});

/** @param {any} item @param {Map<string, Set<string>>} tiles @param {Set<string>} granted ids of properties that it may grant @returns {import('./game.js').Item} */
function readItem({ id, name, picture, text, initial, grants }, tiles, granted) {
  check(isText(text));
  return {
    id: readId(id), name: readText(name), picture: picture === null ? null : readCell(picture, tiles), text,
    initial: readInt(initial, 0, MAX_ITEM_COUNT),
    grants: readList(grants, (propertyId) => {
      check(granted.has(propertyId));
      return propertyId;
    }, (propertyId) => propertyId),
  };
}

/** @returns {import('./game.js').Property[]} */
const readProperties = (properties) =>
  readList(properties, ({ id, name, initial }) => {
    check(!RESERVED.includes(id) && initial !== null && typeof initial !== 'string');
    return { id: readId(id), name: readText(name), initial: /** @type {boolean|number} */ (readValue(initial, typeof initial)) };
  });

/** @template {string} [T=never] @param {any} value @param {T[]} others @returns {import('./game.js').Direction|T} */
function readDirection(value, ...others) {
  check(DIRECTIONS.includes(value) || others.includes(value));
  return value;
}

/** Ids with a meaning of their own in blocks. */
const RESERVED = ['self', 'player', ...FIXED_IDS];

/** Of a property that is no picture. @param {any} value @param {string} type @returns {import('./game.js').Value} */
function readValue(value, type) {
  if (type === 'direction') return readDirection(value);
  check((type === 'boolean' || type === 'number') && typeof value === type);
  return type === 'number' ? readInt(value, -MAX_NUMBER, MAX_NUMBER) : value;
}

/** As readValue, or a look of the template. @param {any} template @param {any} value @param {string} type @returns {import('./game.js').Value} */
function readOwnValue(template, value, type) {
  if (type !== 'look') return readValue(value, type);
  check(template.looks.some(({ id }) => id === value));
  return value;
}

/** @returns {import('./game.js').Placed[]} */
function readPlaced(list, { width, height }, templates, tiles, source) {
  const placed = readList(list, ({ id, thingId, name, x, y, values }) => {
    const template = templateById(templates, thingId);
    const isOverridable = (/** @type {string} */ key) => [...fixedProperties(template), ...template.properties].some((entry) => entry.id === key);
    check(template && !RESERVED.includes(id) && templateOf(id) === null);
    return {
      id: readId(id),
      thingId: template.id,
      name: readText(name),
      x: readInt(x, 0, width - 1),
      y: readInt(y, 0, height - 1),
      values: Object.fromEntries(
        Object.entries(values).map(([key, value]) => [key, readOwnValue(template, value, isOverridable(key) ? (typeOfProperty(template, key) ?? '') : '')]),
      ),
      rules: null,
    };
  });
  check(new Set(placed.map(({ x, y }) => y * width + x)).size === placed.length);
  return placed.map((entry, index) => {
    const { rules } = list[index];
    const template = templateById(templates, entry.thingId);
    return rules === null ? entry : { ...entry, rules: readRules(rules, { templates, template, world: { placed }, worlds: source.worlds, source, tiles }) };
  });
}

/** @typedef {{ templates: import('./template.js').Templates, template: any, world: { placed: any[] }|null, worlds: any[], source: { sounds: any[], songs: any[] }, tiles: Map<string, Set<string>> }} RuleContext  template: of the rules; worlds, source: as in the file, checked elsewhere */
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
function readTrigger({ kind, propertyId }, { template }) {
  if (kind !== 'change') {
    check(['talk', 'bump', 'enter', 'leave', 'repeat'].includes(kind) && !(kind === 'bump' && isActor(template)));
    return { kind };
  }
  check(propertyId === null || template.properties.some(({ id }) => id === propertyId));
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

/** @type {import('./game.js').Manner[]} */
const MANNERS = ['walk', 'jump'];

/** Fields of each kind of block. @type {Record<string, (block: any, context: BlockContext, depth: number) => object>} */
const BLOCKS = {
  if: (block, context, depth) => ({
    ...readChoice(block, context, 'compare', ['is', 'atLeast', 'atMost']),
    then: readBlocks(block.then, context, depth + 1),
    else: readBlocks(block.else, context, depth + 1),
  }),
  set: (block, context) => readChoice(block, context, 'mode', ['to', 'by']),
  give({ mode, itemId, count }, context) {
    check(mode === 'give' || mode === 'take');
    if (context) check(itemId === null || hasItem(context, itemId));
    return { mode, itemId: itemId === null ? null : readId(itemId), count: readInt(count, 1, MAX_ITEM_COUNT) };
  },
  say({ text }) {
    check(isText(text));
    return { text };
  },
  ask({ text, answers }, context, depth) {
    check(isText(text));
    check(Array.isArray(answers) && answers.length >= 1 && answers.length <= MAX_ANSWERS);
    return {
      text,
      answers: readList(answers, (answer) => {
        check(typeof answer.text === 'string' && answer.text.length <= MAX_ANSWER);
        return { id: readId(answer.id), text: answer.text, blocks: readBlocks(answer.blocks, context, depth + 1) };
      }),
    };
  },
  move({ target, direction, count, duration, manner }, context) {
    if (context) check(target === null || target === 'player' || (templateOf(target) === null && templateOfTarget(context.templates, context, target)));
    check((direction !== 'toPlayer' || target !== 'player') && MANNERS.includes(manner));
    return { target: readReference(target), direction: readDirection(direction, 'random', 'toPlayer', 'ahead'), count: readInt(count, 1, MAX_MOVE), duration: readInt(duration, MIN_MOVE_TIME, MAX_MOVE_TIME), manner };
  },
  admit: () => ({}),
  wait: ({ duration }) => ({ duration: readInt(duration, MIN_WAIT, MAX_WAIT) }),
  goto({ worldId, x, y, direction }, context) {
    if (worldId === null) check(x === 0 && y === 0);
    else if (context) {
      const world = context.worlds.find(({ id }) => id === worldId);
      check(world && contains(world, cellOfGoal(world, { x, y })));
    }
    return { worldId: worldId === null ? null : readId(worldId), ...readPoint({ x, y }), direction: readDirection(direction) };
  },
  sound: ({ soundId }, context) => ({ soundId: readEntry(soundId, context?.source.sounds) }),
  music: ({ songId }, context) => ({ songId: songId === NO_SONG ? songId : readEntry(songId, context?.source.songs) }),
};

/** Null or the id of an entry. @param {any} id @param {{ id: string }[]} [list] undefined: in a save @returns {string|null} */
function readEntry(id, list) {
  check(id === null || !list || list.some((entry) => entry.id === id));
  return id === null ? null : readId(id);
}

/** @param {RuleContext} context @param {string} id */
const hasItem = ({ templates }, id) => templates.items.some((item) => item.id === id);

/** Target, property and value. The word between them ("mode" or "compare") offers more than the first one only for numbers. */
function readChoice(block, context, word, words) {
  const { target, property, value } = block;
  if (!context) {
    check(words.includes(block[word]));
    return { target: readReference(target), property: readReference(property), [word]: block[word], value: readAnyValue(value) };
  }
  const template = templateOfTarget(context.templates, context, target);
  check(target === null || target === 'player' || (template && (word === 'mode' || templateOf(target) === null)));
  const itemId = itemOf(property);
  check(itemId === null || (word === 'compare' && hasItem(context, itemId)));
  const type = typeFor(target, template, property);
  check(type !== null || (property === null && value === null));
  check(words.includes(block[word]) && (type === 'number' || block[word] === words[0]));
  const readTyped = () => {
    if (type === null || value === null) {
      check(type === null || type === 'picture' || type === 'look');
      return null;
    }
    if (type === 'picture') return readCell(value, context.tiles);
    return type === 'direction' && word === 'mode' && target !== 'player' ? readDirection(value, 'toPlayer') : readOwnValue(template, value, type);
  };
  return { target, property, [word]: block[word], value: readTyped() };
}

/** @returns {import('./game.js').World} */
function readWorld(world, tilesets, templates, source) {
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
    characterLayerId: carrier.id, blocked, placed: readPlaced(world.placed, { width, height }, templates, pictureTiles(tilesets), source),
    origin: readPoint(world.origin), songId: world.songId === null ? null : readId(world.songId),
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
  return { worldId: world.id, x: readInt(start.x, 0, world.width - 1), y: readInt(start.y, 0, world.height - 1), facing: readDirection(start.facing) };
}

// Saves: ranges and types are checked, but not whether something still exists; that is up to resumePlay in save.js

/** Of a block: id, template or null. @returns {string|null} */
function readReference(value) {
  check(value === null || typeof value === 'string');
  return value;
}

/** Of a property of unknown type; a text is a direction or a look. @returns {Cell|import('./game.js').Value|null} */
function readAnyValue(value) {
  if (value === null) return null;
  if (typeof value === 'object') return readCell(value, null);
  return typeof value === 'string' ? readId(value) : readValue(value, typeof value);
}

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
function readMotion({ direction, way, manner, cellsLeft, progress, stepTime, from }) {
  check(MANNERS.includes(manner));
  return {
    direction: readDirection(direction),
    way: readDirection(way, 'random', 'toPlayer', 'ahead'),
    manner,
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
  if ('facing' in saved) thing.facing = readDirection(saved.facing);
  if ('look' in saved) thing.look = readId(saved.look);
  if ('values' in saved) thing.values = readRecord(saved.values, (value) => readValue(value, typeof value));
  return thing;
}

/** @returns {import('./play.js').Run} */
function readRun({ worldId, placedId, ruleId, follows, repeats, waitsFor, mover, ticks, rest }) {
  check(waitsFor === null || waitsFor === 'motion' || waitsFor === 'time');
  check(waitsFor === 'motion' || mover === null);
  check(waitsFor !== null || rest.length > 0);
  return {
    worldId: readId(worldId), placedId: readId(placedId), ruleId: readId(ruleId),
    follows: /** @type {boolean} */ (readValue(follows, 'boolean')), repeats: /** @type {boolean} */ (readValue(repeats, 'boolean')),
    waitsFor, mover: waitsFor === 'motion' ? readId(mover) : null,
    ticks: waitsFor === 'time' ? readInt(ticks, 1, ticksOf(MAX_WAIT)) : readInt(ticks, 0, 0),
    rest: readBlocks(rest, null, 1),
  };
}

/** The last moment that a date can show. */
const MAX_TIME = 8.64e15;

/** @returns {import('./game.js').Save} */
function readSave({ id, gameId, savedAt, party, worldId, x, y, facing, motion, worlds, runs, song, mark }) {
  check(mark === null || mark === 'own' || mark === 'auto');
  return {
    id: readId(id),
    gameId: readId(gameId),
    savedAt: readInt(savedAt, 0, MAX_TIME),
    party: readList(party, ({ actorId, values, items, look }) => ({
      actorId: actorId === null ? null : readId(actorId), items: readRecord(items, (count) => readInt(count, 0, MAX_ITEM_COUNT)), values: readRecord(values, (value) => /** @type {boolean|number} */ (readValue(value, typeof value))),
      ...(look !== undefined && { look: readId(look) }),
    }), ({ actorId }) => String(actorId)),
    worldId: readId(worldId),
    ...readPoint({ x, y }),
    facing: readDirection(facing),
    motion: motion === null ? null : readMotion(motion),
    worlds: readRecord(worlds, (things) => readRecord(things, readSavedThing)),
    runs: readList(runs, readRun, (run) => [run.worldId, run.placedId, run.ruleId].join()),
    song: song === null ? null : readId(song),
    mark,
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
