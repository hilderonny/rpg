// Bumping, letting in, jumping and looks: decisions 0080 to 0082.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookIndexAt } from '../../app/domain/actor.js';
import { isJumping, isStanding, placeOf } from '../../app/domain/movement.js';
import { admit, begin, move, on, say, set, when } from './stage.mjs';

const hero = { isActor: true, looks: { gehen: 250, schwimmen: 400, rennen: 125 } };
const water = { rules: [on('bump', admit), on('enter', set('player', 'look', 'schwimmen')), on('leave', set('player', 'look', 'gehen'))] };
const jump = (target, direction, count = 2, duration = 400) => move(target, direction, count, duration, 'jump');

test('an object is bumped into once per push, again after letting go', () => {
  const things = { S: { properties: { n: 0 }, rules: [on('bump', set('self', 'n', 1, 'by'))] } };
  const stage = begin(['@S'], things).wait(1, 'right');
  assert.equal(stage.thing('S').values.n, 1);
  assert.equal(stage.wait(0.1).wait(0.1, 'right').thing('S').values.n, 2);
  assert.equal(begin(['@.S'], things).wait(1, 'right').thing('S').values.n, 1, 'also at the end of a walk');
  const back = begin(['.@S'], things).wait(0.1, 'right').wait(0.6, 'left').wait(1, 'right');
  assert.equal(back.thing('S').values.n, 2);
});

test('a text does not open again while the direction is held', () => {
  const stage = begin(['@S'], { S: { rules: [on('bump', say('Zu tief'))] } }).wait(0.2, 'right');
  assert.equal(stage.text, 'Zu tief');
  assert.equal(stage.press().wait(1, 'right').text, null);
  assert.equal(stage.wait(0.1).wait(0.1, 'right').text, 'Zu tief');
});

test('only what is closed is bumped into: no walkable objects, no borders, no cells that the world blocks, no characters', () => {
  const rules = [on('bump', say('au'))];
  assert.equal(begin(['@S.'], { S: { isWalkable: true, rules } }).wait(1, 'right').text, null);
  const stage = begin(['@S'], { S: { rules } });
  stage.world.blocked[1] = 1;
  assert.equal(stage.wait(1, 'right').text, null);
  assert.equal(begin(['@F'], { F: { isActor: true, rules } }).wait(1, 'right').text, null);
  assert.equal(begin(['S@'], { S: { rules } }).wait(1, 'right').text, null);
});

test('a moving object is bumped into when it stands', () => {
  const things = { B: { rules: [on('talk', move('C', 'right', 1, 500))] }, C: { rules: [on('bump', say('au'))] } };
  const stage = begin(['C..', '@..', 'B..'], things).step('down').press().wait(0.3, 'up');
  assert.equal(stage.text, null);
  const caught = begin(['.C@', '..B'], { ...things, B: { rules: [on('talk', move('C', 'left', 1, 500))] } }).step('down').press().wait(0.2, 'left');
  assert.equal(caught.text, null);
});

test('letting in counts only in a rule with "bump"', () => {
  assert.deepEqual(begin(['@S'], { S: { rules: [on('talk', admit, say('nein'))] } }).step('right').press().press().wait(1).at, [0, 0]);
  assert.deepEqual(begin(['@S'], { S: { rules: [on('bump', admit)] } }).step('right').at, [1, 0]);
  const late = begin(['@S', '..'], { S: { rules: [on('bump', { id: 'x', kind: 'wait', duration: 1000 }, admit)] } }).wait(0.1, 'right').wait(0.5, 'down').wait(1);
  assert.deepEqual(late.at, [0, 1], 'the player is gone');
  const turned = begin(['@S', '#.'], { S: { rules: [on('bump', { id: 'x', kind: 'wait', duration: 500 }, admit)] } }).wait(0.1, 'right').wait(0.1, 'down').wait(1);
  assert.deepEqual(turned.at, [0, 0], 'it looks away');
});

test('letting in passes only this object', () => {
  const things = { S: { rules: [on('bump', admit)] }, F: { isActor: true }, W: {} };
  for (const other of ['F', 'W']) {
    const stage = begin(['@S', `.${other}`], things);
    stage.play.worlds.w[other].y = 0;
    assert.deepEqual(stage.wait(1, 'right').at, [0, 0], other);
  }
});

test('swimming goes from cell to cell without a pause, the look stays until the shore', () => {
  const stage = begin(['@ABC.'], { '@': hero, A: water, B: water, C: water });
  const seen = new Set();
  let still = 0;
  for (let tick = 0; tick < 24 * 3 + 14; tick++) {
    stage.wait(1 / 60, 'right');
    if (!stage.play.mover.step) still++;
    if (stage.at[0] >= 1) seen.add(stage.play.look);
  }
  assert.deepEqual([still, [...seen], stage.at], [0, ['schwimmen'], [3, 0]]);
  const { x } = placeOf(stage.play.mover, 0);
  assert.ok(x > 3 && x < 4, `one step on land, two in the water, the next has begun: ${x}`);
  stage.wait(0.5);
  assert.deepEqual([stage.at, stage.play.look], [[4, 0], 'gehen']);
});

test('without permission nobody gets in, but everybody out', () => {
  const lake = { ...water, rules: [on('bump', when('player', 'fins', true, [admit], [say('Zu tief')])), ...water.rules.slice(1), on('talk', set('player', 'fins', false))] };
  const stage = begin(['@AB.'], { '@': { ...hero, properties: { fins: true } }, A: lake, B: lake }).step('right');
  assert.deepEqual([stage.at, stage.play.look], [[1, 0], 'schwimmen']);
  stage.press();
  assert.equal(stage.wait(0.2, 'right').text, 'Zu tief');
  assert.deepEqual([stage.press().step('left').at, stage.play.look], [[0, 0], 'gehen']);
  assert.equal(stage.step('right').text, 'Zu tief');
});

test('the time of a step belongs to the look and counts from the next step on', () => {
  const run = (look) => begin(['@' + '.'.repeat(20), 'S' + '.'.repeat(20)], { '@': hero, S: { rules: [on('talk', set('player', 'look', look))] } }).step('down').press().wait(1, 'right').at[0];
  assert.deepEqual([run('gehen'), run('schwimmen'), run('rennen'), run(null), run('gone')], [4, 2, 7, 4, 4]);
  const stage = begin(['@E.....'], { '@': hero, E: { isWalkable: true, rules: [on('enter', set('player', 'look', 'rennen'))] } }).wait(0.25, 'right');
  assert.deepEqual([stage.play.look, stage.play.mover.step?.stepTime], ['rennen', 8 / 60]);
});

test('"Falls" reads a look, without one the block is skipped', () => {
  const ask = (value) => when('player', 'look', value, [say('ja')], [say('nein')]);
  const text = (value) => begin(['@S'], { '@': hero, S: { rules: [on('talk', ask(value), say('Ende'))] } }).step('right').press().text;
  assert.deepEqual([text('gehen'), text('rennen'), text(null)], ['ja', 'nein', 'Ende']);
  const other = begin(['@S', '.F'], { S: { rules: [on('talk', set('F', 'look', 'b'), when('F', 'look', 'b', [say('ja')]))] }, F: { isActor: true, looks: { a: 250, b: 250 } } });
  assert.equal(other.thing('F').look, 'a');
  assert.deepEqual([other.step('right').press().text, other.thing('F').look], ['ja', 'b']);
  assert.equal(begin(['@F'], { F: { isActor: true, looks: { a: 250, b: 250 }, values: { look: 'b' } } }).thing('F').look, 'b');
});

test('a jump leads over objects and characters, without "enter" and "leave" on the way', () => {
  for (const middle of [{}, { isActor: true }, { isWalkable: true, rules: [on('enter', say('betreten')), on('leave', say('verlassen'))] }]) {
    const stage = begin(['@M.', 'S..'], { M: middle, S: { rules: [on('talk', jump('player', 'right'), say('da'))] } }).step('down').press().wait(0.2);
    assert.deepEqual([stage.at, stage.play.mover.motion?.manner], [[0, 0], 'jump']);
    assert.ok(Math.abs(placeOf(stage.play.mover, 0).x - 1) < 0.01 && isJumping(stage.play.mover));
    assert.deepEqual([stage.wait(0.3).at, stage.text, isJumping(stage.play.mover)], [[2, 0], 'da', false]);
  }
  const blocked = begin(['@#.'], { '@': hero, S: {} });
  blocked.play.runs.push({ worldId: 'w', placedId: 'S', ruleId: 'r', follows: false, repeats: false, waitsFor: null, mover: null, ticks: 0, rest: [jump('player', 'right')] });
  assert.deepEqual(blocked.wait(0.6).at, [2, 0], 'also over blocked cells');
});

test('a jump begins only if its goal is free, else the player turns', () => {
  const from = (rows, things) => begin(rows, { ...things, S: { rules: [on('talk', jump('player', 'right'), say('da'))] } }).step('down').press();
  for (const [name, stage] of Object.entries({
    wall: from(['@.#', 'S..']), object: from(['@.M', 'S..'], { M: {} }), character: from(['@.M', 'S..'], { M: { isActor: true } }), border: from(['@.', 'S.']),
  })) assert.deepEqual([stage.at, stage.play.mover.motion, stage.play.mover.facing, stage.text], [[0, 0], null, 'right', 'da'], name);
});

test('the goal of a jump is taken from the start on', () => {
  const things = { S: { rules: [on('talk', { ...set('self', 'go', true) }, jump('player', 'right', 2, 1000))], properties: { go: false } }, M: {} };
  things.S.rules.push({ id: 'c', trigger: { kind: 'change', propertyId: 'go' }, blocks: [{ id: 'x', kind: 'wait', duration: 100 }, move('M', 'left')] });
  const stage = begin(['@..M', 'S...'], things).step('down').press().wait(2);
  assert.deepEqual([stage.at, stage.thing('M').x], [[2, 0], 3]);
});

test('ahead is where the player looks, a character looks itself, objects go where the player looks', () => {
  const boulder = { rules: [on('bump', move('self', 'ahead'))] };
  const stage = begin(['@B..#'], { B: boulder }).wait(3, 'right');
  assert.deepEqual([stage.thing('B').x, stage.at], [3, [2, 0]], 'pushed to the wall');
  const up = begin(['.', 'B', '@'], { B: boulder }).wait(0.1, 'up').wait(0.4);
  assert.equal(up.thing('B').y, 0);
  const things = { S: { rules: [on('talk', move('player', 'ahead'), move('F', 'ahead', 2))] }, F: { isActor: true, facing: 'left' } };
  const other = begin(['@S...F'], things).step('right').press().wait(1);
  assert.deepEqual([other.at, other.thing('F').x], [[0, 0], 3]);
  const cliff = begin(['@K..'], { K: { rules: [on('bump', jump('player', 'ahead'))] } }).wait(0.1, 'right').wait(0.5);
  assert.deepEqual(cliff.at, [2, 0]);
});

test('a character that stops for the player goes on in the direction in which it began', () => {
  const F = { isActor: true, facing: 'right', rules: [on('talk', say('Hallo')), on('repeat', move('self', 'ahead', 3, 1500), { id: 'x', kind: 'wait', duration: 60_000 })] };
  const stage = begin(['F...', '.@..'], { F }).wait(0.1).wait(0.1, 'up').press().wait(0.6);
  assert.equal(stage.text, 'Hallo');
  assert.equal(stage.thing('F').facing, 'down');
  assert.equal(stage.press().wait(2).thing('F').x, 3);
});

/** The hero with a look "sprung" of four tiles, 100 ms each. */
function jumper(rows, blocks, movesStanding = false) {
  const stage = begin(rows, { '@': { isActor: true, looks: { gehen: 250, sprung: 250 } }, K: { rules: [on('bump', ...blocks), on('talk', ...blocks)] } });
  const [walk, leap] = stage.game.actors[0].looks;
  walk.directions.down = { tilesetId: 's', tileId: 'g', count: 4, duration: 125 };
  leap.directions.down = { tilesetId: 's', tileId: 'j', count: 4, duration: 100 };
  leap.movesStanding = movesStanding;
  /** Numbers of the tiles shown, tick by tick while the look is "sprung". */
  const tiles = (ticks) => Array.from({ length: ticks }, () => {
    stage.wait(1 / 60);
    const { look, mover } = stage.play;
    return look === 'sprung' ? lookIndexAt(leap.directions.down, 0, 9, isStanding(mover) && !movesStanding ? null : mover.walked) : null;
  }).filter((tile) => tile !== null);
  return { stage, tiles };
}
const sixOf = (...tiles) => tiles.flatMap((tile) => Array(6).fill(tile));

test('the animation of a jump begins with the first tile, however far the player has walked before', () => {
  const blocks = [set('player', 'look', 'sprung'), jump('player', 'ahead', 2, 400), set('player', 'look', 'gehen')];
  for (const way of [[], ['left'], ['left', 'right', 'left'], ['left', 'left']]) {
    const other = jumper(['.@..', '.K..', '....'], blocks);
    for (const direction of way) other.stage.step(direction).step(direction === 'left' ? 'right' : 'left');
    other.stage.wait(1 / 60, 'down');
    assert.equal(other.stage.play.look, 'sprung');
    assert.deepEqual(other.tiles(40), sixOf(0, 1, 2, 3).slice(2), way.join());
    assert.deepEqual(other.stage.at, [1, 2]);
  }
});

test('on the spot only a look that is animated while standing runs', () => {
  const blocks = [set('player', 'look', 'sprung'), { id: 'x', kind: 'wait', duration: 400 }, set('player', 'look', 'gehen')];
  const shown = (movesStanding) => {
    const { stage, tiles } = jumper(['@', 'K'], blocks, movesStanding);
    stage.wait(1 / 60, 'down');
    return tiles(40);
  };
  assert.deepEqual(shown(true), sixOf(0, 1, 2, 3).slice(2));
  assert.deepEqual(shown(false), sixOf(0, 0, 0, 0).slice(2));
});

test('a look that is set back and again in the same tick goes on', () => {
  const { stage } = jumper(['@', 'K'], [set('player', 'look', 'sprung'), { id: 'x', kind: 'wait', duration: 200 }, set('player', 'look', 'gehen'), set('player', 'look', 'sprung')], true);
  stage.wait(1 / 60, 'down').wait(0.3);
  assert.ok(stage.play.mover.walked > 150, String(stage.play.mover.walked));
});
