import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import {
  GameFileError, MESSAGES, MIGRATIONS, VERSION, decodeGame, encodeGame, fileName,
} from '../../app/domain/file.js';

const content = () => {
  const game = createExample();
  return { game, saves: [{ id: 's1', gameId: game.id }] };
};
const fails = (text, message) =>
  assert.throws(() => decodeGame(text), (error) => error instanceof GameFileError && error.message === message);

test('game to file to game is identical, including pixels and all 64 slots', () => {
  const original = content();
  original.game.tilesets[0].tiles[0].pixels = Uint8Array.from({ length: 256 }, (_, i) => i % 64);
  original.game.palette[5] = '#12345678';
  assert.deepEqual(decodeGame(encodeGame(original)), original);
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

const breakages = {
  'version missing': (file) => delete file.version,
  'game missing': (file) => delete file.game,
  'saves missing': (file) => delete file.saves,
  'save of another game': (file) => (file.saves[0].gameId = 'other'),
  'duplicate save': (file) => file.saves.push(file.saves[0]),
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
  'stamp of unknown tileset': (file) => (file.game.stamps[0].tilesetId = 'other'),
  'stamp of unknown tile': (file) => (file.game.stamps[0].cells[0].tileId = 'other'),
  'stamp too large': (file) => (file.game.stamps[0].width = 9),
  'stamp cell outside': (file) => (file.game.stamps[0].cells[0].x = 3),
  'two stamp cells in one place': (file) => file.game.stamps[0].cells.push(file.game.stamps[0].cells[0]),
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
