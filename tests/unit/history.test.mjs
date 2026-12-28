import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HISTORY_LIMIT, addStep, createHistory, redo, undo } from '../../app/domain/history.js';

const filled = (count) => Array.from({ length: count }, (_, i) => i + 1).reduce(addStep, createHistory());

test('undo and redo walk through the steps and end with null', () => {
  const start = filled(2);
  const first = undo(start);
  const second = undo(first.history);
  assert.deepEqual([first.step, second.step, undo(second.history)], [2, 1, null]);
  const third = redo(second.history);
  const fourth = redo(third.history);
  assert.deepEqual([third.step, fourth.step, redo(fourth.history)], [1, 2, null]);
  assert.deepEqual(fourth.history, start);
});

test('only the newest 100 steps are kept', () => {
  const { past } = filled(HISTORY_LIMIT + 5);
  assert.equal(past.length, 100);
  assert.deepEqual([past[0], past.at(-1)], [6, 105]);
});

test('a new step clears redo', () => {
  const history = addStep(undo(filled(3)).history, 9);
  assert.deepEqual(history, { past: [1, 2, 9], future: [] });
});
