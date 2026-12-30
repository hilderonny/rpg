import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allOf, createBlock } from '../../app/domain/logic.js';
import { placeOf } from '../../app/domain/movement.js';
import { advancePlay, beginPlay, interact } from '../../app/domain/play.js';

const picture = (tileId) => ({ tilesetId: 's', tileId, count: 1, duration: 250 });
const set = (target, property, value, mode = 'to') => ({ ...createBlock('set', 'x'), target, property, value, mode });
const when = (target, property, value, then, otherwise = [], compare = 'is') => ({ ...createBlock('if', 'x'), target, property, value, compare, then, else: otherwise });
const say = (text) => ({ id: 'x', kind: 'say', text });
const move = (target, direction, count = 1, duration = 250 * count) => ({ id: 'x', kind: 'move', target, direction, count, duration });
const on = (kind, ...blocks) => ({ id: `${kind}-${Math.round(blocks.length)}`, trigger: { kind }, blocks });
const onChange = (propertyId, ...blocks) => ({ id: `change-${propertyId}`, trigger: { kind: 'change', propertyId }, blocks });

/**
 * Rows of a map: '#' blocked, '@' player, other letters an object each, described in `things`:
 * { isWalkable, properties: { name: initial }, values, rules }
 */
function begin(rows, things = {}, more = []) {
  const width = rows[0].length;
  const letters = [...rows.join('')];
  const at = (index) => ({ x: index % width, y: Math.floor(index / width) });
  const templates = Object.entries(things).map(([id, { isWalkable = false, properties = {}, rules = [] }]) => ({
    id, name: id, picture: picture(id), isWalkable, rules,
    properties: Object.entries(properties).map(([name, initial]) => ({ id: name, name, initial })),
  }));
  const placed = letters.flatMap((letter, index) =>
    things[letter] ? [{ id: letter, thingId: letter, name: letter, ...at(index), values: things[letter].values ?? {}, rules: null }] : [],
  );
  placed.push(...more);
  const world = { id: 'w', width, height: rows.length, blocked: Uint8Array.from(letters, (letter) => (letter === '#' ? 1 : 0)), placed };
  const game = { worlds: [world], things: templates };
  let play = beginPlay(game, { world, ...at(letters.indexOf('@')) });
  return {
    world,
    get play() { return play; },
    get at() { return [play.mover.x, play.mover.y]; },
    get text() { return play.text; },
    thing: (id) => play.worlds.w[id],
    /** Holds a direction, or nothing, for some seconds. */
    wait(seconds, wanted = null, frame = 1 / 60) {
      for (let count = Math.round(seconds / frame); count > 0; count--) play = advancePlay(game, play, wanted, frame);
      return this;
    },
    step(direction) { return this.wait(1 / 60, direction).wait(0.4); },
    press() { play = interact(game, play); return this; },
  };
}
const door = {
  properties: { open: false },
  rules: [onChange('open', when('self', 'open', true, [set('self', 'picture', picture('o')), set('self', 'walkable', true)], [set('self', 'walkable', false)]))],
};

test('a button opens the door through its property, before the text appears', () => {
  const stage = begin(['D..', 'B@.'], { D: door, B: { rules: [on('talk', set('D', 'open', true), say('Klick'))] } }).step('left').press();
  assert.deepEqual([stage.text, stage.thing('D').isWalkable, stage.thing('D').picture.tileId], ['Klick', true, 'o']);
  stage.press();
  assert.deepEqual([stage.text, stage.play.runs], [null, []]);
  assert.deepEqual(stage.step('up').step('left').at, [0, 0]);
});

test('only the object in front answers, and only a standing player asks', () => {
  const sign = { rules: [on('talk', say('Hallo'))] };
  assert.equal(begin(['S@'], { S: sign }).press().text, null, 'the player looks down');
  const stage = begin(['@...S'], { S: sign }).wait(0.1, 'right').press();
  assert.equal(stage.text, null);
  assert.equal(begin(['@S'], { S: { rules: [on('enter', say('Hallo'))] } }).step('right').press().text, null);
  const shared = begin(['@ES'], { E: { isWalkable: true, rules: [on('talk')] }, S: { rules: [on('enter'), on('talk', say('Hallo'))] }, M: {} });
  shared.play.worlds.w.S.x = 1;
  assert.equal(shared.wait(0.05, 'right').wait(0.4).press().text, 'Hallo', 'an empty rule does not stand in front of another object');
});

test('conditions choose a branch, also nested and with numbers', () => {
  const inner = when('self', 'n', 2, [say('mindestens zwei')], [say('weniger')], 'atLeast');
  const things = { S: { properties: { n: 0, on: true }, rules: [on('talk', set('self', 'n', 1, 'by'), when('self', 'on', true, [inner], [say('aus')]))] } };
  const stage = begin(['@S'], things).step('right').press();
  assert.equal(stage.text, 'weniger');
  assert.equal(stage.press().press().text, 'mindestens zwei');
  assert.equal(stage.thing('S').values.n, 2);
  const picked = begin(['@S'], { S: { rules: [on('talk', when('self', 'picture', picture('S'), [say('gleich')]))] } });
  assert.equal(picked.step('right').press().text, 'gleich');
});

test('leaving comes before entering, waiting objects trigger neither', () => {
  const things = {
    A: { isWalkable: true, rules: [on('leave', set('C', 'n', 10, 'by'))] },
    B: { isWalkable: true, rules: [on('enter', when('C', 'n', 10, [say('danach')], [say('davor')]))] },
    C: { properties: { n: 0 } },
  };
  assert.equal(begin(['@AB', 'C..'], things).step('right').step('right').text, 'danach');
  const pushed = begin(['PA', '@.'], { P: { rules: [on('talk', move('self', 'right'))] }, A: { isWalkable: true, rules: [on('enter', say('x'))] } });
  assert.deepEqual([pushed.step('up').press().wait(1).thing('P').x, pushed.text], [1, null]);
});

test('a cliff leads down from above and back from below', () => {
  const cliff = { isWalkable: true, rules: [on('enter', move('player', 'down'))] };
  assert.deepEqual(begin(['@', 'K', '.'], { K: cliff }).wait(1 / 60, 'down').wait(0.6).at, [0, 2]);
  const below = begin(['.', 'K', '@'], { K: cliff }).wait(0.6, 'up');
  assert.deepEqual(below.wait(0.5).at, [0, 2]);
  assert.equal(begin(['.', 'K', '@'], { K: cliff }).wait(0.3, 'up').wait(0.1).play.mover.facing, 'down');
  const twice = begin(['@', 'K', 'L', '.'], { K: cliff, L: cliff }).wait(1 / 60, 'down').wait(1);
  assert.deepEqual(twice.at, [0, 3], 'the next cliff goes on');
});

test('a movement takes its whole duration, whatever the frame length', () => {
  const things = { C: { rules: [on('talk', move('self', 'right', 3, 6000), say('fertig'))] } };
  for (const rate of [24, 30, 60, 75, 144]) {
    const stage = begin(['C...', '@...'], things).step('up').press().wait(3, null, 1 / rate);
    const { x } = placeOf(stage.thing('C'), stage.play.rest);
    assert.ok(Math.abs(x - 1.5) < 0.02, `${rate} per second: ${x}`);
    stage.wait(2.9, null, 1 / rate);
    assert.equal(stage.text, null);
    stage.wait(0.2, null, 1 / rate);
    assert.deepEqual([stage.text, stage.thing('C').x, stage.thing('C').motion], ['fertig', 3, null], `${rate} per second`);
  }
  const quick = begin(['@' + '.'.repeat(30), 'S' + '.'.repeat(30)], { S: { rules: [on('talk', move('player', 'right', 30, 50))] } });
  assert.deepEqual(quick.step('down').press().wait(0.1).at, [30, 0]);
});

test('obstacles end a movement early, and the chain goes on', () => {
  const chest = (count) => ({ rules: [on('talk', move('self', 'right', count), say('fertig'))] });
  const wall = begin(['C.#', '@..'], { C: chest(5) }).step('up').press().wait(1);
  assert.deepEqual([wall.thing('C').x, wall.text], [1, 'fertig']);
  const player = begin(['C@'], { C: chest(1) }).step('left').press();
  assert.deepEqual([player.thing('C').x, player.text], [0, 'fertig']);
  const other = begin(['C.D', '@..'], { C: chest(5), D: {} }).step('up').press().wait(1);
  assert.equal(other.thing('C').x, 1);
});

test('two objects do not end up in the same cell', () => {
  const things = { A: {}, B: {}, S: { rules: [on('talk', set('S', 'go', true), move('A', 'right', 1, 1000))], properties: { go: false } } };
  things.S.rules.push(onChange('go', move('B', 'left', 1, 1000)));
  const stage = begin(['A.B', '@S.'], things).step('right').press().wait(2);
  assert.deepEqual([stage.thing('A').x, stage.thing('B').x], [0, 1]);
});

test('a second movement of the same target waits for the first', () => {
  const things = {
    C: {}, S: { properties: { go: false }, rules: [on('talk', set('self', 'go', true), move('C', 'right', 1, 500)), onChange('go', move('C', 'down', 1, 500))] },
  };
  const stage = begin(['C.', '..', '@S'], things).step('right').press().wait(0.6);
  assert.deepEqual([stage.thing('C').x, stage.thing('C').y, stage.thing('C').motion?.direction], [0, 1, 'right']);
  assert.deepEqual([stage.wait(0.6).thing('C').x, stage.play.runs], [1, []]);
});

test('a forced player ignores the keys, then the held direction goes on', () => {
  const things = { E: { isWalkable: true, rules: [on('enter', move('player', 'right', 2, 1000))] } };
  const stage = begin(['@....', 'E....', '.....'], things).wait(0.75, 'down');
  assert.deepEqual([stage.play.mover.facing, stage.play.mover.motion.direction, stage.at[1]], ['right', 'right', 1]);
  assert.deepEqual(stage.wait(0.8, 'down').at, [2, 2]);
  assert.ok(stage.play.mover.walked > 1000);
});

test('a movement of the player waits for the end of its step and is not starved by a held key', () => {
  const things = { E: { isWalkable: true, rules: [on('leave', move('player', 'down'))] } };
  assert.deepEqual(begin(['@E......', '........'], things).wait(0.8, 'right').at.at(1), 1);
});

test('a text pauses everything else', () => {
  const things = { C: { rules: [on('talk', set('S', 'go', true), move('self', 'right', 2, 1000))] }, S: { properties: { go: false }, rules: [onChange('go', move('S', 'right', 1, 500), say('Halt'))] } };
  const stage = begin(['C...', '@...', 'S...'], things).step('up').press().wait(1);
  assert.equal(stage.text, 'Halt');
  const { x, motion } = stage.thing('C');
  stage.wait(2, 'right');
  assert.deepEqual([stage.thing('C').x, stage.thing('C').motion, stage.at], [x, motion, [0, 1]]);
  assert.equal(stage.press().wait(1).thing('C').x, 2);
});

test('one block changes all objects of a template, with their rules', () => {
  const things = { K: { rules: [on('talk', set(allOf('D'), 'open', true), set(allOf('none'), 'open', true), say('Auf'))] }, D: door };
  const stage = begin(['@KD'], things);
  // A second one of the same template
  const second = { ...stage.world.placed[1], id: 'E', x: 0, y: 1 };
  const two = begin(['@KD', '...'], things, [second]).step('right').press();
  assert.deepEqual(['D', 'E'].map((id) => [two.thing(id).values.open, two.thing(id).picture.tileId]), [[true, 'o'], [true, 'o']]);
  assert.equal(two.text, 'Auf', 'their rules come first');
});

test('the same rule does not start twice', () => {
  const things = { S: { properties: { n: 0 }, rules: [on('talk', set('self', 'n', 1, 'by'), move('C', 'right', 1, 1000))] }, C: {} };
  const stage = begin(['@S', 'C.'], things).step('right').press().wait(0.2).press().wait(0.2);
  assert.equal(stage.thing('S').values.n, 1);
  assert.equal(stage.wait(1).press().thing('S').values.n, 2);
});

test('endless chains end each tick and do not hold up others', () => {
  const things = {
    A: { properties: { n: 0 }, rules: [on('talk', set('self', 'n', 1, 'by')), onChange('n', set('B', 'n', 1, 'by'))] },
    B: { properties: { n: 0 }, rules: [onChange('n', set('A', 'n', 1, 'by')), on('talk', say('Hallo'))] },
  };
  const stage = begin(['A@B'], things).step('left').press();
  const { n } = stage.thing('A').values;
  assert.ok(n > 400 && n <= 1000, String(n));
  stage.step('right');
  assert.ok(stage.thing('A').values.n > n);
  assert.equal(stage.press().wait(0.1).text, 'Hallo');
});

test('overridden values take effect before the first picture, without texts and movements', () => {
  const rules = [onChange('open', ...door.rules[0].blocks, say('Hallo'), move('self', 'right'))];
  const stage = begin(['D.', '@.'], { D: { ...door, rules, values: { open: true } } });
  assert.deepEqual([stage.thing('D').isWalkable, stage.thing('D').picture.tileId, stage.text, stage.thing('D').x, stage.play.runs], [true, 'o', null, 0, []]);
  assert.equal(begin(['D.', '@.'], { D: door }).thing('D').isWalkable, false);
});

test('blocks with empty or missing targets are skipped', () => {
  const blocks = [
    set(null, null, null), set('gone', 'open', true), set('self', null, null), when('self', null, null, [say('dann')], [say('sonst')]),
    move(null, 'up'), move('gone', 'up'), say(' '), say('Ende'),
  ];
  assert.equal(begin(['@S'], { S: { rules: [on('talk', ...blocks)] } }).step('right').press().text, 'Ende');
});

test('a door that closes on the player lets it out, but not in', () => {
  const things = { D: { isWalkable: true, rules: [on('enter', set('self', 'walkable', false))] } };
  const stage = begin(['@D.'], things).step('right');
  assert.deepEqual([stage.at, stage.thing('D').isWalkable], [[1, 0], false]);
  assert.deepEqual(stage.step('right').at, [2, 0]);
  assert.deepEqual(stage.step('left').at, [2, 0]);
});
