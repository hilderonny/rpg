// Tilesets and their tiles to choose from, for the editors of worlds and characters.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, TilePicture, scaleToFit } from './base.js';
import { countText } from './texts.js';

/** Emits: tileset(id), tile(id), empty. The slot is shown without a tileset. */
export const TileStrip = {
  components: { RpgButton, TilePicture },
  props: {
    tilesets: { type: Array, required: true },
    /** The open one. */
    tileset: { type: Object, default: undefined },
    palette: { type: Array, required: true },
    /** Index of the chosen tile, -1 if it is not in this tileset. */
    index: { type: Number, required: true },
    /** Tiles of its animation. */
    count: { type: Number, required: true },
    isEmpty: Boolean,
    /** Instead of the size of the tileset. */
    hint: { type: String, default: '' },
    emptyTitle: { type: String, required: true },
  },
  emits: ['tileset', 'tile', 'empty'],
  setup(props) {
    const scale = computed(() => scaleToFit(props.tileset.tileWidth, props.tileset.tileHeight, 48, 64));
    const emptySize = computed(() => ({
      width: `${props.tileset.tileWidth * scale.value}px`,
      height: `${props.tileset.tileHeight * scale.value}px`,
      fontSize: props.tileset.tileWidth * scale.value < 40 ? '11px' : undefined,
    }));
    const isStep = (index) => props.index >= 0 && props.count > 1 && index >= props.index && index < props.index + props.count;
    return { scale, emptySize, isStep, countText };
  },
  template: `
    <section class="panel strip" aria-label="Tiles">
      <template v-if="tileset">
        <div class="row strip-head choice-head">
          <div class="set-buttons">
            <RpgButton v-for="set in tilesets" :key="set.id" :gold="set.id === tileset.id" :aria-pressed="set.id === tileset.id"
              @click="$emit('tileset', set.id)">{{ set.name }}</RpgButton>
          </div>
          <span class="space"></span>
          <span class="muted">{{ hint || countText(tileset.tiles.length, 'Tile', 'Tiles') + ', ' + tileset.tileWidth + ' × ' + tileset.tileHeight }}</span>
        </div>
        <div class="tiles">
          <button type="button" class="tile-button nothing" :class="{ chosen: isEmpty }" :style="emptySize"
            :title="emptyTitle" :aria-pressed="isEmpty" @click="$emit('empty')">Leer</button>
          <button v-for="(tile, at) in tileset.tiles" :key="tile.id" type="button" class="tile-button"
            :class="{ chosen: at === index, step: isStep(at) }" :aria-label="'Tile ' + (at + 1)"
            :aria-pressed="at === index" @click="$emit('tile', tile.id)">
            <TilePicture :pixels="tile.pixels" :width="tileset.tileWidth" :height="tileset.tileHeight" :palette="palette" :scale="scale"/>
          </button>
        </div>
      </template>
      <div v-else class="no-tiles"><slot/></div>
    </section>`,
};
