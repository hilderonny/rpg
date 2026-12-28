import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';
import { createGame } from '../../app/domain/game.js';
import { copy, createImage, drawLine, drawRect, samePixels } from '../../app/domain/paint.js';
import {
  addTile, addTileset, countTilesWithSlot, createTileset, cutMotif, duplicateTile, joinStamp, moveTile, paintTile,
  partOf, removeStamp, removeTile, removeTileset, renameStamp, renameTileset, replacePart, saveStamp, setColor,
  stampsOf, stampsWithTile,
} from '../../app/domain/tileset.js';

/** Ids n1, n2, … */
function counter() {
  let count = 0;
  return () => `n${++count}`;
}

/** Game with one tileset 'n2' of 8 x 8 tiles: n3, b, c */
function start() {
  const newId = counter();
  const game = createGame('Test', newId);
  const tileset = createTileset({ name: ' Wald ', usage: 'world', tileWidth: 8, tileHeight: 8 }, newId);
  return addTile(addTile(addTileset(game, tileset), 'n2', 'b'), 'n2', 'c');
}
const ids = (game) => game.tilesets[0].tiles.map((tile) => tile.id).join(' ');

/** 2 x 2 tiles, top right empty */
const motif = () => {
  const lower = drawRect(createImage(16, 16), { x: 0, y: 8, width: 16, height: 8 }, 5);
  return drawLine(lower, [{ x: 1, y: 1 }, { x: 6, y: 6 }], 7);
};
const withStamp = () => saveStamp(start(), { id: 's', name: 'Haus', tilesetId: 'n2', motif: motif() }, counter2());
function counter2() {
  let count = 0;
  return () => `t${++count}`;
}

test('a new tileset has a clean name and one empty tile', () => {
  const { tilesets } = start();
  assert.deepEqual([tilesets[0].name, tilesets[0].tiles[0].pixels], ['Wald', new Uint8Array(64)]);
});

test('order and ids after adding, duplicating, deleting and moving', () => {
  const game = start();
  assert.equal(ids(game), 'n3 b c');
  assert.equal(ids(duplicateTile(game, 'n2', 'n3', 'x')), 'n3 x b c');
  assert.equal(ids(removeTile(game, 'n2', 'b')), 'n3 c');
  assert.equal(ids(moveTile(game, 'n2', 'n3', 0)), 'n3 b c');
  assert.equal(ids(moveTile(game, 'n2', 'n3', 1)), 'n3 b c');
  assert.equal(ids(moveTile(game, 'n2', 'n3', 2)), 'b n3 c');
  assert.equal(ids(moveTile(game, 'n2', 'n3', 3)), 'b c n3');
  assert.equal(ids(moveTile(game, 'n2', 'c', 0)), 'c n3 b');
  assert.equal(ids(game), 'n3 b c');
});

test('painting a duplicate leaves the original alone', () => {
  const pixels = new Uint8Array(64).fill(3);
  const [first, second] = paintTile(duplicateTile(start(), 'n2', 'n3', 'x'), 'n2', 'x', pixels).tilesets[0].tiles;
  assert.deepEqual([first.pixels[0], second.pixels[0]], [0, 3]);
});

test('cutting and joining gives the same motif, empty parts are skipped', () => {
  const game = withStamp();
  assert.deepEqual(cutMotif(motif(), game.tilesets[0]).map(({ x, y }) => [x, y]), [[0, 0], [0, 1], [1, 1]]);
  assert.equal(ids(game), 'n3 b c t1 t2 t3');
  assert.deepEqual(joinStamp(game.stamps[0], game.tilesets[0]), motif());
});

test('saving a stamp again repaints its tiles in place, adds new parts and keeps tiles of emptied ones', () => {
  const game = moveTile(withStamp(), 'n2', 't3', 0);
  const old = game.tilesets[0].tiles.find((tile) => tile.id === 't3').pixels;
  // left column repainted, bottom right emptied, a third column added
  const changed = drawRect(createImage(24, 16), { x: 0, y: 0, width: 8, height: 16 }, 9);
  const wide = drawRect(changed, { x: 20, y: 0, width: 1, height: 1 }, 4);
  const saved = saveStamp(game, { id: 's', name: 'Turm', tilesetId: 'n2', motif: wide }, () => 'new');
  assert.equal(ids(saved), 't3 n3 b c t1 t2 new');
  assert.equal(saved.stamps.length, 1);
  assert.deepEqual([saved.stamps[0].name, saved.stamps[0].width, saved.stamps[0].height], ['Turm', 3, 2]);
  assert.deepEqual(joinStamp(saved.stamps[0], saved.tilesets[0]), wide);
  assert.ok(samePixels(saved.tilesets[0].tiles[0].pixels, old));
});

test('a tile used twice in a stamp is split when the parts differ', () => {
  const game = withStamp();
  game.stamps[0].cells[2].tileId = 't2';
  const saved = saveStamp(game, { id: 's', name: 'Haus', tilesetId: 'n2', motif: motif() }, () => 'new');
  assert.deepEqual(saved.stamps[0].cells.map((cell) => cell.tileId), ['t1', 't2', 'new']);
});

test('deleting a used tile cleans its stamp, an empty stamp goes', () => {
  let game = withStamp();
  assert.deepEqual(stampsWithTile(game, 'n2', 't2').map((stamp) => stamp.id), ['s']);
  assert.deepEqual(stampsWithTile(game, 'n2', 'b'), []);
  game = removeTile(game, 'n2', 't2');
  assert.deepEqual(game.stamps[0].cells.map((cell) => cell.tileId), ['t1', 't3']);
  game = removeTile(removeTile(game, 'n2', 't1'), 'n2', 't3');
  assert.deepEqual(game.stamps, []);
});

test('renaming and deleting stamps and tilesets', () => {
  const game = withStamp();
  assert.equal(renameStamp(game, 's', ' Hof ').stamps[0].name, 'Hof');
  assert.equal(ids(removeStamp(game, 's')), ids(game));
  assert.equal(renameTileset(game, 'n2', ' Moor ').tilesets[0].name, 'Moor');
  const example = createExample();
  const left = removeTileset(example, 'dorf-und-wald');
  assert.deepEqual([left.tilesets.length, left.stamps.length], [1, 0]);
});

test('colour use is counted over all tilesets', () => {
  const game = withStamp();
  assert.deepEqual([countTilesWithSlot(game, 5), countTilesWithSlot(game, 7), countTilesWithSlot(game, 63)], [2, 1, 0]);
});

test('replacing a part restores tiles, stamps and own colours only', () => {
  const before = start();
  const after = setColor(withStamp(), 5, '#11223344');
  const [from, to] = [partOf(after, 'n2'), partOf(before, 'n2')];
  const now = renameTileset(setColor(after, 6, '#55667788'), 'n2', 'Moor');
  const undone = replacePart(now, 'n2', from, to);
  assert.deepEqual(undone, renameTileset(setColor(before, 6, '#55667788'), 'n2', 'Moor'));
  assert.deepEqual(replacePart(undone, 'n2', to, from), now);
});

test('undoing a colour leaves a newer change of the same colour alone', () => {
  const [green, red] = [setColor(start(), 5, '#00ff00ff'), setColor(start(), 5, '#ff0000ff')];
  const blue = setColor(red, 5, '#0000ffff');
  assert.equal(replacePart(blue, 'n2', partOf(red, 'n2'), partOf(green, 'n2')).palette[5], '#0000ffff');
});

test('parts of other tilesets stay', () => {
  const example = createExample();
  const from = partOf(example, 'dorfbewohner');
  const painted = paintTile(example, 'dorfbewohner', 'held', new Uint8Array(512));
  const undone = replacePart(painted, 'dorfbewohner', partOf(painted, 'dorfbewohner'), from);
  assert.deepEqual(undone, example);
  assert.equal(stampsOf(undone, 'dorf-und-wald').length, 1);
});

test('a game with every new element survives export and import', () => {
  const game = setColor(duplicateTile(withStamp(), 'n2', 't1', 'copy'), 0, '#01020304');
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('one tile of the motif is the matching part', () => {
  const [first] = cutMotif(motif(), start().tilesets[0]);
  assert.deepEqual(first.pixels, copy(motif(), { x: 0, y: 0, width: 8, height: 8 }).pixels);
});
