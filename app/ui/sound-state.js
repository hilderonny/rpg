// State of the editor of sounds and songs and everything that changes it.
import { computed, inject, reactive, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MidiError, nearestBeat, readMidi } from '../domain/midi.js';
import { MAX_SONG_SIZE, addSound, createSong, createSound, duplicateSound, editSound, moveEdge, moveSound, removeSound, soundUses } from '../domain/sound.js';
import { pickFile } from '../storage/files.js';
import { newId } from './store.js';
import { playSong, scoreOf, tryOut } from './synth.js';

/** @typedef {import('../domain/sound.js').SoundKind} SoundKind */

export const SOUND_EDITOR = Symbol('sound editor');
/** @returns {ReturnType<typeof createSoundEditor>} */
export const useSoundEditor = () => /** @type {any} */ (inject(SOUND_EDITOR));

/** @param {import('./workspace.js').Workspace} workspace */
export function createSoundEditor(workspace) {
  const { change } = workspace;
  const game = computed(() => /** @type {import('../domain/game.js').Game} */ (workspace.game));
  const lists = computed(() => ({ sounds: game.value?.sounds ?? [], songs: game.value?.songs ?? [] }));

  // What is not there (any more) falls back to the first entry
  const chosenId = ref('');
  const entry = computed(() => {
    const all = [...lists.value.sounds, ...lists.value.songs];
    return all.find(({ id }) => id === chosenId.value) ?? all[0];
  });
  /** @type {import('vue').ComputedRef<SoundKind>} */
  const kind = computed(() => (lists.value.songs.some(({ id }) => id === entry.value?.id) ? 'songs' : 'sounds'));

  /** The song that is being heard. @type {import('vue').ShallowRef<ReturnType<typeof playSong>|null>} */
  const tune = shallowRef(null);
  function stop() {
    tune.value?.stop();
    tune.value = null;
  }
  function listen() {
    if (kind.value === 'sounds') tryOut(entry.value);
    else if (tune.value) stop();
    else tune.value = playSong(entry.value);
  }
  /** @param {string} id */
  function choose(id) {
    if (id !== entry.value?.id) stop();
    chosenId.value = id;
  }
  /** @param {SoundKind} of @param {any} created */
  function add(of, created) {
    stop();
    change((now) => addSound(now, of, created));
    choose(created.id);
  }
  /** What is being heard goes on, now with the new part. @param {import('../domain/game.js').SongRange|null} range */
  function setRange(range) {
    const { id } = entry.value;
    if (range === entry.value.range) return;
    change((now) => editSound(now, 'songs', id, { range }));
    if (!tune.value) return;
    const since = tune.value.position();
    stop();
    tune.value = playSong(entry.value, since);
  }
  /** Why a file could not be imported. */
  const problem = ref('');

  return reactive({
    lists, entry, kind, tune, listen, stop, choose, problem,
    /** @param {'from'|'to'} edge @param {number} seconds @param {boolean} isFree not only on beats */
    moveEdge(edge, seconds, isFree) {
      const score = scoreOf(entry.value);
      setRange(moveEdge(score, entry.value.range, edge, isFree ? seconds : nearestBeat(score, seconds)));
    },
    /** To the next beat. @param {'from'|'to'} edge @param {-1|1} way */
    stepEdge(edge, way) {
      const score = scoreOf(entry.value);
      const now = (entry.value.range?.[edge] ?? (edge === 'from' ? 0 : score.length * 1000)) / 1000;
      const goals = [...score.beats, score.length].filter((beat) => (beat - now) * way > 0.005);
      if (goals.length) setRange(moveEdge(score, entry.value.range, edge, way > 0 ? Math.min(...goals) : Math.max(...goals)));
    },
    playAll: () => setRange(null),
    /** @param {Parameters<typeof editSound>[3]} fields */
    edit(fields) {
      const { id } = entry.value;
      const of = kind.value;
      change((now) => editSound(now, of, id, fields));
      if (fields.volume !== undefined) tune.value?.setVolume(fields.volume);
    },
    /** @param {string} name */
    newSound: (name) => add('sounds', createSound(name, newId)),
    async importSong() {
      const file = await pickFile('.mid,.midi,audio/midi,audio/x-midi');
      if (!file) return;
      try {
        if (file.size > MAX_SONG_SIZE) throw new MidiError('Diese Datei ist zu groß. Mehr als 500 KB passen nicht.');
        const midi = new Uint8Array(await file.arrayBuffer());
        readMidi(midi);
        add('songs', createSong(file.name.replace(/\.midi?$/i, ''), midi, newId));
      } catch (error) {
        problem.value = error instanceof MidiError ? error.message : 'Diese Datei lässt sich nicht lesen.';
      }
    },
    /** @param {SoundKind} of @param {string} id */
    copy(of, id) {
      const copyId = newId();
      change((now) => duplicateSound(now, of, id, copyId));
      choose(copyId);
    },
    rename: (of, id, name) => change((now) => editSound(now, of, id, { name })),
    sort(of, id, gap) {
      chosenId.value = entry.value.id; // else the first entry would stay open, whichever it is
      change((now) => moveSound(now, of, id, gap));
    },
    remove(of, id) {
      stop();
      change((now) => removeSound(now, of, id));
    },
    usesOf: (of, id) => soundUses(game.value, of, id),
  });
}
