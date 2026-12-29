import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { path, pathEdges } from '../../app/art/world.js';
import { tilesInTurn } from '../../app/domain/animation.js';
import { canStep } from '../../app/domain/movement.js';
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

test('the characters show existing tiles, the hero four per direction', () => {
  const { tiles } = game.tilesets[1];
  const shown = (actor) => Object.values(actor.looks).map((look) => (look ? tilesInTurn(look, tiles).length : 0));
  assert.deepEqual(game.actors.map((actor) => [actor.name, shown(actor)]), [['Held', [4, 4, 4, 4]], ['Dorfälteste', [0, 0, 1, 0]]]);
  assert.equal(game.playerId, game.actors[0].id);
  assert.deepEqual([tiles.length, tiles[0].id, tiles.at(-1).id], [17, 'held', 'dorfaelteste']);
});

test('no tile of the example game is empty', () => {
  const empty = game.tilesets.flatMap((set) => set.tiles).filter((tile) => tile.pixels.every((slot) => slot === 0));
  assert.deepEqual(empty, []);
});

test('every cell of the path can be reached from the start', () => {
  const [world] = game.worlds;
  const pictures = [path, ...pathEdges].map(({ pixels }) => pixels.join());
  const ids = new Set(game.tilesets[0].tiles.filter(({ pixels }) => pictures.includes(pixels.join())).map((tile) => tile.id));
  const reached = new Set([game.start.y * world.width + game.start.x]);
  const ways = { up: -world.width, right: 1, down: world.width, left: -1 };
  for (const at of reached) {
    for (const [direction, by] of Object.entries(ways)) {
      if (canStep(world, at % world.width, Math.floor(at / world.width), direction)) reached.add(at + by);
    }
  }
  const cells = world.layers[0].cells.flatMap((cell, at) => (ids.has(cell.tileId) ? [at] : []));
  assert.ok(cells.length > 50);
  assert.deepEqual(cells.filter((at) => !reached.has(at)), []);
});
