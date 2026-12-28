// Read-only page of a game; the tileset editor (M1b) replaces it.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, TilePicture } from './base.js';
import { exportGame, findGame } from './store.js';
import { countText } from './texts.js';

const USAGE_NAMES = { world: 'Welten', character: 'Figuren' };

export const GamePage = {
  components: { RpgButton, TilePicture },
  props: { id: { type: String, required: true } },
  setup(props) {
    const game = computed(() => findGame(props.id)?.game);
    const groups = computed(() =>
      Object.entries(USAGE_NAMES)
        .map(([usage, name]) => ({ name, tilesets: game.value.tilesets.filter((tileset) => tileset.usage === usage) }))
        .filter((group) => group.tilesets.length),
    );
    return { game, groups, countText, exportGame };
  },
  template: `
    <main class="desk">
      <header class="panel row bar">
        <a class="button" href="#/">‹ Spiele</a>
        <h2>{{ game ? game.name : 'Spiel nicht gefunden' }}</h2>
        <span class="space"></span>
        <RpgButton v-if="game" @click="exportGame(id)">Exportieren</RpgButton>
      </header>
      <template v-if="game">
        <section v-for="group in groups" :key="group.name" class="panel sheet">
          <h2>{{ group.name }}</h2>
          <div v-for="tileset in group.tilesets" :key="tileset.id" class="tileset">
            <h3>{{ tileset.name }}</h3>
            <p class="muted">{{ countText(tileset.tiles.length, 'Tile', 'Tiles') }}, {{ tileset.tileWidth }} × {{ tileset.tileHeight }}</p>
            <div class="tiles">
              <TilePicture v-for="tile in tileset.tiles" :key="tile.id" :pixels="tile.pixels"
                :width="tileset.tileWidth" :height="tileset.tileHeight" :palette="game.palette"/>
            </div>
          </div>
        </section>
        <p class="panel hint">{{ groups.length ? '' : 'Dieses Spiel hat noch keine Tilesets. ' }}Das Malen von Tilesets kommt im nächsten Schritt.</p>
      </template>
      <p v-else class="panel hint">Dieses Spiel liegt nicht auf diesem Gerät.</p>
    </main>`,
};
