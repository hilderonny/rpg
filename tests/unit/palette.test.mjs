import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PALETTE, EMPTY_SLOT, isColor, nearestSlot, toRgba } from '../../app/domain/palette.js';

test('the default palette has 64 valid, distinct colours', () => {
  assert.equal(DEFAULT_PALETTE.length, 64);
  assert.deepEqual(DEFAULT_PALETTE.filter((color) => !isColor(color)), []);
  assert.equal(new Set(DEFAULT_PALETTE).size, 64);
});

test('only the empty slot is transparent', () => {
  const transparent = DEFAULT_PALETTE.flatMap((color, slot) => (toRgba(color)[3] < 255 ? [slot] : []));
  assert.deepEqual(transparent, [EMPTY_SLOT]);
  assert.equal(DEFAULT_PALETTE[EMPTY_SLOT], '#00000000');
});

test('nearestSlot finds exact colours and never the empty slot', () => {
  DEFAULT_PALETTE.forEach((color, slot) => slot && assert.equal(nearestSlot(color.slice(0, 7)), slot));
  assert.notEqual(nearestSlot('#000000'), EMPTY_SLOT);
});
