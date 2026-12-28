import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  discardChanges, editCopy, isChanged, markSaved, openCopy, receiveGame,
} from '../../app/domain/working-copy.js';

const game = (name) => ({ name });
const rename = (name) => (now) => ({ ...now, name });

test('changed until saved or discarded', () => {
  const copy = openCopy(game('A'));
  const edited = editCopy(copy, rename('B'));
  assert.deepEqual([isChanged(copy), isChanged(edited), isChanged(editCopy(copy, (now) => now))], [false, true, false]);
  assert.equal(isChanged(markSaved(edited, edited.game)), false);
  assert.deepEqual(discardChanges(edited), copy);
});

test('a change made while saving stays unsaved', () => {
  const written = editCopy(openCopy(game('A')), rename('B'));
  const later = editCopy(written, rename('C'));
  const copy = markSaved(later, written.game);
  assert.deepEqual([isChanged(copy), copy.game.name, copy.saved.name], [true, 'C', 'B']);
});

test('another window: taken over without own changes, else own ones stay and saving has to ask', () => {
  const other = game('Other');
  assert.deepEqual(receiveGame(openCopy(game('A')), other), openCopy(other));
  const copy = receiveGame(editCopy(openCopy(game('A')), rename('B')), other);
  assert.deepEqual([copy.game.name, copy.isOutdated, isChanged(copy)], ['B', true, true]);
  assert.deepEqual(discardChanges(copy), openCopy(other));
  assert.equal(markSaved(copy, copy.game).isOutdated, false);
});

test('deleted in another window: own changes stay', () => {
  assert.equal(receiveGame(openCopy(game('A')), undefined).game, undefined);
  const copy = receiveGame(editCopy(openCopy(game('A')), rename('B')), undefined);
  assert.deepEqual([copy.game.name, copy.isOutdated], ['B', true]);
  assert.equal(editCopy(openCopy(undefined), rename('X')).game, undefined);
});
