# Sounds and music

| File in `app/` | Content |
|---|---|
| `domain/midi.js` | `readMidi`: bytes of a MIDI file to notes in seconds |
| `domain/sound.js` | sounds and songs: editing, uses, cleaning, presets, limits, `songOf` |
| `art/songs.js` | songs of the example game, as base64 |
| `ui/synth.js` | the only user of Web Audio: `playSound`, `tryOut`, `playSong`, `peaksOf` |
| `ui/game-sound.js` | `createGameSound`: what is heard of a running game, switch for all sound |
| `ui/sound-state.js`, `sound-editor.js` | area "Klänge" |
| `storage/settings.js` | whether sound is on, in `localStorage`, for all games of the device |

## Data
- `Song.midi` keeps the file as imported, so a better synthesizer also improves old games. `scoreOf` reads it once per song and keeps the notes in a `WeakMap`.
- Import (`sound-state.js`) and `readSong` in `file.js` both read the whole file: a song in a game can always be played.
- `Song.range` is the part that is played, in milliseconds; the file stays whole. `partOf` cuts the notes, `moveEdge` keeps the edges in order and turns the whole song into null.
- Edges are rounded, beats are not: `NEAR` in `midi.js` keeps the first note of a part and drops the one behind it.
- `Sound.steps` and `duty` come only from presets and "Zufall"; there is no slider for them.

- Ids of sounds and songs together are unique.

## Playing
- `Play.sounds` lists what began during the last call of `advancePlay` or `interact`. `GameView.set` follows only a play that is a new object: with an open text the same one comes back each frame and would sound again.
- `Play.song` is what a block chose. `arriveInWorld` clears it, but not within the same world. `songOf` decides what is heard; `game-sound.js` changes the tune only when that is another song.
- Block "sound" drops a second start of the same sound in the same call, which would only be louder.

## Synthesizer
- Drums (channel 10) are noise or a falling triangle, basses (programs 33 to 40) triangles, all others pulse waves. Pitch bend, pedal and other controllers are ignored.
- Notes are planned `AHEAD` of the clock of the audio context, by a timer; `setTimeout` alone would stumble.
- `playSong` takes a place to begin: while an edge is dragged the editor starts the song anew where it was.
- One context for the whole app, suspended while the page is hidden, so the song goes on where it was.

## Traps
- Browsers start the context only after a press. `wake` tries at every press; until then `playSound` drops sounds instead of playing all of them at once later. A song waits by itself, because the clock stands still.
- `tryOut` waits for the context: at the first click of a session it is not running yet.
- An iPhone switched to silent plays nothing from Web Audio.
- Headless Chromium allows sound without a press. Measure with an `AnalyserNode` on the way to the destination.
