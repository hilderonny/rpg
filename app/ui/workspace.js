// The working copy of the open game, shared by its editors, and the questions before changes get lost (decision 0046).
import { computed, inject, onScopeDispose, reactive, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { discardChanges, editCopy, isChanged, markSaved, openCopy, receiveGame } from '../domain/working-copy.js';
import { setLeaveGuard } from './leaving.js';
import { findGame, saveGame } from './store.js';

/** @typedef {import('../domain/game.js').Game} Game */
/** @typedef {{ kind: 'leave'|'outdated', go: () => void }} Question  go: what the user wanted to do */
/** @typedef {ReturnType<typeof createWorkspace>} Workspace */

export const WORKSPACE = Symbol('workspace');
/** @returns {Workspace} */
export const useWorkspace = () => /** @type {Workspace} */ (inject(WORKSPACE));

/** @param {string} id of the game */
export function createWorkspace(id) {
  const stored = computed(() => findGame(id)?.game);
  const copy = shallowRef(openCopy(stored.value));
  /** @type {import('vue').ShallowRef<Question|null>} */
  const question = shallowRef(null);
  /** The last attempt failed, for example because the device is full. */
  const hasFailed = ref(false);
  /** The game that is being stored right now. @type {Game|undefined} */
  let writing;

  watch(
    stored,
    (game) => (copy.value = game && game === writing ? markSaved(copy.value, game) : receiveGame(copy.value, game)),
    { flush: 'sync' },
  );
  const changed = computed(() => isChanged(copy.value));

  /** One after the other, so that a second click finds the first one finished. */
  let last = Promise.resolve();
  /** @param {{ overwrite?: boolean, go?: () => void }} [options] go: called after success */
  function save({ overwrite = false, go = () => {} } = {}) {
    last = last.then(async () => {
      const { game, isOutdated } = copy.value;
      if (!changed.value || !game) return go();
      if (isOutdated && !overwrite) {
        question.value = { kind: 'outdated', go };
        return;
      }
      writing = game;
      const result = await saveGame(id, game, overwrite);
      writing = undefined;
      hasFailed.value = result === 'failed';
      if (result === 'saved') go();
      if (result === 'refused') question.value = { kind: 'outdated', go };
    });
    return last;
  }

  function discard() {
    copy.value = discardChanges(copy.value);
  }

  /** Runs the action, after a question if there are unsaved changes. @param {() => void} go */
  function leave(go) {
    if (changed.value) question.value = { kind: 'leave', go };
    else go();
  }

  /** @param {'stay'|'discard'|'save'|'overwrite'} choice */
  function answer(choice) {
    const go = question.value?.go ?? (() => {});
    question.value = null;
    if (choice === 'save' || choice === 'overwrite') save({ overwrite: choice === 'overwrite', go });
    if (choice === 'discard') {
      discard();
      go();
    }
  }

  setLeaveGuard((hash) => {
    if (!changed.value) return true;
    if (hash !== null) leave(() => (location.hash = hash));
    return false;
  });
  onScopeDispose(() => setLeaveGuard(null));

  return reactive({
    game: computed(() => copy.value.game),
    isChanged: changed,
    /** Deleted in another window. */
    isGone: computed(() => !copy.value.saved),
    question, hasFailed,
    /** World open in the world editor, for the test run. */
    worldId: ref(''),
    /** @param {(game: Game) => Game} edit */
    change: (edit) => (copy.value = editCopy(copy.value, edit)),
    save, discard, leave, answer,
  });
}
