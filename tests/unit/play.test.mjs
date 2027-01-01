import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allOf, createBlock, itemProperty } from '../../app/domain/logic.js';
import { placeOf } from '../../app/domain/movement.js';
import { PASSAGE_TICKS, advancePlay, beginPlay, darknessOf, interact, speechOf } from '../../app/domain/play.js';
import { ask, begin, goto, move, on, onChange, picture, say, set, when } from './stage.mjs';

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

/**
 * Worlds by id, as rows of a map like in `begin`; the player begins in the one with '@'. Objects are named after their letters,
 * so an object may be in several worlds.
 */
function travel(maps, things) {
  const templates = Object.entries(things).map(([id, { isWalkable = false, properties = {}, rules = [] }]) => ({
    id, name: id, picture: picture(id), isWalkable, rules,
    properties: Object.entries(properties).map(([name, initial]) => ({ id: name, name, initial })),
  }));
  let start;
  const worlds = Object.entries(maps).map(([id, rows]) => {
    const width = rows[0].length;
    const letters = [...rows.join('')];
    const at = (index) => ({ x: index % width, y: Math.floor(index / width) });
    const world = {
      id, width, height: rows.length, origin: { x: 0, y: 0 }, blocked: Uint8Array.from(letters, (letter) => (letter === '#' ? 1 : 0)),
      placed: letters.flatMap((letter, index) => (things[letter] ? [{ id: letter, thingId: letter, name: letter, ...at(index), values: {}, rules: null }] : [])),
    };
    if (letters.includes('@')) start = { world, ...at(letters.indexOf('@')) };
    return world;
  });
  const game = { worlds, things: templates, actors: [], items: [] };
  let play = beginPlay(game, start);
  return {
    worlds,
    get play() { return play; },
    /** For example "a 1/0". */
    get at() { return `${play.worldId} ${play.mover.x}/${play.mover.y}`; },
    get text() { return play.text; },
    thing: (worldId, id) => play.worlds[worldId][id],
    wait(seconds, wanted = null, frame = 1 / 60) {
      for (let count = Math.round(seconds / frame); count > 0; count--) play = advancePlay(game, play, wanted, frame);
      return this;
    },
    tick(wanted = null) { return this.wait(1 / 60, wanted); },
    /** Until the player stands and no world is being opened. */
    step(direction) { return this.tick(direction).wait(0.9); },
    press() { play = interact(game, play); return this; },
  };
}
const portal = (...blocks) => ({ isWalkable: true, rules: [on('enter', ...blocks)] });

test('a portal leads into another world, place and facing change in the dark', () => {
  const stage = travel({ a: ['@P'], b: ['...', '...'] }, { P: portal(goto('b', 2, 1, 'left')) }).tick('right');
  while (!stage.play.passage) stage.tick();
  assert.deepEqual([stage.at, darknessOf(stage.play)], ['a 1/0', 0]);
  for (let ticks = 1; ticks < PASSAGE_TICKS; ticks++) {
    stage.tick();
    assert.equal(stage.at, ticks < PASSAGE_TICKS / 2 ? 'a 1/0' : 'b 2/1');
    if (ticks === PASSAGE_TICKS / 2) assert.equal(darknessOf({ ...stage.play, rest: 0 }), 1);
  }
  assert.deepEqual([stage.tick().play.passage, stage.play.mover.facing, stage.play.runs, darknessOf(stage.play)], [null, 'left', [], 0]);
});

test('arriving counts neither as entering nor as leaving', () => {
  const things = { P: portal(goto('b', 0, 0)), Q: portal(goto('a', 1, 0)), L: { isWalkable: true, rules: [on('leave', say('weg'))] } };
  const stage = travel({ a: ['@P'], b: ['Q.'] }, things).step('right').wait(3);
  assert.deepEqual([stage.at, stage.play.runs], ['b 0/0', []]);
  assert.equal(stage.step('right').step('left').at, 'a 1/0', 'only the next step onto it leads back');
  const left = travel({ a: ['@L'], b: ['..'] }, { ...things, L: { isWalkable: true, rules: [on('enter', goto('b', 0, 0)), on('leave', say('weg'))] } });
  assert.deepEqual([left.step('right').wait(1).text, left.at], [null, 'b 0/0']);
});

test('a held direction leads on after the arrival, at any frame rate', () => {
  const places = [24, 30, 60, 75, 144].map((rate) => {
    const { play } = travel({ a: ['@P.'], b: ['.'.repeat(20)] }, { P: portal(goto('b', 3, 0, 'up')) }).wait(2, 'right', 1 / rate);
    const { x } = placeOf(play.mover, play.rest);
    return [play.worldId, Math.round(x * 10) / 10];
  });
  assert.deepEqual(places, Array(5).fill(['b', 8.4]));
});

test('nothing else happens during a passage', () => {
  const things = {
    B: { rules: [on('talk', move('C', 'right', 5, 5000), say('fertig'))] }, C: {}, P: portal(goto('b', 0, 0)), S: { rules: [on('talk', say('Hallo'))] },
  };
  const stage = travel({ a: ['B@P', 'C..'], b: ['.', 'S'] }, things).step('left').press().tick('right');
  while (!stage.play.passage) stage.tick('right');
  const before = stage.thing('a', 'C');
  assert.ok(before.motion);
  const { passage, ...rest } = stage.play;
  stage.press().wait(10 / 60, 'left');
  assert.deepEqual([stage.play.mover, stage.play.worlds, stage.play.runs], [rest.mover, rest.worlds, rest.runs]);
  stage.wait(3);
  assert.deepEqual([stage.at, stage.thing('a', 'C'), stage.text], ['b 0/0', before, null], 'the world that was left stands still');
  assert.equal(stage.press().text, 'Hallo');
});

test('the world that was left goes on where it was', () => {
  const things = {
    B: { properties: { n: 0 }, rules: [on('talk', set('self', 'n', 1, 'by'), move('C', 'right', 1, 2000), say('fertig'))] }, C: {},
    P: portal(goto('b', 0, 0)), Q: portal(goto('a', 1, 0)),
  };
  const stage = travel({ a: ['B@P', 'C..'], b: ['.Q'] }, things).step('left').press().tick('right').wait(5);
  assert.deepEqual([stage.at, stage.thing('a', 'B').values.n, stage.text], ['b 0/0', 1, null]);
  assert.deepEqual([stage.step('right').wait(3).text, stage.at, stage.thing('a', 'C').x], ['fertig', 'a 1/0', 1]);
});

test('the chain goes on after the arrival and still means the objects of its world', () => {
  const things = {
    P: portal(goto('b', 0, 0), set('L', 'on', true), move('player', 'right', 2, 200), say('Willkommen'), goto('a', 0, 0), say('zurück')),
    L: { properties: { on: false }, rules: [onChange('on', set('self', 'picture', picture('hell')), say('Licht'))] },
  };
  const stage = travel({ a: ['@PL'], b: ['...L'] }, things).tick('right').wait(1);
  assert.deepEqual([stage.at, stage.text], ['b 0/0', 'Licht'], 'a rule that it starts comes along');
  assert.deepEqual([stage.thing('a', 'L').picture.tileId, stage.thing('b', 'L').picture.tileId, stage.thing('b', 'L').values.on], ['hell', 'L', false]);
  assert.deepEqual([stage.press().wait(0.5).text, stage.at], ['Willkommen', 'b 2/0']);
  assert.deepEqual([stage.press().wait(1).text, stage.at], ['zurück', 'a 0/0']);
  assert.deepEqual(stage.press().play.runs, []);
});

test('moving an object of the world that was left waits for the return', () => {
  const things = { P: portal(goto('b', 0, 0), move('C', 'right', 1, 500), say('fertig')), C: {}, Q: portal(goto('a', 0, 0)) };
  const stage = travel({ a: ['@P', 'C.'], b: ['.QC.'] }, things).tick('right').wait(3);
  assert.deepEqual([stage.thing('a', 'C').x, stage.thing('b', 'C').x, stage.text, stage.play.runs[0].follows], [0, 2, null, false]);
  assert.deepEqual([stage.step('right').wait(2).text, stage.thing('a', 'C').x, stage.thing('b', 'C').x], ['fertig', 1, 2]);
});

test('without a goal, or with one outside, the block is skipped', () => {
  const blocks = [goto(null, 0, 0), goto('gone', 0, 0), goto('b', 1, 0), goto('b', 0, -1), say('Ende')];
  const stage = travel({ a: ['@P'], b: ['.'] }, { P: portal(...blocks) }).step('right');
  assert.deepEqual([stage.text, stage.at], ['Ende', 'a 1/0']);
});

test('the player arrives on a cell that is taken and can walk off', () => {
  const stage = travel({ a: ['@P'], b: ['#.', 'C.'] }, { P: portal(goto('b', 0, 1)), C: {} }).step('right');
  assert.equal(stage.at, 'b 0/1');
  assert.equal(stage.step('right').at, 'b 1/1');
  assert.equal(travel({ a: ['@P'], b: ['#.'] }, { P: portal(goto('b', 0, 0)) }).step('right').step('right').at, 'b 1/0');
});

test('the goal may be in the same world, also moved by its origin', () => {
  const stage = travel({ a: ['@P...'] }, { P: portal(goto('a', 3, 0, 'up'), say('hier')) });
  stage.worlds[0].origin = { x: 1, y: 0 };
  stage.step('right');
  assert.deepEqual([stage.at, stage.play.mover.facing, stage.text], ['a 4/0', 'up', 'hier']);
});

test('a lever opens a world only when the player stands', () => {
  const things = { S: { rules: [on('talk', move('player', 'right', 2, 500), goto('b', 0, 0))] } };
  const stage = travel({ a: ['S@..'], b: ['.'] }, things).step('left').press().wait(0.3);
  assert.equal(stage.play.passage, null);
  assert.equal(stage.wait(1).at, 'b 0/0');
});

test('if two rules open a world at once the first counts, others wait for the return', () => {
  const rules = [on('enter', goto('b', 0, 0)), { ...on('enter', say('Hallo'), goto('b', 2, 0)), id: 'second' }, { ...on('enter', set('self', 'n', 1, 'by')), id: 'third' }];
  const things = { P: { isWalkable: true, properties: { n: 0 }, rules }, Q: portal(goto('a', 0, 0)) };
  const stage = travel({ a: ['@P'], b: ['.Q.'] }, things).step('right');
  assert.deepEqual([stage.at, stage.play.runs.map(({ ruleId }) => ruleId)], ['b 0/0', ['third']]);
  stage.step('right').wait(2);
  assert.deepEqual([stage.at, stage.text, stage.thing('a', 'P').values.n, stage.play.runs], ['a 0/0', null, 1, []]);
});

test('each answer runs its blocks, then the chain goes on', () => {
  const things = { S: { properties: { n: 0 }, rules: [on('talk', ask('Und?', { Ja: [set('self', 'n', 1), say('gut')], Nein: [], ' ': [say('nie')] }), set('self', 'n', 10, 'by'), say('Ende'))] } };
  const asked = () => begin(['@S'], things).step('right').press();
  assert.deepEqual(asked().speech, { text: 'Und?', answers: [{ id: 'Ja', text: 'Ja' }, { id: 'Nein', text: 'Nein' }] });
  const yes = asked().press('Ja');
  assert.deepEqual([yes.text, yes.thing('S').values.n], ['gut', 1]);
  assert.deepEqual([yes.press().text, yes.thing('S').values.n, yes.press().text, yes.play.runs], ['Ende', 11, null, []]);
  const no = asked().press('Nein');
  assert.deepEqual([no.text, no.thing('S').values.n], ['Ende', 10]);
  const open = asked();
  const before = open.play;
  for (const wrong of [undefined, 'gone', 'empty']) assert.equal(open.press(wrong).play, before);
  assert.equal(open.wait(1, 'left').play, before, 'everything stands still');
});

test('a question without answers is a text, an empty one is skipped', () => {
  const press = (...blocks) => begin(['@S'], { S: { rules: [on('talk', ...blocks, say('Ende'))] } }).step('right').press();
  const plain = press(ask('Hm', { ' ': [say('nie')] }));
  assert.deepEqual([plain.speech, plain.press().text], [{ text: 'Hm', answers: [] }, 'Ende']);
  assert.equal(press(ask(' ', { ' ': [] })).text, 'Ende');
  assert.deepEqual(press(ask('', { Ja: [] })).speech, { text: '', answers: [{ id: 'Ja', text: 'Ja' }] });
});

test('a character goes on speaking in another world', () => {
  const villager = { isActor: true, rules: [on('talk', say('eins'), goto('x', 0, 0), say('zwei'))] };
  const stage = begin(['@S'], { S: villager });
  stage.world.origin = { x: 0, y: 0 };
  stage.game.worlds.push({ ...stage.world, id: 'x', placed: [] });
  const game = { ...stage.game }; // the beginning is remembered per game, without the new world
  const play = interact(game, advancePlay(game, beginPlay(game, { world: stage.world, x: 0, y: 0 }), 'right', 1 / 60));
  assert.equal(speechOf(play)?.text, 'eins');
  let next = interact(game, play);
  assert.equal(speechOf(next), null);
  for (let tick = 0; tick < 60; tick++) next = advancePlay(game, next, null, 1 / 60);
  assert.deepEqual([next.worldId, speechOf(next)?.text], ['x', 'zwei']);
});

test('what the player remembers holds in every world', () => {
  const things = {
    '@': { isActor: true, properties: { hilft: false, n: 5 } },
    S: { rules: [on('talk', set('player', 'hilft', true), set('player', 'n', 2, 'by'), set('player', 'facing', 'up'), goto('x', 0, 0))] },
    T: { rules: [on('talk', when('player', 'hilft', true, [when('player', 'n', 7, [say('Danke')])], [say('Wer bist du?')]))] },
  };
  const stage = begin(['@S', '.T'], things);
  const world = { ...stage.world, origin: { x: 0, y: 0 } };
  const game = { ...stage.game, worlds: [world, { ...world, id: 'x' }] };
  const wait = (play, wanted) => {
    let now = advancePlay(game, play, wanted, 1 / 60);
    for (let tick = 0; tick < 60; tick++) now = advancePlay(game, now, null, 1 / 60);
    return now;
  };
  const start = beginPlay(game, { world, x: 0, y: 0 });
  assert.deepEqual(start.values, { hilft: false, n: 5 });
  const changed = interact(game, advancePlay(game, start, 'right', 1 / 60));
  assert.deepEqual([changed.values, changed.mover.facing], [{ hilft: true, n: 7 }, 'up']);
  const there = wait(changed, null);
  assert.equal(there.worldId, 'x');
  const talk = (play) => interact(game, advancePlay(game, wait(play, 'down'), 'right', 1 / 60));
  assert.equal(talk(there).text, 'Danke');
  assert.equal(talk(start).text, 'Wer bist du?');
});

test('the player turns when it stands', () => {
  const things = { '@': { isActor: true }, E: { isWalkable: true, rules: [on('enter', set('player', 'facing', 'up'))] }, S: { isWalkable: true, rules: [{ ...on('repeat', set('player', 'facing', 'left')) }] } };
  assert.equal(begin(['@E'], things).step('right').play.mover.facing, 'up');
  const walking = begin(['@.S'], things).wait(0.1, 'right');
  assert.equal(walking.play.mover.facing, 'right');
  assert.deepEqual([walking.wait(0.4).play.mover.facing, walking.at], ['left', [1, 0]]);
});

test('without a player character its blocks do nothing', () => {
  const stage = begin(['@S'], { S: { rules: [on('talk', set('player', 'n', 1), when('player', 'n', 1, [say('ja')], [say('nein')]), say('Ende'))] } });
  assert.deepEqual([stage.step('right').press().text, stage.play.values], ['Ende', {}]);
});

test('the player begins with the direction of its character, also for rules before the first picture', () => {
  const things = {
    '@': { isActor: true, facing: 'left', properties: { n: 1 } },
    S: { properties: { on: false }, values: { on: true }, rules: [onChange('on', when('player', 'facing', 'left', [set('self', 'walkable', true)]), set('player', 'n', 5))] },
  };
  const stage = begin(['@S'], things);
  assert.deepEqual([stage.play.mover.facing, stage.thing('S').isWalkable, stage.play.values], ['left', true, { n: 1 }]);
});

/** A button that does this when it is spoken to, below it the player with one property. */
const withBag = (items, ...blocks) =>
  begin(['A', '@'], { A: { properties: { n: 0 }, rules: [on('talk', ...blocks)] }, '@': { isActor: true, facing: 'up', properties: { licht: false } } }, [], 0, items);
const item = (id, initial = 0, grants = []) => ({ id, initial, grants });
const give = (mode, itemId, count = 1) => ({ ...createBlock('give', 'x'), mode, itemId, count });
const isLight = when('player', 'licht', true, [say('hell')], [say('dunkel')]);

test('items are given and taken, from 0 to 99', () => {
  const stage = withBag([item('a', 2), item('b', 98)], give('take', 'a', 5), give('give', 'b', 5), give('give', null), give('give', 'gone'));
  assert.deepEqual(stage.play.items, { a: 2, b: 98 });
  assert.deepEqual(stage.press().play.items, { a: 0, b: 99 });
});

test('"Falls" counts items', () => {
  const has = (value, compare) => when('player', itemProperty('a'), value, [say('ja')], [say('nein')], compare);
  const textFor = (count, ...rest) => withBag([item('a', count)], has(...rest)).press().text;
  assert.deepEqual([textFor(0, 1, 'atLeast'), textFor(1, 1, 'atLeast'), textFor(2, 1, 'atMost'), textFor(2, 2, 'is')], ['nein', 'ja', 'nein', 'ja']);
});

test('a property is "yes" while any item that grants it is in the bag', () => {
  const items = [item('lamp', 1, ['licht']), item('torch', 1, ['licht'])];
  const stage = withBag(items, isLight, give('take', 'lamp'), isLight, give('take', 'torch'), isLight);
  assert.deepEqual([stage.press().text, stage.press().text, stage.press().text], ['hell', 'hell', 'dunkel']);
});

test('the own value is set as before and counts again when the item is gone', () => {
  const stage = withBag([item('lamp', 1, ['licht'])], set('player', 'licht', true), give('take', 'lamp'), isLight);
  assert.equal(stage.press().text, 'hell');
  const other = withBag([item('lamp', 1, ['licht'])], set('player', 'licht', false), isLight, give('take', 'lamp'), isLight);
  assert.deepEqual([other.press().text, other.press().text], ['hell', 'dunkel']);
});
