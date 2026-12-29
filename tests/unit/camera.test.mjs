import { test } from 'node:test';
import assert from 'node:assert/strict';
import { followView, limitView, playZoom, zoomAt } from '../../app/domain/camera.js';

test('the view stops at the edges, a small world is centred', () => {
  const room = { width: 400, height: 200 };
  assert.deepEqual(limitView({ x: -5, y: 999, zoom: 2 }, room, { width: 640, height: 480 }), { x: 0, y: 380, zoom: 2 });
  assert.deepEqual(limitView({ x: 50, y: 50, zoom: 2 }, room, { width: 100, height: 100 }), { x: -50, y: 0, zoom: 2 });
});

test('zooming keeps the spot under the pointer', () => {
  const view = { x: 30, y: 10, zoom: 2 };
  const point = { x: 120, y: 60 };
  const next = zoomAt(view, point, 3);
  assert.deepEqual([next.x + point.x / 3, next.y + point.y / 3], [view.x + 60, view.y + 30]);
});

test('the scale of the game is whole and fits phones and PC', () => {
  const zooms = [[390, 844], [844, 390], [820, 1180], [1440, 900], [120, 90]].map(([width, height]) => playZoom({ width, height }, 16));
  assert.deepEqual(zooms, [3, 3, 5, 5, 2]);
  assert.equal(playZoom({ width: 1440, height: 900 }, 32), 2);
  assert.equal(playZoom({ width: 390, height: 844 }, 64), 1);
});

test('the camera follows, stops at the edges and centres a small world', () => {
  const room = { width: 400, height: 200 };
  const size = { width: 640, height: 480 };
  assert.deepEqual(followView({ x: 300, y: 200 }, 2, room, size), { x: 200, y: 150, zoom: 2 });
  assert.deepEqual(followView({ x: 8, y: 8 }, 2, room, size), { x: 0, y: 0, zoom: 2 });
  assert.deepEqual(followView({ x: 632, y: 472 }, 2, room, size), { x: 440, y: 380, zoom: 2 });
  assert.deepEqual(followView({ x: 8, y: 8 }, 2, room, { width: 16, height: 16 }), { x: -92, y: -42, zoom: 2 });
});

test('the uppermost row stays below what covers the screen', () => {
  const view = followView({ x: 8, y: 8 }, 2, { width: 400, height: 200 }, { width: 640, height: 480 }, 60);
  assert.equal(view.y, -30);
  assert.equal(followView({ x: 8, y: 472 }, 2, { width: 400, height: 200 }, { width: 640, height: 480 }, 60).y, 380);
});
