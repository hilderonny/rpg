// State of the editor of sounds and songs and everything that changes it.
import { computed, inject, reactive, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MidiError, readMidi } from '../domain/midi.js';
import { MAX_SONG_SIZE, addSound, createSong, createSound, duplicateSound, editSound, moveSound, removeSound, soundUses } from '../domain/sound.js';
import { pickFile } from '../storage/files.js';
import { newId } from './store.js';
import { playSong, tryOut } from './synth.js';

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
  /** Why a file could not be imported. */
  const problem = ref('');

  return reactive({
    lists, entry, kind, tune, listen, stop, choose, problem,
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
