import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addActor, createActor } from '../../app/domain/actor.js';
import { createGame } from '../../app/domain/game.js';
import { beginPlay } from '../../app/domain/play.js';
import { middleOf, setStart, startOf, turnStart } from '../../app/domain/start.js';
import { placeTemplate, setValue, solidCells } from '../../app/domain/template.js';
import { addThing, createThing } from '../../app/domain/thing.js';
import { addWorld, createWorld, paintBlocked } from '../../app/domain/world.js';

/** Worlds 'a' (5 x 3) and 'b' (4 x 4) */
function twoWorlds() {
  const world = (id, width, height) => {
    let count = 0;
    return createWorld({ name: id, width, height, cellWidth: 16, cellHeight: 16 }, () => (count++ ? `${id}${count}` : id));
  };
  return addWorld(addWorld(createGame('Test', () => 'g'), world('a', 5, 3)), world('b', 4, 4));
}

test('the flag stands on free cells only, and there is one', () => {
  const game = paintBlocked(twoWorlds(), 'a', [{ x: 1, y: 1 }], true);
  assert.equal(setStart(game, 'a', { x: 1, y: 1 }), game);
  assert.equal(setStart(game, 'a', { x: 5, y: 0 }), game);
  assert.equal(setStart(game, 'gone', { x: 0, y: 0 }), game);
  const marked = setStart(setStart(game, 'a', { x: 2, y: 1 }), 'b', { x: 3, y: 0 });
  assert.deepEqual(marked.start, { worldId: 'b', x: 3, y: 0, facing: 'down' });
  assert.equal(setStart(marked, 'b', { x: 3, y: 0 }), marked);
});

test('without a flag the free cell nearest to the middle counts', () => {
  const [world] = twoWorlds().worlds;
  assert.deepEqual(middleOf(world), { x: 2, y: 1 });
  const blocked = (cells) => paintBlocked(twoWorlds(), 'a', cells, true).worlds[0];
  assert.deepEqual(middleOf(blocked([{ x: 2, y: 0 }, { x: 2, y: 2 }])), { x: 1, y: 1 });
  assert.deepEqual(middleOf({ ...world, blocked: world.blocked.map(() => 1) }), { x: 2, y: 1 });
});

test('the beginning: flag, else the wanted world, else the first', () => {
  const game = twoWorlds();
  const where = (found) => found && [found.world.id, found.x, found.y];
  assert.deepEqual(where(startOf(game, 'b')), ['b', 1, 1]);
  assert.deepEqual(where(startOf(game, 'gone')), ['a', 2, 1]);
  assert.deepEqual(where(startOf(setStart(game, 'a', { x: 0, y: 0 }), 'b')), ['a', 0, 0]);
  assert.equal(startOf(createGame('Leer', () => 'g')), null);
});

test('the flag has a direction, at first that of the player character, and keeps it', () => {
  const actor = { ...createActor('Held', () => 'h'), facing: /** @type {const} */ ('up') };
  const game = addActor(twoWorlds(), actor);
  assert.equal(startOf(game)?.facing, 'up');
  assert.equal(turnStart(game, 'left'), game);
  const marked = setStart(game, 'a', { x: 0, y: 0 });
  assert.equal(marked.start?.facing, 'up');
  const turned = turnStart(marked, 'left');
  assert.equal(turnStart(turned, 'left'), turned);
  const moved = setStart(turned, 'b', { x: 1, y: 1 });
  assert.equal(moved.start?.facing, 'left');
  assert.equal(beginPlay(moved, /** @type {any} */ (startOf(moved))).mover.facing, 'left');
});

test('nobody begins inside an object', () => {
  const thing = (/** @type {string} */ id, /** @type {boolean} */ isWalkable) => ({ ...createThing(id, () => id), isWalkable });
  let game = addThing(addThing(twoWorlds(), thing('chest', false)), thing('mat', true));
  game = placeTemplate(game, 'a', 'chest', [{ x: 2, y: 1 }], () => 'p');
  assert.equal(setStart(game, 'a', { x: 2, y: 1 }), game);
  assert.notDeepEqual(middleOf(game.worlds[0], solidCells(game, game.worlds[0])), { x: 2, y: 1 });
  assert.notDeepEqual([startOf(game)?.x, startOf(game)?.y], [2, 1]);
  assert.notEqual(setStart(placeTemplate(game, 'a', 'mat', [{ x: 0, y: 0 }], () => 'q'), 'a', { x: 0, y: 0 }).start, null);
});
