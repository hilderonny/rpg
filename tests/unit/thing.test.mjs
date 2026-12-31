import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../app/domain/game.js';
import { allOf, createBlock, createRule } from '../../app/domain/logic.js';
import {
  addProperty, countCutTargets, countPlacedUses, countPropertyUses, countTemplateUses, dropRules, duplicateTemplate, editPlacedRules, editProperty,
  editRules, movePlaced, placeTemplate, removePlaced, removeProperty, removeTemplate, renamePlaced, setValue, valueOf,
} from '../../app/domain/template.js';
import { addThing, createThing, editThing, picturesWithTile, thingsWithChangedAnimation } from '../../app/domain/thing.js';
import { moveTile, removeTile, removeTileset } from '../../app/domain/tileset.js';
import { addWorld, countCutGoals, countLostCells, countWorldGoals, createWorld, duplicateWorld, removeWorld, resizeWorld } from '../../app/domain/world.js';

const counter = (prefix) => {
  let count = 0;
  return () => `${prefix}${++count}`;
};
const cell = (tileId, count = 1) => ({ tilesetId: 'set', tileId, count, duration: 250 });
const set = (id, target, property, value) => ({ ...createBlock('set', id), target, property, value });
const row = (...xs) => xs.map((x) => ({ x, y: 1 }));

/** World w (6 x 3) with "Tür 1" p1 at 1/1, "Tür 2" p2 at 2/1 and "Knopf 1" q1 at 4/1, which opens Tür 1. */
function start() {
  const tiles = ['a', 'b', 'c'].map((id) => ({ id, pixels: new Uint8Array(64) }));
  let game = { ...createGame('Test', () => 'g'), tilesets: [{ id: 'set', name: 'Dinge', usage: 'world', tileWidth: 8, tileHeight: 8, tiles }] };
  game = addWorld(game, createWorld({ name: 'Tal', width: 6, height: 3, cellWidth: 8, cellHeight: 8 }, () => counter('l')() && 'w'));
  for (const [id, name] of [['tuer', 'Tür'], ['knopf', 'Knopf']]) game = addThing(game, createThing(name, () => id));
  game = editThing(game, 'tuer', { picture: cell('a', 2) });
  game = addProperty(game, 'tuer', { id: 'offen', name: 'offen', initial: false });
  game = editRules(game, 'tuer', () => [
    { id: 'r', trigger: { kind: 'change', propertyId: 'offen' }, blocks: [set('s', 'self', 'picture', cell('b')), set('t', 'self', 'offen', true)] },
  ]);
  game = placeTemplate(game, 'w', 'tuer', row(1, 2), counter('p'));
  game = placeTemplate(game, 'w', 'knopf', row(4), counter('q'));
  return editPlacedRules(game, 'w', 'q1', () => [{ ...createRule('r'), blocks: [set('x', 'p1', 'offen', true)] }], counter('n'));
}
const world = (game) => game.worlds[0];
const placed = (game, id) => world(game).placed.find((entry) => entry.id === id);
const names = (game) => world(game).placed.map(({ name }) => name).join(', ');
/** The block of the button. */
const block = (game) => placed(game, 'q1').rules[0].blocks[0];

test('names count up per template, only free cells inside are filled', () => {
  const game = placeTemplate(start(), 'w', 'tuer', row(-1, 9), counter('z'));
  assert.equal(names(game), 'Tür 1, Tür 2, Knopf 1, Tür 3, Tür 4, Tür 5');
  assert.equal(placeTemplate(game, 'w', 'tuer', row(0, 5), counter('y')), game);
  assert.equal(names(placeTemplate(removePlaced(start(), 'w', 'p1'), 'w', 'tuer', row(0), counter('z'))), 'Tür 2, Knopf 1, Tür 3');
});

test('placed objects move to free cells and keep a name', () => {
  const game = start();
  assert.equal(movePlaced(game, 'w', 'p1', { x: 2, y: 1 }), game);
  assert.equal(movePlaced(game, 'w', 'p1', { x: 6, y: 1 }), game);
  assert.equal(placed(movePlaced(game, 'w', 'p1', { x: 0, y: 0 }), 'p1').y, 0);
  assert.equal(renamePlaced(game, 'w', 'p1', ' '), game);
  assert.equal(placed(renamePlaced(game, 'w', 'p1', ' Tor '), 'p1').name, 'Tor');
});

test('values fall back to the template', () => {
  const game = setValue(start(), 'w', 'p1', 'offen', true);
  assert.deepEqual(placed(game, 'p1').values, { offen: true });
  assert.deepEqual(placed(setValue(game, 'w', 'p1', 'offen', false), 'p1').values, {});
  const [property] = editProperty(game, 'tuer', 'offen', { initial: true }).things[0].properties;
  assert.deepEqual([valueOf(placed(game, 'p2'), property), valueOf({ values: { offen: false } }, property)], [true, false]);
  assert.equal(setValue(game, 'w', 'p1', 'other', true), game);
});

test('the first edit copies the logic of the template, dropping it goes back', () => {
  const game = start();
  assert.equal(editPlacedRules(game, 'w', 'p1', (rules) => rules, counter('n')), game);
  const own = editPlacedRules(game, 'w', 'p1', (rules) => [...rules, createRule('new')], counter('n'));
  assert.deepEqual(placed(own, 'p1').rules.map(({ id }) => id), ['n1', 'n4']);
  assert.deepEqual([placed(own, 'p2').rules, own.things[0].rules.length], [null, 1]);
  assert.equal(placed(dropRules(own, 'w', 'p1'), 'p1').rules, null);
});

test('removing a placed object leaves blocks with an empty target, only in its world', () => {
  const game = duplicateWorld(start(), 'w', 'w2');
  assert.equal(countPlacedUses(game, 'w', 'p1'), 1);
  const after = removePlaced(game, 'w', 'p1');
  assert.deepEqual(block(after), { ...createBlock('set', 'n2'), id: block(game).id, target: null });
  assert.equal(after.worlds[1].placed.find(({ id }) => id === 'q1').rules[0].blocks[0].target, 'p1');
  assert.deepEqual([countPlacedUses(game, 'w', 'p2'), names(after)], [0, 'Tür 2, Knopf 1']);
});

test('removing a template removes its placed ones', () => {
  const game = start();
  assert.deepEqual(countTemplateUses(game, 'tuer'), { placed: 2, blocks: 1 });
  const after = removeTemplate(game, 'tuer');
  assert.deepEqual([names(after), block(after).target, block(after).property, after.things.length], ['Knopf 1', null, null, 1]);
});

test('a block that means all objects of a template follows its deletions', () => {
  const game = editRules(start(), 'knopf', () => [{ ...createRule('a'), blocks: [set('y', allOf('tuer'), 'offen', true)] }]);
  const own = (/** @type {any} */ now) => now.things.find((/** @type {any} */ { id }) => id === 'knopf').rules[0].blocks[0];
  assert.equal(countTemplateUses(game, 'tuer').blocks, 2);
  assert.deepEqual([own(removeTemplate(game, 'tuer')).target, own(removeTemplate(game, 'tuer')).property], [null, null]);
  assert.equal(countPropertyUses(game, 'tuer', 'offen').blocks, 4);
  assert.deepEqual([own(removeProperty(game, 'tuer', 'offen')).target, own(removeProperty(game, 'tuer', 'offen')).property], [allOf('tuer'), null]);
  assert.equal(own(removePlaced(game, 'w', 'p1')).target, allOf('tuer'));
});

test('removing a property empties slots, triggers and values', () => {
  const game = setValue(start(), 'w', 'p1', 'offen', true);
  assert.deepEqual(countPropertyUses(game, 'tuer', 'offen'), { blocks: 3, placed: 1, items: 0 });
  const after = removeProperty(game, 'tuer', 'offen');
  const [rule] = after.things[0].rules;
  assert.deepEqual([rule.trigger.propertyId, rule.blocks[0].property, rule.blocks[1].property, rule.blocks[1].target], [null, 'picture', null, 'self']);
  assert.deepEqual([block(after).target, block(after).property, block(after).value, placed(after, 'p1').values], ['p1', null, null, {}]);
  assert.deepEqual(countPropertyUses(duplicateTemplate(game, 'tuer', 'copy'), 'copy', 'offen'), { blocks: 2, placed: 0, items: 0 }, 'the copy has its own');
});

test('pictures of a removed tile become empty, in templates and blocks', () => {
  const game = start();
  const use = picturesWithTile(game, 'set');
  assert.deepEqual([use.owners.map(({ name }) => name), use.count], [['Tür'], 2]);
  const after = removeTile(game, 'set', 'b');
  assert.deepEqual([after.things[0].picture, after.things[0].rules[0].blocks[0].value], [cell('a', 2), null]);
  assert.equal(removeTileset(game, 'set').things[0].picture, null);
  assert.deepEqual(thingsWithChangedAnimation(game, after, 'set').map(({ name }) => name), ['Tür']);
  assert.deepEqual(thingsWithChangedAnimation(game, moveTile(game, 'set', 'c', 0), 'set'), []);
});

test('resizing moves objects along and drops those outside with their targets', () => {
  const sides = { left: -2, top: 1, right: 0, bottom: 0 };
  assert.equal(countLostCells(world(start()), sides), 1);
  const { width, height } = world(start());
  assert.equal(countCutTargets(world(start()), -2, 1, { width: width - 2, height: height + 1 }), 1);
  assert.equal(countCutTargets(world(start()), 0, 0, { width, height }), 0);
  const game = resizeWorld(start(), 'w', sides);
  assert.deepEqual(world(game).placed.map(({ id, x, y }) => [id, x, y]), [['p2', 0, 2], ['q1', 2, 2]]);
  assert.equal(block(game).target, null);
});

/** Knopf 1 in w opens w at 5/2 and h at 2/2, the template "Knopf" opens h at 0/0. The world h (3 x 3) has an own button to h at 1/1. */
function connected() {
  const to = (id, worldId, x, y) => ({ ...createBlock('goto', id), worldId, x, y });
  const rule = (...blocks) => [/** @type {any} */ ({ ...createRule('r'), blocks })];
  let game = addWorld(start(), createWorld({ name: 'Haus', width: 3, height: 3, cellWidth: 8, cellHeight: 8 }, () => counter('l')() && 'h'));
  game = placeTemplate(game, 'h', 'knopf', row(1), counter('k'));
  game = editRules(game, 'knopf', () => rule(to('t', 'h', 0, 0)));
  game = editPlacedRules(game, 'w', 'q1', () => rule(to('a', 'w', 5, 2), to('b', 'h', 2, 2)), counter('n'));
  return editPlacedRules(game, 'h', 'k1', () => rule(to('c', 'h', 1, 1)), counter('n'));
}
/** Goals of the whole game, for example "w5/2". */
const goals = (game) =>
  [...game.things, ...game.worlds.flatMap((/** @type {any} */ entry) => entry.placed)]
    .flatMap(({ rules }) => rules ?? [])
    .flatMap(({ blocks }) => blocks)
    .flatMap((entry) => (entry.kind === 'goto' ? [entry.worldId === null ? `-${entry.x}${entry.y}` : `${entry.worldId}${entry.x}/${entry.y}`] : []))
    .join(' ');

test('goals in a deleted world become empty', () => {
  const game = connected();
  assert.equal(goals(game), 'h0/0 w5/2 h2/2 h1/1');
  assert.equal(countWorldGoals(game, 'h'), 2, 'not the one that goes with the world');
  assert.equal(goals(removeWorld(game, 'h')), '-00 w5/2 -00');
  assert.deepEqual([countWorldGoals(game, 'w'), goals(removeWorld(game, 'w'))], [0, 'h0/0 h1/1']);
});

test('goals outside a resized world become empty, the others keep their place', () => {
  const game = connected();
  const sides = { left: -1, top: 0, right: 0, bottom: 0 };
  assert.equal(countCutGoals(game, 'h', sides), 1);
  const less = resizeWorld(game, 'h', sides);
  assert.equal(goals(less), '-00 w5/2 h2/2 h1/1');
  assert.deepEqual(less.worlds[1].origin, { x: -1, y: 0 });
  assert.equal(countCutGoals(less, 'h', { left: 0, top: 0, right: -1, bottom: 0 }), 1, 'counted from the origin');
  assert.deepEqual([countCutGoals(game, 'h', { left: 4, top: 4, right: 0, bottom: 0 }), countCutGoals(game, 'h', { left: -9, top: 0, right: 0, bottom: 0 })], [0, 0]);
});

test('in a copy of a world, portals within it stay within the copy', () => {
  const game = duplicateWorld(connected(), 'w', 'w2');
  assert.equal(goals(game), 'h0/0 w5/2 h2/2 w25/2 h2/2 h1/1');
  assert.equal(game.worlds[1].placed[0], game.worlds[0].placed[0], 'what does not change is shared');
});
