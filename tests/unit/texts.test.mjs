import { test } from 'node:test';
import assert from 'node:assert/strict';
import { changeText, countText, exportText, needsExport } from '../../app/ui/texts.js';

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const NOW = at(28, 17);

test('last change', () => {
  assert.equal(changeText(at(28, 9, 5), NOW), 'Heute, 09:05');
  assert.equal(changeText(at(27, 23, 59), NOW), 'Gestern, 23:59');
  assert.equal(changeText(at(3, 12), NOW), '3. Dezember 2026');
});

test('last export', () => {
  assert.equal(exportText(null, NOW), 'Noch nie exportiert');
  assert.equal(exportText(at(28, 1), NOW), 'Export heute');
  assert.equal(exportText(at(27, 23), NOW), 'Export gestern');
  assert.equal(exportText(at(25, 23), NOW), 'Export vor 3 Tagen');
});

test('reminder: changed and not exported for 7 days', () => {
  assert.equal(needsExport({ modifiedAt: 0, exportedAt: null }, NOW), false, 'untouched example');
  assert.equal(needsExport({ modifiedAt: at(28, 9), exportedAt: null }, NOW), true, 'never exported');
  assert.equal(needsExport({ modifiedAt: at(28, 9), exportedAt: at(25, 9) }, NOW), false, 'exported recently');
  assert.equal(needsExport({ modifiedAt: at(28, 9), exportedAt: at(20, 9) }, NOW), true, 'export too old');
  assert.equal(needsExport({ modifiedAt: at(10, 9), exportedAt: at(11, 9) }, NOW), false, 'unchanged since export');
});

test('singular and plural', () => {
  assert.deepEqual([1, 2].map((count) => countText(count, 'Tile', 'Tiles')), ['1 Tile', '2 Tiles']);
});
