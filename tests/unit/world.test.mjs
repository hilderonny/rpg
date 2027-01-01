import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_WORLD_SIZE, createGame } from '../../app/domain/game.js';
import { addTile, addTileset, createTileset, duplicateTile, moveTile, removeTile, removeTileset } from '../../app/domain/tileset.js';
import {
  addLayer, addWorld, countLostCells, createWorld, duplicateWorld, editLayer, losesStart, moveLayer, paintBlocked, paintCells, removeLayer,
  removeWorld, renameWorld, resizeWorld, worldsWithChangedAnimation, worldsWithTile,
} from '../../app/domain/world.js';

const cell = (tileId, count = 1, tilesetId = 'set') => ({ tilesetId, tileId, count, duration: 250 });

/** Tileset 'set' with tiles a b c d and world 'w' (5 x 4) with layers l1 (Boden), l2 (Objekte), l3 (Wipfel) */
function start() {
  const ids = (list) => () => list.shift();
  let game = addTileset(
    createGame('Test', () => 'g'),
    createTileset({ name: 'Wald', usage: 'world', tileWidth: 8, tileHeight: 8 }, ids(['set', 'a'])),
  );
  for (const id of ['b', 'c', 'd']) game = addTile(game, 'set', id);
  const fields = { name: ' Tal ', width: 5, height: 4, cellWidth: 8, cellHeight: 8 };
  return addWorld(game, createWorld(fields, ids(['w', 'l1', 'l2', 'l3'])));
}
/** One letter per cell, '.' is empty */
const picture = (game, layerIndex = 0, world = game.worlds[0]) => {
  const text = world.layers[layerIndex].cells.map((entry) => entry?.tileId ?? '.').join('');
  return text.match(new RegExp(`.{${world.width}}`, 'g')).join(' ');
};
const names = (game) => game.worlds[0].layers.map((layer) => layer.name).join(' ');
const carrierCount = ({ worlds: [world] }) => world.layers.filter((layer) => layer.id === world.characterLayerId).length;

test('a new world is empty and walkable, with three layers', () => {
  const game = start();
  const [world] = game.worlds;
  assert.deepEqual([world.name, names(game), world.characterLayerId], ['Tal', 'Boden Objekte Wipfel', 'l2']);
  assert.equal(picture(game), '..... ..... ..... .....');
  assert.deepEqual(world.blocked, new Uint8Array(20));
});

test('the pen leaves no gaps and stays inside the world', () => {
  const game = paintCells(start(), 'w', 'l1', [{ x: -3, y: 0 }, { x: 9, y: 0 }, { x: 4, y: 5 }], cell('a'));
  assert.equal(picture(game).split(' ')[0], 'aaaaa');
  const diagonal = paintCells(start(), 'w', 'l2', [{ x: 0, y: 0 }, { x: 3, y: 3 }], cell('b'));
  assert.equal(picture(diagonal, 1), 'b.... .b... ..b.. ...b.');
  assert.equal(picture(diagonal, 0), '..... ..... ..... .....');
  assert.equal(picture(paintCells(diagonal, 'w', 'l2', [{ x: 1, y: 1 }], null), 1), 'b.... ..... ..b.. ...b.');
});

test('painting the same again changes nothing, another animation replaces the cell', () => {
  const game = paintCells(start(), 'w', 'l1', [{ x: 1, y: 1 }], cell('a'));
  assert.equal(paintCells(game, 'w', 'l1', [{ x: 1, y: 1 }], cell('a')), game);
  assert.equal(paintCells(game, 'w', 'l1', [{ x: 9, y: 9 }], cell('b')), game);
  assert.equal(paintCells(game, 'w', 'l1', [{ x: 1, y: 1 }], cell('a', 3)).worlds[0].layers[0].cells[6].count, 3);
});

/** Marks the cell 1, 1 with a tile, as blocked and as the start. */
function marked() {
  const game = paintCells(start(), 'w', 'l1', [{ x: 1, y: 1 }], cell('a'));
  game.worlds[0].blocked[6] = 1;
  return { ...game, start: { worldId: 'w', x: 1, y: 1, facing: 'left' } };
}
const NONE = { left: 0, top: 0, right: 0, bottom: 0 };
for (const [side, by, expected, at] of [
  ['left', 2, '....... ...a... ....... .......', { x: 3, y: 1 }],
  ['top', 1, '..... ..... .a... ..... .....', { x: 1, y: 2 }],
  ['right', 1, '...... .a.... ...... ......', { x: 1, y: 1 }],
  ['bottom', -2, '..... .a...', { x: 1, y: 1 }],
  ['left', -1, '.... a... .... ....', { x: 0, y: 1 }],
]) {
  test(`resizing keeps everything in place: ${side} ${by}`, () => {
    const game = resizeWorld(marked(), 'w', { ...NONE, [side]: by });
    const [world] = game.worlds;
    assert.equal(picture(game), expected);
    assert.deepEqual(game.start, { worldId: 'w', ...at, facing: 'left' });
    assert.deepEqual([...world.blocked].flatMap((value, index) => (value ? [index] : [])), [at.y * world.width + at.x]);
    assert.ok(world.layers.every((layer) => layer.cells.length === world.width * world.height));
    assert.equal(countLostCells(marked().worlds[0], { ...NONE, [side]: by }), 0);
  });
}

test('resizing counts lost cells and drops a start outside', () => {
  const sides = { ...NONE, left: -2, right: 2 };
  assert.equal(countLostCells(marked().worlds[0], sides), 1);
  assert.equal(countLostCells(paintBlocked(start(), 'w', [{ x: 0, y: 0 }, { x: 0, y: 3 }], true).worlds[0], sides), 4);
  assert.deepEqual([losesStart(marked(), 'w', sides), losesStart(marked(), 'w', NONE), losesStart(start(), 'w', sides)], [true, false, false]);
  const game = resizeWorld(marked(), 'w', sides);
  assert.deepEqual([game.start, picture(game)], [null, '..... ..... ..... .....']);
});

test('painting blocked cells goes without gaps, ignores what lies outside and leaves the original alone', () => {
  const game = start();
  const closed = paintBlocked(game, 'w', [{ x: 1, y: 1 }, { x: 9, y: 1 }], true);
  assert.equal([...closed.worlds[0].blocked].join(''), '00000011110000000000');
  assert.ok(game.worlds[0].blocked.every((value) => value === 0));
  assert.equal(paintBlocked(closed, 'w', [{ x: 2, y: 1 }], true), closed);
  assert.equal(paintBlocked(closed, 'w', [{ x: -1, y: 0 }], true), closed);
  assert.equal(paintBlocked(closed, 'gone', [{ x: 0, y: 0 }], true), closed);
  assert.equal([...paintBlocked(closed, 'w', [{ x: 2, y: 1 }], false).worlds[0].blocked].join(''), '00000010110000000000');
  assert.equal(closed.worlds[0].layers, game.worlds[0].layers);
});

test('exactly one layer carries the characters after every operation, and it stands still', () => {
  const fields = { name: 'Neu', opacity: 50, driftX: 6, driftY: 0 };
  let game = addLayer(start(), 'w', 'l1', ' Moos ', () => 'l4');
  assert.equal(names(game), 'Boden Moos Objekte Wipfel');
  game = editLayer(game, 'w', 'l3', { ...fields, carriesCharacters: false });
  assert.deepEqual([game.worlds[0].layers[3].driftX, game.worlds[0].characterLayerId], [6, 'l2']);
  game = editLayer(game, 'w', 'l3', { ...fields, carriesCharacters: true });
  assert.deepEqual([game.worlds[0].layers[3].driftX, game.worlds[0].characterLayerId], [0, 'l3']);
  assert.equal(editLayer(game, 'w', 'l3', { ...fields, carriesCharacters: false }).worlds[0].layers[3].driftX, 0);
  assert.equal(removeLayer(game, 'w', 'l3'), game);
  game = moveLayer(removeLayer(game, 'w', 'l2'), 'w', 'l3', 0);
  assert.equal(names(game), 'Neu Boden Moos');
  assert.equal(carrierCount(game), 1);
});

test('what another window has deleted or resized meanwhile changes nothing', () => {
  const game = start();
  const fields = { name: 'Neu', opacity: 50, driftX: 0, driftY: 0, carriesCharacters: true };
  assert.deepEqual(editLayer(game, 'w', 'gone', fields), game);
  assert.equal(resizeWorld(game, 'gone', NONE), game);
  assert.equal(resizeWorld(game, 'w', { ...NONE, left: -5 }), game);
  assert.equal(resizeWorld(game, 'w', { ...NONE, left: MAX_WORLD_SIZE - 4 }), game);
  assert.equal(paintCells(game, 'gone', 'l1', [{ x: 0, y: 0 }], cell('a')), game);
  assert.equal(paintCells(game, 'w', 'gone', [{ x: 0, y: 0 }], cell('a')), game);
});

test('renaming, duplicating and deleting worlds', () => {
  const game = duplicateWorld(renameWorld(marked(), 'w', 'Tal'), 'w', 'w2');
  assert.deepEqual(game.worlds.map((world) => [world.id, world.name]), [['w', 'Tal'], ['w2', 'Tal (Kopie)']]);
  assert.equal(picture(paintCells(game, 'w2', 'l1', [{ x: 0, y: 0 }], cell('b'))), '..... .a... ..... .....');
  assert.deepEqual(removeWorld(game, 'w2').start, game.start);
  assert.equal(removeWorld(game, 'w').start, null);
});

test('deleting a tile or tileset empties its cells in all worlds', () => {
  let game = duplicateWorld(marked(), 'w', 'w2');
  game = paintCells(game, 'w2', 'l3', [{ x: 0, y: 0 }], cell('b'));
  assert.deepEqual(worldsWithTile(game.worlds, 'set', 'b').map((world) => world.id), ['w2']);
  assert.deepEqual(worldsWithTile(game.worlds, 'set', 'c'), []);
  assert.equal(worldsWithTile(game.worlds, 'set').length, 2);
  const less = removeTile(game, 'set', 'a');
  assert.deepEqual(less.worlds.map((world) => picture(less, 0, world)), Array(2).fill('..... ..... ..... .....'));
  assert.equal(picture(less, 2, less.worlds[1]), 'b.... ..... ..... .....');
  assert.equal(removeTile(game, 'set', 'b').worlds[0], game.worlds[0]);
  const none = removeTileset(game, 'set');
  assert.ok(none.worlds.every((world) => world.layers.every((layer) => layer.cells.every((entry) => entry === null))));
});

test('changed animations are found', () => {
  const game = paintCells(start(), 'w', 'l1', [{ x: 0, y: 0 }], cell('b', 2)); // b c
  const isChanged = (after) => worldsWithChangedAnimation(game, after, 'set').length === 1;
  assert.equal(isChanged(moveTile(game, 'set', 'a', 4)), false);
  assert.equal(isChanged(moveTile(game, 'set', 'd', 2)), true);
  assert.equal(isChanged(removeTile(game, 'set', 'c')), true);
  assert.equal(isChanged(removeTile(game, 'set', 'b')), false, 'the cell itself becomes empty');
  assert.equal(isChanged(removeTile(game, 'set', 'd')), false);
  assert.equal(isChanged(duplicateTile(game, 'set', 'b', 'x')), true);
  const still = paintCells(start(), 'w', 'l1', [{ x: 0, y: 0 }], cell('b'));
  assert.deepEqual(worldsWithChangedAnimation(still, moveTile(still, 'set', 'd', 2), 'set'), []);
});
