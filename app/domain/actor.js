// Characters, which picture they show, and where it stands. Every function on a game returns a new one, or the same if nothing changes.
import { altersAnimation, showsTile, tileIndexAt } from './animation.js';
import { DEFAULT_LOOK_DURATION, DEFAULT_STEP_TIME, DIRECTIONS, MAX_COUNT, cleanName, copyName } from './game.js';
import { mapSame } from './list.js';
import { itemOf, withoutProperty } from './logic.js';
import { changeAllPlaced, changeBlocks, changeTemplate, removeTemplate, sumOf, templateOfTarget, usesOf, withFields, withoutGrants } from './template.js';

/** @typedef {import('./game.js').Actor} Actor */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Direction} Direction */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Look} Look */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./paint.js').Point} Point */

// As in world.js: a dialog can refer to a character that is gone; then nothing changes.

/** @param {Game} game @param {string} id */
const actorOf = (game, id) => game.actors.find((actor) => actor.id === id);

// Characters

/** @param {string} name @param {NewId} newId @returns {Look} */
export const createLook = (name, newId) => ({
  id: newId(), name: cleanName(name), stepTime: DEFAULT_STEP_TIME, movesStanding: false, directions: { up: null, right: null, down: null, left: null },
});

/** All begin with the same look id, so that blocks which mean it fit whoever plays. @param {string} name @param {NewId} newId @returns {Actor} */
export const createActor = (name, newId) => ({
  id: newId(), name: cleanName(name), looks: [createLook('Gehen', () => 'gehen')], facing: 'down', isVisible: true,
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

/** @param {Actor} next @returns {import('./template.js').Matches} */
const lacksLook = (next) => (block) =>
  'property' in block && block.target === 'player' && block.property === 'look' && block.value !== null && !next.looks.some(({ id }) => id === block.value);
/** Blocks that lose their look if this character becomes the player. @param {Game} game @param {string} id */
export function countLostLooks(game, id) {
  const next = actorOf(game, id);
  return next ? sumOf(usesOf(game, lacksLook(next))) : 0;
}

/**
 * Another character becomes the player. It gets the properties that blocks use or items grant and that it lacks, so that the story keeps
 * working; without a character blocks and items lose them. Blocks that mean a look which the new one lacks lose it.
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
  return { ...changeBlocks(changed, lacksLook(next), withoutLook), playerId: next.id };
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

/** @param {Game} game @param {string} id @param {(looks: Look[]) => Look[]} change */
const changeLooks = (game, id, change) => changeTemplate(game, id, (/** @type {Actor} */ actor) => withFields(actor, { looks: change(actor.looks) }));
/** @param {Game} game @param {string} id @param {string} lookId @param {(look: Look) => Look} change */
const changeLook = (game, id, lookId, change) => changeLooks(game, id, (looks) => mapSame(looks, (look) => (look.id === lookId ? change(look) : look)));

/** @param {Game} game @param {string} id @param {Look} look */
export const addLook = (game, id, look) => changeLooks(game, id, (looks) => [...looks, look]);

/** An empty name changes nothing. @param {Game} game @param {string} id @param {string} lookId @param {Partial<Pick<Look, 'name'|'stepTime'|'movesStanding'>>} fields */
export const editLook = (game, id, lookId, { name, ...fields }) =>
  changeLook(game, id, lookId, (look) => withFields(look, name === undefined ? fields : { ...fields, name: cleanName(name) || look.name }));

/** Puts a copy right behind the original. @param {Game} game @param {string} id @param {string} lookId @param {string} copyId */
export const duplicateLook = (game, id, lookId, copyId) =>
  changeLooks(game, id, (looks) => {
    const at = looks.findIndex((look) => look.id === lookId);
    return at < 0 ? looks : looks.toSpliced(at + 1, 0, { ...looks[at], id: copyId, name: copyName(looks[at].name) });
  });

/** A copy of a character has looks with the same ids. @param {Game} game @param {string} id @param {string} lookId @returns {import('./template.js').Matches} */
const usesLook = (game, id, lookId) => (block, owner) =>
  'property' in block && block.property === 'look' && block.value === lookId && templateOfTarget(game, owner, block.target)?.id === id;
/** @template {import('./game.js').Block} T @param {T} block @returns {T} */
const withoutLook = (block) => ({ ...block, value: null });

/** What loses a look: blocks, and placed characters that begin with it. @param {Game} game @param {string} id @param {string} lookId */
export const countLookUses = (game, id, lookId) => ({
  blocks: sumOf(usesOf(game, usesLook(game, id, lookId))),
  placed: game.worlds.flatMap(({ placed }) => placed).filter(({ thingId, values }) => thingId === id && values.look === lookId).length,
});

/** Placed characters with it begin with the first one. The last one stays. @param {Game} game @param {string} id @param {string} lookId */
export function removeLook(game, id, lookId) {
  const looks = actorOf(game, id)?.looks ?? [];
  if (looks.length < 2 || !looks.some((look) => look.id === lookId)) return game;
  const cleaned = changeAllPlaced(changeBlocks(game, usesLook(game, id, lookId), withoutLook), (placed) => {
    if (placed.thingId !== id || placed.values.look !== lookId) return placed;
    const { look, ...values } = placed.values;
    return { ...placed, values };
  });
  return changeLooks(cleaned, id, (now) => mapSame(now, (look) => (look.id === lookId ? null : look)));
}

/** @param {Game} game @param {string} id @param {string} lookId @param {Direction} direction @param {Cell|null} cell @returns {Game} */
export const setLook = (game, id, lookId, direction, cell) =>
  changeLook(game, id, lookId, (look) =>
    isSame(look.directions[direction], cell) ? look : { ...look, directions: { ...look.directions, [direction]: cell } });

/** @param {Cell|null} a @param {Cell|null} b */
const isSame = (a, b) =>
  a === b ||
  (a !== null && b !== null && a.tilesetId === b.tilesetId && a.tileId === b.tileId && a.count === b.count && a.duration === b.duration);

/**
 * What a direction shows: an empty one looks like "down", then like the first look (decisions 0052, 0082).
 * @param {Actor} actor
 * @param {string|null|undefined} lookId another one than those of the actor: the first
 * @param {Direction} direction
 */
export function lookOf({ looks }, lookId, direction) {
  const [{ directions: first }] = looks;
  const { directions } = looks.find(({ id }) => id === lookId) ?? looks[0];
  return directions[direction] ?? directions.down ?? first[direction] ?? first.down ?? first.up ?? first.left ?? first.right;
}

/**
 * What a direction shows after choosing a tile. Count and duration stay; an empty direction takes those of "down".
 * @param {Look} look
 * @param {Direction} direction
 * @param {string} tilesetId
 * @param {string} tileId
 * @param {number} following tiles of the tileset from this one on
 * @returns {Cell}
 */
export function lookFor({ directions }, direction, tilesetId, tileId, following) {
  const { count, duration } = directions[direction] ?? directions.down ?? { count: 1, duration: DEFAULT_LOOK_DURATION };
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
  walked === null ? start : tileIndexAt(look, start, length, Math.max(0, walked + look.duration));
/** The value of "walked" with which the animation begins at the first tile. @param {Actor} actor @param {string|null|undefined} lookId @param {Direction} direction */
export const walkedAtFirst = (actor, lookId, direction) => -(lookOf(actor, lookId, direction)?.duration ?? 0);
/** Its animation also runs while it stands. @param {Actor|null|undefined} actor @param {string|null|undefined} lookId */
export const movesStanding = (actor, lookId) => Boolean(actor?.looks.find(({ id }) => id === lookId)?.movesStanding);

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
 * object that lies on the way comes before whoever steps onto it. Who jumps is in front of everything.
 * @template {Point & { isWalkable: boolean, isJumping?: boolean }} T
 * @param {T[]} things objects
 * @param {T[]} figures characters, the player last
 * @returns {T[]}
 */
export function inDrawingOrder(things, figures) {
  const rowOf = (/** @type {T} */ thing) =>
    thing.isWalkable ? Math.min(thing.y, ...figures.filter((figure) => isEnteredBy(thing, figure)).map(({ y }) => y)) : thing.y;
  return [...things.map((entry) => ({ entry, row: rowOf(entry) })), ...figures.map((entry) => ({ entry, row: entry.y }))]
    .sort((a, b) => Number(a.entry.isJumping ?? false) - Number(b.entry.isJumping ?? false) || a.row - b.row)
    .map(({ entry }) => entry);
}

// Tiles in looks

/** @param {Actor} actor @param {(cell: Cell) => boolean} matches */
const cellsWith = ({ looks }, matches) => looks.flatMap(({ directions }) => Object.values(directions)).filter((cell) => cell !== null && matches(cell));

/** @param {Actor[]} actors @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
export function actorsWithTile(actors, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return actors.filter((actor) => cellsWith(actor, matches).length);
}

/** Number of directions in all looks that show it. @param {Actor[]} actors @param {string} tilesetId @param {string} [tileId] */
export function countLooks(actors, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return actors.reduce((sum, actor) => sum + cellsWith(actor, matches).length, 0);
}

/** Directions with the tile become empty. @param {Actor[]} actors @param {string} tilesetId @param {string} [tileId] @returns {Actor[]} */
export function emptyLooks(actors, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  const isShown = (/** @type {Cell|null} */ cell) => cell !== null && matches(cell);
  return mapSame(actors, (actor) => withFields(actor, {
    looks: mapSame(actor.looks, (look) => {
      if (!DIRECTIONS.some((direction) => isShown(look.directions[direction]))) return look;
      const { up, right, down, left } = look.directions;
      const clean = (/** @type {Cell|null} */ cell) => (isShown(cell) ? null : cell);
      return { ...look, directions: { up: clean(up), right: clean(right), down: clean(down), left: clean(left) } };
    }),
  }));
}

/** Characters with an animation that shows other tiles after a change of the tileset. @param {Game} before @param {Game} after @param {string} tilesetId */
export function actorsWithChangedAnimation(before, after, tilesetId) {
  const isAltered = altersAnimation(before, after, tilesetId);
  return before.actors.filter((actor) => cellsWith(actor, isAltered).length);
}
