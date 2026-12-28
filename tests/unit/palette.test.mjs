import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_PALETTE, EMPTY_SLOT, colorText, fromRgba, isColor, nearestSlot, parseColor, toRgba,
} from '../../app/domain/palette.js';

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

test('typed colours, with or without alpha', () => {
  assert.equal(parseColor(' #F0B428A0 '), '#f0b428a0');
  assert.equal(parseColor('F0B428'), '#f0b428ff');
  for (const text of ['', '#f0b', '#f0b428a', '#g0b428', '#f0b428a0f']) assert.equal(parseColor(text), null);
});

test('colour to numbers and back, and as text', () => {
  assert.equal(fromRgba(toRgba('#0a0b0cff')), '#0a0b0cff');
  assert.deepEqual(['#f0b428ff', '#f0b428a0', '#ffffffff'].map(colorText), ['#F0B428', '#F0B428A0', '#FFFFFF']);
});
