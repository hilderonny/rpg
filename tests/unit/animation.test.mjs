import { test } from 'node:test';
import assert from 'node:assert/strict';
import { driftAt, tileIndexAt, tilesInTurn, untilNextStep } from '../../app/domain/animation.js';

const cell = (count, duration = 250) => ({ tilesetId: 's', tileId: 'b', count, duration });

test('a cell shows its tile and the following ones in turn', () => {
  assert.deepEqual([0, 249, 250, 500, 750, 1000].map((time) => tileIndexAt(cell(4), 3, 10, time)), [3, 3, 4, 5, 6, 3]);
  assert.deepEqual([0, 5000].map((time) => tileIndexAt(cell(1), 3, 10, time)), [3, 3]);
});

test('an animation longer than the tileset uses the tiles that are there', () => {
  assert.deepEqual([0, 250, 500].map((time) => tileIndexAt(cell(4), 8, 10, time)), [8, 9, 8]);
  assert.equal(tileIndexAt(cell(4), 9, 10, 250), 9);
});

test('time until the next step, the same for all cells of one duration', () => {
  assert.deepEqual([untilNextStep(cell(2), 100), untilNextStep(cell(2, 100), 100), untilNextStep(cell(1), 100)], [150, 100, Infinity]);
});

test('ids of the tiles in turn', () => {
  const tiles = ['a', 'b', 'c'].map((id) => ({ id, pixels: new Uint8Array() }));
  assert.deepEqual(tilesInTurn(cell(2), tiles), ['b', 'c']);
  assert.deepEqual(tilesInTurn(cell(9), tiles), ['b', 'c']);
  assert.deepEqual(tilesInTurn(cell(2), tiles.slice(0, 1)), []);
});

test('drift goes on in both directions and repeats after the size of the world', () => {
  const world = { width: 10, height: 5, cellWidth: 16, cellHeight: 16 };
  assert.deepEqual(driftAt({ driftX: 6, driftY: -8 }, world, 500), { x: 3, y: -4 });
  assert.deepEqual(driftAt({ driftX: 100, driftY: -100 }, world, 2000), { x: 40, y: -40 });
});
