// What only objects have: a picture and "begehbar". Everything else about templates is in template.js.
import { altersAnimation, showsTile } from './animation.js';
import { cleanName } from './game.js';
import { mapSame } from './list.js';
import { changeBlocks, changeTemplate, sumOf, usesOf, withFields } from './template.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./game.js').Thing} Thing */

/** @param {string} name @param {NewId} newId @returns {Thing} */
export const createThing = (name, newId) => ({
  id: newId(), name: cleanName(name), picture: null, isWalkable: false, properties: [], rules: [],
});

/** @param {Game} game @param {Thing} thing @returns {Game} */
export const addThing = (game, thing) => ({ ...game, things: [...game.things, thing] });

/** @param {Game} game @param {string} id @param {Partial<Pick<Thing, 'picture'|'isWalkable'>>} fields */
export const editThing = (game, id, fields) => changeTemplate(game, id, (/** @type {Thing} */ thing) => withFields(thing, fields));

// Pictures

/** @param {Cell|null} a @param {Cell|null} b */
export const showsSameTile = (a, b) => a === b || Boolean(a && b && a.tileId === b.tileId && a.tilesetId === b.tilesetId);

/** Also with the same animation. @param {Cell|null} a @param {Cell|null} b */
export const isSamePicture = (a, b) => showsSameTile(a, b) && a?.count === b?.count && a?.duration === b?.duration;

/** @param {(cell: Cell) => boolean} matches @returns {import('./template.js').Matches} */
const hasPicture = (matches) => (block) => 'property' in block && block.property === 'picture' && block.value !== null && matches(block.value);

/**
 * Objects whose picture or logic shows a matching cell; count: pictures in total.
 * @param {Game} game
 * @param {(cell: Cell) => boolean} matches
 * @returns {{ owners: (import('./game.js').Template|import('./game.js').Placed)[], count: number }}
 */
function picturesWith(game, matches) {
  const things = game.things.filter(({ picture }) => picture && matches(picture));
  const uses = usesOf(game, hasPicture(matches));
  return {
    owners: [...new Set([...things, ...uses.map(({ owner }) => owner.placed ?? owner.template)])],
    count: things.length + sumOf(uses),
  };
}

/** @param {Game} game @param {string} tilesetId @param {string} [tileId] without: any tile of the tileset */
export const picturesWithTile = (game, tilesetId, tileId) => picturesWith(game, showsTile(tilesetId, tileId));

/** @param {Game} before @param {Game} after @param {string} tilesetId */
export const thingsWithChangedAnimation = (before, after, tilesetId) => picturesWith(before, altersAnimation(before, after, tilesetId)).owners;

/** Pictures with the tile become empty. @param {Game} game @param {string} tilesetId @param {string} [tileId] */
export function emptyPictures(game, tilesetId, tileId) {
  const matches = showsTile(tilesetId, tileId);
  const emptied = changeBlocks(game, hasPicture(matches), (block) => /** @type {Block} */ ({ ...block, value: null }));
  return withFields(emptied, {
    things: mapSame(emptied.things, (thing) => (thing.picture && matches(thing.picture) ? { ...thing, picture: null } : thing)),
  });
}
