// Logic of objects and characters: rules with nested blocks (decision 0056). Every function returns new rules, or the same if nothing changes.
import { isActor } from './game.js';
import { mapSame } from './list.js';

/** @typedef {import('./game.js').Block} Block */
/** @typedef {import('./game.js').Rule} Rule */
/** @typedef {import('./game.js').Template} Template */
/** @typedef {import('./game.js').NewId} NewId */
/** @typedef {{ ruleId: string, parentId: string|null, branch: 'then'|'else'|null, index: number }} Place  index: gap in the list as it is now, 0 = before the first block */
/** @typedef {'picture'|'direction'|'boolean'|'number'} ValueType */

export const MAX_MOVE = 200;
export const MIN_MOVE_TIME = 50;
export const MAX_MOVE_TIME = 600_000;
export const MIN_WAIT = 50;
export const MAX_WAIT = 600_000;
export const MAX_TEXT = 200;
export const MAX_NUMBER = 999_999;
export const MAX_DEPTH = 8;
/** Blocks per object, "Wenn" included. */
export const MAX_BLOCKS = 200;

/** A new block of each kind. The kinds are also listed in file.js (reading), play.js (running) and ui/logic-block.js (slots). */
const FRESH = {
  if: () => ({ target: 'self', property: null, compare: 'is', value: null, then: [], else: [] }),
  set: () => ({ target: 'self', property: null, mode: 'to', value: null }),
  say: () => ({ text: '' }),
  move: () => ({ target: 'player', direction: 'down', count: 1, duration: 250 }),
  wait: () => ({ duration: 1000 }),
  goto: () => ({ worldId: null, x: 0, y: 0, direction: 'down' }),
};

/** @param {Block['kind']} kind @param {string} id @returns {Block} */
export const createBlock = (kind, id) => /** @type {Block} */ ({ id, kind, ...FRESH[kind]() });

/** @param {string} id @returns {Rule} */
export const createRule = (id) => ({ id, trigger: { kind: 'talk' }, blocks: [] });

// Targets

const ALL = 'all:';
/** The target "every placed object or character of a template" in the world of the rule. @param {string} templateId */
export const allOf = (templateId) => ALL + templateId;
/** Id of the template, null for other targets. @param {string|null} target */
export const templateOf = (target) => (target?.startsWith(ALL) ? target.slice(ALL.length) : null);

// Goals

/** @typedef {import('./game.js').GotoBlock} GotoBlock */

/** The cell of its world that a goal means; it may lie outside. @param {Pick<import('./game.js').World, 'origin'>} world @param {import('./paint.js').Point} goal */
export const cellOfGoal = ({ origin }, { x, y }) => ({ x: x + origin.x, y: y + origin.y });

/** The other way round. @param {Pick<import('./game.js').World, 'id'|'origin'>} world @param {import('./paint.js').Point} cell */
export const goalAt = ({ id, origin }, { x, y }) => ({ worldId: id, x: x - origin.x, y: y - origin.y });

/** @template {Block} T @param {T} block @returns {T} */
export const withoutGoal = (block) => ({ ...block, worldId: null, x: 0, y: 0 });

// Walking through

/** Names of the lists inside a block. @param {Block} block @returns {('then'|'else')[]} */
export const branchesOf = (block) => (block.kind === 'if' ? ['then', 'else'] : []);

/**
 * Applies a change to every block, the inner ones first; null drops the block.
 * @param {Block[]} blocks
 * @param {(block: Block) => Block|null} change
 * @returns {Block[]}
 */
export const mapBlocks = (blocks, change) =>
  mapSame(blocks, (block) => {
    let next = /** @type {any} */ (block);
    for (const branch of branchesOf(block)) {
      const inner = mapBlocks(next[branch], change);
      if (inner !== next[branch]) next = { ...next, [branch]: inner };
    }
    return change(next);
  });

/** @param {Rule[]} rules @param {(block: Block) => Block|null} change */
const mapRules = (rules, change) =>
  mapSame(rules, (rule) => {
    const blocks = mapBlocks(rule.blocks, change);
    return blocks === rule.blocks ? rule : { ...rule, blocks };
  });

/** All blocks from top to bottom with their places. @param {Rule[]} rules @returns {Generator<{ block: Block, place: Place, depth: number }>} */
export function* allBlocks(rules) {
  /** @returns {Generator<{ block: Block, place: Place, depth: number }>} */
  function* walk(blocks, place, depth) {
    for (const [index, block] of blocks.entries()) {
      yield { block, place: { ...place, index }, depth };
      for (const branch of branchesOf(block)) yield* walk(block[branch], { ruleId: place.ruleId, parentId: block.id, branch }, depth + 1);
    }
  }
  for (const rule of rules) yield* walk(rule.blocks, { ruleId: rule.id, parentId: null, branch: null }, 1);
}

/** @param {Rule[]} rules */
export const countBlocks = (rules) => rules.length + [...allBlocks(rules)].length;

/** @param {Rule[]} rules @param {string} id */
export const findBlock = (rules, id) => [...allBlocks(rules)].find(({ block }) => block.id === id);

/** The rules as a list with one block, to walk through it and what it contains. @param {Block} block @returns {Rule[]} */
const alone = (block) => [{ ...createRule(''), blocks: [block] }];
/** @param {Block} block */
const heightOf = (block) => Math.max(...[...allBlocks(alone(block))].map(({ depth }) => depth));

// Blocks

/**
 * @param {Rule[]} rules
 * @param {Place} place
 * @param {Block} block
 * @returns {Rule[]} the same if the place does not exist or a limit would be exceeded
 */
export function insertBlock(rules, { ruleId, parentId, branch, index }, block) {
  const depth = parentId === null ? 0 : findBlock(rules, parentId)?.depth ?? 0;
  if (depth + heightOf(block) > MAX_DEPTH || countBlocks(rules) + [...allBlocks(alone(block))].length > MAX_BLOCKS) return rules;
  const insert = (/** @type {Block[]} */ list) => list.toSpliced(index, 0, block);
  return mapSame(rules, (rule) => {
    if (rule.id !== ruleId) return rule;
    if (parentId === null) return { ...rule, blocks: insert(rule.blocks) };
    const blocks = mapBlocks(rule.blocks, (entry) =>
      entry.id === parentId && branch && branchesOf(entry).includes(branch)
        ? { ...entry, [branch]: insert(/** @type {any} */ (entry)[branch]) }
        : entry,
    );
    return blocks === rule.blocks ? rule : { ...rule, blocks };
  });
}

/** @param {Rule[]} rules @param {string} id */
export const removeBlock = (rules, id) => mapRules(rules, (block) => (block.id === id ? null : block));

/** Not into itself. @param {Rule[]} rules @param {string} id @param {Place} place @returns {Rule[]} */
export function moveBlock(rules, id, place) {
  const found = findBlock(rules, id);
  if (!found || (place.parentId !== null && findBlock(alone(found.block), place.parentId))) return rules;
  const { place: from, block } = found;
  const isSameList = from.ruleId === place.ruleId && from.parentId === place.parentId && from.branch === place.branch;
  if (isSameList && (place.index === from.index || place.index === from.index + 1)) return rules;
  const index = isSameList && place.index > from.index ? place.index - 1 : place.index;
  const without = removeBlock(rules, id);
  const moved = insertBlock(without, { ...place, index }, block);
  return moved === without ? rules : moved;
}

/** @param {Rule[]} rules @param {string} id @param {object} fields @returns {Rule[]} */
export const changeBlock = (rules, id, fields) =>
  mapRules(rules, (block) =>
    block.id === id && Object.entries(fields).some(([key, value]) => /** @type {any} */ (block)[key] !== value)
      ? /** @type {Block} */ ({ ...block, ...fields })
      : block,
  );

// Rules

/** @param {Rule[]} rules @param {Rule} rule @param {number} [index] @returns {Rule[]} */
export const addRule = (rules, rule, index = rules.length) =>
  countBlocks(rules) < MAX_BLOCKS ? rules.toSpliced(index, 0, rule) : rules;

/** @param {Rule[]} rules @param {string} id */
export const removeRule = (rules, id) => mapSame(rules, (rule) => (rule.id === id ? null : rule));

/** @param {Rule[]} rules @param {string} id @param {number} gap see moveEntry, beyond the ends it counts as the end @returns {Rule[]} */
export function moveRule(rules, id, gap) {
  const from = rules.findIndex((rule) => rule.id === id);
  gap = Math.max(0, Math.min(rules.length, gap));
  if (from < 0 || gap === from || gap === from + 1) return rules;
  return rules.toSpliced(from, 1).toSpliced(gap > from ? gap - 1 : gap, 0, rules[from]);
}

/** @param {Rule[]} rules @param {string} id @param {import('./game.js').Trigger} trigger @returns {Rule[]} */
export const setTrigger = (rules, id, trigger) => mapSame(rules, (rule) => (rule.id === id ? { ...rule, trigger } : rule));

/** Everything gets a new id. @param {Rule[]} rules @param {NewId} newId @returns {Rule[]} */
export const copyRules = (rules, newId) =>
  rules.map((rule) => ({ ...rule, id: newId(), blocks: mapBlocks(rule.blocks, (block) => ({ ...block, id: newId() })) }));

// Properties

/** Properties that every object or every character has. @type {{ thing: Record<string, ValueType>, actor: Record<string, ValueType> }} */
const FIXED = { thing: { picture: 'picture', walkable: 'boolean' }, actor: { facing: 'direction', visible: 'boolean' } };
export const FIXED_IDS = Object.freeze(Object.values(FIXED).flatMap((types) => Object.keys(types)));

/** @param {Template} template */
const fixedOf = (template) => FIXED[isActor(template) ? 'actor' : 'thing'];
/** @param {Template} template */
export const fixedIdsOf = (template) => Object.keys(fixedOf(template));

/** @param {Template|undefined|null} template @param {string|null} property @returns {ValueType|null} null: it has no such property */
export function typeOfProperty(template, property) {
  if (!template || property === null) return null;
  const fixed = fixedOf(template);
  if (Object.hasOwn(fixed, property)) return fixed[property];
  const own = template.properties.find(({ id }) => id === property);
  return own ? /** @type {ValueType} */ (typeof own.initial) : null;
}

/** Without property and value; for a block that has none, nothing changes. @param {Block} block @returns {Block} */
export const withoutProperty = (block) =>
  'property' in block && block.property !== null ? { ...block, property: null, value: null, ...PLAIN[block.kind] } : block;

/** What a block falls back to if its property is no number. */
const PLAIN = { if: { compare: 'is' }, set: { mode: 'to' } };

/**
 * Fields of a block after choosing a property: with a value that fits.
 * @param {Block} block
 * @param {Template} template of the target
 * @param {string} property
 */
export function chooseProperty(block, template, property) {
  const type = typeOfProperty(template, property);
  const picture = isActor(template) ? null : template.picture;
  const value = { picture, direction: 'down', boolean: true, number: 0 }[/** @type {ValueType} */ (type)];
  return { property, value, ...PLAIN[/** @type {'if'|'set'} */ (block.kind)] };
}

/**
 * Fields of a block after choosing a target: the property stays if the new target has it too. The player cannot walk to itself.
 * @param {Block} block
 * @param {string} target
 * @param {Template|null} template of the target, null for the player
 */
export function chooseTarget(block, target, template) {
  if (block.kind === 'move' && target === 'player' && block.direction === 'toPlayer') return { target, direction: 'down' };
  if (!('property' in block) || typeOfProperty(template, block.property) !== null) return { target };
  const { property, value, ...rest } = /** @type {any} */ (withoutProperty(block));
  return { target, property, value, ...('compare' in rest ? { compare: rest.compare } : { mode: rest.mode }) };
}

/** @param {number} value whole, within the limits */
export const limitNumber = (value) => Math.max(-MAX_NUMBER, Math.min(MAX_NUMBER, Math.round(value)));

// Moving by keys

/**
 * The next place above or below a block: it goes into branches, out of them and from rule to rule. A branch without room for its
 * depth is passed over.
 * @param {Rule[]} rules
 * @param {string} id
 * @param {1|-1} way 1 = down
 * @returns {Place|null}
 */
export function nextPlace(rules, id, way) {
  const found = findBlock(rules, id);
  if (!found) return null;
  const { place, block, depth } = found;
  const { ruleId, parentId, branch, index } = place;
  const parent = /** @type {any} */ (parentId === null ? rules.find((rule) => rule.id === ruleId) : findBlock(rules, parentId)?.block);
  const list = /** @type {Block[]} */ (parentId === null ? parent.blocks : parent[/** @type {string} */ (branch)]);
  /** First or last gap of a list, seen from the direction of the movement. @param {Block[]} blocks */
  const entry = (blocks) => (way > 0 ? 0 : blocks.length);
  const neighbour = list[index + way];
  if (neighbour) {
    const inner = branchesOf(neighbour).at(way > 0 ? 0 : -1);
    if (inner && depth + heightOf(block) <= MAX_DEPTH) return { ruleId, parentId: neighbour.id, branch: inner, index: entry(/** @type {any} */ (neighbour)[inner]) };
    return { ...place, index: way > 0 ? index + 2 : index - 1 };
  }
  if (parentId !== null) {
    const branches = branchesOf(parent);
    const other = branches[branches.indexOf(/** @type {any} */ (branch)) + way];
    if (other) return { ruleId, parentId, branch: other, index: entry(parent[other]) };
    const outer = /** @type {{ place: Place }} */ (findBlock(rules, parentId)).place;
    return { ...outer, index: way > 0 ? outer.index + 1 : outer.index };
  }
  const rule = rules[rules.findIndex((candidate) => candidate.id === ruleId) + way];
  return rule ? { ruleId: rule.id, parentId: null, branch: null, index: entry(rule.blocks) } : null;
}
