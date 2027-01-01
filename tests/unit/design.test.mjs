import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buttonsWithTile, clearFrame, createDesign, editDesign, emptyDesign, fitsFrame, framesWithTile, hasFrame, readableOn, setButtonTile, setFrameTile, usesSlot,
} from '../../app/domain/design.js';
import { createExample } from '../../app/domain/example.js';
import { createGame } from '../../app/domain/game.js';
import { removeTile, removeTileset } from '../../app/domain/tileset.js';

const tile = (tileId, tilesetId = 'a') => ({ tilesetId, tileId });
const empty = createGame('Test', () => 'g');
const filled = [tile('1'), tile('2'), tile('1', 'b')].reduce((game, entry, field) => setFrameTile(game, field * 4, entry), empty);

test('a new game has the standard design', () => {
  assert.deepEqual(empty.design, createDesign());
  assert.deepEqual([empty.design.frame.length, hasFrame(empty.design)], [9, false]);
});

test('fields are set and emptied one by one or all together, the rest of the design stays', () => {
  const game = editDesign(filled, { textSlot: 3, font: 'pixel' });
  assert.equal(hasFrame(game.design), true);
  assert.deepEqual(game.design.frame.map((entry) => entry?.tileId ?? '-').join(''), '1---2---1');
  assert.deepEqual(setFrameTile(game, 4, null).design.frame.map((entry) => entry?.tileId ?? '-').join(''), '1-------1');
  assert.deepEqual(clearFrame(game).design, { ...createDesign(), textSlot: 3, font: 'pixel' });
});

test('a deleted tile or tileset leaves empty fields', () => {
  assert.deepEqual([framesWithTile(filled, 'a', '1'), framesWithTile(filled, 'a'), framesWithTile(filled, 'c')], [1, 2, 0]);
  assert.equal(emptyDesign(filled, 'c'), filled);
  assert.equal(framesWithTile(emptyDesign(filled, 'a', '1'), 'a'), 1);
  const game = createExample();
  assert.equal(removeTile(game, 'rahmen', 'holz-1').design.frame.filter((entry) => entry === null).length, 1);
  assert.equal(hasFrame(removeTileset(game, 'rahmen').design), false);
  assert.equal(removeTileset(game, 'gegenstaende').design, game.design);
});

test('buttons get tiles and lose them with the tile or the tileset', () => {
  const game = setButtonTile(setButtonTile(filled, 'up', tile('1')), 'bag', tile('2'));
  assert.deepEqual(game.design, { ...filled.design, buttons: { ...createDesign().buttons, up: tile('1'), bag: tile('2') } });
  assert.deepEqual([buttonsWithTile(game, 'a', '1'), buttonsWithTile(game, 'a'), buttonsWithTile(game, 'b')], [1, 2, 0]);
  assert.deepEqual(setButtonTile(game, 'up', null).design.buttons.up, null);
  const without = emptyDesign(setButtonTile(empty, 'a', tile('1')), 'a', '1');
  assert.deepEqual(without, empty);
  assert.deepEqual(removeTileset(createExample(), 'tasten').design, { ...createExample().design, buttons: createDesign().buttons });
});

test('only world tiles of 16 x 16 fit', () => {
  const set = { usage: /** @type {const} */ ('world'), tileWidth: 16, tileHeight: 16 };
  assert.deepEqual([set, { ...set, tileHeight: 32 }, { ...set, tileWidth: 8 }, { ...set, usage: /** @type {const} */ ('character') }].map(fitsFrame), [true, false, false, false]);
});

test('text on a colour is black or white', () => {
  assert.deepEqual(['#ffffffff', '#ffc64aff', '#6fd0e8ff', '#000000ff', '#262a52ff', '#a23b2cff'].map(readableOn), ['#000000', '#000000', '#000000', '#ffffff', '#ffffff', '#ffffff']);
});

test('the colours in use are known', () => {
  const game = editDesign(empty, { textSlot: 0, markSlot: 7 });
  assert.deepEqual([usesSlot(game, 0), usesSlot(game, 7), usesSlot(game, 1), usesSlot(empty, 0)], [true, true, false, false]);
});
