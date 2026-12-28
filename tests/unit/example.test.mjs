import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';

const game = createExample();

test('the example game passes validation (sizes, slots, cells)', () => {
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('the example game has both usages and a world to walk on', () => {
  assert.deepEqual(
    game.tilesets.map((set) => [set.name, set.usage, set.tileWidth, set.tileHeight]),
    [['Dorf und Wald', 'world', 16, 16], ['Dorfbewohner', 'character', 16, 32]],
  );
  const [world] = game.worlds;
  assert.deepEqual(world.layers.map((layer) => layer.name), ['Boden', 'Objekte', 'Wipfel', 'Wolken']);
  assert.equal(world.characterLayerId, world.layers[1].id);
  assert.ok(world.layers[0].cells.every((cell) => cell));
  assert.equal(world.blocked[game.start.y * world.width + game.start.x], 0);
  assert.ok(world.blocked.includes(1));
});

test('no tile of the example game is empty', () => {
  const empty = game.tilesets.flatMap((set) => set.tiles).filter((tile) => tile.pixels.every((slot) => slot === 0));
  assert.deepEqual(empty, []);
});
