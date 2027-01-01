import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setPlayer } from '../../app/domain/actor.js';
import { createExample } from '../../app/domain/example.js';
import { decodeGame, encodeGame } from '../../app/domain/file.js';
import { allOf, createBlock, itemProperty } from '../../app/domain/logic.js';
import { PASSAGE_TICKS, advancePlay, beginPlay, interact, speechOf } from '../../app/domain/play.js';
import { MAX_AUTO_MARKS, hasPlayed, isSameProgress, latestSave, marksOf, resumePlay, surplusMarks, toSave } from '../../app/domain/save.js';
import { startOf } from '../../app/domain/start.js';
import { removeWorld, resizeWorld } from '../../app/domain/world.js';
import { emptyPictures } from '../../app/domain/thing.js';

/** @typedef {import('../../app/domain/game.js').Game} Game */

const FIELDS = { id: 's1', savedAt: 1_800_000_000_000 };
const say = (text) => ({ id: `say-${text}`, kind: /** @type {const} */ ('say'), text });
const move = (target, direction, count, duration) => ({ id: `move-${direction}`, kind: /** @type {const} */ ('move'), target, direction, count, duration, manner: /** @type {const} */ ('walk') });
const goto = (worldId, x, y) => ({ ...createBlock('goto', `goto-${worldId}`), worldId, x, y, direction: /** @type {const} */ ('up') });
const set = (target, property, value) => ({ ...createBlock('set', `set-${property}`), target, property, value });

/** The example game without its characters; the button in front of the player, who starts below it, gets these blocks. @returns {Game} */
function gameWith(...blocks) {
  const game = createExample();
  const [world] = game.worlds;
  world.placed = world.placed.filter(({ thingId }) => !game.actors.some(({ id }) => id === thingId));
  const button = world.placed.find(({ id }) => id === 'knopf-1');
  button.rules = [{ id: 'wenn', trigger: { kind: 'talk' }, blocks: /** @type {any} */ (blocks) }];
  game.start = { worldId: world.id, x: 9, y: 8, facing: 'down' };
  return game;
}
const began = (game) => beginPlay(game, startOf(game));
function wait(game, play, seconds, wanted = null) {
  for (let count = Math.round(seconds * 60); count > 0; count--) play = advancePlay(game, play, wanted, 1 / 60);
  return play;
}
/** Turns to the button and presses A. */
const pressed = (game) => interact(game, wait(game, began(game), 0.1, 'up'));
/** Through the game file, as after closing the app. */
function reopened(game, play) {
  const content = decodeGame(encodeGame({ game, saves: [toSave(game, play, FIELDS)] }));
  return { game: content.game, play: resumePlay(content.game, content.saves[0]) };
}
/** Without what a pause may change: time below a tick, the foot in front and pushing. */
const essence = ({ rest, pushed, sounds, mover: { walked, ...mover }, ...play }) => ({ ...play, mover });
const things = (play) => play.worlds.quellental;

test('nothing is stored about what has not changed', () => {
  const game = gameWith(set('self', 'gedrueckt', true));
  const save = toSave(game, began(game), FIELDS);
  assert.deepEqual([save.worlds, save.runs, save.party], [{}, [], [{ actorId: 'held', values: {}, items: {} }]]);
  assert.deepEqual(toSave(game, pressed(game), FIELDS).worlds, { quellental: { 'knopf-1': { values: { gedrueckt: true } } } });
  assert.deepEqual(resumePlay(game, save), began(game));
});

test('an open door is open again', () => {
  const game = gameWith(set('tuer-1', 'offen', true));
  const play = pressed(game);
  assert.equal(things(play)['tuer-1'].isWalkable, true);
  const later = reopened(game, play);
  assert.deepEqual(essence(later.play), essence(play));
  assert.equal(things(later.play)['tuer-1'].picture.tileId, 'tuer-offen');
});

test('an open text is shown again, then its chain goes on', () => {
  const game = gameWith(say('eins'), set('self', 'gedrueckt', true), say('zwei'));
  const later = reopened(game, pressed(game));
  assert.equal(later.play.text, 'eins');
  const next = interact(later.game, later.play);
  assert.deepEqual([next.text, things(next)['knopf-1'].values.gedrueckt], ['zwei', true]);
  assert.deepEqual([interact(later.game, next).text, interact(later.game, next).runs], [null, []]);
});

test('a movement of an object goes on where it was, then its chain', () => {
  const game = gameWith(move('truhe-1', 'right', 3, 6000), say('fertig'));
  const play = wait(game, pressed(game), 3);
  const later = reopened(game, play);
  assert.deepEqual(essence(later.play), essence(play));
  const [end, other] = [wait(later.game, later.play, 4), wait(game, play, 4)];
  assert.deepEqual([essence(end), end.text, things(end)['truhe-1'].x], [essence(other), 'fertig', 17]);
});

test('a movement of the player goes on', () => {
  const game = gameWith(move('player', 'right', 3, 1500), say('da'));
  const play = wait(game, pressed(game), 0.7);
  const later = reopened(game, play);
  assert.deepEqual(essence(later.play), essence(play));
  const end = wait(later.game, later.play, 1.5);
  assert.deepEqual([end.mover.x, end.text], [12, 'da']);
});

test('a step counts as done, and what waits on its cell happens', () => {
  const game = gameWith();
  game.worlds[0].placed.find(({ id }) => id === 'knopf-1').rules = [];
  Object.assign(game.worlds[0].placed.find(({ id }) => id === 'klippe-10'), { x: 10, y: 8 });
  const play = wait(game, began(game), 0.1, 'right');
  assert.equal(play.mover.step.x, 10);
  const save = toSave(game, play, FIELDS);
  assert.deepEqual([save.x, save.y, save.facing], [10, 8, 'right']);
  const later = reopened(game, play);
  assert.deepEqual([wait(later.game, later.play, 1).mover.x, wait(later.game, later.play, 1).mover.y], [10, 9]);
});

test('changes in the editor count for what the player has not touched', () => {
  const game = gameWith(set('self', 'gedrueckt', true));
  const save = toSave(game, pressed(game), FIELDS);
  const world = game.worlds[0];
  const placed = world.placed.map((entry) => (entry.id === 'schild-1' || entry.id === 'knopf-1' ? { ...entry, x: entry.x + 1 } : entry));
  const play = resumePlay({ ...game, worlds: [{ ...world, placed }] }, save);
  assert.deepEqual([things(play)['schild-1'].x, things(play)['knopf-1'].x, things(play)['knopf-1'].values.gedrueckt], [9, 10, true]);
});

/** The game after a chain that touches much and still runs. */
function busy() {
  const game = gameWith(
    set('self', 'gedrueckt', true), set('tuer-1', 'offen', true), set(allOf('schild'), 'picture', game0.things[1].picture),
    move('truhe-1', 'right', 3, 6000), set('tuer-1', 'offen', false), set('self', 'picture', game0.things[2].picture), say('Ende'),
  );
  return { game, save: toSave(game, wait(game, pressed(game), 1), FIELDS) };
}
const game0 = createExample();

const losses = {
  'the world': (game) => ({ ...game, worlds: [{ ...game.worlds[0], id: 'other' }], start: null }),
  'all worlds': (game) => ({ ...game, worlds: [], start: null }),
  'all objects': (game) => ({ ...game, worlds: [{ ...game.worlds[0], placed: [] }] }),
  'the object whose rule runs': (game) => without(game, 'knopf-1'),
  'the object that moves': (game) => without(game, 'truhe-1'),
  'the door': (game) => without(game, 'tuer-1'),
  'all properties': (game) => ({ ...game, things: game.things.map((thing) => ({ ...thing, properties: [] })) }),
  'the type of the properties': (game) => ({
    ...game, things: game.things.map((thing) => ({ ...thing, properties: thing.properties.map((entry) => ({ ...entry, initial: 7 })) })),
  }),
  'all pictures': (game) => ({ ...emptyPictures(game, 'gegenstaende'), tilesets: game.tilesets.filter(({ id }) => id !== 'gegenstaende') }),
  'all characters': (game) => ({ ...game, actors: [], playerId: null }),
  'most of the world': (game) => ({
    ...game, start: null,
    worlds: [{ ...game.worlds[0], width: 5, height: 5, blocked: new Uint8Array(25), placed: game.worlds[0].placed.slice(0, 25).map((entry, x) => ({ ...entry, x: x % 5, y: Math.floor(x / 5) })) }],
  }),
};
const without = (game, id) => ({ ...game, worlds: game.worlds.map((world) => ({ ...world, placed: world.placed.filter((entry) => entry.id !== id) })) });

for (const [name, lose] of Object.entries(losses)) {
  test(`the game goes on without ${name}`, () => {
    const { game: old, save } = busy();
    const game = lose(old);
    const play = resumePlay(game, save);
    if (!game.worlds.length) return assert.equal(play, null);
    const end = interact(game, wait(game, play, 7, 'down'));
    const tiles = new Set(game.tilesets.flatMap((set) => set.tiles.map(({ id }) => id)));
    for (const world of game.worlds) {
      assert.deepEqual(Object.keys(end.worlds[world.id]), world.placed.map(({ id }) => id));
      for (const { id, thingId } of world.placed) {
        const state = end.worlds[world.id][id];
        const { properties } = game.things.find((thing) => thing.id === thingId);
        assert.ok(state.picture === null || tiles.has(state.picture.tileId), 'picture');
        assert.deepEqual(Object.entries(state.values).map(([key, value]) => [key, typeof value]), properties.map((entry) => [entry.id, typeof entry.initial]));
        assert.ok(state.x < world.width && state.y < world.height, 'inside');
        assert.equal(state.motion, null, 'nothing hangs');
      }
    }
    assert.deepEqual(end.runs, [], 'every chain has ended');
    assert.ok(end.mover.x < game.worlds[0].width && end.mover.y < game.worlds[0].height);
  });
}

test('the player stands at the start if its cell is blocked, taken or outside; everything else is kept', () => {
  const game = gameWith(set('tuer-1', 'offen', true));
  const save = toSave(game, wait(game, pressed(game), 0.4, 'right'), FIELDS);
  assert.notEqual(save.x, 9);
  const [world] = game.worlds;
  const at = save.y * world.width + save.x;
  const blocked = { ...world, blocked: world.blocked.map((value, index) => (index === at ? 1 : value)) };
  const taken = { ...world, placed: world.placed.map((entry) => (entry.id === 'truhe-1' ? { ...entry, x: save.x, y: save.y } : entry)) };
  for (const [changed, saved] of [[blocked, save], [taken, save], [world, { ...save, x: 199 }], [world, { ...save, worldId: 'gone' }]]) {
    const play = resumePlay({ ...game, worlds: [/** @type {any} */ (changed)] }, /** @type {any} */ (saved));
    assert.deepEqual([play.mover.x, play.mover.y, play.mover.motion, things(play)['tuer-1'].isWalkable], [9, 8, null, true]);
  }
});

test('the player stays where a character has been placed since', () => {
  const game = gameWith();
  const save = toSave(game, began(game), FIELDS);
  game.worlds[0].placed = [...game.worlds[0].placed, { id: 'f', thingId: 'fischer', name: 'Fischer', x: 9, y: 8, values: {}, rules: [] }];
  const { mover } = resumePlay({ ...game, start: { worldId: 'quellental', x: 6, y: 8, facing: 'down' } }, save);
  assert.deepEqual([mover.x, mover.y], [9, 8]);
});

test('the player stays in an object that has closed around it', () => {
  const game = gameWith();
  const [world] = game.worlds;
  Object.assign(world.placed.find(({ id }) => id === 'tuer-1'), { x: 10, y: 8, rules: [{ id: 'zu', trigger: { kind: 'enter' }, blocks: [set('self', 'walkable', false)] }] });
  const opened = began(game);
  opened.worlds = { ...opened.worlds, quellental: { ...things(opened), 'tuer-1': { ...things(opened)['tuer-1'], isWalkable: true } } };
  const play = wait(game, wait(game, opened, 0.1, 'right'), 0.4);
  assert.deepEqual([play.mover.x, things(play)['tuer-1'].isWalkable], [10, false]);
  assert.deepEqual(essence(reopened(game, play).play), essence(play));
});

test('an object goes on to the cell where the player has come to stand', () => {
  const game = gameWith(move('klippe-1', 'right', 1, 2000));
  Object.assign(game.worlds[0].placed.find(({ id }) => id === 'klippe-1'), { x: 9, y: 9 });
  let play = wait(game, wait(game, pressed(game), 1 / 60, 'right'), 0.4);
  play = wait(game, wait(game, play, 1 / 60, 'down'), 0.4);
  assert.deepEqual([play.mover.x, play.mover.y, things(play)['klippe-1'].motion !== null], [10, 9, true]);
  const later = reopened(game, play);
  assert.deepEqual(essence(later.play), essence(play));
  assert.equal(things(wait(later.game, later.play, 2))['klippe-1'].x, 10);
});

test('player and objects stay where they are when the world grows or shrinks to the left', () => {
  const game = gameWith(move('truhe-1', 'right', 3, 3000));
  const play = wait(game, pressed(game), 1.5);
  const save = toSave(game, play, FIELDS);
  const { x } = things(play)['truhe-1'];
  for (const [left, top] of [[5, 2], [-4, -1]]) {
    const changed = resizeWorld(game, 'quellental', { left, top, right: 0, bottom: 0 });
    const next = resumePlay(changed, save);
    assert.deepEqual([next.mover.x, next.mover.y, things(next)['truhe-1'].x, things(next)['truhe-1'].motion.from.x], [9 + left, 8 + top, x + left, 14 + left]);
    assert.equal(isSameProgress(toSave(changed, next, FIELDS), save), true);
  }
});

test('a movement whose way is closed ends, and the chain goes on', () => {
  const game = gameWith(move('player', 'right', 3, 3000), say('da'));
  const save = toSave(game, wait(game, pressed(game), 0.5), FIELDS);
  const [world] = game.worlds;
  const closed = { ...game, worlds: [{ ...world, blocked: world.blocked.map((value, index) => (index === 8 * world.width + 10 ? 1 : value)) }] };
  const play = wait(closed, resumePlay(closed, save), 0.1);
  assert.deepEqual([play.mover.x, play.text], [9, 'da']);
});

test('without characters the party is empty', () => {
  const game = { ...gameWith(), actors: [], playerId: null };
  assert.deepEqual(toSave(game, began(game), FIELDS).party, []);
});

test('the latest save counts, and the time alone is no progress', () => {
  const game = gameWith(set('self', 'gedrueckt', true));
  const [first, second] = [1, 2].map((savedAt) => toSave(game, began(game), { id: 's1', savedAt }));
  assert.equal(latestSave([first, second]), second);
  assert.equal(latestSave([]), undefined);
  assert.equal(isSameProgress(first, second), true);
  assert.equal(isSameProgress(first, toSave(game, pressed(game), FIELDS)), false);
});

test('bookmarks are not the progress, and only automatic ones make room', () => {
  const game = gameWith();
  const save = (savedAt, mark) => toSave(game, began(game), { id: `s${savedAt}`, savedAt, mark });
  const own = [save(1, 'own'), save(9, 'own')];
  const autos = Array.from({ length: MAX_AUTO_MARKS + 1 }, (_, at) => save(at + 3, 'auto'));
  const all = [save(2, null), ...own, ...autos];
  assert.equal(latestSave(all)?.id, 's2');
  assert.deepEqual(marksOf(all).map(({ savedAt }) => savedAt), [9, 6, 5, 4, 3, 1]);
  assert.deepEqual(surplusMarks(all), ['s3']);
});

test('only what the player does counts as played', () => {
  const game = gameWith();
  const play = began(game);
  const save = toSave(game, play, FIELDS);
  assert.equal(hasPlayed(save, toSave(game, { ...play, worlds: { ...play.worlds, quellental: { ...things(play), 'truhe-1': { ...things(play)['truhe-1'], isWalkable: true } } } }, FIELDS)), false);
  assert.equal(hasPlayed(save, toSave(game, wait(game, play, 0.1, 'up'), FIELDS)), true);
  assert.equal(hasPlayed(save, { ...save, party: [{ ...save.party[0], items: { laterne: 1 } }] }), true);
});

test('a save during a passage has arrived, whenever it is made', () => {
  const game = gameWith(goto('haus', 4, 6), say('da'));
  let play = pressed(game);
  assert.equal(play.passage?.ticks, 0);
  const end = wait(game, play, 1);
  assert.deepEqual([end.worldId, end.text], ['haus', 'da']);
  for (let tick = 0; tick < PASSAGE_TICKS; tick++) {
    const later = reopened(game, play);
    assert.deepEqual(essence(later.play), essence(end), `tick ${tick}`);
    play = wait(game, play, 1 / 60);
  }
});

test('rules that came along survive with their text and movement', () => {
  const game = gameWith(goto('haus', 2, 6), move('player', 'right', 3, 1500), set('tuer-1', 'offen', true), say('eins'), say('zwei'));
  const play = wait(game, pressed(game), 1);
  assert.ok(play.mover.motion);
  const later = reopened(game, play);
  assert.deepEqual(essence(later.play), essence(play));
  const end = wait(later.game, later.play, 2);
  assert.deepEqual([end.text, end.worldId, end.mover.x, things(end)['tuer-1'].isWalkable], ['eins', 'haus', 5, true]);
  const again = reopened(game, end);
  assert.deepEqual(essence(again.play), essence(end));
  assert.equal(interact(again.game, again.play).text, 'zwei');
});

test('a movement in the world that was left waits there, also after closing the app', () => {
  const game = gameWith(move('truhe-1', 'right', 3, 3000), say('fertig'));
  const play = wait(game, pressed(game), 1);
  const away = { ...play, worldId: 'haus', mover: { ...play.mover, x: 4, y: 6 } };
  const later = reopened(game, away);
  assert.deepEqual(essence(later.play), essence(away));
  assert.deepEqual(things(wait(later.game, later.play, 5)), things(away));
});

test('the game goes on when a world of the save is gone or smaller', () => {
  const game = gameWith(goto('haus', 4, 6), move('player', 'up', 2, 4000), goto('quellental', 5, 6), goto('haus', 4, 6), say('Ende'));
  const play = wait(game, pressed(game), 1);
  const save = toSave(game, play, FIELDS);
  const gone = removeWorld(game, 'haus');
  const home = resumePlay(gone, save);
  assert.deepEqual([home.worldId, home.mover.x, home.mover.y, home.mover.motion], ['quellental', 9, 8, null]);
  assert.deepEqual(home.runs[0].rest.map((block) => /** @type {any} */ (block).worldId), ['quellental', null, undefined]);
  const end = wait(gone, home, 1);
  assert.deepEqual([end.text, end.mover.x, end.mover.y], ['Ende', 5, 6]);
  const small = resizeWorld(game, 'haus', { left: 0, top: 0, right: 0, bottom: -3 });
  assert.equal(wait(small, resumePlay(small, save), 1).text, 'Ende');
});

test('the player stays on a goal that is taken or blocked', () => {
  const game = gameWith(goto('quellental', 14, 11));
  const onChest = wait(game, pressed(game), 1);
  assert.deepEqual([onChest.mover.x, onChest.mover.y], [14, 11]);
  assert.deepEqual(essence(reopened(game, onChest).play), essence(onChest));
  const walled = gameWith(goto('haus', 0, 0));
  const inWall = wait(walled, pressed(walled), 1);
  assert.deepEqual([inWall.worldId, inWall.mover.x], ['haus', 0]);
  assert.deepEqual(essence(reopened(walled, inWall).play), essence(inWall));
});

test('the player stays where it arrived while an object moves onto the cell', () => {
  const game = gameWith(set('truhe-1', 'geoeffnet', true), move('truhe-1', 'right', 2, 4000));
  const chest = game.worlds[0].placed.find(({ id }) => id === 'truhe-1');
  const lever = game.worlds[0].placed.find(({ id }) => id === 'schild-1');
  Object.assign(lever, { x: 10, y: 8, rules: [{ id: 'los', trigger: { kind: 'talk' }, blocks: [goto('quellental', chest.x + 1, chest.y)] }] });
  const play = wait(game, interact(game, wait(game, pressed(game), 0.1, 'right')), 1);
  assert.deepEqual([play.mover.x, things(play)['truhe-1'].x, things(play)['truhe-1'].motion !== null], [15, 14, true]);
  assert.deepEqual(essence(reopened(game, play).play), essence(play));
});

const ask = (text, ...answers) => ({ id: `ask-${text.length}`, kind: /** @type {const} */ ('ask'), text, answers: answers.map(([answer, ...blocks]) => ({ id: answer, text: answer, blocks })) });

test('an open question is asked again, also a nested one, then its chain goes on', () => {
  const game = gameWith(ask('Hilfst du?', ['Ja', set('player', 'hilft', true), ask('Sicher?', ['Ja', say('Danke')], ['Nein'])], ['Nein']), say('Ende'));
  const first = pressed(game);
  const save = toSave(game, first, FIELDS);
  assert.deepEqual([save.runs[0].waitsFor, save.runs[0].rest.length], [null, 2]);
  const later = reopened(game, first);
  assert.deepEqual(essence(later.play), essence(first));
  const second = interact(later.game, later.play, 'Ja');
  const again = reopened(later.game, second);
  assert.deepEqual([speechOf(again.play)?.text, again.play.values.hilft], ['Sicher?', true]);
  const thanks = interact(again.game, again.play, 'Ja');
  assert.deepEqual([thanks.text, interact(again.game, thanks).text], ['Danke', 'Ende']);
});

test('the player keeps its values as far as they still fit, whoever plays', () => {
  const game = gameWith(set('player', 'hilft', true), set('player', 'truhe', true));
  const play = pressed(game);
  const save = toSave(game, play, FIELDS);
  assert.deepEqual(save.party, [{ actorId: 'held', values: { hilft: true, truhe: true }, items: {} }]);
  assert.deepEqual(essence(reopened(game, play).play), essence(play));
  const withPlayer = (properties) => ({ ...game, actors: game.actors.map((actor) => (actor.id === 'held' ? { ...actor, properties } : actor)) });
  const changed = withPlayer([{ id: 'hilft', name: 'hilft', initial: 7 }, { id: 'truhe', name: 'x', initial: false }, { id: 'neu', name: 'neu', initial: 3 }]);
  assert.deepEqual(resumePlay(changed, save).values, { hilft: 7, truhe: true, neu: 3 });
  assert.deepEqual(resumePlay(setPlayer(game, 'fischer'), save).values, { hilft: true, truhe: true, licht: false, schwimmen: false, springen: false });
  assert.deepEqual(resumePlay({ ...game, actors: [], playerId: null }, save).values, {});
});

const give = (mode, itemId, count) => ({ ...createBlock('give', `${mode}-${itemId}`), mode, itemId, count });
/** Items that these tests do not touch. */
const LATER = { flossen: 0, sprungstiefel: 0, apfel: 0 };
const withItems = (game, change) => ({ ...game, items: game.items.map((item) => ({ ...item, ...change[item.id] })) });

test('the bag is kept, also what has been used up', () => {
  const game = withItems(gameWith(give('give', 'laterne', 3), give('take', 'schluessel', 1)), { schluessel: { initial: 1 } });
  const play = pressed(game);
  assert.deepEqual(toSave(game, play, FIELDS).party[0].items, { laterne: 3, schluessel: 0 });
  assert.deepEqual(essence(reopened(game, play).play), essence(play));
});

test('another number at the beginning counts for what the player has not touched; items that are gone are ignored', () => {
  const game = gameWith(give('give', 'laterne', 3));
  const save = toSave(game, pressed(game), FIELDS);
  assert.deepEqual(resumePlay(withItems(game, { laterne: { initial: 1 }, schluessel: { initial: 2 } }), save).items, { laterne: 3, schluessel: 2, ...LATER });
  assert.deepEqual(resumePlay({ ...game, items: game.items.slice(1) }, save).items, { schluessel: 0, ...LATER });
});

test('without characters the bag is kept too', () => {
  const grantless = { grants: [] };
  const game = { ...withItems(gameWith(give('give', 'laterne', 1)), { laterne: grantless, flossen: grantless, sprungstiefel: grantless }), actors: [], playerId: null };
  game.things.forEach((thing) => (thing.rules = []));
  game.worlds = game.worlds.map((world) => ({ ...world, placed: world.placed.map((placed) => (placed.id === 'knopf-1' ? placed : { ...placed, rules: null })) }));
  const play = pressed(game);
  assert.deepEqual(toSave(game, play, FIELDS).party, [{ actorId: null, values: {}, items: { laterne: 1 } }]);
  assert.deepEqual(reopened(game, play).play.items, play.items);
});

/** The player of the example game at a place, with these items. */
const placedAt = (game, x, y, items) => {
  const play = beginPlay(game, { world: game.worlds[0], x, y });
  return { ...play, items: { ...play.items, ...items } };
};
const shownIn = ({ mover: { x, y, facing }, look }) => [x, y, facing, look];

test('who swims resumes in the water, also in the middle of a stroke, and gets out without fins', () => {
  const game = createExample();
  const inside = wait(game, placedAt(game, 15, 4, { flossen: 1 }), 0.6, 'right');
  assert.deepEqual([shownIn(inside), inside.mover.step !== null], [[16, 4, 'right', 'schwimmen'], true]);
  assert.equal(toSave(game, inside, FIELDS).party[0].look, 'schwimmen');
  const later = reopened(game, inside);
  assert.deepEqual(shownIn(wait(later.game, later.play, 0.1)), [17, 4, 'right', 'schwimmen']);
  const poor = { ...later.play, items: { ...later.play.items, flossen: 0 } };
  assert.deepEqual(shownIn(wait(game, poor, 0.1, 'up')).slice(0, 2), [17, 4]);
  const shore = wait(game, { ...reopened(game, wait(game, placedAt(game, 15, 4, { flossen: 1 }), 0.2, 'right')).play, items: { ...poor.items } }, 0.6, 'left');
  assert.deepEqual([shore.mover.x < 16, shore.look, shore.text], [true, 'gehen', null]);
});

test('a jump goes on after closing the app', () => {
  const game = createExample();
  const flying = wait(game, placedAt(game, 23, 2, { sprungstiefel: 1 }), 0.2, 'right');
  assert.equal(flying.mover.motion?.manner, 'jump');
  const later = reopened(game, flying);
  assert.deepEqual([later.play.mover.motion, later.play.runs], [flying.mover.motion, flying.runs]);
  const landed = wait(game, later.play, 0.4);
  assert.deepEqual([shownIn(landed), landed.runs.some(({ mover }) => mover === 'player')], [[25, 2, 'right', 'gehen'], false]);
});

test('looks of characters are kept, unknown ones are ignored', () => {
  const game = createExample();
  const [world] = game.worlds;
  const elder = game.actors[1];
  elder.looks.push({ ...elder.looks[0], id: 'zwei', name: 'Zwei' });
  const begin = began(game);
  assert.equal(toSave(game, begin, FIELDS).party[0].look, undefined);
  const changed = { ...begin, look: 'schwimmen', worlds: { ...begin.worlds, [world.id]: { ...things(begin), 'dorfaelteste-1': { ...things(begin)['dorfaelteste-1'], look: 'zwei' } } } };
  const save = toSave(game, changed, FIELDS);
  assert.deepEqual(save.worlds, { quellental: { 'dorfaelteste-1': { look: 'zwei' } } });
  const back = resumePlay(game, save);
  assert.deepEqual([back?.look, things(back)['dorfaelteste-1'].look], ['schwimmen', 'zwei']);
  const less = createExample();
  less.actors[0].looks.pop();
  const lost = resumePlay(less, save);
  assert.deepEqual([lost?.look, things(lost)['dorfaelteste-1'].look], ['gehen', 'gehen']);
});

test('a rule at work goes on without the item that is gone', () => {
  const has = { ...createBlock('if', 'has'), target: 'player', property: itemProperty('laterne'), compare: 'atLeast', value: 1, then: [say('ja')], else: [say('nein')] };
  const game = gameWith(say('eins'), give('give', 'laterne', 1), /** @type {any} */ (has), say('Ende'));
  const save = toSave(game, pressed(game), FIELDS);
  assert.equal(interact(game, resumePlay(game, save)).text, 'ja');
  const less = { ...game, items: [] };
  assert.equal(interact(less, resumePlay(less, save)).text, 'Ende');
});

test('a save that an older version made of an open text goes on', () => {
  const game = gameWith(say('eins'), say('zwei'));
  const save = toSave(game, pressed(game), FIELDS);
  const old = { ...save, runs: [{ ...save.runs[0], rest: [{ id: 'text', kind: /** @type {const} */ ('say'), text: 'eins' }, say('zwei')] }] };
  const play = resumePlay(game, old);
  assert.deepEqual([play.text, interact(game, play).text], ['eins', 'zwei']);
});

test('a direction that does not exist is skipped', () => {
  const game = gameWith(say('eins'));
  const save = toSave(game, pressed(game), FIELDS);
  const broken = { ...save, runs: [{ ...save.runs[0], rest: [...save.runs[0].rest, set('player', 'facing', 'gone'), set('self', 'facing', 'gone'), move('player', 'ahead', 1, 100)] }] };
  const read = decodeGame(encodeGame({ game, saves: [/** @type {any} */ (broken)] }));
  const play = wait(read.game, interact(read.game, resumePlay(read.game, read.saves[0])), 1);
  assert.equal(play.mover.facing, 'up');
});
