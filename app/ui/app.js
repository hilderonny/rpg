import { computed, ref } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, RpgDialog } from './base.js';
import { GamePage } from './game-page.js';
import { mayLeave } from './leaving.js';
import { PlayPage } from './play-page.js';
import { StartScreen } from './start-screen.js';
import { blocked, problem, ready } from './store.js';

/** Addresses: #/ start screen, #/spiel/<id> editors of a game, #/spielen/<id> playing it */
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
  components: { GamePage, PlayPage, RpgButton, RpgDialog, StartScreen },
  setup() {
    const route = computed(() => {
      const [, page, id] = hash.value.match(/^#\/(spiel|spielen)\/(.+)$/) ?? [];
      try {
        return { page, id: id && decodeURIComponent(id) };
      } catch {
        return { page, id }; // broken address: leads to "not found"
      }
    });
    return { blocked, route, problem, ready };
  },
  template: `
    <StartScreen v-if="!route.id"/>
    <PlayPage v-else-if="ready && route.page === 'spielen'" :key="'play ' + route.id" :id="route.id"/>
    <GamePage v-else-if="ready" :key="route.id" :id="route.id"/>
    <main v-else-if="blocked" class="desk">
      <header class="panel row bar"><a class="button" href="#/">‹ Spiele</a></header>
      <p class="panel hint">Ohne Speicher lässt sich das Spiel nicht öffnen.</p>
    </main>
    <RpgDialog v-if="problem" title="Das hat nicht geklappt" @close="problem = ''">
      <p>{{ problem }}</p>
      <template #buttons><RpgButton gold @click="problem = ''">Verstanden</RpgButton></template>
    </RpgDialog>`,
};
