import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clear, clipRect, copy, createImage, drawLine, drawRect, fill, isEmpty, mirror, paste, rectBetween, rotate,
  samePixels, trim,
} from '../../app/domain/paint.js';

/** @param {string[]} rows one digit per pixel, '.' is slot 0 */
const image = (...rows) => ({
  width: rows[0].length,
  height: rows.length,
  pixels: Uint8Array.from([...rows.join('')].map((char) => (char === '.' ? 0 : Number(char)))),
});
const rows = ({ width, height, pixels }) =>
  Array.from({ length: height }, (_, y) => [...pixels.slice(y * width, (y + 1) * width)].map((slot) => slot || '.').join(''));
const is = (actual, ...expected) => assert.deepEqual(rows(actual), expected);

test('a single point is a dot, the original stays', () => {
  const start = createImage(3, 2);
  is(drawLine(start, [{ x: 1, y: 1 }], 5), '...', '.5.');
  assert.ok(isEmpty(start));
});

test('fast strokes have no gaps in any direction', () => {
  const ends = [[20, 7], [7, 20], [-20, 7], [7, -20], [-13, -20], [20, 20], [0, -9], [9, 0]];
  for (const [dx, dy] of ends) {
    const from = { x: 25, y: 25 };
    const to = { x: 25 + dx, y: 25 + dy };
    const { pixels } = drawLine(createImage(50, 50), [from, to], 1);
    const points = [...pixels.keys()].filter((at) => pixels[at]).map((at) => [at % 50, Math.floor(at / 50)]);
    assert.equal(points.length, Math.max(Math.abs(dx), Math.abs(dy)) + 1);
    assert.ok(pixels[from.y * 50 + from.x] && pixels[to.y * 50 + to.x]);
    for (const [x, y] of points) {
      const near = points.filter(([a, b]) => Math.max(Math.abs(a - x), Math.abs(b - y)) === 1);
      assert.ok(near.length >= 1, `gap at ${x},${y}`);
    }
  }
});

test('a stroke runs through all its points and is cut at the border', () => {
  is(drawLine(createImage(4, 3), [{ x: -2, y: 0 }, { x: 3, y: 0 }, { x: 3, y: 9 }], 2), '2222', '...2', '...2');
});

test('fill stops at other slots and at the border, and not diagonally', () => {
  const start = image('..1.', '.1..', '1...');
  is(fill(start, { x: 0, y: 0 }, 3), '331.', '31..', '1...');
  is(fill(start, { x: 3, y: 2 }, 3), '..13', '.133', '1333');
  is(fill(start, { x: 2, y: 0 }, 3), '..3.', '.1..', '1...');
  assert.equal(fill(start, { x: 0, y: 0 }, 0), start);
  assert.equal(fill(start, { x: 4, y: 0 }, 3), start);
});

test('rectangle filled and as outline, also beyond the border', () => {
  const rect = rectBetween({ x: 3, y: 2 }, { x: 1, y: 0 });
  is(drawRect(createImage(5, 3), rect, 4), '.444.', '.444.', '.444.');
  is(drawRect(createImage(5, 3), rect, 4, true), '.444.', '.4.4.', '.444.');
  is(drawRect(createImage(3, 3), rectBetween({ x: 1, y: 1 }, { x: 9, y: 9 }), 4, true), '...', '.44', '.4.');
});

test('mirror twice and rotate four times give the original', () => {
  const start = image('123', '4.5');
  is(mirror(start), '321', '5.4');
  is(rotate(start), '41', '.2', '53');
  assert.deepEqual(mirror(mirror(start)), start);
  assert.deepEqual(rotate(rotate(rotate(rotate(start)))), start);
});

test('copy, clear and paste; empty pixels leave the ground visible', () => {
  const start = image('12.', '3.4', '...');
  const rect = { x: 0, y: 0, width: 2, height: 2 };
  const piece = copy(start, rect);
  is(piece, '12', '3.');
  is(clear(start, rect), '...', '..4', '...');
  is(paste(start, piece, { x: 1, y: 0 }), '112', '334', '...');
  is(paste(start, piece, { x: 2, y: 2 }), '12.', '3.4', '..1');
  is(paste(start, piece, { x: -1, y: -1 }), '12.', '3.4', '...');
  is(paste(createImage(2, 1), start, { x: -1, y: -1 }), '.4');
  is(paste(piece, start, { x: 5, y: 0 }), '12', '3.');
  is(copy(start, { x: 2, y: 1, width: 2, height: 1 }), '4.');
});

test('a rectangle is clipped to the image', () => {
  const area = createImage(4, 4);
  assert.deepEqual(clipRect(area, { x: -1, y: 2, width: 3, height: 9 }), { x: 0, y: 2, width: 2, height: 2 });
  assert.equal(clipRect(area, { x: 4, y: 0, width: 2, height: 2 }), null);
});

test('trim removes empty borders', () => {
  is(trim(image('....', '.12.', '.3..', '....')), '12', '3.');
  is(trim(createImage(2, 1)), '..');
});

test('pixels are compared by content', () => {
  assert.ok(samePixels(Uint8Array.of(1, 2), Uint8Array.of(1, 2)));
  assert.ok(!samePixels(Uint8Array.of(1, 2), Uint8Array.of(1, 3)));
  assert.ok(!samePixels(Uint8Array.of(1, 2), Uint8Array.of(1, 2, 3)));
});
