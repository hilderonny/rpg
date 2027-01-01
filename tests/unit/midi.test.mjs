import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExample } from '../../app/domain/example.js';
import { MIDI_MESSAGES, MidiError, readMidi } from '../../app/domain/midi.js';

const u16 = (value) => [value >> 8, value & 255];
const chunk = (name, bytes) => [...Buffer.from(name), 0, 0, ...u16(bytes.length), ...bytes];
/** 100 ticks per quarter, so 200 per second. */
const midi = (tracks, format = 1, division = 100) =>
  Uint8Array.from([...chunk('MThd', [...u16(format), ...u16(tracks.length), ...u16(division)]), ...tracks.flatMap((track) => chunk('MTrk', track))]);
const END = [0, 0xff, 0x2f, 0];
const fails = (bytes, message) => assert.throws(() => readMidi(bytes), (error) => error instanceof MidiError && error.message === message);

test('notes have a time, a length, a volume and the instrument of their channel', () => {
  const { notes, length } = readMidi(midi([[0, 0xc2, 33, 100, 0x92, 60, 127, 100, 0x82, 60, 0, ...END]]));
  assert.deepEqual(notes, [{ at: 0.5, length: 0.5, pitch: 60, volume: 1, channel: 2, program: 33 }]);
  assert.equal(length, 1);
});

test('a repeated status is left out, volume 0 ends a note, rest at the end counts', () => {
  const { notes, length } = readMidi(midi([[0, 0x90, 60, 127, 100, 60, 0, 0, 62, 127, 100, 62, 0, 100, 0xff, 0x2f, 0]], 0));
  assert.deepEqual(notes.map(({ at, length: time, pitch }) => [at, time, pitch]), [[0, 0.5, 60], [0.5, 0.5, 62]]);
  assert.equal(length, 1.5);
});

test('a change of tempo in one track counts for all', () => {
  const slow = [100, 0xff, 0x51, 3, 0x0f, 0x42, 0x40, ...END]; // one second per quarter
  const { notes } = readMidi(midi([slow, [0, 0x90, 60, 127, 0x81, 0x48, 0x80, 60, 0, ...END]]));
  assert.equal(notes[0].length, 1.5);
});

test('the same note again at once sounds twice', () => {
  const { notes } = readMidi(midi([[0, 0x90, 60, 127, 100, 0x90, 60, 127, 0, 0x80, 60, 0, 100, 0x80, 60, 0, ...END]]));
  assert.deepEqual(notes.map(({ at, length }) => [at, length]), [[0, 0.5], [0.5, 0.5]]);
});

test('a note without length is short and leaves the next one alone', () => {
  const { notes } = readMidi(midi([[0, 0x90, 60, 127, 0, 0x80, 60, 0, 100, 0x90, 60, 127, 100, 0x80, 60, 0, 100, ...END]]));
  assert.deepEqual(notes.map(({ at, length }) => [at, length]), [[0, 0.03], [0.5, 0.5]]);
});

test('an end before a note at the same time does not shorten it', () => {
  const { notes } = readMidi(midi([[0, 0x80, 60, 0, 0, 0x90, 60, 127, 100, 0x80, 60, 0, ...END]]));
  assert.equal(notes[0].length, 0.5);
});

test('a repeated status goes on behind a text', () => {
  const { notes } = readMidi(midi([[0, 0x90, 60, 127, 100, 60, 0, 0, 0xff, 6, 1, 65, 0, 62, 127, 100, 62, 0, ...END]]));
  assert.deepEqual(notes.map(({ pitch }) => pitch), [60, 62]);
});

test('other messages and chunks are skipped, a note without an end goes on to the end', () => {
  const track = [0, 0xff, 3, 2, 65, 66, 0, 0xf0, 2, 1, 0xf7, 0, 0xb0, 7, 100, 0, 0xd0, 5, 0, 0xe0, 0, 64, 0, 0x90, 60, 127, 100, 0xff, 0x2f, 0];
  const bytes = [...midi([])];
  const { notes } = readMidi(Uint8Array.from([...bytes, ...chunk('XFIH', [1, 2, 3]), ...chunk('MTrk', track)]));
  assert.deepEqual(notes.map(({ at, length }) => [at, length]), [[0, 0.5]]);
});

test('what cannot be played is refused with a reason', () => {
  fails(new Uint8Array(), MIDI_MESSAGES.notMidi);
  fails(new TextEncoder().encode('ID3 some other file'), MIDI_MESSAGES.notMidi);
  fails(midi([[...END]]), MIDI_MESSAGES.empty);
  fails(midi([[...END]], 2), MIDI_MESSAGES.unknown);
  fails(midi([[...END]], 1, 0xe728), MIDI_MESSAGES.unknown);
});

test('a file that is cut off anywhere is read or refused, but never hangs', () => {
  const [{ midi: bytes }] = createExample().songs;
  for (let end = 0; end < bytes.length; end += 7) {
    try {
      assert.ok(Number.isFinite(readMidi(bytes.slice(0, end)).length));
    } catch (error) {
      assert.ok(error instanceof MidiError, String(error));
    }
  }
});

test('the songs of the example game last some seconds', () => {
  for (const { midi: bytes } of createExample().songs) assert.ok(readMidi(bytes).length > 10);
});
