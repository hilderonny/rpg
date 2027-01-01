import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { createGame } from '../../app/domain/game.js';
import { NO_SONG, allBlocks, createBlock } from '../../app/domain/logic.js';
import { advancePlay, beginPlay, interact } from '../../app/domain/play.js';
import { resumePlay, toSave } from '../../app/domain/save.js';
import {
  LIMITS, MAX_STEPS, PRESETS, addSound, createSong, createSound, duplicateSound, editSound, isSameRecipe, moveEdge, moveSound, randomRecipe, removeSound, setWorldSong, songOf, soundUses,
} from '../../app/domain/sound.js';
import { begin, goto, on, say } from './stage.mjs';

const game = createExample();
const [valley, house] = game.worlds;
const names = (list) => list.map(({ name }) => name);
const sound = (soundId) => ({ id: 'x', kind: 'sound', soundId });
const music = (songId) => ({ id: 'x', kind: 'music', songId });
const played = (now, kind) => [...allBlocks([...now.things, ...now.worlds.flatMap(({ placed }) => placed)].flatMap(({ rules }) => rules ?? []))].filter(({ block }) => block.kind === kind).map(({ block }) => block.soundId ?? block.songId);

test('sounds and songs are added, edited, copied and sorted', () => {
  const made = addSound(createGame('Neu', () => 'g'), 'sounds', createSound('  Plopp ', () => 'a'));
  assert.deepEqual([made.sounds[0].name, isSameRecipe(made.sounds[0], PRESETS[0].recipe)], ['Plopp', true]);
  const edited = editSound(made, 'sounds', 'a', { pitch: 50, name: ' ' });
  assert.deepEqual([edited.sounds[0].pitch, edited.sounds[0].name], [50, 'Plopp']);
  assert.equal(editSound(edited, 'sounds', 'a', { pitch: 50 }), edited);
  const copied = duplicateSound(edited, 'sounds', 'a', 'b');
  assert.deepEqual([copied.sounds[1].id, copied.sounds[1].pitch], ['b', 50]);
  assert.notEqual(copied.sounds[1].name, 'Plopp');
  assert.deepEqual(moveSound(copied, 'sounds', 'b', 0).sounds.map(({ id }) => id), ['b', 'a']);
  assert.equal(createSong('', new Uint8Array(), () => 'm').name, 'Musik');
});

test('a deleted sound leaves empty slots, deleted music also silent worlds', () => {
  const { blocks } = soundUses(game, 'sounds', 'tuer');
  assert.ok(blocks > 0);
  const less = removeSound(game, 'sounds', 'tuer');
  assert.equal(names(less.sounds).includes('Tür'), false);
  assert.equal(played(less, 'sound').length, played(game, 'sound').length);
  assert.equal(soundUses(less, 'sounds', 'tuer').blocks, 0);

  const withBlock = { ...game, things: game.things.map((thing, at) => (at ? thing : { ...thing, rules: [on('talk', music('wiesenweg'), music(NO_SONG))] })) };
  assert.deepEqual([soundUses(withBlock, 'songs', 'wiesenweg').blocks, names(soundUses(withBlock, 'songs', 'wiesenweg').worlds)], [1, ['Quellental']]);
  const quiet = removeSound(withBlock, 'songs', 'wiesenweg');
  assert.deepEqual([quiet.worlds[0].songId, quiet.worlds[1].songId, played(quiet, 'music')], [null, 'abends-im-dorf', [null, NO_SONG]]);
});

test('presets and random sounds stay within the limits', () => {
  let seed = 1;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const recipes = [...PRESETS.map(({ recipe }) => recipe), ...Array.from({ length: 200 }, () => randomRecipe(random))];
  for (const recipe of recipes) {
    for (const key of /** @type {const} */ (['pitch', 'length', 'slide', 'noise'])) assert.ok(recipe[key] >= LIMITS[key].min && recipe[key] <= LIMITS[key].max && Number.isInteger(recipe[key]), key);
    assert.ok(recipe.steps.length <= MAX_STEPS && recipe.steps[0] === 0);
  }
});

test('a world has its music, a block changes it until the world is left', () => {
  const heard = (play) => songOf(game, play)?.id ?? null;
  const play = beginPlay(game, { world: valley, x: 6, y: 8 });
  assert.equal(heard(play), 'wiesenweg');
  assert.equal(heard({ ...play, worldId: house.id }), 'abends-im-dorf');
  assert.equal(heard({ ...play, song: NO_SONG }), null);
  assert.equal(heard({ ...play, song: 'tropfsteinhoehle' }), 'tropfsteinhoehle');
  const silent = setWorldSong(game, valley.id, null);
  assert.equal(songOf(silent, play), null);
  assert.equal(setWorldSong(silent, valley.id, null), silent);
});

test('nothing waits for a sound, and each is reported once', () => {
  const stage = begin(['@k.'], { k: { rules: [on('talk', sound('a'), sound(null), sound('b'), sound('a'), say('da'))] } });
  stage.step('right').press();
  assert.deepEqual([stage.play.sounds, stage.text], [['a', 'b'], 'da']);
  stage.press();
  assert.deepEqual([stage.play.sounds, stage.text], [[], null]);
});

test('sounds of all ticks of a long frame are reported', () => {
  const { game: small, play } = begin(['@k.'], { k: { isWalkable: true, rules: [on('enter', sound('a'), { ...createBlock('wait', 'x'), duration: 50 }, sound('b'))] } });
  assert.deepEqual(advancePlay(small, play, 'right', 1).sounds, ['a', 'b']);
});

test('the music of a block stays within a world, also over a portal there, and ends with the world', () => {
  const stage = begin(['@k.', '...'], { k: { rules: [on('talk', music('m'), music(null), goto('w', 0, 1))] } });
  Object.assign(stage.world, { origin: { x: 0, y: 0 } });
  stage.step('right').press();
  assert.equal(stage.play.song, 'm');
  stage.wait(2);
  assert.deepEqual([stage.at, stage.play.song], [[0, 1], 'm']);

  const rules = [on('talk', music(NO_SONG), { ...goto(house.id, 4, 6), direction: 'up' })];
  const leading = { ...game, worlds: [{ ...valley, placed: valley.placed.map((entry) => (entry.id === 'knopf-1' ? { ...entry, rules } : entry)) }, house] };
  let play = beginPlay(leading, { world: leading.worlds[0], x: 9, y: 8, facing: 'up' });
  play = { ...play, mover: { ...play.mover, facing: 'up' } };
  const pressed = interact(leading, play);
  assert.equal(pressed.song, NO_SONG);
  let now = pressed;
  for (let tick = 0; tick < 120; tick++) now = advancePlay(leading, now, null, 1 / 60);
  assert.deepEqual([now.worldId, now.song], [house.id, null]);
});

test('a save keeps the music of a block, unless the song is gone', () => {
  const play = { ...beginPlay(game, { world: valley, x: 6, y: 8 }), song: 'tropfsteinhoehle' };
  const save = toSave(game, play, { id: 's', savedAt: 1 });
  assert.equal(resumePlay(game, save)?.song, 'tropfsteinhoehle');
  assert.equal(resumePlay(removeSound(game, 'songs', 'tropfsteinhoehle'), save)?.song, null);
  assert.equal(resumePlay(game, { ...save, song: NO_SONG })?.song, NO_SONG);
});

test('the edges of a part stay in order and inside the song, all of it is no part', () => {
  const song = { length: 10.0004 };
  const part = moveEdge(song, null, 'from', 4);
  assert.deepEqual(part, { from: 4000, to: 10001 });
  assert.equal(moveEdge(song, part, 'from', 4), part);
  assert.deepEqual(moveEdge(song, part, 'to', 1), { from: 4000, to: 4200 });
  assert.deepEqual(moveEdge(song, { from: 4000, to: 6000 }, 'from', 9), { from: 5800, to: 6000 });
  assert.equal(moveEdge(song, part, 'from', -3), null);
  assert.equal(moveEdge(song, { from: 0, to: 6000 }, 'to', 10.0004), null);
  assert.equal(moveEdge({ length: 0.1 }, null, 'from', 0.05), null);
  assert.equal(moveEdge({ length: 0.1 }, null, 'to', 0.05), null);
});
