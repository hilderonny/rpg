import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';

const game = createExample();

test('the example game passes validation (sizes, slots, stamp cells)', () => {
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('the example game has both usages and the stamp', () => {
  assert.deepEqual(
    game.tilesets.map((set) => [set.name, set.usage, set.tileWidth, set.tileHeight]),
    [['Dorf und Wald', 'world', 16, 16], ['Dorfbewohner', 'character', 16, 32]],
  );
  assert.deepEqual(game.stamps.map((stamp) => [stamp.name, stamp.width, stamp.height]), [['Großer Baum', 3, 4]]);
});

test('no tile of the example game is empty', () => {
  const empty = game.tilesets.flatMap((set) => set.tiles).filter((tile) => tile.pixels.every((slot) => slot === 0));
  assert.deepEqual(empty, []);
});
