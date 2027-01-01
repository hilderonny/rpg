import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createButtons, createDesign } from '../../app/domain/design.js';
import { removeLook } from '../../app/domain/actor.js';
import { createExample } from '../../app/domain/example.js';
import { MAX_WORLD_SIZE } from '../../app/domain/game.js';
import { removeItem } from '../../app/domain/item.js';
import { NO_SONG, allBlocks, allOf, createBlock, itemProperty } from '../../app/domain/logic.js';
import { MAX_SONG_SIZE, removeSound } from '../../app/domain/sound.js';
import {
  GameFileError, MESSAGES, MIGRATIONS, VERSION, decodeGame, encodeGame, fileName,
} from '../../app/domain/file.js';

/** Of a player who is being moved, while a chest moves too. @returns {import('../../app/domain/game.js').Save} */
const save = (game) => {
  const motion = { direction: /** @type {const} */ ('right'), way: /** @type {const} */ ('toPlayer'), manner: /** @type {const} */ ('walk'), cellsLeft: 2, progress: 0.25, stepTime: 0.5, from: { x: 13, y: 11 } };
  const run = { worldId: 'quellental', placedId: 'truhe-1', ruleId: 'wenn', follows: false, repeats: false, ticks: 0 };
  return {
    id: 's1', gameId: game.id, savedAt: 1_800_000_000_000, party: [{ actorId: 'held', values: { hilft: true }, items: { laterne: 1 } }], worldId: 'quellental', x: 6, y: 9, facing: 'up', motion,
    worlds: { quellental: { 'truhe-1': { x: 14, y: 11, motion, picture: null, isWalkable: true, values: { geoeffnet: true } } } },
    runs: [
      { ...run, waitsFor: 'motion', mover: 'truhe-1', rest: [] },
      { ...run, ruleId: 'other', follows: true, waitsFor: null, mover: null, rest: [{ id: 'text', kind: 'say', text: 'a' }, { id: 'text', kind: 'say', text: 'b' }, { ...createBlock('goto', 'c'), worldId: 'haus', x: 4, y: 6 }, createBlock('ask', 'd'), { ...createBlock('sound', 'e'), soundId: 'tuer' }] },
    ],
    song: null,
    mark: null,
  };
};
/** Before version 16 there were no sounds. */
const silent = (game) => /** @type {const} */ (['sounds', 'songs']).reduce((now, kind) => now[kind].reduce((left, { id }) => removeSound(left, kind, id), now), game);
/** Takes the tiles of the buttons away: before version 15 there were none. */
const plainButtons = (game) => ({ ...game, design: { ...game.design, buttons: createButtons() } });
const content = () => {
  const game = createExample();
  return { game, saves: [save(game)] };
};
/** Before version 13 a character had one look and nobody could jump. */
const before13 = () => {
  const game = plainButtons(removeLook(silent(createExample()), 'held', 'schwimmen'));
  for (const { rules } of [...game.things, ...game.actors, ...game.worlds.flatMap(({ placed }) => placed)]) {
    for (const { block } of allBlocks(rules ?? [])) if (block.kind === 'move') block.manner = 'walk';
  }
  return { game, saves: [save(game)] };
};
/** Takes away what is new in version 13. */
function asBefore13(file) {
  delete file.game.design.buttons;
  for (const actor of file.game.actors) actor.looks = actor.looks[0].directions;
  const strip = (/** @type {any} */ value) => {
    if (value === null || typeof value !== 'object') return;
    delete value.manner;
    Object.values(value).forEach(strip);
  };
  strip(file);
  return file;
}
/** Before version 12 there were no items. */
const before12 = () => {
  const { game: later } = before13();
  const game = { ...later.items.map(({ id }) => id).reduce(removeItem, later), items: [] };
  return { game, saves: [withoutItems(save(game))] };
};
const withoutItems = (known) => ({ ...known, party: known.party.map((member) => ({ ...member, items: {} })) });
/** The file as an older app wrote it. */
function fileBefore12() {
  const file = asBefore13(JSON.parse(encodeGame(before12())));
  delete file.game.items;
  file.saves.forEach(({ party }) => party.forEach((member) => delete member.items));
  return file;
}
const fails = (text, message) =>
  assert.throws(() => decodeGame(text), (error) => error instanceof GameFileError && error.message === message);

test('game to file to game is identical, including pixels and all 64 slots', () => {
  const original = content();
  original.game.tilesets[0].tiles[0].pixels = Uint8Array.from({ length: 256 }, (_, i) => i % 64);
  original.game.palette[5] = '#12345678';
  assert.deepEqual(decodeGame(encodeGame(original)), original);
});

test('the largest world survives, with many different cells', () => {
  const { game } = content();
  const [example] = game.worlds;
  const size = MAX_WORLD_SIZE ** 2;
  const cells = Array.from({ length: size }, (_, at) =>
    at % 7 ? { ...example.layers[0].cells[0], duration: 50 + (at % 4900) } : null,
  );
  game.things.forEach((thing) => (thing.rules = []));
  game.worlds = [
    {
      ...example, width: MAX_WORLD_SIZE, height: MAX_WORLD_SIZE, placed: [], blocked: new Uint8Array(size).fill(1),
      layers: [{ ...example.layers.find(({ id }) => id === example.characterLayerId), cells }],
    },
  ];
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('a file of version 9 opens, the flag looks like the player character', () => {
  const file = fileBefore12();
  file.game.actors.find(({ id }) => id === file.game.playerId).facing = 'left';
  delete file.game.start.facing;
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 9 })).game.start, { ...createExample().start, facing: 'left' });
});

test('a file of version 10 opens with the standard design', () => {
  const file = fileBefore12();
  delete file.game.design;
  const { game, saves } = before12();
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 10 })), { game: { ...game, design: createDesign() }, saves });
});

test('a file of version 11 opens without items, its save has an empty bag', () => {
  assert.deepEqual(decodeGame(JSON.stringify({ ...fileBefore12(), version: 11 })), before12());
});

test('a file of version 12 opens, its characters walk as before', () => {
  const { game, saves } = before13();
  assert.deepEqual(game.actors[0].looks.map(({ id, stepTime }) => [id, stepTime]), [['gehen', 250]]);
  const file = asBefore13(JSON.parse(encodeGame({ game, saves })));
  assert.equal(JSON.stringify(file).includes('manner'), false);
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 12 })), { game, saves });
});

test('a file of version 13 opens, nobody is animated while standing', () => {
  const { game, saves } = content();
  const original = { game: silent(game), saves };
  const file = JSON.parse(encodeGame(original));
  for (const { looks } of file.game.actors) looks.forEach((look) => delete look.movesStanding);
  delete file.game.design.buttons;
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 13 })), { ...original, game: plainButtons(original.game) });
  const broken = JSON.parse(encodeGame(original));
  broken.game.actors[0].looks[1].movesStanding = 'ja';
  fails(JSON.stringify(broken), MESSAGES.damaged);
});

test('bookmarks survive the file, before version 17 there were none', () => {
  const { game, saves: [save] } = content();
  const marked = { game, saves: [save, { ...save, id: 's2', mark: /** @type {const} */ ('own') }] };
  assert.deepEqual(decodeGame(encodeGame(marked)), marked);
  const file = JSON.parse(encodeGame({ game, saves: [save] }));
  delete file.saves[0].mark;
  fails(JSON.stringify(file), MESSAGES.damaged);
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 16 })), { game, saves: [save] });
});

test('a file of version 15 opens without sounds and music', () => {
  const { game, saves } = content();
  const file = JSON.parse(encodeGame({ game: silent(game), saves }));
  delete file.game.sounds;
  delete file.game.songs;
  file.game.worlds.forEach((world) => delete world.songId);
  file.saves.forEach((known) => delete known.song);
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 15 })), { game: silent(game), saves });
});

test('a file of version 17 opens, its music is played as a whole', () => {
  const original = content();
  const file = JSON.parse(encodeGame(original));
  file.game.songs.forEach((song) => delete song.range);
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 17 })), original);
});

test('sounds, music and their blocks survive, also in a save', () => {
  const { game, saves: [known] } = content();
  game.worlds[1].songId = null;
  game.songs[0].range = { from: 1000, to: 1200 };
  game.worlds[0].placed[1].rules = [{ id: 'r', trigger: { kind: 'talk' }, blocks: [
    createBlock('sound', 'a'), createBlock('music', 'b'), { id: 'c', kind: 'music', songId: NO_SONG }, { id: 'd', kind: 'music', songId: 'wiesenweg' },
  ] }];
  for (const song of [NO_SONG, 'wiesenweg', 'gone']) {
    const original = { game, saves: [{ ...known, song }] };
    assert.deepEqual(decodeGame(encodeGame(original)), original);
  }
});

test('a file of version 14 opens, its buttons look as before', () => {
  const { game: later, saves } = content();
  const game = silent(later);
  const file = JSON.parse(encodeGame({ game, saves }));
  delete file.game.design.buttons;
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 14 })), { game: plainButtons(game), saves });
});

test('looks, bumping and jumping survive', () => {
  const { game, saves: [known] } = content();
  const [hero, elder] = game.actors;
  Object.assign(hero.looks[1], { stepTime: 2000, movesStanding: true });
  elder.looks.push({ ...elder.looks[0], id: 'zwei', name: 'Zwei', stepTime: 50 });
  const placed = /** @type {any} */ (game.worlds[0].placed.find(({ id }) => id === 'dorfaelteste-1'));
  placed.values = { look: 'zwei' };
  game.worlds[0].placed[1].rules = [{ id: 'r', trigger: { kind: 'bump' }, blocks: [
    { ...createBlock('if', 'a'), target: 'dorfaelteste-1', property: 'look', value: 'zwei' }, { ...createBlock('set', 'b'), target: 'player', property: 'look', value: null },
    { ...createBlock('move', 'c'), direction: 'ahead', manner: 'jump' }, createBlock('admit', 'd'),
  ] }];
  known.party[0].look = 'schwimmen';
  known.motion = { ...known.motion, way: 'ahead', manner: 'jump' };
  known.worlds.quellental['dorfaelteste-1'] = { look: 'zwei' };
  known.runs[1].rest = [{ ...createBlock('set', 'a'), target: 'player', property: 'look', value: 'schwimmen' }, createBlock('admit', 'b'), { ...createBlock('move', 'c'), manner: 'jump' }];
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [known] })), { game, saves: [known] });
});

test('a frame with gaps, standard colours and the other font survive', () => {
  const { game } = content();
  game.design = { ...game.design, frame: game.design.frame.with(4, null), textSlot: null, markSlot: 63, font: 'pixel' };
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('a file of version 1 opens without stamps', () => {
  const file = fileBefore12();
  const { worlds, start, actors, playerId, things, ...game } = file.game;
  const old = { ...file, version: 1, game: { ...game, stamps: [{ id: 's', name: 'Baum', cells: [] }] } };
  assert.deepEqual(decodeGame(JSON.stringify(old)).game, { ...createExample(), worlds: [], start: null, actors: [], playerId: null, things: [], items: [], sounds: [], songs: [], design: createDesign() });
});

/** Before version 4 neither game nor worlds knew objects. */
const withoutThings = ({ things, ...game }) => ({ ...game, worlds: game.worlds.map(({ placed, ...world }) => world) });
/** Before version 8 characters could not be placed and had no logic. */
const withPlainActors = (game) => ({
  ...game,
  things: game.things?.map((thing) => (['wasser', 'graben'].includes(thing.id) ? { ...thing, rules: [] } : thing)), // they mean the player too
  actors: game.actors.map(({ facing, isVisible, properties, rules, ...actor }) => actor),
  worlds: game.worlds.map((world) => ({
    ...world,
    placed: world.placed.filter(({ thingId }) => !game.actors.some(({ id }) => id === thingId)).map((entry) => (entry.thingId === 'truhe' ? { ...entry, rules: null } : entry)), // its rules mean the player
  })),
});
/** The example game as it is after opening such a file. */
const withNewActors = () => {
  const game = withPlainActors(before12().game);
  return { ...game, design: createDesign(), actors: game.actors.map((actor) => ({ ...actor, facing: 'down', isVisible: true, properties: [], rules: [] })) };
};
/** The same before version 4. */
const emptied = () => {
  const game = withNewActors();
  return { ...game, things: [], worlds: game.worlds.map((world) => ({ ...world, placed: [] })) };
};

test('a file of version 3 opens without objects, everything else stays', () => {
  const file = fileBefore12();
  const old = { ...file, version: 3, game: withoutThings(withPlainActors(file.game)) };
  assert.deepEqual(decodeGame(JSON.stringify(old)).game, emptied());
});

test('incomplete blocks and overridden values survive', () => {
  const { game } = content();
  const [world] = game.worlds;
  world.placed[0].values = { offen: true };
  world.placed[1].rules = [
    { id: 'r', trigger: { kind: 'change', propertyId: null }, blocks: [createBlock('if', 'a'), { ...createBlock('set', 'b'), target: null }, createBlock('say', 'c'), createBlock('goto', 'd'), createBlock('ask', 'e'), { ...createBlock('set', 'f'), target: 'player' }] },
  ];
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('everything new about characters survives', () => {
  const { game, saves: [known] } = content();
  const [, elder, , child] = game.actors;
  Object.assign(elder, { facing: 'left', isVisible: false });
  Object.assign(game.worlds[0].placed.find(({ id }) => id === 'kind-1'), { values: { facing: 'up', visible: false, folgt: true } });
  const block = (kind, id, fields) => ({ ...createBlock(kind, id), ...fields });
  child.rules = [{ id: 'r', trigger: { kind: 'repeat' }, blocks: /** @type {any} */ ([
    block('set', 'a', { target: allOf('fischer'), property: 'facing', value: 'toPlayer' }), block('set', 'b', { target: 'self', property: 'visible', value: false }),
    block('if', 'c', { target: 'self', property: 'facing', value: 'up' }), block('move', 'd', { target: 'self', direction: 'random' }),
    block('move', 'e', { target: 'self', direction: 'toPlayer' }), block('wait', 'f', { duration: 600_000 }),
  ]) }];
  known.worlds.quellental['kind-1'] = { x: 3, y: 9, motion: { ...known.motion, way: 'random' }, facing: 'left', isWalkable: true };
  known.runs.push({ ...known.runs[0], placedId: 'fischer-1', ruleId: 'immer', repeats: true, waitsFor: 'time', mover: null, ticks: 36_000, rest: [] });
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [known] })), { game, saves: [known] });
});

test('only "Setze" can mean all objects of a template', () => {
  const { game } = content();
  const [thing] = game.things;
  const rule = (/** @type {'set'|'if'|'move'} */ kind, /** @type {string} */ target) => ({ id: 'r', trigger: { kind: /** @type {const} */ ('talk') }, blocks: [{ ...createBlock(kind, 'a'), target }] });
  game.worlds[0].placed[1].rules = [/** @type {any} */ (rule('set', allOf(thing.id)))];
  game.things.at(-1).rules = [/** @type {any} */ (rule('set', allOf(thing.id)))];
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
  for (const broken of [rule('if', allOf(thing.id)), rule('move', allOf(thing.id)), rule('set', allOf('gone'))]) {
    game.worlds[0].placed[1].rules = [/** @type {any} */ (broken)];
    fails(encodeGame({ game, saves: [] }), MESSAGES.damaged);
  }
});

/** Before version 9 a save knew no values of the player. */
function asBefore9(file) {
  file.saves.forEach(({ party }) => party.forEach((member) => delete member.values));
}
const withoutValues = (known) => ({ ...known, party: [{ actorId: 'held', values: {}, items: {} }] });
/** Takes away what is new in version 8. */
function asBefore8(file) {
  asBefore9(file);
  file.game = withPlainActors(file.game);
  const [known] = file.saves;
  delete known.motion.way;
  delete known.worlds.quellental['truhe-1'].motion.way;
  for (const run of known.runs) for (const field of ['repeats', 'ticks']) delete run[field];
}
/** Before version 8 every movement had a fixed direction. */
const withFixedWays = (known) => {
  const motion = { ...known.motion, way: known.motion.direction };
  return { ...withoutValues(known), motion, worlds: { quellental: { 'truhe-1': { ...known.worlds.quellental['truhe-1'], motion } } } };
};

test('saves of older versions had no content and are dropped', () => {
  const file = fileBefore12();
  const old = { ...file, version: 5, game: withPlainActors(file.game), saves: [{ id: 's1', gameId: file.game.id }] };
  old.game.worlds.forEach((world) => delete world.origin);
  assert.deepEqual(decodeGame(JSON.stringify(old)), { game: withNewActors(), saves: [] });
});

test('rules at work in a file of version 6 stay in their world', () => {
  const original = before12();
  const file = fileBefore12();
  asBefore8(file);
  file.saves[0].runs.forEach((run) => delete run.follows);
  const [known] = original.saves;
  const expected = { game: withNewActors(), saves: [{ ...withFixedWays(known), runs: known.runs.map((run) => ({ ...run, follows: false })) }] };
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 6 })), expected);
});

test('a file of version 7 opens with characters that do nothing, its save goes on', () => {
  const original = before12();
  const file = fileBefore12();
  asBefore8(file);
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 7 })), { game: withNewActors(), saves: [withFixedWays(original.saves[0])] });
});

test('a save of version 8 goes on, the player has no values yet', () => {
  const original = before12();
  const file = fileBefore12();
  asBefore9(file);
  assert.deepEqual(decodeGame(JSON.stringify({ ...file, version: 8 })), { game: { ...original.game, design: createDesign() }, saves: [withoutValues(original.saves[0])] });
});

test('goals count from the origin of their world', () => {
  const { game } = content();
  const [valley, house] = game.worlds;
  house.origin = { x: 3, y: 0 };
  const goal = /** @type {any} */ (valley.placed[0].rules?.[0].blocks[0]);
  goal.x = -3;
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
  goal.x = 7;
  fails(encodeGame({ game, saves: [] }), MESSAGES.damaged);
});

test('a save may mean things that no longer exist', () => {
  const { game, saves: [known] } = content();
  const gone = {
    ...known, worldId: 'gone', party: [{ actorId: 'gone', values: { gone: 3 }, items: { gone: 3 } }], worlds: { gone: { gone: { picture: { tilesetId: 'gone', tileId: 'gone', count: 1, duration: 250 }, values: { gone: 3 } } } },
    runs: [{ ...known.runs[0], worldId: 'gone', placedId: 'gone', rest: [{ ...createBlock('set', 'a'), target: 'gone', property: 'gone', value: true }, { ...createBlock('move', 'b'), target: 'gone' }, { ...createBlock('goto', 'c'), worldId: 'gone', x: -7, y: 3 }, { ...createBlock('give', 'd'), itemId: 'gone' }, { ...createBlock('if', 'e'), target: 'player', property: itemProperty('gone'), value: 1 }] }],
  };
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [/** @type {any} */ (gone)] })).saves, [gone]);
});

test('a file of version 2 opens without characters, its worlds stay', () => {
  const file = fileBefore12();
  const { actors, playerId, things, ...game } = withoutThings(file.game);
  const old = { ...file, version: 2, game };
  assert.deepEqual(decodeGame(JSON.stringify(old)).game, { ...emptied(), actors: [], playerId: null });
});

test('something else is not a game file', () => {
  for (const text of ['', 'Hallo', '{}', 'null', '[]', '42', '{"format":"other","version":1}']) {
    fails(text, MESSAGES.notAGame);
  }
});

test('a cut-off file is damaged', () => {
  const text = encodeGame(content());
  fails(text.slice(0, text.length / 2), MESSAGES.damaged);
});

test('a newer version is refused', () => {
  fails(JSON.stringify({ format: 'rpg-game', version: VERSION + 1 }), MESSAGES.newer);
});

test('there is a migration for every older version', () => {
  assert.deepEqual(Object.keys(MIGRATIONS).map(Number), Array.from({ length: VERSION - 1 }, (_, i) => i + 1));
});

/** The way into the house. */
const goalOf = (file) => file.game.worlds[0].placed[0].rules[0].blocks[0];

/** Rules of the child: it follows, and answers. */
const childOf = (file) => file.game.actors[3];
const placedChild = (file) => file.game.worlds[0].placed.find(({ id }) => id === 'kind-1');

/** The question of the elder, and what it does if the player helps. */
const questionOf = (file) => file.game.actors[1].rules[1].blocks[0].else[0].else[2];
const helpOf = (file) => questionOf(file).answers[0].blocks[0];

/** The talk of the door: whether it is shut, whether there is a key, and what takes it. */
const keyOf = (file) => file.game.worlds[0].placed[0].rules[2].blocks[0].then[0];
const takeOf = (file) => keyOf(file).then[0];

const waterOf = (file) => file.game.things.find(({ id }) => id === 'wasser');

const breakages = {
  'character without a look': (file) => (file.game.actors[0].looks = []),
  'two looks with one id': (file) => (file.game.actors[0].looks[1].id = 'gehen'),
  'look without a name': (file) => (file.game.actors[0].looks[1].name = ' '),
  'step too short': (file) => (file.game.actors[0].looks[1].stepTime = 49),
  'step too long': (file) => (file.game.actors[0].looks[1].stepTime = 2001),
  'unknown look set': (file) => (waterOf(file).rules[1].blocks[0].value = 'gone'),
  'look changed by a number': (file) => (waterOf(file).rules[1].blocks[0].mode = 'by'),
  'look of an object': (file) => (waterOf(file).rules[1].blocks[0].target = 'self'),
  'placed character with an unknown look': (file) => (placedChild(file).values = { look: 'gone' }),
  'placed character without a look': (file) => (placedChild(file).values = { look: null }),
  'character that is bumped into': (file) => (childOf(file).rules[1].trigger.kind = 'bump'),
  'movement without a manner': (file) => delete childOf(file).rules[0].blocks[0].then[0].manner,
  'unknown manner': (file) => (childOf(file).rules[0].blocks[0].then[0].manner = 'fly'),
  'arrival ahead': (file) => (goalOf(file).direction = 'ahead'),
  'unknown manner in a save': (file) => (file.saves[0].motion.manner = 'fly'),
  'look in a save is no id': (file) => (file.saves[0].party[0].look = 'a b'),
  'sounds missing': (file) => delete file.game.sounds,
  'music missing': (file) => delete file.game.songs,
  'two sounds with one id': (file) => (file.game.sounds[1].id = file.game.sounds[0].id),
  'sound with the id of a song': (file) => (file.game.sounds[5].id = 'wiesenweg'),
  'sound that is too high': (file) => (file.game.sounds[0].pitch = 97),
  'sound without a step': (file) => (file.game.sounds[0].steps = []),
  'sound with an unknown wave': (file) => (file.game.sounds[0].duty = 30),
  'music that is no MIDI file': (file) => (file.game.songs[0].midi = btoa('abcdefgh')),
  'music that is too large': (file) => (file.game.songs[0].midi = btoa(atob(file.game.songs[0].midi) + ' '.repeat(MAX_SONG_SIZE))),
  'music with the id of silence': (file) => (file.game.songs[1].id = NO_SONG),
  'music without a word about its part': (file) => delete file.game.songs[0].range,
  'part behind the end of the music': (file) => (file.game.songs[0].range = { from: 0, to: 99_000 }),
  'part that is too short': (file) => (file.game.songs[0].range = { from: 1000, to: 1199 }),
  'part without an end': (file) => (file.game.songs[0].range = { from: 1000 }),
  'music too loud': (file) => (file.game.songs[0].volume = 101),
  'world with unknown music': (file) => (file.game.worlds[0].songId = 'gone'),
  'world that says nothing about music': (file) => delete file.game.worlds[0].songId,
  'block with an unknown sound': (file) => (file.game.things[2].rules[0].blocks[0].soundId = 'gone'),
  'block with unknown music': (file) => (file.game.things[2].rules[0].blocks[0] = { id: 'x', kind: 'music', songId: 'gone' }),
  'save that says nothing about music': (file) => delete file.saves[0].song,
  'items missing': (file) => delete file.game.items,
  'duplicate item': (file) => file.game.items.push(file.game.items[0]),
  'item without a name': (file) => (file.game.items[0].name = ' '),
  'item with unknown picture': (file) => (file.game.items[0].picture.tileId = 'gone'),
  'item with a tile for characters': (file) => Object.assign(file.game.items[0].picture, { tilesetId: 'dorfbewohner', tileId: 'held' }),
  'item with three lines': (file) => (file.game.items[0].text = 'a\nb\nc'),
  'item 100 times at the beginning': (file) => (file.game.items[0].initial = 100),
  'item less than never': (file) => (file.game.items[0].initial = -1),
  'item that grants a missing property': (file) => (file.game.items[0].grants = ['gone']),
  'item that grants a property of another character': (file) => (file.game.items[0].grants = ['folgt']),
  'item that grants a number': (file) => (file.game.actors[0].properties.find(({ id }) => id === 'licht').initial = 3),
  'item that grants twice': (file) => file.game.items[0].grants.push('licht'),
  'unknown item given': (file) => (takeOf(file).itemId = 'gone'),
  'item given or not': (file) => (takeOf(file).mode = 'throw'),
  'no item given': (file) => (takeOf(file).count = 0),
  '100 items given': (file) => (takeOf(file).count = 100),
  'unknown item compared': (file) => (keyOf(file).property = itemProperty('gone')),
  'item compared with yes': (file) => Object.assign(keyOf(file), { compare: 'is', value: true }),
  'item of a door': (file) => (keyOf(file).target = 'self'),
  'item that is set': (file) => Object.assign(helpOf(file), { property: itemProperty('laterne'), value: 1 }),
  'bag in a save missing': (file) => delete file.saves[0].party[0].items,
  'too many items in a save': (file) => (file.saves[0].party[0].items.laterne = 100),
  'design missing': (file) => delete file.game.design,
  'frame with eight fields': (file) => file.game.design.frame.pop(),
  'frame with ten fields': (file) => file.game.design.frame.push(null),
  'frame with an unknown tile': (file) => (file.game.design.frame[3].tileId = 'gone'),
  'frame of an unknown tileset': (file) => (file.game.design.frame[3].tilesetId = 'gone'),
  'frame of a tileset for characters': (file) => (file.game.tilesets.find(({ id }) => id === 'rahmen').usage = 'character'),
  'frame of tiles in another size': (file) => Object.assign(file.game.tilesets.find(({ id }) => id === 'rahmen'), { tileWidth: 8, tileHeight: 32 }),
  'colour of the text above 63': (file) => (file.game.design.textSlot = 64),
  'colour of the chosen answer missing': (file) => delete file.game.design.markSlot,
  'buttons missing': (file) => delete file.game.design.buttons,
  'button A missing': (file) => delete file.game.design.buttons.a,
  'button with an unknown tile': (file) => (file.game.design.buttons.up.tileId = 'gone'),
  'unknown font': (file) => (file.game.design.font = 'comic'),
  'question without answers': (file) => (questionOf(file).answers = []),
  'question with five answers': (file) => (questionOf(file).answers = Array.from({ length: 5 }, (_, at) => ({ id: `a${at}`, text: '', blocks: [] }))),
  'text of three lines': (file) => (questionOf(file).text = 'a\nb\nc'),
  'second line too long': (file) => (questionOf(file).text = `a\n${'x'.repeat(201)}`),
  'question without a text': (file) => delete questionOf(file).text,
  'answer twice': (file) => (questionOf(file).answers[1].id = questionOf(file).answers[0].id),
  'answer too long': (file) => (questionOf(file).answers[1].text = 'x'.repeat(41)),
  'answer without blocks': (file) => delete questionOf(file).answers[1].blocks,
  'unknown block in an answer': (file) => (helpOf(file).kind = 'fight'),
  'block in two answers': (file) => questionOf(file).answers[1].blocks.push(helpOf(file)),
  'unknown property of the player character': (file) => (helpOf(file).property = 'folgt'),
  'player that is invisible': (file) => (helpOf(file).property = 'visible'),
  'player that turns to itself': (file) => Object.assign(helpOf(file), { property: 'facing', value: 'toPlayer' }),
  'question in a run without answers': (file) => (file.saves[0].runs[1].rest[3].answers = []),
  'values of the player missing': (file) => delete file.saves[0].party[0].values,
  'value of the player is text': (file) => (file.saves[0].party[0].values.hilft = 'ja'),
  'character that looks nowhere': (file) => (file.game.actors[1].facing = 'toPlayer'),
  'character that is visible or not': (file) => delete file.game.actors[1].isVisible,
  'character without properties': (file) => delete file.game.actors[1].properties,
  'character without rules': (file) => delete file.game.actors[1].rules,
  'character with the id of an object': (file) => (file.game.actors[1].id = 'tuer'),
  'property named like a fixed one': (file) => childOf(file).properties.push({ id: 'visible', name: 'x', initial: true }),
  'picture of a character': (file) => (childOf(file).rules[0].blocks[0].property = 'picture'),
  'object that looks somewhere': (file) => Object.assign(file.game.things[2].rules[0].blocks[1], { property: 'facing', value: 'up' }),
  'object with an overridden direction': (file) => (file.game.worlds[0].placed[0].values.facing = 'up'),
  'direction in the values unknown': (file) => (placedChild(file).values.facing = 'toPlayer'),
  'direction in a block unknown': (file) => Object.assign(childOf(file).rules[1].blocks[0].then[0], { property: 'facing', value: 'random' }),
  'direction compared with the player': (file) => Object.assign(childOf(file).rules[0].blocks[0], { property: 'facing', value: 'toPlayer' }),
  'player that walks to itself': (file) => Object.assign(childOf(file).rules[0].blocks[0].then[0], { target: 'player' }),
  'waiting too short': (file) => (file.game.actors[2].rules[0].blocks[1].duration = 49),
  'waiting too long': (file) => (file.game.actors[2].rules[0].blocks[1].duration = 600_001),
  'movement in a save without a way': (file) => delete file.saves[0].motion.way,
  'facing in a save': (file) => (file.saves[0].worlds.quellental['truhe-1'].facing = 'toPlayer'),
  'run that says not whether it repeats': (file) => delete file.saves[0].runs[0].repeats,
  'run that waits without time': (file) => Object.assign(file.saves[0].runs[0], { waitsFor: 'time', mover: null }),
  'time of a run that does not wait': (file) => (file.saves[0].runs[0].ticks = 3),
  'version missing': (file) => delete file.version,
  'game missing': (file) => delete file.game,
  'saves missing': (file) => delete file.saves,
  'save of another game': (file) => (file.saves[0].gameId = 'other'),
  'duplicate save': (file) => file.saves.push(file.saves[0]),
  'save without a time': (file) => delete file.saves[0].savedAt,
  'save without a party': (file) => delete file.saves[0].party,
  'player of a save out of reach': (file) => (file.saves[0].x = 1e7),
  'player of a save looks nowhere': (file) => (file.saves[0].facing = 'north'),
  'movement in a save without cells': (file) => (file.saves[0].motion.cellsLeft = 0),
  'movement in a save too far': (file) => (file.saves[0].motion.progress = 1.1),
  'movement in a save without time': (file) => (file.saves[0].motion.stepTime = 0),
  'changes in a save missing': (file) => (file.saves[0].worlds = null),
  'changes in a save as a list': (file) => (file.saves[0].worlds.quellental = []),
  'half a place in a save': (file) => delete file.saves[0].worlds.quellental['truhe-1'].y,
  'walkable in a save is no yes or no': (file) => (file.saves[0].worlds.quellental['truhe-1'].isWalkable = 1),
  'value in a save is text': (file) => (file.saves[0].worlds.quellental['truhe-1'].values.geoeffnet = 'ja'),
  'picture in a save too fast': (file) =>
    (file.saves[0].worlds.quellental['truhe-1'].picture = { tilesetId: 'a', tileId: 'b', count: 1, duration: 1 }),
  'runs of a save missing': (file) => delete file.saves[0].runs,
  'the same rule at work twice': (file) => (file.saves[0].runs[1].ruleId = 'wenn'),
  'run that waits for something else': (file) => (file.saves[0].runs[0].waitsFor = 'text'),
  'run without anything to do': (file) => (file.saves[0].runs[1].rest = []),
  'unknown block in a run': (file) => (file.saves[0].runs[1].rest[0].kind = 'fight'),
  'run that says not whether it follows': (file) => delete file.saves[0].runs[0].follows,
  'goal of a run out of reach': (file) => (file.saves[0].runs[1].rest[2].x = 1e7),
  'goal of a run without a world': (file) => (file.saves[0].runs[1].rest[2].worldId = null),
  'text of a run too long': (file) => (file.saves[0].runs[1].rest[0].text = 'x'.repeat(201)),
  'game id missing': (file) => delete file.game.id,
  'game id unfit for an address': (file) => (file.game.id = file.saves[0].gameId = '\ud800'),
  'name empty': (file) => (file.game.name = ' '),
  'palette too short': (file) => file.game.palette.pop(),
  'invalid colour': (file) => (file.game.palette[3] = '#12345'),
  'unknown usage': (file) => (file.game.tilesets[0].usage = 'dungeon'),
  'tile size too large': (file) => (file.game.tilesets[0].tileWidth = 65),
  'tile size is text': (file) => (file.game.tilesets[0].tileWidth = '16'),
  'duplicate tileset': (file) => file.game.tilesets.push(file.game.tilesets[0]),
  'duplicate tile': (file) => file.game.tilesets[0].tiles.push(file.game.tilesets[0].tiles[0]),
  'too few pixels': (file) => (file.game.tilesets[0].tiles[0].pixels = btoa('abc')),
  'slot above 63': (file) => (file.game.tilesets[0].tiles[0].pixels = btoa('\x40'.repeat(256))),
  'pixels not base64': (file) => (file.game.tilesets[0].tiles[0].pixels = '***'),
  'worlds missing': (file) => delete file.game.worlds,
  'duplicate world': (file) => file.game.worlds.push(file.game.worlds[0]),
  'world too large': (file) => (file.game.worlds[0].width = MAX_WORLD_SIZE + 1),
  'world of another size than its cells': (file) => (file.game.worlds[0].width = 27),
  'cell size not that of its tiles': (file) => (file.game.worlds[0].cellWidth = 32),
  'cell with unknown tile': (file) => (file.game.worlds[0].layers[0].cells[0].tileId = 'other'),
  'cell with unknown tileset': (file) => (file.game.worlds[0].layers[0].cells[0].tilesetId = 'other'),
  'cell with a tile for characters': (file) =>
    Object.assign(file.game.worlds[0].layers[0].cells[0], { tilesetId: 'dorfbewohner', tileId: 'held' }),
  'animation without tiles': (file) => (file.game.worlds[0].layers[0].cells[0].count = 0),
  'animation too long': (file) => (file.game.worlds[0].layers[0].cells[0].count = 17),
  'animation too fast': (file) => (file.game.worlds[0].layers[0].cells[0].duration = 49),
  'number of a missing cell': (file) => file.game.worlds[0].layers[0].cells.pop(),
  'too few positions': (file) => (file.game.worlds[0].layers[0].positions = btoa('ab')),
  'no layers': (file) => (file.game.worlds[0].layers = []),
  'character layer missing': (file) => (file.game.worlds[0].characterLayerId = 'other'),
  'character layer drifts': (file) => (file.game.worlds[0].layers[1].driftX = 1),
  'opacity above 100': (file) => (file.game.worlds[0].layers[0].opacity = 101),
  'blocked too short': (file) => (file.game.worlds[0].blocked = btoa('ab')),
  'blocked is neither 0 nor 1': (file) => (file.game.worlds[0].blocked = btoa('\x02'.repeat(28 * 26))),
  'origin missing': (file) => delete file.game.worlds[0].origin,
  'start missing': (file) => delete file.game.start,
  'start looks nowhere': (file) => (file.game.start.facing = 'toPlayer'),
  'start outside': (file) => (file.game.start.x = 28),
  'characters missing': (file) => delete file.game.actors,
  'duplicate character': (file) => file.game.actors.push(file.game.actors[0]),
  'character without a name': (file) => (file.game.actors[0].name = ''),
  'unknown player': (file) => (file.game.playerId = 'other'),
  'player missing': (file) => (file.game.playerId = null),
  'player without characters': (file) => (file.game.actors = []),
  'direction missing': (file) => delete file.game.actors[0].looks[0].directions.up,
  'look with a tile of a world tileset': (file) =>
    Object.assign(file.game.actors[0].looks[0].directions.up, { tilesetId: 'dorf-und-wald', tileId: 'dorf-1' }),
  'look with unknown tile': (file) => (file.game.actors[0].looks[0].directions.down.tileId = 'other'),
  'look too fast': (file) => (file.game.actors[0].looks[0].directions.down.duration = 49),
  'objects missing': (file) => delete file.game.things,
  'duplicate object': (file) => file.game.things.push(file.game.things[0]),
  'object without a name': (file) => (file.game.things[0].name = ''),
  'object with unknown picture': (file) => (file.game.things[0].picture.tileId = 'other'),
  'object with a tile for characters': (file) => Object.assign(file.game.things[0].picture, { tilesetId: 'dorfbewohner', tileId: 'held' }),
  'walkable is no yes or no': (file) => (file.game.things[0].isWalkable = 1),
  'duplicate property': (file) => file.game.things[0].properties.push(file.game.things[0].properties[0]),
  'property with a reserved id': (file) => file.game.things[5].properties.push({ id: 'picture', name: 'x', initial: true }),
  'property that is text': (file) => (file.game.things[1].properties[0].initial = 'ja'),
  'number not whole': (file) => file.game.things[5].properties.push({ id: 'n', name: 'n', initial: 1.5 }),
  'number too large': (file) => file.game.things[5].properties.push({ id: 'n', name: 'n', initial: 1_000_000 }),
  'duplicate rule': (file) => file.game.things[2].rules.push(file.game.things[2].rules[0]),
  'unknown trigger': (file) => (file.game.things[2].rules[0].trigger.kind = 'fight'),
  'trigger with unknown property': (file) => (file.game.things[0].rules[0].trigger.propertyId = 'other'),
  'unknown block': (file) => (file.game.things[2].rules[0].blocks[0].kind = 'fight'),
  'block named like a method': (file) => (file.game.things[2].rules[0].blocks[0].kind = 'constructor'),
  'duplicate block in another branch': (file) => file.game.things[0].rules[0].blocks[0].else.push(file.game.things[0].rules[0].blocks[0].then[0]),
  'template that means a placed object': (file) => (file.game.things[5].rules[0].blocks[0].target = 'tuer-1'),
  'property of the player': (file) => (file.game.things[2].rules[0].blocks[1].target = 'player'),
  'unknown property in a block': (file) => (file.game.things[0].rules[0].blocks[0].property = 'other'),
  'property without a target': (file) => (file.game.things[0].rules[0].blocks[0].target = null),
  'value of another type': (file) => (file.game.things[0].rules[0].blocks[0].value = 1),
  'value without a property': (file) => (file.game.things[0].rules[0].blocks[0].property = null),
  'at least a yes': (file) => (file.game.things[0].rules[0].blocks[0].compare = 'atLeast'),
  'a picture by': (file) => (file.game.things[2].rules[0].blocks[1].mode = 'by'),
  'unknown picture in a block': (file) => (file.game.things[2].rules[0].blocks[1].value.tileId = 'other'),
  'branch missing': (file) => delete file.game.things[0].rules[0].blocks[0].else,
  'text too long': (file) => (file.game.things[3].rules[0].blocks[0].text = 'x'.repeat(201)),
  'move without a cell': (file) => (file.game.things[5].rules[0].blocks[0].count = 0),
  'move too fast': (file) => (file.game.things[5].rules[0].blocks[0].duration = 49),
  'move somewhere': (file) => (file.game.things[5].rules[0].blocks[0].direction = 'north'),
  'too many blocks': (file) =>
    (file.game.things[2].rules[0].blocks = Array.from({ length: 200 }, (_, at) => ({ id: `b${at}`, kind: 'say', text: '' }))),
  'nested too deeply': (file) => {
    let blocks = [];
    for (let at = 0; at < 9; at++) blocks = [{ ...createBlock('if', `b${at}`), then: blocks }];
    file.game.things[2].rules[0].blocks = blocks;
  },
  'placed objects missing': (file) => delete file.game.worlds[0].placed,
  'duplicate placed object': (file) => (file.game.worlds[0].placed[1].id = file.game.worlds[0].placed[0].id),
  'placed object with a reserved id': (file) => (file.game.worlds[0].placed[3].id = 'self'),
  'placed object of an unknown template': (file) => (file.game.worlds[0].placed[0].thingId = 'other'),
  'placed object outside': (file) => (file.game.worlds[0].placed[0].x = 28),
  'two objects in one cell': (file) => Object.assign(file.game.worlds[0].placed[0], { x: 9, y: 7 }),
  'value of an unknown property': (file) => (file.game.worlds[0].placed[0].values.other = true),
  'overridden value of another type': (file) => (file.game.worlds[0].placed[0].values.offen = 1),
  'unknown placed target': (file) => (file.game.worlds[0].placed[2].rules[0].blocks[0].target = 'other'),
  'goal in unknown world': (file) => (goalOf(file).worldId = 'other'),
  'goal outside': (file) => (goalOf(file).x = 10),
  'goal between cells': (file) => (goalOf(file).x = 1.5),
  'place without a world': (file) => (goalOf(file).worldId = null),
  'arrival that looks nowhere': (file) => (goalOf(file).direction = 'north'),
  'start in unknown world': (file) => (file.game.start.worldId = 'other'),
};
for (const [name, damage] of Object.entries(breakages)) {
  test(`damaged: ${name}`, () => {
    const file = JSON.parse(encodeGame(content()));
    damage(file);
    fails(JSON.stringify(file), MESSAGES.damaged);
  });
}

test('file names keep umlauts and lose forbidden characters', () => {
  assert.equal(fileName({ name: 'Das Tal der Bäche' }), 'Das Tal der Bäche.rpg.json');
  assert.equal(fileName({ name: 'Wer? / Wo:' }), 'Wer- - Wo-.rpg.json');
  assert.equal(fileName({ name: '..' }), 'Spiel.rpg.json');
});
