import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { path, pathEdges } from '../../app/art/world.js';
import { tilesInTurn } from '../../app/domain/animation.js';
import { advancePlay, beginPlay, interact, speechOf } from '../../app/domain/play.js';
import { allBlocks } from '../../app/domain/logic.js';
import { canStartAt } from '../../app/domain/start.js';
import { solidCells } from '../../app/domain/template.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';

const game = createExample();

test('the example game passes validation (sizes, slots, cells)', () => {
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('the example game has both usages and a world to walk on', () => {
  assert.deepEqual(
    game.tilesets.map((set) => [set.name, set.usage, set.tileWidth, set.tileHeight]),
    [['Dorf und Wald', 'world', 16, 16], ['Gegenstände', 'world', 16, 16], ['Dorfbewohner', 'character', 16, 32], ['Rahmen', 'world', 16, 16], ['Tasten', 'world', 16, 16], ['Schwimmer', 'character', 16, 32]],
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
  const shown = (actor) => Object.values(actor.looks[0].directions).map((look) => (look ? tilesInTurn(look, tiles).length : 0));
  assert.deepEqual(game.actors.map((actor) => [actor.name, shown(actor)]), [
    ['Held', [4, 4, 4, 4]], ['Dorfälteste', [4, 4, 1, 4]], ['Fischer', [4, 4, 4, 4]], ['Kind', [4, 4, 4, 4]],
  ]);
  assert.equal(game.playerId, game.actors[0].id);
  assert.deepEqual([tiles.length, tiles[0].id, tiles[16].id], [61, 'held', 'dorfaelteste']);
});

test('no tile of the example game is empty', () => {
  const empty = game.tilesets.flatMap((set) => set.tiles).filter((tile) => tile.pixels.every((slot) => slot === 0));
  assert.deepEqual(empty, []);
});

test('every cell of the path can be reached from the start, with boots and fins', () => {
  const [world] = game.worlds;
  const pictures = [path, ...pathEdges].map(({ pixels }) => pixels.join());
  const ids = new Set(game.tilesets[0].tiles.filter(({ pixels }) => pictures.includes(pixels.join())).map((tile) => tile.id));
  const reached = new Set([game.start.y * world.width + game.start.x]);
  const things = new Set(game.things.flatMap(({ id }) => (['klippe', 'graben', 'wasser'].includes(id) ? [] : [id])));
  const closed = new Set(world.placed.filter(({ thingId }) => things.has(thingId)).map(({ x, y }) => y * world.width + x));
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

test('characters stand on free cells, block no way and cannot lock anybody in', () => {
  const [world] = game.worlds;
  const isFree = (at) => world.blocked[at] === 0 && !objects.has(at);
  const objects = solidCells({ ...game, actors: game.actors.map((actor) => ({ ...actor, isVisible: false })) }, world);
  const cells = world.placed.filter(({ thingId }) => game.actors.some(({ id }) => id === thingId)).map(({ x, y }) => y * world.width + x);
  assert.equal(cells.length, 3);
  assert.ok(cells.every(isFree));
  /** Neighbours by row and column. */
  const around = (at) => [at - world.width, at + world.width, ...(at % world.width ? [at - 1] : []), ...((at + 1) % world.width ? [at + 1] : [])];
  const reachable = (closed) => {
    const seen = new Set([game.start.y * world.width + game.start.x]);
    for (const at of seen) for (const next of around(at)) if (isFree(next) && !closed.includes(next)) seen.add(next);
    return seen;
  };
  // Where the player can go without them it can go with them, wherever the elder stands on its path
  const all = reachable([]).size;
  for (let step = 0; step <= 4; step++) assert.equal(reachable([cells[0] + step, ...cells.slice(1)]).size, all - 3);
  const [pond, house] = [8 * world.width + 18, 6 * world.width + 5];
  assert.ok(reachable(cells).has(pond) && reachable(cells).has(house));
});

test('the characters do what they are there for', () => {
  let play = beginPlay(game, { world: game.worlds[0], x: 3, y: 10 }, 5);
  const wait = (seconds, wanted = null) => {
    for (let tick = 0; tick < seconds * 60; tick++) play = advancePlay(game, play, wanted, 1 / 60);
  };
  const cellOf = (id) => [play.worlds.quellental[id].x, play.worlds.quellental[id].y].join();
  const fishing = new Set();
  const pacing = new Set();
  for (let count = 0; count < 100; count++) {
    wait(0.2);
    fishing.add(cellOf('fischer-1'));
    pacing.add(cellOf('dorfaelteste-1'));
  }
  assert.ok(fishing.size > 3);
  assert.deepEqual([...pacing].sort(), ['10,9', '11,9', '12,9', '13,9', '9,9']);
  assert.equal(cellOf('kind-1'), '3,9');
  wait(0.1, 'up');
  play = interact(game, play);
  assert.equal(play.text, 'Kind: Au ja, ich komme mit!');
  play = interact(game, play);
  wait(2, 'right');
  wait(2);
  const [x, y] = cellOf('kind-1').split(',').map(Number);
  assert.equal(Math.abs(play.mover.x - x) + Math.abs(play.mover.y - y), 1);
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

test('the story of the chest can be played to its end', () => {
  const start = beginPlay(game, { world: game.worlds[0], x: 14, y: 10 });
  const back = (play) => ({ ...play, mover: { ...play.mover, x: 14, y: 10, step: null } });
  /** Speaks to the elder, who walks up and down: the player waits beside the end of its path. */
  const meet = (play) => {
    let now = perform(back(play), 'u');
    for (let tick = 0; tick < 1200 && now.text === null; tick++) {
      now = advancePlay(game, now, 'left', 1 / 60);
      if (now.text === null) now = interact(game, now);
    }
    return now;
  };
  const told = meet(start);
  assert.match(told.text, /^Dorfälteste: Früher/);
  const asked = interact(game, interact(game, told));
  assert.deepEqual(speechOf(asked), {
    text: 'Dorfälteste: Hilfst du mir, sie zu finden?', answers: [{ id: 'antwort-1', text: 'Ja, gern' }, { id: 'antwort-2', text: 'Nein' }],
  });
  assert.equal(interact(game, asked, 'antwort-2').text, null);
  const promised = interact(game, asked, 'antwort-1');
  assert.match(promised.text, /^Dorfälteste: Danke!/);
  const helping = interact(game, promised);
  assert.match(meet(helping).text, /schon gefunden\?$/);
  const toChest = (play) => perform(back(play), 'dA');
  const found = toChest(helping);
  assert.match(found.text, /^Das muss die Truhe der Dorfältesten sein/);
  const later = interact(game, found);
  assert.match(toChest(later).text, /leer/);
  assert.match(meet(later).text, /^Dorfälteste: Du hast meine Truhe gefunden/);
});

test('a chest that was opened before the story existed still ends it', () => {
  const begin = beginPlay(game, { world: game.worlds[0], x: 14, y: 10 });
  const { quellental } = begin.worlds;
  const opened = { ...quellental['truhe-1'], values: { geoeffnet: true } };
  const play = { ...begin, values: { ...begin.values, hilft: true }, worlds: { ...begin.worlds, quellental: { ...quellental, 'truhe-1': opened } } };
  assert.equal(perform(play, 'dA').values.truhe, true);
});

test('every goal is a free cell', () => {
  const rules = [...game.things, ...game.worlds.flatMap(({ placed }) => placed)].flatMap((owner) => owner.rules ?? []);
  const goals = [...allBlocks(rules)].flatMap(({ block }) => (block.kind === 'goto' ? [block] : []));
  assert.deepEqual(goals.map(({ worldId, x, y }) => [worldId, x, y, canStartAt(game, worldId ?? '', { x, y })]), [
    ['haus', 4, 6, true], ['quellental', 5, 6, true],
  ]);
});

/** Walks to the door of the house from below. */
const atDoor = (play) => perform({ ...play, worldId: 'quellental', mover: { ...play.mover, x: 5, y: 7, step: null } }, 'u');

test('the key from the chest opens the door and is used up', () => {
  const begin = beginPlay(game, { world: game.worlds[0], x: 14, y: 10 });
  const shut = perform(atDoor(begin), 'uA');
  assert.match(shut.text, /^Abgeschlossen/);
  const found = perform({ ...begin, values: { ...begin.values, hilft: true } }, 'dAA');
  assert.deepEqual([found.items.schluessel, found.text], [1, null]);
  const open = perform(atDoor(found), 'uA');
  assert.deepEqual([open.items.schluessel, open.text, open.worlds.quellental['tuer-1'].isWalkable], [0, null, true]);
  assert.equal(perform(open, 'u').worldId, 'haus');
});

test('an open door takes no key', () => {
  const begin = beginPlay(game, { world: game.worlds[0], x: 9, y: 8 });
  const opened = perform({ ...begin, items: { ...begin.items, schluessel: 2 } }, '');
  const once = perform(atDoor(opened), 'uA');
  assert.equal(interact(game, once).items.schluessel, 1);
});

test('the fisherman gives his lantern once, and only with it the dark corner shows its chest', () => {
  const begin = beginPlay(game, { world: game.worlds[0], x: 18, y: 8 });
  const talked = interact(game, { ...begin, mover: { ...begin.mover, facing: 'left' } });
  assert.match(talked.text, /^Fischer: .*\nNimm meine Laterne/);
  const given = interact(game, talked);
  assert.equal(given.items.laterne, 1);
  const again = interact(game, given);
  assert.deepEqual([again.text, interact(game, again).items.laterne], ['Fischer: Heute beißt nichts an.', 1]);
  const inCorner = (play) => perform({ ...play, worldId: 'haus', mover: { ...play.mover, x: 2, y: 6 } }, 'lA').text;
  assert.match(inCorner(begin), /zu dunkel/);
  assert.match(inCorner(given), /^Im Schein der Laterne/);
});

test('the boots lead over the crevice to the fins, these through the pond to the island', () => {
  const begin = beginPlay(game, { world: game.worlds[0], x: 23, y: 2 });
  assert.equal(perform(begin, 'r').text, 'Der Graben ist zu breit.');
  const lit = { ...begin, items: { ...begin.items, laterne: 1 }, worldId: 'haus', mover: { ...begin.mover, x: 2, y: 6 } };
  const found = interact(game, perform(lit, 'lA'));
  assert.equal(found.items.sprungstiefel, 1);
  const put = (play, x, y) => ({ ...play, worldId: 'quellental', mover: { ...play.mover, x, y } });
  const over = perform(put(found, 23, 2), 'r');
  assert.equal(over.mover.x, 25);
  const [back, down] = [perform(over, 'l'), perform(over, 'dddd')];
  assert.deepEqual([back.mover.x, down.mover.x, down.mover.y], [23, 25, 7], 'by a jump, or by the cliff even without boots');
  const swimmer = interact(game, perform(over, 'rA'));
  assert.equal(swimmer.items.flossen, 1);
  assert.equal(perform(put(begin, 15, 5), 'r').text, 'Das Wasser ist zu tief.');
  const swimming = perform(put(swimmer, 15, 5), 'rrr');
  assert.deepEqual([swimming.mover.x, swimming.look], [17, 'schwimmen']);
  assert.equal(interact(game, interact(game, swimming)).items.apfel, 1);
});

test('sign and chest show a text, the cliff leads only downwards', () => {
  const at = (x, y) => beginPlay(game, { world: game.worlds[0], x, y });
  assert.match(perform(at(8, 10), 'dA').text, /^Vorsicht, Klippe/);
  assert.match(perform(at(14, 10), 'dA').text, /^Eine fremde Truhe/);
  assert.equal(perform(at(3, 11), 'd').mover.y, 13);
  assert.equal(perform(at(3, 13), 'u').mover.y, 13);
});
