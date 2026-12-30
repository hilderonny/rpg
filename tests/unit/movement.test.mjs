import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RELEASED, directionAt, press, release, settle, wantedOf } from '../../app/domain/controls.js';
import { hasSetOff, isStanding, placeOf as placeWithRest, standAt } from '../../app/domain/movement.js';
import { advancePlay } from '../../app/domain/play.js';

/** '#' is blocked */
const worldOf = (...rows) => ({
  id: 'w', placed: [], width: rows[0].length, height: rows.length, blocked: Uint8Array.from(rows.join(''), (char) => (char === '#' ? 1 : 0)),
});
/** A walk without objects; the play keeps the time that fills no tick, here beside the mover. */
function advance(world, { rest = 0, ...mover }, wanted, seconds) {
  const play = { worldId: 'w', mover, worlds: { w: {} }, runs: [], text: null, passage: null, hailed: null, pushed: 0, seed: 0, rest };
  const next = advancePlay({ things: [], actors: [], worlds: [world] }, play, wanted, seconds);
  return { ...next.mover, rest: next.rest };
}
const still = ({ rest, ...mover }) => mover;
const placeOf = (mover) => placeWithRest(mover, mover.rest);
/** The step is still under way after a moment. */
const canStep = (world, x, y, direction) => !isStanding(advance(world, standAt({ x, y }), direction, 0));
const walk = (world, mover, wanted, frame, count) => {
  let now = mover;
  for (let index = 0; index < count; index++) now = advance(world, now, wanted, frame);
  return now;
};

test('steps end at the borders and at blocked cells', () => {
  const world = worldOf('..', '.#');
  const free = (x, y) => ['up', 'right', 'down', 'left'].filter((direction) => canStep(world, x, y, direction)).join(' ');
  assert.deepEqual([free(0, 0), free(1, 0), free(0, 1)], ['right down', 'left', 'up']);
  assert.equal(free(1, 1), 'up left', 'a cell blocked later can be left');
  assert.equal(['up', 'right', 'down', 'left'].some((direction) => canStep(worldOf('.'), 0, 0, direction)), false);
});

test('a held direction gives an even pace whatever the frame length', () => {
  const world = worldOf('.'.repeat(30));
  for (const rate of [24, 30, 60, 75, 144, 240]) {
    const { x, y } = placeOf(walk(world, standAt({ x: 0, y: 0 }), 'right', 1 / rate, rate * 2));
    assert.ok(Math.abs(x - 8) < 0.001 && y === 0, `${rate} per second: ${x}`);
  }
  let last = 0;
  let mover = standAt({ x: 0, y: 0 });
  for (let index = 0; index < 200; index++) {
    mover = advance(world, mover, 'right', 1 / 100);
    const { x } = placeOf(mover);
    assert.ok(Math.abs(x - last - 0.04) < 1e-6, `frame ${index}: ${x - last}`);
    last = x;
  }
});

test('a new direction counts from the next cell on, and letting go ends the step first', () => {
  const world = worldOf('...', '...', '...');
  const going = walk(world, standAt({ x: 0, y: 0 }), 'right', 0.05, 2);
  const turned = advance(world, going, 'down', 0.05);
  assert.deepEqual([turned.facing, turned.step.x], ['right', 1]);
  assert.deepEqual(still(walk(world, turned, null, 0.05, 4)), { x: 1, y: 0, facing: 'right', step: null, motion: null, walked: 250 });
  const next = walk(world, turned, 'down', 0.05, 3);
  assert.deepEqual([next.x, next.y, next.facing, next.step.y], [1, 0, 'down', 1]);
});

test('in front of a wall the figure only turns', () => {
  const mover = advance(worldOf('.#'), standAt({ x: 0, y: 0 }), 'right', 1);
  assert.deepEqual(still(mover), { x: 0, y: 0, facing: 'right', step: null, motion: null, walked: 0 });
});

test('setting off is noticed, also from one step into the next', () => {
  const world = worldOf('....');
  const still = standAt({ x: 0, y: 0 });
  const first = advance(world, still, 'right', 0.2);
  const middle = advance(world, first, 'right', 0.02);
  assert.deepEqual([hasSetOff(still, first), hasSetOff(first, middle)], [true, false]);
  assert.equal(hasSetOff(middle, advance(world, middle, 'right', 0.1)), true);
});

test('time spent walking does not depend on the frame length and survives a stop', () => {
  const world = worldOf('.'.repeat(30));
  for (const rate of [24, 30, 60, 75, 144, 240]) {
    const { walked } = walk(world, standAt({ x: 0, y: 0 }), 'right', 1 / rate, rate * 2);
    assert.ok(Math.abs(walked - 2000) < 17, `${rate} per second: ${walked}`);
  }
  const once = walk(world, advance(world, standAt({ x: 0, y: 0 }), 'right', 0.05), null, 0.05, 20);
  assert.deepEqual([once.x, once.step, once.walked], [1, null, 250]);
  assert.equal(walk(world, advance(world, once, 'right', 0.05), null, 0.05, 20).walked, 500);
  assert.equal(walk(world, standAt({ x: 0, y: 0 }), 'left', 0.05, 20).walked, 0, 'in front of the border');
});

test('the latest key counts, letting it go returns to the one before', () => {
  let controls = settle(press(press(RELEASED, 'KeyD', 'right'), 'KeyW', 'up'));
  assert.equal(wantedOf(controls), 'up');
  controls = release(controls, 'KeyW');
  assert.equal(wantedOf(controls), 'right');
  assert.equal(wantedOf(release(controls, 'KeyD')), null);
  const twice = settle(press(controls, 'ArrowRight', 'right'));
  assert.equal(wantedOf(release(twice, 'ArrowRight')), 'right', 'another key for the same direction is still held');
});

test('a press shorter than a frame is kept until it is walked', () => {
  const controls = release(press(RELEASED, 'KeyA', 'left'), 'KeyA');
  assert.equal(wantedOf(controls), 'left');
  assert.equal(wantedOf(settle(controls)), null);
});

test('the cross knows four directions and a middle', () => {
  const points = [[0, -60], [70, 20], [-10, 40], [-50, 0], [5, 5]];
  assert.deepEqual(points.map(([x, y]) => directionAt(x, y, 14)), ['up', 'right', 'down', 'left', null]);
});
