import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';
import { createGame } from '../../app/domain/game.js';
import {
  addTile, addTileset, countTilesWithSlot, createTileset, duplicateTile, moveTile, paintTile, removeTile, removeTileset,
  renameTileset, setColor,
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

test('a new tileset has a clean name and one empty tile', () => {
  const { tilesets } = start();
  assert.deepEqual([tilesets[0].name, tilesets[0].tiles[0].pixels], ['Wald', new Uint8Array(64)]);
});

test('order and ids after adding, duplicating, deleting and moving', () => {
  const game = start();
  assert.equal(ids(game), 'n3 b c');
  assert.equal(ids(duplicateTile(game, 'n2', 'n3', 'x')), 'n3 x b c');
  assert.equal(ids(removeTile(game, 'n2', 'b')), 'n3 c');
  assert.equal(ids(['n3', 'b', 'c'].reduce((now, id) => removeTile(now, 'n2', id), game)), 'c', 'the last one stays');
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

test('renaming and deleting tilesets', () => {
  assert.equal(renameTileset(start(), 'n2', ' Moor ').tilesets[0].name, 'Moor');
  assert.deepEqual(removeTileset(createExample(), 'dorf-und-wald').tilesets.map((set) => set.id), ['gegenstaende', 'dorfbewohner', 'rahmen', 'tasten', 'schwimmer']);
});

test('deleting tiles and tilesets empties the looks that use them', () => {
  const game = createExample();
  const looks = ({ actors }) => actors.map((actor) => Object.keys(actor.looks[0].directions).filter((direction) => actor.looks[0].directions[direction]).join(' '));
  const ALL = 'up right down left';
  const less = removeTile(game, 'dorfbewohner', 'held');
  assert.deepEqual(looks(less), ['up right left', ALL, ALL, ALL]);
  assert.equal(less.actors[1], game.actors[1]);
  assert.deepEqual(looks(removeTile(game, 'dorfbewohner', 'held-down-2')), [ALL, ALL, ALL, ALL]);
  const none = removeTileset(game, 'dorfbewohner');
  assert.deepEqual([looks(none), none.playerId], [['', '', '', ''], 'held']);
  assert.deepEqual(removeTileset(game, 'dorf-und-wald').actors, game.actors);
});

test('colour use is counted over all tilesets', () => {
  const game = paintTile(start(), 'n2', 'b', new Uint8Array(64).fill(5));
  assert.deepEqual([countTilesWithSlot(game, 5), countTilesWithSlot(game, 0), countTilesWithSlot(game, 63)], [1, 2, 0]);
});

test('a game with every new element survives export and import', () => {
  const game = setColor(duplicateTile(start(), 'n2', 'b', 'copy'), 0, '#01020304');
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});
