import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { path, pathEdges } from '../../app/art/world.js';
import { tilesInTurn } from '../../app/domain/animation.js';
import { advancePlay, beginPlay, interact } from '../../app/domain/play.js';
import { allBlocks } from '../../app/domain/logic.js';
import { canStartAt } from '../../app/domain/start.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';

const game = createExample();

test('the example game passes validation (sizes, slots, cells)', () => {
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('the example game has both usages and a world to walk on', () => {
  assert.deepEqual(
    game.tilesets.map((set) => [set.name, set.usage, set.tileWidth, set.tileHeight]),
    [['Dorf und Wald', 'world', 16, 16], ['Gegenstände', 'world', 16, 16], ['Dorfbewohner', 'character', 16, 32]],
  );
  const [world] = game.worlds;
  assert.deepEqual(world.layers.map((layer) => layer.name), ['Boden', 'Objekte', 'Wipfel', 'Wolken']);
  assert.equal(world.characterLayerId, world.layers[1].id);
  assert.ok(world.layers[0].cells.every((cell) => cell));
  assert.equal(world.blocked[game.start.y * world.width + game.start.x], 0);
  assert.ok(world.blocked.includes(1));
});

test('the characters show existing tiles, the hero four per direction', () => {
  const { tiles } = game.tilesets[2];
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
  const closed = new Set(world.placed.filter(({ thingId }) => thingId !== 'klippe').map(({ x, y }) => y * world.width + x));
  for (const at of reached) {
    const x = at % world.width;
    for (const next of [at - world.width, at + world.width, x > 0 ? at - 1 : -1, x < world.width - 1 ? at + 1 : -1]) {
      if (world.blocked[next] === 0 && !closed.has(next)) reached.add(next);
    }
  }
  const cells = world.layers[0].cells.flatMap((cell, at) => (ids.has(cell.tileId) ? [at] : []));
  assert.ok(cells.length > 50);
  assert.deepEqual(cells.filter((at) => !reached.has(at)), []);
});

/** Goes cell by cell and speaks, 'A' is the button. */
function perform(play, moves) {
  let now = play;
  for (const move of moves) {
    if (move === 'A') now = interact(game, now);
    else {
      const wanted = { u: 'up', r: 'right', d: 'down', l: 'left' }[move];
      now = advancePlay(game, now, wanted, 1 / 60);
      for (let tick = 0; tick < 40; tick++) now = advancePlay(game, now, null, 1 / 60);
    }
  }
  return now;
}

test('the story works: first the button, then the lever opens the door', () => {
  const begin = beginPlay(game, { world: game.worlds[0], ...game.start });
  const things = (play) => play.worlds.quellental;
  // From the start (6, 8) below the button (9, 7), then around the fire to the lever (13, 7)
  const early = perform(begin, 'rrrrrrruA');
  assert.equal(early.text, 'Der Hebel klemmt noch.');
  assert.equal(things(early)['tuer-1'].isWalkable, false);
  const pressed = perform(early, 'AlllluA');
  assert.equal(pressed.text, 'Klick! Jetzt lässt sich der Hebel bewegen.');
  assert.equal(things(pressed)['knopf-1'].picture.tileId, 'knopf-an');
  const open = perform(pressed, 'ArrrruA');
  assert.deepEqual([open.text, things(open)['tuer-1'].isWalkable, things(open)['tuer-1'].picture.tileId], [null, true, 'tuer-offen']);
  const inside = perform(perform(open, 'llllllll' + 'uuu'), 'uu');
  assert.deepEqual([inside.worldId, inside.mover.x, inside.mover.y, inside.mover.facing], ['haus', 4, 4, 'up']);
  const outside = perform(perform(inside, 'ddd'), 'd');
  assert.deepEqual([outside.worldId, outside.mover.x, outside.mover.y, outside.mover.facing], ['quellental', 5, 7, 'down']);
  assert.equal(things(outside)['tuer-1'].isWalkable, true, 'the door is still open');
});

test('every goal is a free cell', () => {
  const rules = [...game.things, ...game.worlds.flatMap(({ placed }) => placed)].flatMap((owner) => owner.rules ?? []);
  const goals = [...allBlocks(rules)].flatMap(({ block }) => (block.kind === 'goto' ? [block] : []));
  assert.deepEqual(goals.map(({ worldId, x, y }) => [worldId, x, y, canStartAt(game, worldId ?? '', { x, y })]), [
    ['haus', 4, 6, true], ['quellental', 5, 6, true],
  ]);
});

test('sign and chest show a text, the cliff leads only downwards', () => {
  const at = (x, y) => beginPlay(game, { world: game.worlds[0], x, y });
  assert.match(perform(at(8, 10), 'dA').text, /^Vorsicht, Klippe/);
  const chest = perform(at(14, 10), 'dA');
  assert.equal(chest.text, 'Darin liegt nur ein alter Stiefel.');
  assert.equal(perform(chest, 'AA').text, 'Die Truhe ist leer.');
  assert.equal(perform(at(3, 11), 'd').mover.y, 13);
  assert.equal(perform(at(3, 13), 'u').mover.y, 13);
});
