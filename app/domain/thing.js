// Objects as templates and placed in worlds (decisions 0020, 0057, 0058). Every function on a game returns a new one, or the same
// if nothing changes. As in world.js: a dialog can refer to something that is gone; then nothing changes.
import { altersAnimation, showsTile } from './animation.js';
import { MAX_NAME_LENGTH, cleanName, copyName } from './game.js';
import { mapSame } from './list.js';
import { allBlocks, allOf, copyRules, mapBlocks, templateOf, withoutGoal, withoutProperty } from './logic.js';
import { contains, linePoints } from './paint.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Cell} Cell */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./game.js').Placed} Placed */
/** @typedef {import('./game.js').Rule} Rule */
/** @typedef {import('./game.js').Thing} Thing */
/** @typedef {import('./game.js').World} World */
/** @typedef {import('./paint.js').Point} Point */
/** Where a rule belongs to. @typedef {{ thing: Thing, world: World|null, placed: Placed|null }} Owner  world, placed: null for the logic of a template */
/** @typedef {(block: Block, owner: Owner) => boolean} Matches */

/** @param {Game} game @param {string} id @returns {Thing|undefined} */
const thingOf = (game, id) => game.things.find((thing) => thing.id === id);

/** @template T @param {T} old @param {Partial<T>} fields @returns {T} the same if nothing changes */
const withFields = (old, fields) =>
  Object.entries(fields).every(([key, value]) => /** @type {any} */ (old)[key] === value) ? old : { ...old, ...fields };

/** @param {Game} game @param {(thing: Thing) => Thing|null} change */
const changeThings = (game, change) => withFields(game, { things: mapSame(game.things, change) });
/** @param {Game} game @param {string} id @param {(thing: Thing) => Thing|null} change */
const changeThing = (game, id, change) => changeThings(game, (thing) => (thing.id === id ? change(thing) : thing));
/** @param {Game} game @param {(placed: Placed, world: World) => Placed|null} change */
const changeAllPlaced = (game, change) =>
  withFields(game, {
    worlds: mapSame(game.worlds, (world) => withFields(world, { placed: mapSame(world.placed, (placed) => change(placed, world)) })),
  });
/** @param {Game} game @param {string} worldId @param {string} id @param {(placed: Placed) => Placed|null} change */
const changePlaced = (game, worldId, id, change) =>
  changeAllPlaced(game, (placed, world) => (world.id === worldId && placed.id === id ? change(placed) : placed));

// Blocks of the whole game

/** The template of what a target means; null for the player, an empty target or one that is gone. @param {Thing[]} things @param {Pick<Owner, 'thing'> & { world: Pick<World, 'placed'>|null }} owner @param {string|null} target */
export function thingOfTarget(things, { thing, world }, target) {
  if (target === 'self') return thing;
  const all = templateOf(target);
  if (all !== null) return things.find(({ id }) => id === all) ?? null;
  const placed = world?.placed.find(({ id }) => id === target);
  return (placed && things.find(({ id }) => id === placed.thingId)) ?? null;
}

/** All rules that are stored somewhere, with their owners. @param {Game} game @returns {Generator<{ rules: Rule[], owner: Owner }>} */
function* allRules(game) {
  for (const thing of game.things) yield { rules: thing.rules, owner: { thing, world: null, placed: null } };
  for (const world of game.worlds) {
    for (const placed of world.placed) {
      if (placed.rules) yield { rules: placed.rules, owner: { thing: /** @type {Thing} */ (thingOf(game, placed.thingId)), world, placed } };
    }
  }
}

/** Blocks that match, by owner. @param {Game} game @param {Matches} matches */
const usesOf = (game, matches) =>
  [...allRules(game)]
    .map(({ rules, owner }) => ({ owner, count: [...allBlocks(rules)].filter(({ block }) => matches(block, owner)).length }))
    .filter(({ count }) => count > 0);

/** @param {{ count: number }[]} uses */
const sumOf = (uses) => uses.reduce((sum, { count }) => sum + count, 0);

/** @param {Game} game @param {Matches} matches @param {(block: Block) => Block} change @param {(rule: Rule, owner: Owner) => Rule} [changeRule] */
function changeBlocks(game, matches, change, changeRule = (rule) => rule) {
  const rulesOf = (/** @type {Rule[]} */ rules, /** @type {Owner} */ owner) =>
    mapSame(rules, (rule) => {
      const blocks = mapBlocks(rule.blocks, (block) => (matches(block, owner) ? change(block) : block));
      return changeRule(withFields(rule, { blocks }), owner);
    });
  // Both look at the game as it was
  const things = mapSame(game.things, (thing) => withFields(thing, { rules: rulesOf(thing.rules, { thing, world: null, placed: null }) }));
  const { worlds } = changeAllPlaced(game, (placed, world) =>
    placed.rules
      ? withFields(placed, { rules: rulesOf(placed.rules, { thing: /** @type {Thing} */ (thingOf(game, placed.thingId)), world, placed }) })
      : placed,
  );
  return withFields(game, { things, worlds });
}

// Goals of "Öffne Welt"

/** Blocks that open the world. isMeant: only with such a place, which counts from the origin. @param {string} worldId @param {(place: Point) => boolean} isMeant @returns {Matches} */
const opens = (worldId, isMeant) => (block) => block.kind === 'goto' && block.worldId === worldId && isMeant(block);

/** @param {Game} game @param {string} worldId @param {(place: Point) => boolean} [isMeant] see opens */
export const countGoals = (game, worldId, isMeant = () => true) => sumOf(usesOf(game, opens(worldId, isMeant)));

/** @param {Game} game @param {string} worldId @param {(place: Point) => boolean} [isMeant] see opens */
export const emptyGoals = (game, worldId, isMeant = () => true) => changeBlocks(game, opens(worldId, isMeant), withoutGoal);

/** For a copy of a world: portals within the original stay within the copy. @param {Game} game @param {string} worldId @param {string} copyId */
export const turnGoals = (game, worldId, copyId) =>
  changeBlocks(
    game,
    (block, owner) => owner.world?.id === copyId && opens(worldId, () => true)(block, owner),
    (block) => /** @type {Block} */ ({ ...block, worldId: copyId }),
  );

// Templates

/** @param {string} name @param {NewId} newId @returns {Thing} */
export const createThing = (name, newId) => ({
  id: newId(), name: cleanName(name), picture: null, isWalkable: false, properties: [], rules: [],
});

/** @param {Game} game @param {Thing} thing @returns {Game} */
export const addThing = (game, thing) => ({ ...game, things: [...game.things, thing] });

/** @param {Game} game @param {string} id @param {string} name */
export const renameThing = (game, id, name) => changeThing(game, id, (thing) => withFields(thing, { name: cleanName(name) }));

/** Puts a copy right behind the original. @param {Game} game @param {string} id @param {string} copyId @returns {Game} */
export const duplicateThing = (game, id, copyId) =>
  thingOf(game, id)
    ? {
        ...game,
        things: game.things.flatMap((thing) => (thing.id === id ? [thing, { ...thing, id: copyId, name: copyName(thing.name) }] : [thing])),
      }
    : game;

/** @param {string} thingId @returns {Matches} */
const targetsThing = (thingId) => (block, { thing, world }) =>
  'target' in block && thing.id !== thingId &&
  (block.target === allOf(thingId) || Boolean(world?.placed.some((entry) => entry.id === block.target && entry.thingId === thingId)));

/** What goes or gets empty with a template. @param {Game} game @param {string} id */
export const countThingUses = (game, id) => ({
  placed: game.worlds.reduce((sum, { placed }) => sum + placed.filter(({ thingId }) => thingId === id).length, 0),
  blocks: sumOf(usesOf(game, targetsThing(id))),
});

/** With all placed ones; blocks that mean them lose their target. @param {Game} game @param {string} id */
export const removeThing = (game, id) =>
  changeAllPlaced(
    changeThing(changeBlocks(game, targetsThing(id), withoutTarget), id, () => null),
    (placed) => (placed.thingId === id ? null : placed),
  );

/** @param {Block} block @returns {Block} */
const withoutTarget = (block) => /** @type {Block} */ ({ ...withoutProperty(block), target: null });

/** @param {Game} game @param {string} id @param {Partial<Pick<Thing, 'picture'|'isWalkable'>>} fields */
export const editThing = (game, id, fields) => changeThing(game, id, (thing) => withFields(thing, fields));

/** @param {Game} game @param {string} id @param {(rules: Rule[]) => Rule[]} edit */
export const editRules = (game, id, edit) => changeThing(game, id, (thing) => withFields(thing, { rules: edit(thing.rules) }));

// Properties of templates

/** @param {Game} game @param {string} id @param {import('./game.js').Property} property @returns {Game} */
export const addProperty = (game, id, property) =>
  changeThing(game, id, (thing) => ({ ...thing, properties: [...thing.properties, { ...property, name: cleanName(property.name) }] }));

/** @param {Game} game @param {string} id @param {string} propertyId @param {{ name?: string, initial?: boolean|number }} fields */
export function editProperty(game, id, propertyId, { name, ...rest }) {
  const fields = name === undefined ? rest : { ...rest, name: cleanName(name) };
  return changeThing(game, id, (thing) =>
    withFields(thing, { properties: mapSame(thing.properties, (entry) => (entry.id === propertyId ? withFields(entry, fields) : entry)) }),
  );
}

/** A copy of a template has properties with the same ids. @param {Game} game @param {string} thingId @param {string} propertyId @returns {Matches} */
const usesProperty = (game, thingId, propertyId) => (block, owner) =>
  'property' in block && block.property === propertyId && thingOfTarget(game.things, owner, block.target)?.id === thingId;

/** @param {Rule} rule @param {Owner} owner @param {string} thingId @param {string} propertyId */
const waitsForProperty = ({ trigger }, { thing }, thingId, propertyId) =>
  thing.id === thingId && trigger.kind === 'change' && trigger.propertyId === propertyId;

/** What a property takes with it. blocks: with "Wenn"; placed: objects with a value of their own. @param {Game} game @param {string} thingId @param {string} propertyId */
export const countPropertyUses = (game, thingId, propertyId) => ({
  blocks:
    sumOf(usesOf(game, usesProperty(game, thingId, propertyId))) +
    [...allRules(game)].flatMap(({ rules, owner }) => rules.filter((rule) => waitsForProperty(rule, owner, thingId, propertyId))).length,
  placed: game.worlds
    .flatMap(({ placed }) => placed)
    .filter((entry) => entry.thingId === thingId && Object.hasOwn(entry.values, propertyId)).length,
});

/** Blocks with it stay with an empty slot. @param {Game} game @param {string} thingId @param {string} propertyId */
export function removeProperty(game, thingId, propertyId) {
  const cleaned = changeBlocks(game, usesProperty(game, thingId, propertyId), withoutProperty, (rule, owner) =>
    waitsForProperty(rule, owner, thingId, propertyId) ? { ...rule, trigger: { kind: 'change', propertyId: null } } : rule,
  );
  const without = changeThing(cleaned, thingId, (thing) =>
    withFields(thing, { properties: mapSame(thing.properties, (entry) => (entry.id === propertyId ? null : entry)) }),
  );
  return changeAllPlaced(without, (placed) => {
    if (placed.thingId !== thingId || !Object.hasOwn(placed.values, propertyId)) return placed;
    const { [propertyId]: gone, ...values } = placed.values;
    return { ...placed, values };
  });
}

// Placed objects

/** @param {World} world @param {Point} cell */
export const placedAt = (world, { x, y }) => world.placed.find((placed) => placed.x === x && placed.y === y);

/** Indexes of the cells with an object that nobody can walk on at the beginning. @param {Thing[]} things @param {World} world */
export function solidCells(things, { placed, width }) {
  const solid = new Set(things.filter(({ isWalkable }) => !isWalkable).map(({ id }) => id));
  return new Set(placed.filter(({ thingId }) => solid.has(thingId)).map(({ x, y }) => y * width + x));
}

/** "Tür 3" after "Tür 2". @param {World} world @param {Thing} thing */
function nextName({ placed }, { name }) {
  const numbers = placed.map((entry) => (entry.name.startsWith(`${name} `) ? Number(entry.name.slice(name.length + 1)) : 0));
  const suffix = ` ${Math.max(0, ...numbers.filter(Number.isInteger)) + 1}`;
  return name.slice(0, MAX_NAME_LENGTH - suffix.length).trimEnd() + suffix;
}

/**
 * Places one on every free cell of a line through all points.
 * @param {Game} game
 * @param {string} worldId
 * @param {string} thingId
 * @param {Point[]} points
 * @param {NewId} newId
 * @returns {Game} the same one if nothing changes
 */
export function placeThings(game, worldId, thingId, points, newId) {
  const thing = thingOf(game, thingId);
  if (!thing) return game;
  return withFields(game, {
    worlds: mapSame(game.worlds, (world) => {
      if (world.id !== worldId) return world;
      let next = world;
      for (const { x, y } of linePoints(points)) {
        if (!contains(world, { x, y }) || placedAt(next, { x, y })) continue;
        const placed = { id: newId(), thingId, name: nextName(next, thing), x, y, values: {}, rules: null };
        next = { ...next, placed: [...next.placed, placed] };
      }
      return next;
    }),
  });
}

/** Only to a free cell. @param {Game} game @param {string} worldId @param {string} id @param {Point} cell */
export const movePlaced = (game, worldId, id, { x, y }) =>
  changeAllPlaced(game, (placed, world) =>
    world.id === worldId && placed.id === id && contains(world, { x, y }) && !placedAt(world, { x, y }) ? { ...placed, x, y } : placed,
  );

/** @param {Game} game @param {string} worldId @param {string} id @param {string} name */
export const renamePlaced = (game, worldId, id, name) =>
  changePlaced(game, worldId, id, (placed) => withFields(placed, { name: cleanName(name) || placed.name }));

/** The value of the template is not stored. @param {Game} game @param {string} worldId @param {string} id @param {string} propertyId @param {boolean|number} value */
export const setValue = (game, worldId, id, propertyId, value) =>
  changePlaced(game, worldId, id, (placed) => {
    const property = thingOf(game, placed.thingId)?.properties.find((entry) => entry.id === propertyId);
    if (!property || valueOf(placed, property) === value) return placed;
    const { [propertyId]: old, ...values } = placed.values;
    return { ...placed, values: value === property.initial ? values : { ...values, [propertyId]: value } };
  });

/** What a placed object begins with. @param {Pick<Placed, 'values'>} placed @param {import('./game.js').Property} property */
export const valueOf = ({ values }, { id, initial }) => (Object.hasOwn(values, id) ? values[id] : initial);

/** @param {string} worldId @param {string} id @returns {Matches} other objects that mean it */
const targetsPlaced = (worldId, id) => (block, { world, placed }) =>
  'target' in block && block.target === id && world?.id === worldId && placed?.id !== id;

/** Blocks of other objects that mean it. @param {Game} game @param {string} worldId @param {string} id */
export const countPlacedUses = (game, worldId, id) => sumOf(usesOf(game, targetsPlaced(worldId, id)));

/** @param {Game} game @param {string} worldId @param {string} id */
export const removePlaced = (game, worldId, id) =>
  changePlaced(changeBlocks(game, targetsPlaced(worldId, id), withoutTarget), worldId, id, () => null);

/**
 * The first edit gives a placed object its own logic, as a copy of that of the template with new ids.
 * @param {Game} game
 * @param {string} worldId
 * @param {string} id
 * @param {(rules: Rule[]) => Rule[]} edit
 * @param {NewId} newId
 */
export const editPlacedRules = (game, worldId, id, edit, newId) =>
  changePlaced(game, worldId, id, (placed) => {
    if (placed.rules) return withFields(placed, { rules: edit(placed.rules) });
    const { rules } = /** @type {Thing} */ (thingOf(game, placed.thingId));
    const edited = edit(rules);
    return edited === rules ? placed : { ...placed, rules: copyRules(edited, newId) };
  });

/** Back to the logic of the template. @param {Game} game @param {string} worldId @param {string} id */
export const dropRules = (game, worldId, id) => changePlaced(game, worldId, id, (placed) => withFields(placed, { rules: null }));

/** Blocks whose target was in the one list and is not in the other. @param {Placed[]} kept @param {Placed[]} before @returns {(block: Block) => boolean} */
function targetsMissing(kept, before) {
  const lost = new Set(before.map(({ id }) => id));
  for (const { id } of kept) lost.delete(id);
  return (block) => 'target' in block && block.target !== null && lost.has(block.target);
}

/** Blocks of the remaining objects that shiftPlaced empties. @param {World} world @param {number} byX @param {number} byY @param {{ width: number, height: number }} size */
export function countCutTargets({ placed }, byX, byY, size) {
  const kept = placed.filter(({ x, y }) => contains(size, { x: x + byX, y: y + byY }));
  const isLost = targetsMissing(kept, placed);
  return kept.flatMap(({ rules }) => [...allBlocks(rules ?? [])]).filter(({ block }) => isLost(block)).length;
}

/** For another size of the world: what lies outside goes, with the targets that mean it. @param {World} world @param {number} byX @param {number} byY @param {{ width: number, height: number }} size @returns {Placed[]} */
export function shiftPlaced({ placed }, byX, byY, size) {
  const moved = placed.map((entry) => ({ ...entry, x: entry.x + byX, y: entry.y + byY }));
  const kept = moved.filter((entry) => contains(size, entry));
  if (kept.length === moved.length) return kept;
  const isLost = targetsMissing(kept, moved);
  const clean = (/** @type {Block} */ block) => (isLost(block) ? withoutTarget(block) : block);
  return kept.map((entry) => ({
    ...entry, rules: entry.rules && entry.rules.map((rule) => ({ ...rule, blocks: mapBlocks(rule.blocks, clean) })),
  }));
}

// Pictures

/** @param {Cell|null} a @param {Cell|null} b */
export const showsSameTile = (a, b) => a === b || Boolean(a && b && a.tileId === b.tileId && a.tilesetId === b.tilesetId);

/** Also with the same animation. @param {Cell|null} a @param {Cell|null} b */
export const isSamePicture = (a, b) => showsSameTile(a, b) && a?.count === b?.count && a?.duration === b?.duration;

/** @param {(cell: Cell) => boolean} matches @returns {Matches} */
const hasPicture = (matches) => (block) => 'property' in block && block.property === 'picture' && block.value !== null && matches(block.value);

/**
 * Objects whose picture or logic shows a matching cell; count: pictures in total.
 * @param {Game} game
 * @param {(cell: Cell) => boolean} matches
 * @returns {{ owners: (Thing|Placed)[], count: number }}
 */
function picturesWith(game, matches) {
  const things = game.things.filter(({ picture }) => picture && matches(picture));
  const uses = usesOf(game, hasPicture(matches));
  return {
    owners: [...new Set([...things, ...uses.map(({ owner }) => owner.placed ?? owner.thing)])],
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
  return changeThings(
    changeBlocks(game, hasPicture(matches), (block) => /** @type {Block} */ ({ ...block, value: null })),
    (thing) => (thing.picture && matches(thing.picture) ? { ...thing, picture: null } : thing),
  );
}
