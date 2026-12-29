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

test('the largest world survives, with many different cells', () => {
  const { game } = content();
  const [example] = game.worlds;
  const size = 200 * 200;
  const cells = Array.from({ length: size }, (_, at) =>
    at % 7 ? { ...example.layers[0].cells[0], duration: 50 + (at % 4900) } : null,
  );
  game.worlds = [
    {
      ...example, width: 200, height: 200, blocked: new Uint8Array(size).fill(1),
      layers: example.layers.map((layer) => ({ ...layer, cells })),
    },
  ];
  assert.deepEqual(decodeGame(encodeGame({ game, saves: [] })).game, game);
});

test('a file of version 1 opens without stamps', () => {
  const file = JSON.parse(encodeGame(content()));
  const { worlds, start, actors, playerId, ...game } = file.game;
  const old = { ...file, version: 1, game: { ...game, stamps: [{ id: 's', name: 'Baum', cells: [] }] } };
  assert.deepEqual(decodeGame(JSON.stringify(old)).game, { ...createExample(), worlds: [], start: null, actors: [], playerId: null });
});

test('a file of version 2 opens without characters, its worlds stay', () => {
  const file = JSON.parse(encodeGame(content()));
  const { actors, playerId, ...game } = file.game;
  const old = { ...file, version: 2, game };
  assert.deepEqual(decodeGame(JSON.stringify(old)).game, { ...createExample(), actors: [], playerId: null });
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
  'worlds missing': (file) => delete file.game.worlds,
  'duplicate world': (file) => file.game.worlds.push(file.game.worlds[0]),
  'world too large': (file) => (file.game.worlds[0].width = 201),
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
  'start missing': (file) => delete file.game.start,
  'start outside': (file) => (file.game.start.x = 28),
  'characters missing': (file) => delete file.game.actors,
  'duplicate character': (file) => file.game.actors.push(file.game.actors[0]),
  'character without a name': (file) => (file.game.actors[0].name = ''),
  'unknown player': (file) => (file.game.playerId = 'other'),
  'player missing': (file) => (file.game.playerId = null),
  'player without characters': (file) => (file.game.actors = []),
  'direction missing': (file) => delete file.game.actors[0].looks.up,
  'look with a tile of a world tileset': (file) =>
    Object.assign(file.game.actors[0].looks.up, { tilesetId: 'dorf-und-wald', tileId: 'dorf-1' }),
  'look with unknown tile': (file) => (file.game.actors[0].looks.down.tileId = 'other'),
  'look too fast': (file) => (file.game.actors[0].looks.down.duration = 49),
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
