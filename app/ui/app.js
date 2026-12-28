import { computed, ref } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, RpgDialog } from './base.js';
import { GamePage } from './game-page.js';
import { mayLeave } from './leaving.js';
import { StartScreen } from './start-screen.js';
import { blocked, problem, ready } from './store.js';

/** Addresses: #/ start screen, #/spiel/<id> page of a game */
const hash = ref(location.hash);
addEventListener('hashchange', () => {
  if (location.hash === hash.value) return;
  if (!mayLeave(location.hash)) {
    history.pushState(null, '', hash.value || '#/');
    return;
  }
  hash.value = location.hash;
  scrollTo(0, 0);
});

export const App = {
  components: { GamePage, RpgButton, RpgDialog, StartScreen },
  setup() {
    const gameId = computed(() => {
      const id = hash.value.match(/^#\/spiel\/(.+)$/)?.[1];
      try {
        return id && decodeURIComponent(id);
      } catch {
        return id; // broken address: leads to "not found"
      }
    });
    return { blocked, gameId, problem, ready };
  },
  template: `
    <StartScreen v-if="!gameId"/>
    <GamePage v-else-if="ready" :key="gameId" :id="gameId"/>
    <main v-else-if="blocked" class="desk">
      <header class="panel row bar"><a class="button" href="#/">‹ Spiele</a></header>
      <p class="panel hint">Ohne Speicher lässt sich das Spiel nicht öffnen.</p>
    </main>
    <RpgDialog v-if="problem" title="Das hat nicht geklappt" @close="problem = ''">
      <p>{{ problem }}</p>
      <template #buttons><RpgButton gold @click="problem = ''">Verstanden</RpgButton></template>
    </RpgDialog>`,
};
