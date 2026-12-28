// Page of a game: head line and tileset editor. The editor needs the width of a PC.
import { computed, onBeforeUnmount, ref } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton } from './base.js';
import { exportGame, findGame, saved } from './store.js';
import { TilesetEditor } from './tileset-editor.js';

const WIDE = matchMedia('(min-width: 1100px)');

export const GamePage = {
  components: { RpgButton, TilesetEditor },
  props: { id: { type: String, required: true } },
  setup(props) {
    const game = computed(() => findGame(props.id)?.game);
    const isWide = ref(WIDE.matches);
    /** Stays open in a narrow window, so that nothing is lost. */
    const opened = ref(WIDE.matches);
    const onChange = () => {
      isWide.value = WIDE.matches;
      opened.value ||= WIDE.matches;
    };
    WIDE.addEventListener('change', onChange);
    onBeforeUnmount(() => WIDE.removeEventListener('change', onChange));
    return { game, isWide, opened, exportGame, saved };
  },
  template: `
    <main class="desk" :class="{ fixed: game && isWide }">
      <header class="panel row bar">
        <a class="button" href="#/">‹ Spiele</a>
        <h2>{{ game ? game.name : 'Spiel nicht gefunden' }}</h2>
        <span class="space"></span>
        <span v-if="game && isWide" class="muted" role="status">{{ saved ? 'Gespeichert' : 'Speichert …' }}</span>
        <RpgButton v-if="game" @click="exportGame(id)">Exportieren</RpgButton>
      </header>
      <template v-if="game">
        <div v-if="opened" v-show="isWide" class="editor-room"><TilesetEditor :id="id" :active="isWide"/></div>
        <section v-if="!isWide" class="panel first">
          <h2>Zum Malen braucht es mehr Platz</h2>
          <p>Der Editor ist für den PC gemacht, mit Maus und Tastatur. Exportiere das Spiel und importiere die Datei dort, dann geht es weiter.</p>
          <div class="row">
            <a class="button" href="#/">‹ Spiele</a>
            <RpgButton gold @click="exportGame(id)">Exportieren</RpgButton>
          </div>
        </section>
      </template>
      <p v-else class="panel hint">Dieses Spiel liegt nicht auf diesem Gerät.</p>
    </main>`,
};
