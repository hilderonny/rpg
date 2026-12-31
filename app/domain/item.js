// Items of a game and what they do for the player character (decision 0079). As in template.js: every function on a game returns a
// new one, or the same if nothing changes or the item is gone.
import { showsTile } from './animation.js';
import { DEFAULT_DURATION, cleanName, copyName } from './game.js';
import { mapSame, moveEntry } from './list.js';
import { MAX_ITEM_COUNT, itemProperty, withoutProperty } from './logic.js';
import { changeBlocks, sumOf, usesOf, withFields } from './template.js';

/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').Item} Item */

/** @param {string} name @param {import('./game.js').NewId} newId @returns {Item} */
export const createItem = (name, newId) => ({ id: newId(), name: cleanName(name), picture: null, text: '', initial: 0, grants: [] });

/** @param {Game} game @param {Item} item @returns {Game} */
export const addItem = (game, item) => ({ ...game, items: [...game.items, item] });

/** @param {Game} game @param {string} id @param {(item: Item) => Item|null} change */
const changeItem = (game, id, change) => withFields(game, { items: mapSame(game.items, (item) => (item.id === id ? change(item) : item)) });

/** An empty name changes nothing. @param {Game} game @param {string} id @param {Partial<Pick<Item, 'name'|'picture'|'text'|'initial'>>} fields */
export const editItem = (game, id, { name, ...fields }) =>
  changeItem(game, id, (item) => withFields(item, name === undefined ? fields : { ...fields, name: cleanName(name) || item.name }));

/** The whole tile, without animation. @param {string} tilesetId @param {string} tileId @returns {import('./game.js').Cell} */
export const itemPicture = (tilesetId, tileId) => ({ tilesetId, tileId, count: 1, duration: DEFAULT_DURATION });

/** Puts a copy right behind the original. @param {Game} game @param {string} id @param {string} copyId */
export function duplicateItem(game, id, copyId) {
  const at = game.items.findIndex((item) => item.id === id);
  if (at < 0) return game;
  const original = game.items[at];
  return { ...game, items: game.items.toSpliced(at + 1, 0, { ...original, id: copyId, name: copyName(original.name) }) };
}

/** @param {Game} game @param {string} id @param {number} gap see moveEntry */
export const moveItem = (game, id, gap) => {
  const items = moveEntry(game.items, id, gap);
  return items.every((item, at) => item === game.items[at]) ? game : { ...game, items };
};

/** @param {string} id @returns {import('./template.js').Matches} */
const usesItem = (id) => (block) =>
  (block.kind === 'give' && block.itemId === id) || (block.kind === 'if' && block.target === 'player' && block.property === itemProperty(id));

/** Blocks that lose it. @param {Game} game @param {string} id */
export const countItemUses = (game, id) => sumOf(usesOf(game, usesItem(id)));

/** Blocks that mean it stay with an empty slot. @param {Game} game @param {string} id */
export const removeItem = (game, id) =>
  changeItem(changeBlocks(game, usesItem(id), (block) => (block.kind === 'give' ? { ...block, itemId: null } : withoutProperty(block))), id, () => null);

// What an item grants

/** Properties that an item can grant: "yes or no" of the player character. @param {Pick<Game, 'actors'|'playerId'>} game */
export const grantable = ({ actors, playerId }) =>
  (actors.find(({ id }) => id === playerId)?.properties ?? []).filter(({ initial }) => typeof initial === 'boolean');

/** @param {Game} game @param {string} id @param {string} propertyId */
export const toggleGrant = (game, id, propertyId) =>
  changeItem(game, id, (item) => {
    if (item.grants.includes(propertyId)) return { ...item, grants: item.grants.filter((entry) => entry !== propertyId) };
    return grantable(game).some((property) => property.id === propertyId) ? { ...item, grants: [...item.grants, propertyId] } : item;
  });

// Tiles in pictures

/** @param {Game} game @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
export function itemsWithTile({ items }, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return items.filter(({ picture }) => picture && matches(picture));
}

/** Pictures with the tile become empty. @param {Game} game @param {string} tilesetId @param {string} [tileId] */
export function emptyItems(game, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  return withFields(game, { items: mapSame(game.items, (item) => (item.picture && matches(item.picture) ? { ...item, picture: null } : item)) });
}

// In the running game

/** Numbers of all items at the beginning. @param {Pick<Game, 'items'>} game @returns {Record<string, number>} */
export const beginItems = ({ items }) => Object.fromEntries(items.map(({ id, initial }) => [id, initial]));

/** @param {number} count */
export const limitItems = (count) => Math.max(0, Math.min(MAX_ITEM_COUNT, count));

/** Something in the bag makes the property a "yes". @param {Pick<Game, 'items'>} game @param {Record<string, number>} counts @param {string} propertyId */
export const isGranted = ({ items }, counts, propertyId) => items.some(({ id, grants }) => counts[id] > 0 && grants.includes(propertyId));

/** What the bag shows: only what is there, in the order of the editor. @param {Pick<Game, 'items'>} game @param {Record<string, number>} counts */
export const bagOf = ({ items }, counts) => items.filter(({ id }) => counts[id] > 0).map((item) => ({ item, count: counts[item.id] }));

/** What the text box says about an item; one without a text shows at least its name. @param {Pick<Item, 'name'|'text'>} item */
export const textOf = ({ name, text }) => (text.trim() ? text : name);

/**
 * Where the choice in the bag goes. At the ends it stays; downwards an incomplete last row counts too.
 * @param {number} at
 * @param {number} count
 * @param {number} perRow
 * @param {import('./game.js').Direction} direction
 */
export function nextInBag(at, count, perRow, direction) {
  if (direction === 'left') return Math.max(0, at - 1);
  if (direction === 'right') return Math.min(count - 1, at + 1);
  if (direction === 'up') return at >= perRow ? at - perRow : at;
  const isLastRow = Math.floor(at / perRow) === Math.floor((count - 1) / perRow);
  return isLastRow ? at : Math.min(count - 1, at + perRow);
}
