// A running game with its save: playing and test run go on with the same progress and store it by themselves (decision 0101).
import { computed, onBeforeUnmount, onMounted, ref } from '../vendor/vue.esm-browser.prod.js';
import { beginPlay } from '../domain/play.js';
import { hasPlayed, isSameProgress, resumePlay, toSave } from '../domain/save.js';
import { startOf } from '../domain/start.js';
import { GameView } from './game-view.js';
import { MarksDialog } from './marks-dialog.js';
import { addMark, findMarks, findSave, newId, newSeed, removeMark, storeSave } from './store.js';

/** Milliseconds between two saves. */
const PAUSE = 1000;

/** Emits: leave. It keeps the game it began with, which needs a world. */
export const SavedPlay = {
  components: { GameView, MarksDialog },
  props: {
    game: { type: Object, required: true },
    /** Where a game without a flag begins. */
    worldId: { type: String, default: undefined },
    isTest: Boolean,
  },
  emits: ['leave'],
  setup(props) {
    const { game } = props;
    const begin = () => beginPlay(game, startOf(game, props.worldId), newSeed());
    const old = findSave(game.id);
    const saveId = old?.id ?? newId();
    const initial = (old && resumePlay(game, old, newSeed())) ?? begin();
    let latest = initial;
    /** @param {{ id?: string, mark?: 'own'|'auto' }} [fields] */
    const currentSave = (fields) => toSave(game, latest, { id: saveId, savedAt: Date.now(), ...fields });
    let stored = currentSave();
    let checkedAt = performance.now();
    /** One message is enough; the game goes on. */
    let hasFailed = false;
    /** When the save was stored that this window knows; another one means that somebody plays in another window. */
    let known = old?.savedAt;

    /** @param {boolean} [isWanted] the user has just asked for this state */
    async function store(isWanted = false) {
      checkedAt = performance.now();
      const save = currentSave();
      if (isSameProgress(save, stored)) return;
      // Characters move by themselves: an idle window must not overwrite what is being played elsewhere
      const isIdle = !isWanted && ['worldId', 'x', 'y', 'facing'].every((key) => save[key] === stored[key]);
      if (isIdle && findSave(game.id)?.savedAt !== known) return;
      const before = stored;
      const knownBefore = known;
      stored = save;
      known = save.savedAt;
      if (await storeSave(save, hasFailed)) return;
      hasFailed = true;
      if (known === save.savedAt) known = knownBefore;
      if (stored === save) stored = before; // the next attempt
    }
    function onProgress(next) {
      latest = next;
      if (performance.now() - checkedAt >= PAUSE) store();
    }
    const onVisibility = () => document.hidden && store();
    const onHide = () => store();
    onMounted(() => {
      document.addEventListener('visibilitychange', onVisibility);
      addEventListener('pagehide', onHide);
    });
    onBeforeUnmount(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pagehide', onHide);
      store();
    });

    // Bookmarks

    const view = ref(null);
    const isChoosing = ref(false);
    const marks = computed(() => findMarks(game.id));
    /** A state to which the user can return: the beginning or a bookmark. Without playing on from it nothing needs to be kept. @type {import('../domain/game.js').Save|null} */
    let reachable = old ? null : stored;
    async function mark() {
      const save = currentSave({ id: newId(), mark: 'own' });
      if (await addMark(save)) reachable = save;
    }
    /** What is replaced stays as a bookmark. @param {() => import('../domain/play.js').Play} next @param {string} [id] of the bookmark */
    async function goTo(next, id) {
      const save = currentSave({ id: newId(), mark: 'auto' });
      if ((!reachable || hasPlayed(reachable, save)) && !(await addMark(save))) return;
      view.value.replace(next());
      reachable = currentSave({ id });
      store(true);
    }
    function choose(chosen) {
      isChoosing.value = false;
      goTo(() => resumePlay(game, chosen, newSeed()), chosen.id);
    }
    async function forget({ id }) {
      if (!(await removeMark({ gameId: game.id, id }))) return;
      if (reachable?.id === id) reachable = null;
      if (!marks.value.length) isChoosing.value = false;
    }
    return { initial, onProgress, view, isChoosing, marks, mark, restart: () => goTo(begin), choose, forget };
  },
  template: `
    <GameView ref="view" :game="game" :initial="initial" :is-test="isTest" :is-paused="isChoosing" :marks="marks.length"
      @leave="$emit('leave')" @progress="onProgress" @mark="mark" @marks="isChoosing = true" @restart="restart"/>
    <MarksDialog v-if="isChoosing" :game="game" :marks="marks" @close="isChoosing = false" @choose="choose" @remove="forget"/>`,
};
