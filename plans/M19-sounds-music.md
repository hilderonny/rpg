# M19: Sounds and music

## 0. Read first
1. `docs/status.md`; decision 0099; `docs/architecture/objects.md`, `data-model.md`, `items.md` (the nearest example of an area), `game-view.md`, `manual.md`.
2. `plans/M19-mockups/`: pictures are binding, except that names of sounds may differ. `midi.js` and `synth.js` there are the demo the owner liked; take reader and synthesizer from them.
3. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Form of music and sounds, area, blocks | 0099 |
| Footsteps, other automatic sounds | none for now (owner) |
| Example game | gets three own songs and some sounds; new games begin without any |

## 2. Target state
- `Game.sounds`: `{ id, name, pitch, length, slide, noise, volume, steps, duty }`; `Game.songs`: `{ id, name, volume, midi }`, bytes as imported; `World.songId` or null.
- Blocks `sound` (`soundId` or null) and `music` (`songId`, `NO_SONG` or null = not chosen).
- `Play.sounds`: what was started since the last call, the view plays it once. `Play.song`: set by a block, null = that of the world; reset when the world changes; stored in the save.
- File version 16, database version 15.

## 3. Steps
1. `domain/midi.js`, `domain/sound.js`, types, blocks, file, save, database, play; tests.
2. `ui/sound.js` (synthesizer, player), area "Klänge", slots of the blocks, music of a world, button in the game.
3. Example game with `art/songs.js`; manual; docs; `npm run precache`.

## 4. Tests
MIDI reader (tempo, running status, overlapping notes, damaged files), editing and deleting with uses, both blocks while playing, change of world, save, migration from version 15, broken files.

## 5. Docs
`docs/architecture/sound.md` (new), `data-model.md`, `objects.md`, `docs/glossary.md`, `docs/spec.md`, `docs/status.md`, manual page `klaenge.html`.

## 6. Acceptance
- [x] `npm run check` green
- [x] Checked in the running app
- [x] Docs and `docs/status.md` updated in the same commit
