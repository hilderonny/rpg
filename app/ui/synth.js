// Plays sounds and songs in 8-bit style from simple waves, without samples (decision 0099). Mechanisms: docs/architecture/sound.md
import { isBass, isDrum, partOf, readMidi } from '../domain/midi.js';

/** @typedef {import('../domain/game.js').Sound} Sound */
/** @typedef {import('../domain/game.js').Song} Song */
/** Something to play on. @typedef {{ context: BaseAudioContext, noise: AudioBuffer, pulses: Map<number, PeriodicWave> }} Desk */

const MASTER = 0.7;
/** Full volume is a bit louder than the levels below. */
const GAIN = 1.4;
/** Seconds: how far notes are planned ahead, and how often. Long enough for a busy page. */
const AHEAD = 0.3;
const PAUSE = 0.06;
/** Silence before the first note, so that it begins cleanly. */
const START = 0.05;
const FADE = 0.04;

/** @param {BaseAudioContext} context @returns {Desk} */
function createDesk(context) {
  const noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
  const data = noise.getChannelData(0);
  for (let at = 0, value = 0; at < data.length; at++) {
    if (at % 4 === 0) value = Math.random() * 2 - 1; // coarse, as old consoles sounded
    data[at] = value;
  }
  return { context, noise, pulses: new Map() };
}

/** A pulse wave. @param {Desk} desk @param {number} duty percent */
function pulseOf({ context, pulses }, duty) {
  const known = pulses.get(duty);
  if (known) return known;
  const COUNT = 32;
  const real = Float32Array.from({ length: COUNT }, (_, k) => (k ? (2 / (k * Math.PI)) * Math.sin((Math.PI * k * duty) / 100) : 0));
  const wave = context.createPeriodicWave(real, new Float32Array(COUNT));
  pulses.set(duty, wave);
  return wave;
}
const frequencyOf = (/** @type {number} */ pitch) => 440 * 2 ** ((pitch - 69) / 12);

/** A short attack, a slow fall, a short end. @param {Desk} desk @param {number} at @param {number} length @param {number} level @param {AudioNode} target */
function envelope({ context }, at, length, level, target) {
  const volume = context.createGain();
  volume.gain.setValueAtTime(0, at);
  volume.gain.linearRampToValueAtTime(level, at + 0.004);
  volume.gain.linearRampToValueAtTime(level * 0.6, at + length);
  volume.gain.linearRampToValueAtTime(0, at + length + FADE);
  volume.connect(target);
  return volume;
}

/** @param {Desk} desk @param {number} at @param {number} length @param {number} level @param {number} rate how bright @param {AudioNode} target */
function hiss({ context, noise }, at, length, level, rate, target) {
  const source = Object.assign(context.createBufferSource(), { buffer: noise, loop: true });
  source.playbackRate.value = rate;
  const volume = context.createGain();
  volume.gain.setValueAtTime(level, at);
  volume.gain.exponentialRampToValueAtTime(0.001, at + length);
  source.connect(volume).connect(target);
  source.start(at);
  source.stop(at + length);
}

/** @param {Desk} desk @param {Sound} sound @param {number} at @param {AudioNode} target */
function strike(desk, sound, at, target) {
  const length = sound.length / 1000;
  const share = sound.noise / 100;
  const level = (sound.volume / 100) * GAIN;
  if (!level) return;
  if (share < 1) {
    const tone = desk.context.createOscillator();
    tone.setPeriodicWave(pulseOf(desk, sound.duty));
    const part = length / sound.steps.length;
    sound.steps.forEach((step, index) => {
      const frequency = frequencyOf(sound.pitch + step);
      tone.frequency.setValueAtTime(frequency, at + index * part);
      if (sound.slide) tone.frequency.exponentialRampToValueAtTime(frequency * 2 ** (sound.slide / 12), at + (index + 1) * part - 0.001);
    });
    tone.connect(envelope(desk, at, length, 0.3 * (1 - share) * level, target));
    tone.start(at);
    tone.stop(at + length + FADE);
  }
  if (share > 0) hiss(desk, at, length, 0.45 * share * level, frequencyOf(sound.pitch) / 440, target);
}

/** @param {Desk} desk @param {import('../domain/midi.js').Note} note @param {number} at @param {AudioNode} target */
function strikeNote(desk, note, at, target) {
  const { pitch, volume, program, length } = note;
  if (!volume) return;
  if (isDrum(note)) {
    if (pitch === 35 || pitch === 36) {
      const drum = desk.context.createOscillator();
      drum.type = 'triangle';
      drum.frequency.setValueAtTime(160, at);
      drum.frequency.exponentialRampToValueAtTime(40, at + 0.12);
      drum.connect(envelope(desk, at, 0.1, volume * 0.4, target));
      drum.start(at);
      drum.stop(at + 0.1 + FADE);
      return;
    }
    const isHigh = pitch === 42 || pitch === 44 || pitch >= 46;
    hiss(desk, at, isHigh ? 0.05 : 0.14, volume * (isHigh ? 0.1 : 0.2), isHigh ? 1.6 : 0.7, target);
    return;
  }
  const tone = desk.context.createOscillator();
  if (isBass(note)) tone.type = 'triangle';
  else tone.setPeriodicWave(pulseOf(desk, program % 2 ? 25 : 50));
  tone.frequency.value = frequencyOf(pitch);
  tone.connect(envelope(desk, at, length, volume * (isBass(note) ? 0.3 : 0.13), target));
  tone.start(at);
  tone.stop(at + length + FADE);
}

/** The loudspeaker, made when something is to be heard for the first time. @type {(Desk & { context: AudioContext, out: GainNode })|null} */
let speaker = null;
function theSpeaker() {
  if (speaker) return speaker;
  const context = new AudioContext();
  const out = context.createGain();
  out.gain.value = MASTER;
  out.connect(context.createDynamicsCompressor()).connect(context.destination);
  speaker = { ...createDesk(context), context, out };
  // Browsers allow sound only after a press
  const wake = () => !document.hidden && context.state !== 'running' && context.resume().catch(() => {});
  for (const kind of ['pointerup', 'keydown', 'click']) addEventListener(kind, wake, true);
  document.addEventListener('visibilitychange', () => (document.hidden ? context.suspend().catch(() => {}) : wake()));
  wake();
  return speaker;
}

/** Before the first sound: it takes a moment until the loudspeaker runs. */
export const prepareSound = () => void theSpeaker();

/** Late sounds are worse than none: nothing is heard before the browser allows it. @param {Sound} sound */
export function playSound(sound) {
  const { context, out, ...desk } = theSpeaker();
  if (context.state === 'running') strike({ context, ...desk }, sound, context.currentTime + 0.01, out);
}
/** After a press, which allows it. @param {Sound} sound */
export const tryOut = (sound) => theSpeaker().context.resume().then(() => playSound(sound), () => {});

/** @type {WeakMap<Uint8Array, import('../domain/midi.js').Score>} */
const scores = new WeakMap();
/** @param {Song} song */
export function scoreOf({ midi }) {
  const score = scores.get(midi) ?? readMidi(midi);
  scores.set(midi, score);
  return score;
}

/** Plays a song, or its chosen part, in a loop until stop is called. @param {Song} song @param {number} [since] where to begin, in seconds of the whole song; outside of the part: at its beginning */
export function playSong(song, since = 0) {
  const desk = theSpeaker();
  const { context } = desk;
  const { notes, length } = partOf(scoreOf(song), song.range);
  const first = (song.range?.from ?? 0) / 1000;
  const skipped = since > first && since < first + length ? since - first : 0;
  const bus = context.createGain();
  bus.gain.value = (song.volume / 100) * GAIN;
  bus.connect(desk.out);
  const start = context.currentTime + START - skipped;
  let index = 0;
  let round = 0;
  function plan() {
    const now = context.currentTime;
    while (notes.length) { // a part can be silent
      const at = start + round * length + notes[index].at;
      if (at > now + AHEAD) return;
      if (at > now - PAUSE) strikeNote(desk, notes[index], Math.max(at, now), bus);
      index++;
      if (index === notes.length) {
        index = 0;
        round++;
      }
    }
  }
  const timer = setInterval(plan, PAUSE * 1000);
  plan();
  return {
    /** Seconds in the whole song. */
    position: () => first + (Math.max(0, context.currentTime - start) % length),
    /** @param {number} volume percent */
    setVolume: (volume) => bus.gain.setTargetAtTime((volume / 100) * GAIN, context.currentTime, 0.02),
    stop() {
      clearInterval(timer);
      bus.gain.setTargetAtTime(0, context.currentTime, 0.02);
      setTimeout(() => bus.disconnect(), 500);
    },
  };
}

/** How loud a sound is from beginning to end, for its picture. @param {Sound} sound @param {number} count @returns {Promise<number[]>} 0 to 1 */
export async function peaksOf(sound, count) {
  const RATE = 22050;
  const context = new OfflineAudioContext(1, Math.ceil((sound.length / 1000) * RATE), RATE);
  strike(createDesk(context), sound, 0, context.destination);
  const data = (await context.startRendering()).getChannelData(0);
  const size = data.length / count;
  return Array.from({ length: count }, (_, at) => data.subarray(Math.floor(at * size), Math.ceil((at + 1) * size)).reduce((peak, value) => Math.max(peak, Math.abs(value)), 0));
}
