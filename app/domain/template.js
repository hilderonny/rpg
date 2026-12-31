// Templates and what is placed in worlds, for objects and characters alike (decisions 0020, 0057, 0058, 0067). Every function on a
// game returns a new one, or the same if nothing changes. As in world.js: a dialog can refer to something that is gone; then nothing
// changes.
import { MAX_NAME_LENGTH, cleanName, copyName, isActor } from './game.js';
import { mapSame } from './list.js';
import { allBlocks, allOf, copyRules, mapBlocks, templateOf, withoutGoal, withoutProperty } from './logic.js';
import { contains, linePoints } from './paint.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Game} Game */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {import('./game.js').Placed} Placed */
/** @typedef {import('./game.js').Rule} Rule */
/** @typedef {import('./game.js').Template} Template */
/** @typedef {import('./game.js').World} World */
/** @typedef {import('./paint.js').Point} Point */
/** @typedef {Pick<Game, 'things'|'actors'|'playerId'|'items'>} Templates */
/** Where a rule belongs to. @typedef {{ template: Template, world: World|null, placed: Placed|null }} Owner  world, placed: null for the logic of a template */
/** @typedef {(block: Block, owner: Owner) => boolean} Matches */

/** @param {Pick<Templates, 'things'|'actors'>} game @param {string|undefined} id @returns {Template|undefined} */
export const templateById = ({ things, actors }, id) => things.find((entry) => entry.id === id) ?? actors.find((entry) => entry.id === id);

/** @template T @param {T} old @param {Partial<T>} fields @returns {T} the same if nothing changes */
export const withFields = (old, fields) =>
  Object.entries(fields).every(([key, value]) => /** @type {any} */ (old)[key] === value) ? old : { ...old, ...fields };

/** @param {Game} game @param {(template: any) => any} change null drops the template */
const changeTemplates = (game, change) => withFields(game, { things: mapSame(game.things, change), actors: mapSame(game.actors, change) });
/** @template {Template} T @param {Game} game @param {string} id @param {(template: T) => T|null} change */
export const changeTemplate = (game, id, change) => changeTemplates(game, (entry) => (entry.id === id ? change(entry) : entry));
/** @param {Game} game @param {(placed: Placed, world: World) => Placed|null} change */
export const changeAllPlaced = (game, change) =>
  withFields(game, {
    worlds: mapSame(game.worlds, (world) => withFields(world, { placed: mapSame(world.placed, (placed) => change(placed, world)) })),
  });
/** @param {Game} game @param {string} worldId @param {string} id @param {(placed: Placed) => Placed|null} change */
const changePlaced = (game, worldId, id, change) =>
  changeAllPlaced(game, (placed, world) => (world.id === worldId && placed.id === id ? change(placed) : placed));

// Blocks of the whole game

/** The template of what a target means; for the player its character; null for an empty target or one that is gone. @param {Templates} game @param {Pick<Owner, 'template'> & { world: Pick<World, 'placed'>|null }} owner @param {string|null} target @returns {Template|null} */
export function templateOfTarget(game, { template, world }, target) {
  if (target === 'self') return template;
  if (target === 'player') return game.actors.find(({ id }) => id === game.playerId) ?? null;
  const id = templateOf(target) ?? world?.placed.find((entry) => entry.id === target)?.thingId;
  return templateById(game, id) ?? null;
}

/** All rules that are stored somewhere, with their owners. @param {Game} game @returns {Generator<{ rules: Rule[], owner: Owner }>} */
function* allRules(game) {
  for (const template of [...game.things, ...game.actors]) yield { rules: template.rules, owner: { template, world: null, placed: null } };
  for (const world of game.worlds) {
    for (const placed of world.placed) {
      if (placed.rules) yield { rules: placed.rules, owner: { template: /** @type {Template} */ (templateById(game, placed.thingId)), world, placed } };
    }
  }
}

/** Blocks that match, by owner. @param {Game} game @param {Matches} matches */
export const usesOf = (game, matches) =>
  [...allRules(game)]
    .map(({ rules, owner }) => ({ owner, count: [...allBlocks(rules)].filter(({ block }) => matches(block, owner)).length }))
    .filter(({ count }) => count > 0);

/** @param {{ count: number }[]} uses */
export const sumOf = (uses) => uses.reduce((sum, { count }) => sum + count, 0);

/** @param {Game} game @param {Matches} matches @param {(block: Block) => Block} change @param {(rule: Rule, owner: Owner) => Rule} [changeRule] */
export function changeBlocks(game, matches, change, changeRule = (rule) => rule) {
  const rulesOf = (/** @type {Rule[]} */ rules, /** @type {Owner} */ owner) =>
    mapSame(rules, (rule) => {
      const blocks = mapBlocks(rule.blocks, (block) => (matches(block, owner) ? change(block) : block));
      return changeRule(withFields(rule, { blocks }), owner);
    });
  // Both look at the game as it was
  const { things, actors } = changeTemplates(game, (template) => withFields(template, { rules: rulesOf(template.rules, { template, world: null, placed: null }) }));
  const { worlds } = changeAllPlaced(game, (placed, world) =>
    placed.rules
      ? withFields(placed, { rules: rulesOf(placed.rules, { template: /** @type {Template} */ (templateById(game, placed.thingId)), world, placed }) })
      : placed,
  );
  return withFields(game, { things, actors, worlds });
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

/** @param {Game} game @param {string} id @param {string} name */
export const renameTemplate = (game, id, name) => changeTemplate(game, id, (template) => withFields(template, { name: cleanName(name) }));

/** Puts a copy right behind the original. @param {Game} game @param {string} id @param {string} copyId @returns {Game} */
export const duplicateTemplate = (game, id, copyId) =>
  withFields(game, { things: withCopy(game.things, id, copyId), actors: withCopy(game.actors, id, copyId) });
/** @template {Template} T @param {T[]} list @param {string} id @param {string} copyId @returns {T[]} the same without the original */
const withCopy = (list, id, copyId) =>
  list.some((entry) => entry.id === id)
    ? list.flatMap((entry) => (entry.id === id ? [entry, { ...entry, id: copyId, name: copyName(entry.name) }] : [entry]))
    : list;

/** @param {string} templateId @returns {Matches} */
const targetsTemplate = (templateId) => (block, { template, world }) =>
  'target' in block && template.id !== templateId &&
  (block.target === allOf(templateId) || Boolean(world?.placed.some((entry) => entry.id === block.target && entry.thingId === templateId)));

/** What goes or gets empty with a template. @param {Game} game @param {string} id */
export const countTemplateUses = (game, id) => ({
  placed: game.worlds.reduce((sum, { placed }) => sum + placed.filter(({ thingId }) => thingId === id).length, 0),
  blocks: sumOf(usesOf(game, targetsTemplate(id))),
});

/** With all placed ones; blocks that mean them lose their target. @param {Game} game @param {string} id */
export const removeTemplate = (game, id) =>
  changeAllPlaced(
    changeTemplate(changeBlocks(game, targetsTemplate(id), withoutTarget), id, () => null),
    (placed) => (placed.thingId === id ? null : placed),
  );

/** @param {Block} block @returns {Block} */
const withoutTarget = (block) => /** @type {Block} */ ({ ...withoutProperty(block), target: null });

/** @param {Game} game @param {string} id @param {(rules: Rule[]) => Rule[]} edit */
export const editRules = (game, id, edit) => changeTemplate(game, id, (template) => withFields(template, { rules: edit(template.rules) }));

// Properties of templates

/** @param {Game} game @param {string} id @param {import('./game.js').Property} property @returns {Game} */
export const addProperty = (game, id, property) =>
  changeTemplate(game, id, (template) => ({ ...template, properties: [...template.properties, { ...property, name: cleanName(property.name) }] }));

/** @param {Game} game @param {string} id @param {string} propertyId @param {{ name?: string, initial?: boolean|number }} fields */
export function editProperty(game, id, propertyId, { name, ...rest }) {
  const fields = name === undefined ? rest : { ...rest, name: cleanName(name) };
  return changeTemplate(game, id, (template) =>
    withFields(template, { properties: mapSame(template.properties, (entry) => (entry.id === propertyId ? withFields(entry, fields) : entry)) }),
  );
}

/** A copy of a template has properties with the same ids. @param {Game} game @param {string} templateId @param {string} propertyId @returns {Matches} */
const usesProperty = (game, templateId, propertyId) => (block, owner) =>
  'property' in block && block.property === propertyId && templateOfTarget(game, owner, block.target)?.id === templateId;

/** @param {Rule} rule @param {Owner} owner @param {string} templateId @param {string} propertyId */
const waitsForProperty = ({ trigger }, { template }, templateId, propertyId) =>
  template.id === templateId && trigger.kind === 'change' && trigger.propertyId === propertyId;

/** What a property takes with it. blocks: with "Wenn"; placed: objects with a value of their own; items: those that grant it. @param {Game} game @param {string} templateId @param {string} propertyId */
export const countPropertyUses = (game, templateId, propertyId) => ({
  blocks:
    sumOf(usesOf(game, usesProperty(game, templateId, propertyId))) +
    [...allRules(game)].flatMap(({ rules, owner }) => rules.filter((rule) => waitsForProperty(rule, owner, templateId, propertyId))).length,
  placed: game.worlds
    .flatMap(({ placed }) => placed)
    .filter((entry) => entry.thingId === templateId && Object.hasOwn(entry.values, propertyId)).length,
  items: templateId === game.playerId ? game.items.filter(({ grants }) => grants.includes(propertyId)).length : 0,
});

/** Blocks with it stay with an empty slot. @param {Game} game @param {string} templateId @param {string} propertyId */
export function removeProperty(game, templateId, propertyId) {
  const cleaned = changeBlocks(game, usesProperty(game, templateId, propertyId), withoutProperty, (rule, owner) =>
    waitsForProperty(rule, owner, templateId, propertyId) ? { ...rule, trigger: { kind: 'change', propertyId: null } } : rule,
  );
  const without = changeTemplate(cleaned, templateId, (template) =>
    withFields(template, { properties: mapSame(template.properties, (entry) => (entry.id === propertyId ? null : entry)) }),
  );
  const ungranted = templateId === game.playerId ? withoutGrants(without, (id) => id === propertyId) : without;
  return changeAllPlaced(ungranted, (placed) => {
    if (placed.thingId !== templateId || !Object.hasOwn(placed.values, propertyId)) return placed;
    const { [propertyId]: gone, ...values } = placed.values;
    return { ...placed, values };
  });
}

/** Items stop granting these properties. @param {Game} game @param {(propertyId: string) => boolean} matches */
export const withoutGrants = (game, matches) =>
  withFields(game, { items: mapSame(game.items, (item) => (item.grants.some(matches) ? { ...item, grants: item.grants.filter((id) => !matches(id)) } : item)) });

// Placed objects

/** @param {World} world @param {Point} cell */
export const placedAt = (world, { x, y }) => world.placed.find((placed) => placed.x === x && placed.y === y);

/**
 * Values that every template has beside its own properties and a placed one can override, as properties without names.
 * @param {Template} template
 * @returns {{ id: string, initial: any }[]}
 */
export const fixedProperties = (template) =>
  isActor(template) ? [{ id: 'facing', initial: template.facing }, { id: 'look', initial: template.looks[0].id }, { id: 'visible', initial: template.isVisible }] : [];

/** Indexes of the cells that nobody can walk on at the beginning, because of an object or a character. @param {Templates} game @param {World} world */
export function solidCells(game, { placed, width }) {
  const templates = new Map([...game.things, ...game.actors].map((entry) => [entry.id, entry]));
  const isSolid = (/** @type {Placed} */ entry) => {
    const template = /** @type {Template} */ (templates.get(entry.thingId));
    return isActor(template) ? valueOf(entry, { id: 'visible', initial: template.isVisible }) === true : !template.isWalkable;
  };
  return new Set(placed.filter(isSolid).map(({ x, y }) => y * width + x));
}

/** "Tür 3" after "Tür 2". The first character has the plain name, because players see it (decision 0069). @param {World} world @param {Template} template */
function nextName({ placed }, template) {
  const { name } = template;
  const isPlain = isActor(template);
  const numbers = placed.map((entry) => {
    if (isPlain && entry.name === name) return 1;
    return entry.name.startsWith(`${name} `) ? Number(entry.name.slice(name.length + 1)) : 0;
  });
  const number = Math.max(0, ...numbers.filter(Number.isInteger)) + 1;
  if (isPlain && number === 1) return name;
  return name.slice(0, MAX_NAME_LENGTH - ` ${number}`.length).trimEnd() + ` ${number}`;
}

/**
 * Places one on every free cell of a line through all points.
 * @param {Game} game
 * @param {string} worldId
 * @param {string} templateId
 * @param {Point[]} points
 * @param {NewId} newId
 * @returns {Game} the same one if nothing changes
 */
export function placeTemplate(game, worldId, templateId, points, newId) {
  const template = templateById(game, templateId);
  if (!template) return game;
  return withFields(game, {
    worlds: mapSame(game.worlds, (world) => {
      if (world.id !== worldId) return world;
      let next = world;
      for (const { x, y } of linePoints(points)) {
        if (!contains(world, { x, y }) || placedAt(next, { x, y })) continue;
        const placed = { id: newId(), thingId: templateId, name: nextName(next, template), x, y, values: {}, rules: null };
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

/** The value of the template is not stored. @param {Game} game @param {string} worldId @param {string} id @param {string} propertyId @param {import('./game.js').Value} value */
export const setValue = (game, worldId, id, propertyId, value) =>
  changePlaced(game, worldId, id, (placed) => {
    const template = templateById(game, placed.thingId);
    const property = template && [...fixedProperties(template), ...template.properties].find((entry) => entry.id === propertyId);
    if (!property || valueOf(placed, property) === value) return placed;
    const { [propertyId]: old, ...values } = placed.values;
    return { ...placed, values: value === property.initial ? values : { ...values, [propertyId]: value } };
  });

/** What a placed object begins with. @param {Pick<Placed, 'values'>} placed @param {{ id: string, initial: any }} property */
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
    const { rules } = /** @type {Template} */ (templateById(game, placed.thingId));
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
