// Characters, which picture they show, and where it stands. Every function on a game returns a new one, or the same if nothing changes.
import { altersAnimation, showsTile, tileIndexAt } from './animation.js';
import { DEFAULT_LOOK_DURATION, MAX_COUNT, cleanName } from './game.js';
import { changeEntry } from './list.js';
import { itemOf, withoutProperty } from './logic.js';
import { changeBlocks, changeTemplate, removeTemplate, sumOf, usesOf, withFields, withoutGrants } from './template.js';

/** @typedef {import('./game.js').Actor} Actor */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./paint.js').Point} Point */

// As in world.js: a dialog can refer to a character that is gone; then nothing changes.

/** @param {Game} game @param {string} id */
const actorOf = (game, id) => game.actors.find((actor) => actor.id === id);

// Characters

/** @param {string} name @param {NewId} newId @returns {Actor} */
export const createActor = (name, newId) => ({
  id: newId(), name: cleanName(name), looks: { up: null, right: null, down: null, left: null }, facing: 'down', isVisible: true,
  properties: [], rules: [],
});

/** The first one becomes the player. @param {Game} game @param {Actor} actor @returns {Game} */
export const addActor = (game, actor) => ({
  ...game, actors: [...game.actors, actor], playerId: game.playerId ?? actor.id,
});

/** Blocks that read or set a property of the player character; the bag belongs to the game. @type {import('./template.js').Matches} */
const usesPlayer = (block) => 'property' in block && block.target === 'player' && block.property !== null && itemOf(block.property) === null;
/** @param {Game} game */
export const countPlayerBlocks = (game) => sumOf(usesOf(game, usesPlayer));

/**
 * Another character becomes the player. It gets the properties that blocks use or items grant and that it lacks, so that the story keeps
 * working; without a character blocks and items lose them.
 * @param {Game} game
 * @param {Actor|undefined} old
 * @param {Actor|undefined} next
 * @returns {Game}
 */
function playWith(game, old, next) {
  if (!next) return { ...withoutGrants(changeBlocks(game, usesPlayer, withoutProperty), () => true), playerId: null };
  const isUsed = (/** @type {string} */ id) =>
    game.items.some(({ grants }) => grants.includes(id)) || usesOf(game, (block, owner) => usesPlayer(block, owner) && /** @type {any} */ (block).property === id).length > 0;
  const missing = (old?.properties ?? []).filter(({ id }) => !next.properties.some((entry) => entry.id === id) && isUsed(id));
  const changed = missing.length ? changeTemplate(game, next.id, (actor) => ({ ...actor, properties: [...actor.properties, ...missing] })) : game;
  return { ...changed, playerId: next.id };
}

/** With all placed ones. After the player the first remaining one is played. @param {Game} game @param {string} id @returns {Game} */
export function removeActor(game, id) {
  const actor = actorOf(game, id);
  if (!actor) return game;
  const next = removeTemplate(game, id);
  return game.playerId === id ? playWith(next, actor, next.actors[0]) : next;
}

/** @param {Game} game @param {string} id @returns {Game} */
export function setPlayer(game, id) {
  const next = actorOf(game, id);
  return next && game.playerId !== id ? playWith(game, actorOf(game, game.playerId ?? ''), next) : game;
}

/** What it begins with. @param {Game} game @param {string} id @param {Partial<Pick<Actor, 'facing'|'isVisible'>>} fields */
export const editActor = (game, id, fields) => changeTemplate(game, id, (/** @type {Actor} */ actor) => withFields(actor, fields));

// Looks

/** @param {Game} game @param {string} id @param {Direction} direction @param {Cell|null} cell @returns {Game} */
export function setLook(game, id, direction, cell) {
  const old = actorOf(game, id)?.looks[direction];
  if (old === undefined || isSame(old, cell)) return game;
  return {
    ...game,
    actors: changeEntry(game.actors, id, (actor) => ({ ...actor, looks: { ...actor.looks, [direction]: cell } })),
  };
}

/** @param {Cell|null} a @param {Cell|null} b */
const isSame = (a, b) =>
  a === b ||
  (a !== null && b !== null && a.tilesetId === b.tilesetId && a.tileId === b.tileId && a.count === b.count && a.duration === b.duration);

/** What a direction shows: an empty one looks like "down" (decision 0052). @param {Actor} actor @param {Direction} direction */
export const lookOf = ({ looks }, direction) =>
  looks[direction] ?? looks.down ?? looks.up ?? looks.left ?? looks.right;

/**
 * The look after choosing a tile. Count and duration stay; an empty direction takes those of "down".
 * @param {Actor} actor
 * @param {Direction} direction
 * @param {string} tilesetId
 * @param {string} tileId
 * @param {number} following tiles of the tileset from this one on
 * @returns {Cell}
 */
export function lookFor({ looks }, direction, tilesetId, tileId, following) {
  const { count, duration } = looks[direction] ?? looks.down ?? { count: 1, duration: DEFAULT_LOOK_DURATION };
  return { tilesetId, tileId, count: Math.min(count, following, MAX_COUNT), duration };
}

/**
 * Index of the tile that a character shows. A step begins with the second tile, because the first one stands.
 * @param {Cell} look
 * @param {number} start index of the look's tile in its tileset
 * @param {number} length tiles in the tileset
 * @param {number|null} walked milliseconds spent walking so far; null: it stands
 */
export const lookIndexAt = (look, start, length, walked) =>
  walked === null ? start : tileIndexAt(look, start, length, walked + look.duration);

/**
 * Where the tile of a character lies, in pixels from the upper left corner of its anchor cell (decisions 0026, 0029).
 * It is centred on its footprint and stands on the lower edge of the cell.
 * @param {{ tileWidth: number, tileHeight: number }} tileset
 * @param {{ cellWidth: number, cellHeight: number }} world
 */
export function placeOnCell({ tileWidth, tileHeight }, { cellWidth, cellHeight }) {
  const cells = Math.max(1, Math.floor(tileWidth / cellWidth));
  const width = cells * cellWidth;
  const left = (1 - Math.ceil(cells / 2)) * cellWidth;
  return { x: left + Math.floor((width - tileWidth) / 2), y: cellHeight - tileHeight };
}

/** Whether someone is stepping onto an object that lies on the way: nobody walks below it. @param {Point} thing its cell, with fractions while it moves @param {Point} figure the same */
const isEnteredBy = (thing, figure) => Math.abs(thing.x - figure.x) < 1 && thing.y - figure.y < 1 && thing.y > figure.y;

/**
 * Everything on the layer of the characters from back to front: by row, in the same row the later ones of the list in front. An
 * object that lies on the way comes before whoever steps onto it.
 * @template {Point & { isWalkable: boolean }} T
 * @param {T[]} things objects
 * @param {T[]} figures characters, the player last
 * @returns {T[]}
 */
export function inDrawingOrder(things, figures) {
  const rowOf = (/** @type {T} */ thing) =>
    thing.isWalkable ? Math.min(thing.y, ...figures.filter((figure) => isEnteredBy(thing, figure)).map(({ y }) => y)) : thing.y;
  return [...things.map((entry) => ({ entry, row: rowOf(entry) })), ...figures.map((entry) => ({ entry, row: entry.y }))]
    .sort((a, b) => a.row - b.row)
    .map(({ entry }) => entry);
}

// Tiles in looks

/** @param {Actor} actor @param {(look: Cell) => boolean} matches */
const looksWith = ({ looks }, matches) => Object.values(looks).filter((look) => look !== null && matches(look));

/** @param {Actor[]} actors @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
export function actorsWithTile(actors, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return actors.filter((actor) => looksWith(actor, matches).length);
}

/** Number of directions that show it. @param {Actor[]} actors @param {string} tilesetId @param {string} [tileId] */
export function countLooks(actors, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return actors.reduce((sum, actor) => sum + looksWith(actor, matches).length, 0);
}

/** Directions with the tile become empty. @param {Actor[]} actors @param {string} tilesetId @param {string} [tileId] @returns {Actor[]} */
export function emptyLooks(actors, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  const clean = (/** @type {Cell|null} */ look) => (look && matches(look) ? null : look);
  return actors.map((actor) => {
    if (!looksWith(actor, matches).length) return actor;
    const { up, right, down, left } = actor.looks;
    return { ...actor, looks: { up: clean(up), right: clean(right), down: clean(down), left: clean(left) } };
  });
}

/** Characters with an animation that shows other tiles after a change of the tileset. @param {Game} before @param {Game} after @param {string} tilesetId */
export function actorsWithChangedAnimation(before, after, tilesetId) {
  const isAltered = altersAnimation(before, after, tilesetId);
  return before.actors.filter((actor) => looksWith(actor, isAltered).length);
}
