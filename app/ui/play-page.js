// Page for playing a stored game. It stores the progress by itself (decision 0059).
import { onBeforeUnmount, onMounted } from '../vendor/vue.esm-browser.prod.js';
import { beginPlay } from '../domain/play.js';
import { isSameProgress, resumePlay, toSave } from '../domain/save.js';
import { startOf } from '../domain/start.js';
import { GameView } from './game-view.js';
import { findGame, findSave, newId, newSeed, storeSave } from './store.js';

/** Milliseconds between two saves. */
const PAUSE = 1000;

export const PlayPage = {
  components: { GameView },
  props: { id: { type: String, required: true } },
  setup(props) {
    // As stored when playing begins: a change in another window does not disturb the running game
    const game = findGame(props.id)?.game;
    const start = game ? startOf(game) : null;
    const leave = () => (location.hash = '#/');
    if (!game || !start) return { game, start, leave };

    const old = findSave(props.id);
    const saveId = old?.id ?? newId();
    const play = (old && resumePlay(game, old, newSeed())) ?? beginPlay(game, start, newSeed());
    let latest = play;
    const currentSave = () => toSave(game, latest, { id: saveId, savedAt: Date.now() });
    let stored = currentSave();
    let checkedAt = performance.now();
    /** One message is enough; the game goes on. */
    let hasFailed = false;
    /** When the save was stored that this window knows; another one means that somebody plays in another window. */
    let known = old?.savedAt;

    async function store() {
      checkedAt = performance.now();
      const save = currentSave();
      if (isSameProgress(save, stored)) return;
      // Characters move by themselves: an idle window must not overwrite what is being played elsewhere
      const isIdle = ['worldId', 'x', 'y', 'facing'].every((key) => save[key] === stored[key]);
      if (isIdle && findSave(props.id)?.savedAt !== known) return;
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
    onMounted(() => {
      document.addEventListener('visibilitychange', onVisibility);
      addEventListener('pagehide', store);
    });
    onBeforeUnmount(() => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pagehide', store);
      store();
    });
    return { game, start, play, leave, onProgress };
  },
  template: `
    <GameView v-if="start" :game="game" :start="start" :resumed="play" @leave="leave" @progress="onProgress"/>
    <main v-else class="desk">
      <header class="panel row bar"><a class="button" href="#/">‹ Spiele</a><h2>{{ game ? game.name : 'Spiel nicht gefunden' }}</h2></header>
      <p class="panel hint">{{ game ? 'Zum Spielen braucht es eine Welt.' : 'Dieses Spiel liegt nicht auf diesem Gerät.' }}</p>
    </main>`,
};
