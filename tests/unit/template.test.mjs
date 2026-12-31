import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addActor, createActor, editActor, removeActor } from '../../app/domain/actor.js';
import { createGame } from '../../app/domain/game.js';
import { allOf, createBlock, createRule } from '../../app/domain/logic.js';
import { setStart, startOf } from '../../app/domain/start.js';
import {
  addProperty, countPropertyUses, countTemplateUses, duplicateTemplate, editPlacedRules, editRules, placeTemplate, removePlaced, removeProperty,
  renamePlaced, setValue, solidCells, templateById,
} from '../../app/domain/template.js';
import { addWorld, createWorld } from '../../app/domain/world.js';

const counter = (prefix) => {
  let count = 0;
  return () => `${prefix}${++count}`;
};
const set = (id, target, property, value) => ({ ...createBlock('set', id), target, property, value });

/** World w (6 x 3) with "Fischer" f1 at 1/1 and "Fischer 2" f2 at 2/1, and "Kind" k1 at 4/1, whose logic turns Fischer. */
function start() {
  let game = addWorld(createGame('Test', () => 'g'), createWorld({ name: 'Tal', width: 6, height: 3, cellWidth: 8, cellHeight: 8 }, () => 'w'));
  for (const [id, name] of [['held', 'Held'], ['fischer', 'Fischer'], ['kind', 'Kind']]) game = addActor(game, createActor(name, () => id));
  game = addProperty(game, 'fischer', { id: 'satt', name: 'satt', initial: false });
  game = editRules(game, 'kind', () => [{ ...createRule('r'), blocks: [set('a', allOf('fischer'), 'satt', true)] }]);
  game = placeTemplate(game, 'w', 'fischer', [{ x: 1, y: 1 }, { x: 2, y: 1 }], counter('f'));
  game = placeTemplate(game, 'w', 'kind', [{ x: 4, y: 1 }], counter('k'));
  return editPlacedRules(game, 'w', 'k1', (rules) => [{ ...rules[0], blocks: [set('b', 'f1', 'facing', 'toPlayer')] }], counter('n'));
}
const placed = (game, id) => game.worlds[0].placed.find((entry) => entry.id === id);
const names = (game) => game.worlds[0].placed.map(({ name }) => name).join(', ');

test('the first character has the plain name, the next ones count on', () => {
  const game = start();
  assert.equal(names(game), 'Fischer, Fischer 2, Kind');
  const more = (from) => names(placeTemplate(from, 'w', 'fischer', [{ x: 0, y: 0 }], counter('x')));
  assert.equal(more(game), 'Fischer, Fischer 2, Kind, Fischer 3');
  assert.equal(more(removePlaced(game, 'w', 'f1')), 'Fischer 2, Kind, Fischer 3');
  assert.equal(more(renamePlaced(removePlaced(game, 'w', 'f2'), 'w', 'f1', 'Hein')), 'Hein, Kind, Fischer');
});

test('facing and visibility come from the template until they are overridden', () => {
  const turned = setValue(setValue(start(), 'w', 'f1', 'facing', 'left'), 'w', 'f1', 'visible', false);
  assert.deepEqual(placed(turned, 'f1').values, { facing: 'left', visible: false });
  assert.deepEqual(placed(setValue(turned, 'w', 'f1', 'facing', 'down'), 'f1').values, { visible: false });
  const other = editActor(turned, 'fischer', { facing: 'left' });
  assert.deepEqual(placed(setValue(setValue(other, 'w', 'f1', 'facing', 'up'), 'w', 'f1', 'facing', 'left'), 'f1').values, { visible: false });
  assert.equal(editActor(turned, 'fischer', { facing: 'down', isVisible: true }), turned);
});

test('visible characters are solid, so no flag stands on them', () => {
  const cells = (game) => [...solidCells(game, game.worlds[0])];
  const game = start();
  assert.deepEqual(cells(game), [7, 8, 10]);
  assert.equal(setStart(game, 'w', { x: 1, y: 1 }), game);
  const hidden = setValue(game, 'w', 'f1', 'visible', false);
  assert.deepEqual(cells(hidden), [8, 10]);
  assert.deepEqual(setStart(hidden, 'w', { x: 1, y: 1 }).start, { worldId: 'w', x: 1, y: 1, facing: 'down' });
  const ghosts = setValue(editActor(game, 'fischer', { isVisible: false }), 'w', 'f2', 'visible', true);
  assert.deepEqual(cells(ghosts), [8, 10]);
  const { x, y } = startOf(game);
  assert.equal(cells(game).includes(y * 6 + x), false);
});

test('deleting a character takes the placed ones along and empties targets', () => {
  const game = start();
  assert.deepEqual(countTemplateUses(game, 'fischer'), { placed: 2, blocks: 2 });
  const less = removeActor(game, 'fischer');
  assert.deepEqual([names(less), less.playerId, templateById(less, 'fischer')], ['Kind', 'held', undefined]);
  assert.deepEqual([placed(less, 'k1').rules[0].blocks[0].target, templateById(less, 'kind').rules[0].blocks[0].target], [null, null]);
});

test('own properties of characters: counted, and removed everywhere', () => {
  const game = setValue(start(), 'w', 'f2', 'satt', true);
  assert.deepEqual(countPropertyUses(game, 'fischer', 'satt'), { blocks: 1, placed: 1, items: 0 });
  const less = removeProperty(game, 'fischer', 'satt');
  assert.deepEqual([templateById(less, 'fischer').properties, placed(less, 'f2').values], [[], {}]);
  assert.equal(templateById(less, 'kind').rules[0].blocks[0].property, null);
  assert.equal(placed(less, 'k1').rules[0].blocks[0].property, 'facing');
});

test('a copy brings logic and properties, but no placed ones', () => {
  const game = duplicateTemplate(start(), 'kind', 'kind-2');
  assert.deepEqual([game.actors.map(({ name }) => name), countTemplateUses(game, 'kind-2').placed], [['Held', 'Fischer', 'Kind', 'Kind (Kopie)'], 0]);
  assert.equal(templateById(game, 'kind-2').rules.length, 1);
});
