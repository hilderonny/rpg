import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';
import {
  addItem, bagOf, countItemUses, createItem, duplicateItem, editItem, grantable, itemPicture, itemsWithTile, moveItem, nextInBag, removeItem, textOf, toggleGrant,
} from '../../app/domain/item.js';
import { allBlocks, chooseProperty, chooseTarget, createBlock, itemProperty, typeFor } from '../../app/domain/logic.js';
import { addProperty, countPropertyUses, removeProperty } from '../../app/domain/template.js';
import { removeTile, removeTileset } from '../../app/domain/tileset.js';

/** With lantern and key only. */
const game = ['flossen', 'sprungstiefel', 'apfel'].reduce(removeItem, createExample());
const names = ({ items }) => items.map(({ name }) => name).join(', ');
const isReadable = (now) => assert.deepEqual(decodeGame(encodeGame({ game: now, saves: [] })).game, now);
const itemOf = (now, id) => now.items.find((item) => item.id === id);

test('items are added, renamed, copied, sorted and deleted', () => {
  let now = addItem(game, createItem('  Apfel ', () => 'apfel'));
  assert.equal(names(now), 'Laterne, Schlüssel, Apfel');
  now = editItem(now, 'apfel', { name: 'Roter  Apfel', text: 'Hmm!', initial: 3, picture: itemPicture('gegenstaende', 'apfel') });
  now = duplicateItem(now, 'laterne', 'x');
  assert.equal(names(now), 'Laterne, Laterne (Kopie), Schlüssel, Roter Apfel');
  assert.deepEqual(itemOf(now, 'x').grants, ['licht']);
  now = moveItem(now, 'apfel', 0);
  assert.equal(names(now), 'Roter Apfel, Laterne, Laterne (Kopie), Schlüssel');
  isReadable(now);
  assert.equal(names(removeItem(now, 'apfel')), 'Laterne, Laterne (Kopie), Schlüssel');
});

test('what changes nothing returns the same game', () => {
  for (const edit of [
    (now) => editItem(now, 'laterne', { name: ' ' }), (now) => editItem(now, 'laterne', { initial: 0 }), (now) => editItem(now, 'gone', { name: 'x' }),
    (now) => duplicateItem(now, 'gone', 'x'), (now) => moveItem(now, 'laterne', 0), (now) => moveItem(now, 'laterne', 1), (now) => moveItem(now, 'gone', 1),
    (now) => removeItem(now, 'gone'), (now) => toggleGrant(now, 'gone', 'licht'), (now) => toggleGrant(now, 'laterne', 'folgt'),
  ]) assert.equal(edit(game), game);
});

test('deleting an item leaves empty slots in the blocks that mean it', () => {
  assert.deepEqual([countItemUses(game, 'laterne'), countItemUses(game, 'schluessel')], [2, 3]);
  const next = removeItem(game, 'schluessel');
  assert.equal(countItemUses(next, 'schluessel'), 0);
  assert.equal(countItemUses(next, 'laterne'), 2);
  const blocks = [...allBlocks(next.worlds[0].placed[0].rules)].map(({ block }) => block);
  assert.ok(blocks.some((block) => block.kind === 'give' && block.itemId === null));
  assert.ok(blocks.some((block) => block.kind === 'if' && block.target === 'player' && block.property === null && block.compare === 'is'));
  isReadable(next);
});

test('an item grants only "yes or no" of the player character', () => {
  const now = addProperty(game, 'held', { id: 'gold', name: 'Gold', initial: 0 });
  assert.deepEqual(grantable(now).map(({ id }) => id), ['hilft', 'truhe', 'licht', 'schwimmen', 'springen']);
  assert.deepEqual(grantable({ actors: [], playerId: null }), []);
  assert.equal(toggleGrant(now, 'laterne', 'gold'), now);
  const more = toggleGrant(now, 'laterne', 'hilft');
  assert.deepEqual(itemOf(more, 'laterne').grants, ['licht', 'hilft']);
  assert.deepEqual(itemOf(toggleGrant(more, 'laterne', 'licht'), 'laterne').grants, ['hilft']);
});

test('deleting a granted property takes it out of the items', () => {
  assert.equal(countPropertyUses(game, 'held', 'licht').items, 1);
  assert.equal(countPropertyUses(game, 'kind', 'licht').items, 0);
  const next = removeProperty(game, 'held', 'licht');
  assert.deepEqual(itemOf(next, 'laterne').grants, []);
  isReadable(next);
});

test('pictures get empty with their tile or tileset', () => {
  const ids = (list) => list.map(({ id }) => id);
  assert.deepEqual([ids(itemsWithTile(game, 'gegenstaende', 'laterne')), ids(itemsWithTile(game, 'gegenstaende')), ids(itemsWithTile(game, 'rahmen'))], [['laterne'], ['laterne', 'schluessel'], []]);
  const pictures = (now) => now.items.map(({ picture }) => picture?.tileId ?? null);
  assert.deepEqual(pictures(removeTile(game, 'gegenstaende', 'laterne')), [null, 'schluessel']);
  assert.deepEqual(pictures(removeTileset(game, 'gegenstaende')), [null, null]);
  isReadable(removeTileset(game, 'gegenstaende'));
});

test('"Falls" on an item begins with "at least 1", also without a character', () => {
  const has = itemProperty('laterne');
  const block = { ...createBlock('if', 'a'), target: 'player' };
  assert.deepEqual(chooseProperty(block, null, has), { property: has, value: 1, compare: 'atLeast' });
  assert.deepEqual([typeFor('player', null, has), typeFor('self', game.things[0], has)], ['number', null]);
  const chosen = { ...block, ...chooseProperty(block, null, has) };
  assert.deepEqual(chooseTarget(chosen, 'self', game.things[0]), { target: 'self', property: null, value: null, compare: 'is' });
});

test('the bag shows what is there in the order of the editor, and a name instead of a missing text', () => {
  assert.deepEqual(bagOf(game, { laterne: 0, schluessel: 2 }).map(({ item, count }) => [item.id, count]), [['schluessel', 2]]);
  assert.deepEqual([textOf({ name: 'Apfel', text: ' ' }), textOf({ name: 'Apfel', text: 'Rot' })], ['Apfel', 'Rot']);
});

test('the choice in the bag stays inside', () => {
  // Three rows of four, the last one with two
  const go = (at, direction) => nextInBag(at, 10, 4, direction);
  assert.deepEqual([go(0, 'left'), go(3, 'right'), go(9, 'right'), go(2, 'up'), go(6, 'up')], [0, 4, 9, 2, 2]);
  assert.deepEqual([go(1, 'down'), go(5, 'down'), go(7, 'down'), go(8, 'down')], [5, 9, 9, 8]);
});
