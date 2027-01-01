import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  actorsWithChangedAnimation, actorsWithTile, addActor, countLooks, countLostLooks, countPlayerBlocks, createActor, inDrawingOrder, lookFor, lookIndexAt,
  addLook, countLookUses, createLook, duplicateLook, editLook, lookOf, placeOnCell, removeActor, removeLook, setLook, setPlayer,
} from '../../app/domain/actor.js';
import { createExample } from '../../app/domain/example.js';
import { createGame } from '../../app/domain/game.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';
import { countItemUses } from '../../app/domain/item.js';
import { countPropertyUses, duplicateTemplate, removeProperty, renameTemplate, setValue } from '../../app/domain/template.js';
import { duplicateTile, moveTile, removeTile } from '../../app/domain/tileset.js';

const look = (tileId, count = 1, duration = 125) => ({ tilesetId: 's', tileId, count, duration });
/** Game with characters of these ids. */
const gameWith = (...ids) => ids.reduce((game, id) => addActor(game, createActor(id, () => id)), createGame('Test', () => 'g'));
const names = (game) => game.actors.map((actor) => actor.name).join(', ');

test('the first character is the player, also after the player is deleted', () => {
  const game = gameWith('a', 'b', 'c');
  assert.deepEqual([game.playerId, setPlayer(game, 'b').playerId], ['a', 'b']);
  assert.equal(removeActor(game, 'a').playerId, 'b');
  assert.equal(removeActor(game, 'b').playerId, 'a');
  assert.equal(removeActor(setPlayer(game, 'c'), 'c').playerId, 'a');
  assert.equal(removeActor(gameWith('a'), 'a').playerId, null);
});

test('renaming and duplicating', () => {
  const game = gameWith('a', 'b');
  assert.equal(names(renameTemplate(game, 'a', '  Held ')), 'Held, b');
  const twice = duplicateTemplate(setLook(game, 'a', firstLook(game), 'down', look('t')), 'a', 'x');
  assert.equal(names(twice), 'a, a (Kopie), b');
  assert.deepEqual([twice.actors[1].looks[0].directions.down.tileId, twice.playerId], ['t', 'a']);
});

const firstLook = (game) => game.actors[0].looks[0].id;
const walkingDown = (game) => setLook(game, 'a', firstLook(game), 'down', look('t'));

test('what changes nothing returns the same game', () => {
  const game = walkingDown(gameWith('a'));
  assert.equal(setPlayer(game, 'a'), game);
  assert.equal(setLook(game, 'a', firstLook(game), 'down', look('t')), game);
  assert.equal(setLook(game, 'a', firstLook(game), 'up', null), game);
  for (const edit of [
    (now) => setPlayer(now, 'gone'), (now) => setLook(now, 'gone', firstLook(now), 'up', null), (now) => setLook(now, 'a', 'gone', 'up', look('t')), (now) => removeActor(now, 'gone'),
    (now) => renameTemplate(now, 'gone', 'x'), (now) => duplicateTemplate(now, 'gone', 'x'),
  ]) assert.equal(edit(game), game);
});

test('an empty direction looks like "down", else like the first one set', () => {
  const actorWith = (...looks) => ({ looks: looks.map((directions, at) => ({ id: `l${at}`, name: 'l', stepTime: 250, directions: { up: null, right: null, down: null, left: null, ...directions } })) });
  const shown = (...looks) => ['up', 'right', 'down', 'left'].map((direction) => lookOf(actorWith(...looks), `l${looks.length - 1}`, direction)?.tileId ?? '-').join('');
  assert.equal(shown({ down: look('d') }), 'dddd');
  assert.equal(shown({ down: look('d'), up: look('u') }), 'uddd');
  assert.equal(shown({ up: look('u') }), 'uuuu');
  assert.equal(shown({ left: look('l'), right: look('r') }), 'lrll');
  assert.equal(shown({}), '----');
  assert.equal(shown({ down: look('d'), up: look('u') }, { left: look('L') }), 'uddL', 'then like the first look');
  assert.equal(shown({ down: look('d'), up: look('u') }, { down: look('D') }), 'DDDD');
  assert.equal(lookOf(actorWith({ down: look('d') }, { down: look('D') }), 'gone', 'up')?.tileId, 'd');
});

test('a new tile keeps count and duration, an empty direction takes those of "down"', () => {
  const { actors: [{ looks: [empty] }] } = gameWith('a');
  assert.deepEqual(lookFor(empty, 'up', 's', 't', 9), look('t', 1, 125));
  const actor = { ...empty, directions: { ...empty.directions, down: look('d', 4, 200), left: look('l', 2, 90) } };
  assert.deepEqual(lookFor(actor, 'up', 's', 't', 9), look('t', 4, 200));
  assert.deepEqual(lookFor(actor, 'left', 's', 't', 9), look('t', 2, 90));
  assert.deepEqual(lookFor(actor, 'down', 's', 't', 3), look('t', 3, 200), 'no more than the tiles that follow');
});

test('standing shows the first tile, a step begins with the second one, single steps alternate', () => {
  const at = (cell, ...times) => times.map((walked) => lookIndexAt(cell, 5, 20, walked));
  assert.deepEqual(at(look('t', 4), null, 0, 124, 125, 249), [5, 6, 6, 7, 7]);
  assert.deepEqual(at(look('t', 4), 250, 375, 500), [8, 5, 6], 'second step with the other foot');
  assert.deepEqual(at(look('t', 1), null, 0, 125, 1000), [5, 5, 5, 5]);
  assert.deepEqual([null, 0, 125].map((walked) => lookIndexAt(look('t', 4), 18, 20, walked)), [18, 19, 18], 'end of the tileset');
});

test('a character stands centred on its footprint, the anchor is the left one of two middle cells', () => {
  const cell = { cellWidth: 16, cellHeight: 16 };
  const place = (tileWidth, tileHeight = 32) => {
    const { x, y } = placeOnCell({ tileWidth, tileHeight }, cell);
    return [x, y];
  };
  assert.deepEqual(place(8, 8), [4, 8]);
  assert.deepEqual(place(16), [0, -16]);
  assert.deepEqual(place(24), [-4, -16]);
  assert.deepEqual(place(32), [0, -16]);
  assert.deepEqual(place(48, 48), [-16, -32]);
  assert.deepEqual(place(64, 64), [-16, -48]);
});

test('characters that use a tile, or show an altered animation', () => {
  const game = createExample();
  const set = 'dorfbewohner';
  const ids = (actors) => actors.map((actor) => actor.id);
  assert.deepEqual(ids(actorsWithTile(game.actors, set, 'dorfaelteste')), ['dorfaelteste']);
  assert.deepEqual(ids(actorsWithTile(game.actors, set)), ['held', 'dorfaelteste', 'fischer', 'kind']);
  assert.deepEqual(actorsWithTile(game.actors, set, 'held-down-2'), []);
  assert.deepEqual([countLooks(game.actors, set), countLooks(game.actors, set, 'held')], [16, 1]);
  const altered = (after) => ids(actorsWithChangedAnimation(game, after, set));
  assert.deepEqual(altered(removeTile(game, set, 'held-down-2')), ['held']);
  assert.deepEqual(altered(moveTile(game, set, 'dorfaelteste', 0)), []);
  assert.deepEqual(altered(duplicateTile(game, set, 'dorfaelteste', 'x')), []);
});

test('from back to front: objects below cover a figure, but not what it is walking onto', () => {
  const figure = { name: 'figure', x: 4, y: 6.2, isWalkable: false };
  const isBefore = (x, y, isWalkable) => inDrawingOrder([{ name: 'thing', x, y, isWalkable }], [figure])[1].name === 'thing';
  assert.deepEqual([isBefore(4, 7, true), isBefore(4, 6, true), isBefore(4, 7, false), isBefore(4, 6, false)], [false, false, true, false]);
  assert.deepEqual([isBefore(4, 8, true), isBefore(5, 7, true)], [true, true], 'others stay in front, for example a tall gate');
});

test('several figures are sorted by row, the last one of the same row is in front', () => {
  const at = (name, x, y, isWalkable = false) => ({ name, x, y, isWalkable });
  const order = inDrawingOrder([at('mat', 1, 3, true), at('chest', 5, 2)], [at('child', 1, 2.5), at('elder', 3, 4), at('player', 2, 2)]);
  assert.deepEqual(order.map(({ name }) => name), ['chest', 'player', 'mat', 'child', 'elder']);
});

/** Two worlds whose signs mean the player; the hero has a property that nobody uses too. */
const storyGame = () => {
  const game = createExample();
  game.actors[0].properties.push({ id: 'n', name: 'ungenutzt', initial: 0 });
  game.worlds[1].placed[0].rules.push({
    id: 'r', trigger: { kind: 'talk' }, blocks: [{ id: 'dreh', kind: 'set', target: 'player', property: 'facing', mode: 'to', value: 'up' }, { id: 'h', kind: 'set', target: 'player', property: 'hilft', mode: 'to', value: true }],
  });
  return game;
};
const isReadable = (game) => assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);

test('another player gets the properties that the story uses', () => {
  const game = storyGame();
  const next = setPlayer(game, 'kind');
  assert.deepEqual(next.actors[3].properties.map(({ id }) => id), ['folgt', 'hilft', 'truhe', 'licht', 'schwimmen', 'springen']);
  assert.deepEqual(next.worlds, game.worlds);
  isReadable(next);
  assert.equal(setPlayer(next, 'held').actors[0], game.actors[0], 'it has them already');
  const heir = removeActor(game, 'held');
  assert.deepEqual([heir.playerId, heir.actors[0].properties.map(({ id }) => id)], ['dorfaelteste', ['hilft', 'truhe', 'licht', 'schwimmen', 'springen']]);
  isReadable(heir);
});

test('another player keeps what only an item needs', () => {
  const game = createExample();
  Object.assign(game, { worlds: [], start: null });
  game.actors.forEach((actor) => (actor.rules = []));
  for (const next of [setPlayer(game, 'kind'), removeActor(setPlayer(game, 'kind'), 'kind')]) {
    assert.ok(next.actors.find(({ id }) => id === next.playerId)?.properties.some(({ id }) => id === 'licht'));
    isReadable(next);
  }
});

test('without a character the blocks of the story lose their property', () => {
  let game = storyGame();
  for (const id of ['dorfaelteste', 'fischer', 'kind']) game = removeActor(game, id);
  assert.equal(countPlayerBlocks(game), 10);
  const empty = removeActor(game, 'held');
  assert.equal(countPlayerBlocks(empty), 0);
  assert.deepEqual(empty.items.map(({ grants }) => grants), [[], [], [], [], []]);
  assert.equal(countItemUses(empty, 'schluessel'), countItemUses(game, 'schluessel'), 'the bag needs no character');
  assert.equal(/** @type {any} */ (empty.worlds[1].placed[0].rules?.[1].blocks[0]).target, 'player');
  isReadable(empty);
});

test('looks are added, renamed, timed and copied', () => {
  let game = createExample();
  const looks = () => game.actors[1].looks.map(({ name, stepTime }) => `${name} ${stepTime}`).join(', ');
  game = addLook(game, 'dorfaelteste', createLook(' Rennen ', () => 'r'));
  assert.equal(looks(), 'Gehen 250, Rennen 250');
  game = editLook(editLook(game, 'dorfaelteste', 'r', { stepTime: 125 }), 'dorfaelteste', 'gehen', { name: ' Schlurfen' });
  game = duplicateLook(game, 'dorfaelteste', 'gehen', 'x');
  assert.equal(looks(), 'Schlurfen 250, Schlurfen (Kopie) 250, Rennen 125');
  assert.deepEqual(game.actors[1].looks[1].directions, game.actors[1].looks[0].directions);
  isReadable(game);
  for (const edit of [
    (now) => editLook(now, 'dorfaelteste', 'r', { name: ' ' }), (now) => editLook(now, 'dorfaelteste', 'r', { stepTime: 125 }), (now) => editLook(now, 'dorfaelteste', 'gone', { name: 'x' }),
    (now) => duplicateLook(now, 'dorfaelteste', 'gone', 'y'), (now) => removeLook(now, 'dorfaelteste', 'gone'), (now) => removeLook(now, 'gone', 'gehen'), (now) => removeLook(now, 'kind', 'gehen'),
  ]) assert.equal(edit(game), game);
});

/** Values of all blocks of the water. */
const valuesOfWater = (game) => game.things.find(({ id }) => id === 'wasser').rules.slice(1).map(({ blocks }) => blocks[0].value);

test('deleting a look empties its blocks and takes it from placed characters', () => {
  let game = createExample();
  assert.deepEqual(countLookUses(game, 'held', 'schwimmen'), { blocks: 1, placed: 0 });
  assert.deepEqual(countLookUses(game, 'fischer', 'gehen'), { blocks: 0, placed: 0 }, 'the same id, but another character');
  const less = removeLook(game, 'held', 'schwimmen');
  assert.deepEqual([valuesOfWater(less), less.actors[0].looks.length], [[null, 'gehen'], 1]);
  isReadable(less);
  game = duplicateLook(game, 'kind', 'gehen', 'zwei');
  game = setValue(game, 'quellental', 'kind-1', 'look', 'zwei');
  assert.equal(countLookUses(game, 'kind', 'zwei').placed, 1);
  const child = removeLook(game, 'kind', 'zwei').worlds[0].placed.find(({ id }) => id === 'kind-1');
  assert.deepEqual(child?.values, {});
  const first = removeLook(game, 'kind', 'gehen');
  assert.deepEqual(first.actors[3].looks.map(({ id }) => id), ['zwei']);
  isReadable(first);
});

test('looks that another player lacks leave empty values', () => {
  const game = createExample();
  const next = setPlayer(game, 'fischer');
  assert.equal(countLostLooks(game, 'fischer'), 1);
  assert.equal(countLostLooks(game, 'held'), 0);
  assert.deepEqual(valuesOfWater(next), [null, 'gehen']);
  isReadable(next);
  assert.deepEqual(valuesOfWater(removeActor(game, 'held')), [null, 'gehen']);
});

test('who jumps is in front of everything', () => {
  const order = inDrawingOrder([{ name: 'bush', x: 1, y: 9, isWalkable: false }], [{ name: 'jumper', x: 1, y: 2, isWalkable: false, isJumping: true }, { name: 'other', x: 1, y: 5, isWalkable: false }]);
  assert.deepEqual(order.map((/** @type {any} */ { name }) => name), ['other', 'bush', 'jumper']);
});

test('deleting a property of the player cleans the blocks of all worlds', () => {
  const game = storyGame();
  assert.deepEqual(countPropertyUses(game, 'held', 'hilft'), { blocks: 4, placed: 0, items: 0 });
  const next = removeProperty(game, 'held', 'hilft');
  assert.equal(countPlayerBlocks(next), countPlayerBlocks(game) - 4);
  isReadable(next);
});
