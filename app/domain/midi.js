// Reads a standard MIDI file: bytes in, notes in seconds out (decision 0099).

/** at, length: seconds. volume: 0 to 1. channel: 0 to 15, 9 = drums. program: instrument, 0 to 127. @typedef {{ at: number, length: number, pitch: number, volume: number, channel: number, program: number }} Note */
/** length: seconds until the loop begins again. beats: seconds of each quarter note. @typedef {{ notes: Note[], length: number, beats: number[] }} Score */

export const MIDI_MESSAGES = Object.freeze({
  notMidi: 'Das ist keine MIDI-Datei.',
  unknown: 'Diese Art von MIDI-Datei kann die App nicht lesen.',
  empty: 'In dieser MIDI-Datei sind keine Noten.',
});
/** An error whose message is meant for the user. */
export class MidiError extends Error {}

const DRUMS = 9;
const SHORTEST = 0.03;
const DEFAULT_TEMPO = 500_000;
/** More beats than any song has; a broken file must not fill the memory. */
const MAX_BEATS = 20_000;
/** Seconds that a note may begin beside an edge of a part: edges are whole milliseconds. */
const NEAR = 0.005;
/** Kinds of messages. */
const [OFF, ON, PROGRAM, PRESSURE] = [8, 9, 12, 13];
/** At the same time a note ends before the next one begins. */
const ORDER = { [PROGRAM]: 0, [OFF]: 1, [ON]: 2 };

/** @param {Uint8Array} bytes @returns {Score} @throws {MidiError} */
export function readMidi(bytes) {
  let at = 0;
  const byte = () => bytes[at++] ?? 0;
  const text = (/** @type {number} */ count) => String.fromCharCode(...bytes.subarray(at, (at += count)));
  const number = (/** @type {number} */ count) => {
    let value = 0;
    for (; count > 0; count--) value = value * 256 + byte();
    return value;
  };
  /** Seven bits per byte, four bytes at most. */
  const size = () => {
    let value = 0;
    for (let count = 0; count < 4; count++) {
      const next = byte();
      value = value * 128 + (next & 127);
      if (next < 128) break;
    }
    return value;
  };

  if (text(4) !== 'MThd') throw new MidiError(MIDI_MESSAGES.notMidi);
  const begin = number(4) + at;
  const format = number(2);
  number(2); // tracks: what is there counts
  const division = number(2);
  if (format > 1 || division === 0 || division >= 0x8000) throw new MidiError(MIDI_MESSAGES.unknown);

  /** @type {{ tick: number, tempo: number }[]} */
  const tempos = [];
  /** @type {{ tick: number, kind: number, channel: number, first: number, second: number, order: number }[]}  order: place in the file */
  const events = [];
  let lastTick = 0;
  for (at = begin; at < bytes.length; ) {
    const isTrack = text(4) === 'MTrk';
    const end = Math.min(bytes.length, number(4) + at);
    let tick = 0;
    /** Of a channel. It stays over other messages, which some programs rely on. */
    let status = 0;
    while (isTrack && at < end) {
      tick += size();
      const begun = bytes[at] >= 128 ? byte() : status;
      if (begun < 0xf0) status = begun;
      if (begun === 0xff) {
        const type = byte();
        const next = size() + at;
        if (type === 0x51) tempos.push({ tick, tempo: number(3) });
        at = next;
      } else if (begun >= 0xf0) {
        const length = size();
        at += length;
      } else {
        const kind = status >> 4;
        const first = byte() & 127;
        const second = kind === PROGRAM || kind === PRESSURE ? 0 : byte() & 127;
        if (kind in ORDER) events.push({ tick, kind: kind === ON && second === 0 ? OFF : kind, channel: status & 15, first, second, order: events.length });
      }
    }
    if (isTrack) lastTick = Math.max(lastTick, tick);
    at = end;
  }

  const secondsAt = clockOf(tempos, division);
  events.sort((a, b) => a.tick - b.tick || ORDER[a.kind] - ORDER[b.kind]);
  /** Notes that sound, by channel and pitch, the oldest first. @type {Map<number, Note[]>} */
  const open = new Map();
  /** Ends that found no note: one that follows at the same time has no length. @type {Map<number, { tick: number, order: number }>} */
  const early = new Map();
  const programs = Array(16).fill(0);
  /** @type {Note[]} */
  const notes = [];
  const finish = (/** @type {Note} */ note, /** @type {number} */ time) => (note.length = Math.max(SHORTEST, time - note.at));
  for (const { tick, kind, channel, first, second, order } of events) {
    const key = channel * 128 + first;
    if (kind === PROGRAM) programs[channel] = first;
    else if (kind === OFF) {
      const note = open.get(key)?.shift();
      if (note) finish(note, secondsAt(tick));
      else early.set(key, { tick, order });
    } else {
      const note = { at: secondsAt(tick), length: 0, pitch: first, volume: second / 127, channel, program: programs[channel] };
      notes.push(note);
      const end = early.get(key);
      if (end?.tick === tick && end.order > order) {
        finish(note, note.at);
        early.delete(key);
      } else open.set(key, [...(open.get(key) ?? []), note]);
    }
  }
  if (!notes.length) throw new MidiError(MIDI_MESSAGES.empty);
  const last = secondsAt(lastTick);
  for (const note of [...open.values()].flat()) finish(note, last);
  const beats = Array.from({ length: Math.min(MAX_BEATS, Math.floor(lastTick / division) + 1) }, (_, beat) => secondsAt(beat * division));
  return { notes, length: notes.reduce((longest, note) => Math.max(longest, note.at + note.length), last), beats };
}

/** Seconds of a tick; asked with rising ticks it never looks back. @param {{ tick: number, tempo: number }[]} tempos @param {number} division ticks per quarter */
function clockOf(tempos, division) {
  const changes = tempos.filter(({ tempo }) => tempo > 0).sort((a, b) => a.tick - b.tick);
  const parts = [{ tick: 0, seconds: 0, tempo: DEFAULT_TEMPO }];
  const within = (/** @type {typeof parts[0]} */ part, /** @type {number} */ tick) => part.seconds + ((tick - part.tick) * part.tempo) / division / 1e6;
  for (const { tick, tempo } of changes) parts.push({ tick, seconds: within(parts[parts.length - 1], tick), tempo });
  let index = 0;
  return (/** @type {number} */ tick) => {
    if (parts[index].tick > tick) index = 0;
    while (index + 1 < parts.length && parts[index + 1].tick <= tick) index++;
    return within(parts[index], tick);
  };
}

/**
 * The part that is played, beginning at 0. A tone that already sounds at its beginning is heard from there on.
 * @param {Score} score @param {import('./game.js').SongRange|null} range @returns {{ notes: Note[], length: number }} the earliest note first
 */
export function partOf({ notes, length }, range) {
  const from = range ? range.from / 1000 : 0;
  const to = range ? range.to / 1000 : length;
  const part = notes.flatMap((note) => {
    const begun = Math.max(note.at, from);
    const isLate = note.at < from - NEAR;
    const end = Math.min(to, note.at + note.length);
    if (note.at >= to - NEAR || (isLate && (isDrum(note) || end < from + SHORTEST))) return [];
    return [{ ...note, at: begun - from, length: Math.max(SHORTEST, end - begun) }];
  });
  return { notes: part.sort((a, b) => a.at - b.at), length: to - from };
}

/** The nearest beat, beginning or end. @param {Score} score @param {number} seconds */
export const nearestBeat = ({ beats, length }, seconds) =>
  [...beats, length].reduce((best, beat) => (Math.abs(beat - seconds) < Math.abs(best - seconds) ? beat : best), 0);

/** Basses sound deeper and softer than melodies. @param {Note} note */
export const isBass = ({ program }) => program >= 32 && program < 40;
/** @param {Note} note */
export const isDrum = ({ channel }) => channel === DRUMS;
