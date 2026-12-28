import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limitView, zoomAt } from '../../app/domain/camera.js';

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
