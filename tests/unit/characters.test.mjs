import { test } from 'node:test';
import assert from 'node:assert/strict';
import { goalOf } from '../../app/domain/movement.js';
import { PASSAGE_TICKS, advancePlay, beginPlay, interact } from '../../app/domain/play.js';
import { resumePlay, toSave } from '../../app/domain/save.js';
import { begin, goto, looksOf, move, on, onChange, say, set, when } from './stage.mjs';

const wait = (duration) => ({ id: 'w', kind: 'wait', duration });
/** A character; the rules are those given. */
const figure = (...rules) => ({ isActor: true, rules });
const place = (stage, id) => [stage.thing(id).x, stage.thing(id).y];
const TICK = 1 / 60;
/** Every cell belongs to at most one, player included. */
function assertApart({ play, world }, message) {
  const bodies = [play.mover, ...Object.values(play.worlds[world.id]).filter((state) => !state.isWalkable)];
  const taken = bodies.flatMap((body) => {
    const goal = goalOf(body);
    return goal.x === body.x && goal.y === body.y ? [`${body.x},${body.y}`] : [`${body.x},${body.y}`, `${goal.x},${goal.y}`];
  });
  assert.equal(new Set(taken).size, taken.length, `${message}: ${taken.join(' ')}`);
}

test('"Immer wieder" starts by itself, without a pause between two rounds', () => {
  const stage = begin(['F....', '@....'], { F: figure(on('repeat', move('self', 'right', 1, 250))) });
  assert.deepEqual(place(stage.wait(1.01), 'F'), [4, 0]);
  assert.equal(stage.thing('F').facing, 'right');
});

test('it rests while the character is spoken to, then goes on', () => {
  const stage = begin(['F....', '@....'], { F: figure(on('repeat', wait(1000), move('self', 'right')), on('talk', say('Hallo'))) });
  stage.wait(0.5, 'up').press();
  assert.deepEqual([stage.text, stage.thing('F').facing], ['Hallo', 'down']);
  assert.deepEqual(place(stage.wait(3), 'F'), [0, 0], 'time stands still during a text');
  assert.deepEqual(place(stage.press().wait(0.4), 'F'), [0, 0]);
  assert.deepEqual(place(stage.wait(0.5), 'F'), [1, 0]);
});

test('a rule without time runs once per tick and starves nobody', () => {
  const stage = begin(['FS@'], {
    F: { ...figure(on('repeat', set('self', 'n', 1, 'by'))), properties: { n: 0 } }, S: { rules: [on('talk', say('Hallo'))] },
  });
  assert.equal(stage.wait(0.5).thing('F').values.n, 30);
  assert.equal(stage.wait(0.1, 'left').press().text, 'Hallo');
});

test('waiting does not depend on the frame rate', () => {
  for (const frame of [1 / 144, 1 / 60, 1 / 25]) {
    const stage = begin(['F....@'], { F: figure(on('repeat', wait(1000), move('self', 'right', 1, 250))) });
    assert.deepEqual([place(stage.wait(0.96, null, frame), 'F'), stage.thing('F').motion], [[0, 0], null], `${frame}`);
    assert.deepEqual(place(stage.wait(0.36, null, frame), 'F'), [1, 0], `${frame}`);
  }
});

test('waiting stands still in a world that was left', () => {
  const world = (id, placed) => ({ id, name: id, width: 5, height: 1, origin: { x: 0, y: 0 }, blocked: new Uint8Array(5), placed });
  const child = { id: 'f', thingId: 'F', name: 'F', x: 0, y: 0, values: {}, rules: null };
  const mat = (id, to, x) => ({ id, thingId: 'M', name: id, x, y: 0, values: {}, rules: [on('enter', goto(to, 4, 0))] });
  const game = {
    worlds: [world('w', [child, mat('m', 'v', 3)]), world('v', [mat('n', 'w', 3)])], playerId: null, items: [],
    things: [{ id: 'M', name: 'M', picture: null, isWalkable: true, properties: [], rules: [] }],
    actors: [{ id: 'F', name: 'F', looks: looksOf({ gehen: 250 }), facing: 'down', isVisible: true, properties: [], rules: [on('repeat', wait(3000), move('self', 'right'))] }],
  };
  let play = beginPlay(game, { world: game.worlds[0], x: 4, y: 0 });
  const go = (seconds, wanted = null) => {
    for (let count = Math.round(seconds * 60); count > 0; count--) play = advancePlay(game, play, wanted, TICK);
  };
  const across = 0.3 + PASSAGE_TICKS / 60;
  go(0.05, 'left');
  go(across);
  assert.equal(play.worldId, 'v');
  go(10);
  const { ticks } = play.runs[0];
  assert.ok(ticks > 100 && ticks < 180);
  go(0.05, 'left');
  go(across);
  assert.equal(play.worldId, 'w');
  assert.deepEqual([play.worlds.w.f.x, play.runs[0].ticks < ticks], [0, true]);
  go(3);
  assert.equal(play.worlds.w.f.x, 1);
});

test('chance: the same for a seed, only over free cells', () => {
  const rows = ['#####', '#..##', '#F..#', '#.#.#', '#####', '@####'];
  const walk = (seed) => {
    const stage = begin(rows, { F: figure(on('repeat', move('self', 'random', 1, 50))) }, [], seed);
    const cells = [];
    for (let count = 0; count < 60; count++) cells.push(place(stage.wait(0.05), 'F').join());
    return cells;
  };
  const cells = walk(7);
  assert.deepEqual(walk(7), cells);
  assert.notDeepEqual(walk(8), cells);
  for (const cell of cells) assert.equal(rows[cell[2]][cell[0]] === '#', false, cell);
  assert.ok(new Set(cells).size >= 5);
  const shut = begin(['#F#', '@##'], { F: { ...figure(on('repeat', move('self', 'random'))), facing: 'left' } }).wait(1);
  assert.deepEqual([place(shut, 'F'), shut.thing('F').facing], [[1, 0], 'left']);
});

test('"zur Spielfigur" takes the longer way first, at the same length the horizontal one', () => {
  const follow = { F: figure(on('talk'), on('repeat', move('self', 'toPlayer', 1, 100), wait(9000))) };
  const first = (rows) => {
    const stage = begin(rows, follow).wait(0.12);
    return [place(stage, 'F').join(), stage.thing('F').facing];
  };
  assert.deepEqual(first(['F...', '...@']), ['1,0', 'right']);
  assert.deepEqual(first(['...F', '@...']), ['2,0', 'left']);
  assert.deepEqual(first(['F.', '..', '.@']), ['0,1', 'down']);
  assert.deepEqual(first(['@.', '..', '.F']), ['1,1', 'up']);
  assert.deepEqual(first(['F.', '.@']), ['1,0', 'right']);
  assert.deepEqual(first(['F#..', '...@']), ['0,1', 'down'], 'the other axis if the first is closed');
  assert.deepEqual(first(['F#.@']), ['0,0', 'right'], 'else it only turns');
  assert.deepEqual(first(['F#..', '#..@']), ['0,0', 'right']);
  assert.deepEqual(first(['@F']), ['1,0', 'left'], 'beside the player it only turns');
});

test('a path to and fro ends where it began, also after the player stood in the way', () => {
  const path = figure(on('repeat', move('self', 'right', 4, 800), wait(200), move('self', 'left', 4, 800), wait(200)));
  const stage = begin(['F....', '..@..'], { F: path }).wait(0.05).step('up');
  stage.wait(2);
  assert.deepEqual([place(stage, 'F'), stage.at], [[1, 0], [2, 0]]);
  stage.step('down');
  const seen = new Set();
  for (let count = 0; count < 600; count++) seen.add(place(stage.wait(TICK), 'F')[0]);
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4]);
});

test('a wall ends a way for good, someone in the way does not', () => {
  const rules = () => figure(on('repeat', move('self', 'right', 9, 900), say('da')));
  assert.equal(begin(['F..#', '@###'], { F: rules() }).wait(1).text, 'da');
  assert.equal(begin(['F..@'], { F: rules() }).wait(3).text, null);
  assert.equal(begin(['F..T', '@...'], { F: rules(), T: {} }).wait(1).text, 'da', 'an object ends it');
});

test('followers never take the last free cell beside the player', () => {
  const follow = figure(on('repeat', move('self', 'toPlayer', 1, 100)));
  const stage = begin(['A...B', '.....', '..@..', '.....', 'C.D.E'], { A: follow, B: follow, C: follow, D: follow, E: follow }).wait(3);
  const [x, y] = stage.at;
  const beside = ['A', 'B', 'C', 'D', 'E'].filter((id) => Math.abs(place(stage, id)[0] - x) + Math.abs(place(stage, id)[1] - y) === 1);
  assert.equal(beside.length, 3);
  const deadEnd = begin(['F..@#'], { F: follow }).wait(2);
  assert.deepEqual([place(deadEnd, 'F'), deadEnd.thing('F').facing], [[1, 0], 'right']);
});

test('nor at the end of a longer way', () => {
  const stage = begin(['F...@#'], { F: figure(on('repeat', move('self', 'toPlayer', 5, 500))) }).wait(3);
  assert.deepEqual([place(stage, 'F'), stage.thing('F').motion], [[2, 0], null]);
});

test('a follower that is in the way steps aside when the player keeps pushing', () => {
  const follow = (...rules) => figure(on('repeat', move('self', 'toPlayer', 1, 100)), ...rules);
  const stage = begin(['F...@#'], { F: follow() }).wait(1);
  assert.deepEqual(stage.wait(0.3, 'left').wait(0.3).at, [3, 0]);
  assert.deepEqual(stage.wait(0.1, 'left').wait(1).at, [3, 0], 'a short press only turns');
  assert.deepEqual(stage.wait(2.5, 'left').wait(0.5).at, [1, 0]);
  assert.deepEqual(stage.play.runs.filter(({ repeats }) => !repeats), []);
  const guard = begin(['.G@#'], { G: figure(on('talk', say('Halt'))) }).wait(3, 'left');
  assert.deepEqual(guard.at, [2, 0], 'nobody else does');
});

test('two characters never share a cell, nor one with the player', () => {
  const wander = figure(on('repeat', move('self', 'random', 2, 200)));
  const follow = figure(on('repeat', move('self', 'toPlayer', 1, 150)));
  for (let seed = 1; seed <= 6; seed++) {
    const stage = begin(['A.B.', '.C.D', 'E..@'], { A: wander, B: follow, C: wander, D: follow, E: wander }, [], seed);
    for (let count = 0; count < 900; count++) {
      stage.wait(TICK, ['up', 'left', 'down', 'right', null][Math.floor(count / 37 + seed) % 5]);
      assertApart(stage, `seed ${seed}, tick ${count}`);
    }
  }
});

test('who is spoken to while walking ends the step, turns, answers and walks the rest', () => {
  const walker = figure(on('repeat', move('self', 'right', 4, 2000), wait(9000)), on('talk', say('Hallo')));
  const stage = begin(['F.....', '@.....'], { F: walker }).wait(0.1, 'up').press();
  assert.deepEqual([stage.text, stage.play.hailed], [null, 'F']);
  assert.deepEqual(stage.wait(0.2, 'right').at, [0, 1], 'the player waits for the answer');
  stage.wait(0.3);
  assert.deepEqual([stage.text, place(stage, 'F'), stage.thing('F').facing, stage.play.hailed], ['Hallo', [1, 0], 'left', null]);
  assert.deepEqual(place(stage.press().wait(1.6), 'F'), [4, 0]);
});

test('a slow walker that is spoken to does not keep the player waiting', () => {
  const walker = figure(on('repeat', move('self', 'right', 2, 40_000)), on('talk', say('Hallo')));
  const stage = begin(['F..', '@..'], { F: walker }).wait(0.1, 'up').press().wait(0.4);
  assert.equal(stage.text, 'Hallo');
  assert.equal(stage.press().wait(1).thing('F').motion.stepTime, 20, 'the rest is as slow as before');
});

test('a character answers before an object on which it stands', () => {
  const things = { S: { isWalkable: true, rules: [on('talk', say('Blume'))] }, F: figure(on('talk', say('Fischer'))) };
  const stage = begin(['@S', 'F.'], things);
  stage.world.placed.find(({ id }) => id === 'F').y = 0;
  Object.assign(stage.play.worlds.w.F, { x: 1, y: 0 });
  assert.equal(stage.wait(0.05, 'right').press().text, 'Fischer');
});

test('who is turned while walking ends the way first', () => {
  const things = { F: figure(on('repeat', move('self', 'right', 2, 1000), wait(5000))), S: { rules: [on('talk', set('F', 'facing', 'up'), say('fertig'))] } };
  const stage = begin(['F...', '...@', '...S'], things).wait(0.1).press();
  assert.deepEqual([stage.text, stage.thing('F').facing], [null, 'right']);
  stage.wait(1);
  assert.deepEqual([stage.text, stage.thing('F').facing, place(stage, 'F')], ['fertig', 'up', [2, 0]]);
});

test('an invisible character is not in the way and does not answer', () => {
  const ghost = { ...figure(on('talk', say('Buh'))), isVisible: false };
  const stage = begin(['@F.'], { F: ghost }).wait(0.05, 'right');
  assert.equal(stage.wait(0.4).press().text, null);
  assert.deepEqual(stage.at, [1, 0]);
  const vanishing = figure(on('repeat', set('self', 'visible', false)), on('talk', say('Hallo')));
  assert.deepEqual(begin(['@F.'], { F: vanishing }).wait(0.6, 'right').at, [2, 0]);
  const shown = begin(['@F.'], { F: { ...ghost, rules: [on('repeat', set('self', 'visible', true))] } });
  assert.deepEqual(shown.wait(0.05).wait(0.6, 'right').at, [0, 0]);
});

test('blocks turn a character, also to the player, and ask where it looks', () => {
  const stage = begin(['@.F', 'S..'], {
    F: figure(onChange('x')), S: { rules: [on('talk', set('F', 'facing', 'toPlayer'), when('F', 'facing', 'left', [say('links')]))] },
  });
  assert.equal(stage.wait(0.1).press().text, 'links');
  const values = begin(['F@'], { F: { ...figure(on('talk', say('x'))), values: { facing: 'up', visible: false } } });
  assert.deepEqual([values.thing('F').facing, values.thing('F').isWalkable], ['up', true]);
});

test('a rule of another object moves a character whose own rule repeats', () => {
  const things = {
    F: { ...figure(on('repeat', move('self', 'right', 1, 200), move('self', 'left', 1, 200)), on('talk', say('nein'))) },
    S: { rules: [on('talk', move('F', 'down', 2, 400), wait(500), say('fertig'))] },
  };
  const stage = begin(['F..', '...', '..@', '..S'], things).wait(0.05).press().wait(2);
  assert.equal(stage.text, 'fertig');
  const [x, y] = place(stage, 'F');
  assert.equal(y, 2);
  assert.ok(x < 2);
  stage.press().wait(0.3);
  assert.ok(stage.play.runs.some(({ repeats, placedId }) => repeats && placedId === 'F'), 'its own rule goes on');
});

test('one that is moved by another rule does not answer', () => {
  const things = { F: figure(on('talk', say('nein'))), S: { isWalkable: true, rules: [on('enter', move('F', 'right', 2, 2000))] } };
  const stage = begin(['.F..', '@S..'], things).step('right').wait(0.05, 'up').press();
  assert.deepEqual([stage.text, stage.play.hailed], [null, null]);
});

test('a save at any tick leads to a play that goes on', () => {
  const things = {
    A: figure(on('repeat', move('self', 'right', 3, 600), wait(300), move('self', 'left', 3, 600)), on('talk', say('Hallo'))),
    B: figure(on('repeat', move('self', 'toPlayer', 1, 150))),
    C: figure(on('repeat', move('self', 'random', 2, 300), set('self', 'facing', 'toPlayer'))),
  };
  const stage = begin(['A...C', '..@..', 'B....'], things, [], 3);
  const game = { ...stage.game, id: 'g', name: 'g', tilesets: [], playerId: null, start: null };
  Object.assign(stage.world, { name: 'w', origin: { x: 0, y: 0 }, layers: [] });
  for (let count = 0; count < 300; count++) {
    if (count % 50 === 20) stage.press();
    stage.wait(TICK, ['up', null, 'left', 'down', null][Math.floor(count / 23) % 5]);
    const save = JSON.parse(JSON.stringify(toSave(game, stage.play, { id: 's', savedAt: 1 })));
    let play = resumePlay(game, save, count);
    assert.deepEqual([play.hailed, play.worlds.w.A.facing], [null, stage.thing('A').facing]);
    if (play.text !== null) play = interact(game, play);
    const seen = new Set();
    for (let tick = 0; tick < 240; tick++) {
      play = advancePlay(game, play, null, TICK);
      if (play.text !== null) play = interact(game, play);
      seen.add(`${play.worlds.w.C.x},${play.worlds.w.C.y}`);
      if (tick % 20 === 0) assertApart({ play, world: stage.world }, `saved at ${count}, tick ${tick}`);
    }
    assert.ok(seen.size > 1, `nothing moves any more, saved at ${count}`);
  }
});

test('a save keeps waiting time and values; a repeating rule that is gone does not go on', () => {
  const stage = begin(['F..@'], { F: figure(on('repeat', set('self', 'facing', 'up'), set('self', 'visible', false), wait(5000), say('da'))) });
  const game = { ...stage.game, id: 'g', name: 'g', tilesets: [], playerId: null, start: null };
  Object.assign(stage.world, { name: 'w', origin: { x: 0, y: 0 } });
  const save = toSave(game, stage.wait(2).play, { id: 's', savedAt: 1 });
  assert.deepEqual(save.worlds.w.F, { facing: 'up', isWalkable: true });
  const later = resumePlay(game, save);
  assert.deepEqual([later.runs[0].ticks, later.worlds.w.F.facing], [stage.play.runs[0].ticks, 'up']);
  const [actor] = game.actors;
  const changed = (rules) => resumePlay({ ...game, actors: [{ ...actor, rules }] }, save).runs;
  assert.equal(changed(actor.rules).length, 1);
  assert.deepEqual(changed([]), []);
  assert.deepEqual(changed([{ ...actor.rules[0], trigger: { kind: 'talk' } }]), []);
});
