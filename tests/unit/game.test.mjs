import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_NAME_LENGTH, copyGame, createGame, renameGame } from '../../app/domain/game.js';
import { createExample } from '../../app/domain/example.js';

/** Ids n1, n2, … */
function counter() {
  let count = 0;
  return () => `n${++count}`;
}

test('a new game is empty, has the palette and a clean name', () => {
  const game = createGame('  Das  Tal ', counter());
  assert.equal(game.id, 'n1');
  assert.equal(game.name, 'Das Tal');
  assert.equal(game.palette.length, 64);
  assert.deepEqual([game.tilesets, game.worlds, game.start, game.actors, game.playerId], [[], [], null, [], null]);
});

test('renaming changes only the name and leaves the original alone', () => {
  const game = createExample();
  const renamed = renameGame(game, 'Neu');
  assert.deepEqual(renamed, { ...createExample(), name: 'Neu' });
  assert.equal(game.name, 'Beispielspiel');
});

test('a copy gets new ids for game and saves and shares nothing with the original', () => {
  const game = createExample();
  const saves = [{ id: 's1', gameId: game.id }, { id: 's2', gameId: game.id }];
  const copy = copyGame({ game, saves }, counter());
  assert.deepEqual(copy.game, { ...game, id: 'n1', name: 'Beispielspiel (Kopie)' });
  assert.deepEqual(copy.saves, [{ id: 'n2', gameId: 'n1' }, { id: 'n3', gameId: 'n1' }]);
  copy.game.tilesets[0].tiles[0].pixels[0] = 7;
  assert.notEqual(game.tilesets[0].tiles[0].pixels[0], 7);
});

test('the name of a copy stays within the limit', () => {
  const copy = copyGame({ game: createGame('x'.repeat(80), counter()), saves: [] }, counter());
  assert.equal(copy.game.name.length, MAX_NAME_LENGTH);
  assert.match(copy.game.name, / \(Kopie\)$/);
});
