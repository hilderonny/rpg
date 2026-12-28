// The tiles to paint a world with.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, TilePicture, scaleToFit } from './base.js';
import { countText } from './texts.js';
import { NOTHING, useWorldEditor } from './world-state.js';

export const TileChoice = {
  components: { RpgButton, TilePicture },
  setup() {
    const editor = useWorldEditor();
    const scale = computed(() => scaleToFit(editor.world.cellWidth, editor.world.cellHeight, 48, 64));
    const emptySize = computed(() => ({
      width: `${editor.world.cellWidth * scale.value}px`,
      height: `${editor.world.cellHeight * scale.value}px`,
    }));
    const isStep = (index) =>
      editor.brush?.count > 1 && index >= editor.tileIndex && index < editor.tileIndex + editor.brush.count;
    return { editor, scale, emptySize, isStep, countText, NOTHING };
  },
  template: `
    <section class="panel strip" aria-label="Tiles">
      <template v-if="editor.tileset">
        <div class="row strip-head choice-head">
          <div class="set-buttons">
            <RpgButton v-for="set in editor.fitting" :key="set.id" :gold="set.id === editor.tileset.id" :aria-pressed="set.id === editor.tileset.id"
              @click="editor.chooseTileset(set.id)">{{ set.name }}</RpgButton>
          </div>
          <span class="space"></span>
          <span class="muted">{{ countText(editor.tileset.tiles.length, 'Tile', 'Tiles') }}, {{ editor.tileset.tileWidth }} × {{ editor.tileset.tileHeight }}</span>
        </div>
        <div class="tiles">
          <button type="button" class="tile-button nothing" :class="{ chosen: editor.tileIndex < 0 }" :style="emptySize"
            title="Der Stift leert Felder" :aria-pressed="editor.tileIndex < 0" @click="editor.chooseTile(NOTHING)">Leer</button>
          <button v-for="(tile, index) in editor.tileset.tiles" :key="tile.id" type="button" class="tile-button"
            :class="{ chosen: index === editor.tileIndex, step: isStep(index) }" :aria-label="'Tile ' + (index + 1)"
            :aria-pressed="index === editor.tileIndex" @click="editor.chooseTile(tile.id)">
            <TilePicture :pixels="tile.pixels" :width="editor.tileset.tileWidth" :height="editor.tileset.tileHeight"
              :palette="editor.palette" :scale="scale"/>
          </button>
        </div>
      </template>
      <div v-else class="no-tiles">
        <h3>Hier fehlt ein passendes Tileset</h3>
        <p>Diese Welt braucht ein Tileset für Welten mit Tiles von {{ editor.world.cellWidth }} × {{ editor.world.cellHeight }} Punkten.</p>
      </div>
    </section>`,
};
