import { mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutosave } from '../../app/storage/autosave.js';

test('writes only the newest state, 500 ms after the last change', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const write = mock.fn(async () => {});
  const autosave = createAutosave(write, assert.fail);
  autosave.schedule({ id: 'a', step: 1 });
  t.mock.timers.tick(400);
  autosave.schedule({ id: 'a', step: 2 });
  t.mock.timers.tick(499);
  assert.equal(write.mock.callCount(), 0);
  t.mock.timers.tick(1);
  assert.deepEqual(write.mock.calls.map((call) => call.arguments[0]), [{ id: 'a', step: 2 }]);
});

test('flush writes at once, cancelled records are not written', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const write = mock.fn(async () => {});
  const autosave = createAutosave(write, assert.fail);
  autosave.schedule({ id: 'a' });
  autosave.schedule({ id: 'b' });
  autosave.cancel('a');
  await autosave.flush();
  t.mock.timers.tick(1000);
  assert.deepEqual(write.mock.calls.map((call) => call.arguments[0].id), ['b']);
});

test('a failed write is reported and tried again with the next flush', async () => {
  const onError = mock.fn();
  const write = mock.fn(async () => {});
  write.mock.mockImplementationOnce(() => Promise.reject(new Error('full')));
  const autosave = createAutosave(write, onError);
  autosave.schedule({ id: 'a' });
  await autosave.flush();
  assert.equal(onError.mock.callCount(), 1);
  assert.equal(autosave.hasUnsaved(), true);
  await autosave.flush();
  assert.equal(write.mock.callCount(), 2);
  assert.equal(autosave.hasUnsaved(), false);
});

test('a record cancelled during a failing write does not come back', async () => {
  const autosave = createAutosave(() => Promise.reject(new Error('full')), () => {});
  autosave.schedule({ id: 'a' });
  const flushed = autosave.flush();
  autosave.cancel('a');
  await flushed;
  assert.equal(autosave.hasUnsaved(), false);
});
