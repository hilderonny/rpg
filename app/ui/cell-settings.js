// What a cell or a look shows: its tile and its animation. For the editors of worlds and characters.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { MAX_COUNT, MAX_DURATION, MIN_DURATION } from '../domain/game.js';
import { RpgButton, TilePicture } from './base.js';

const PROPS = {
  tileset: { type: Object, required: true },
  palette: { type: Array, required: true },
  /** Of the tile in its tileset. */
  index: { type: Number, required: true },
};

/** Largest scale for a box, also between whole numbers. */
const scaleIn = ({ tileWidth, tileHeight }, width, height) => Math.min(width / tileWidth, height / tileHeight);

/** Picture, tileset and number of a tile. */
export const TileFacts = {
  components: { TilePicture },
  props: PROPS,
  setup: () => ({ scaleIn }),
  template: `
    <div class="row brush">
      <TilePicture :pixels="tileset.tiles[index].pixels" :width="tileset.tileWidth" :height="tileset.tileHeight"
        :palette="palette" :scale="scaleIn(tileset, 80, 80)"/>
      <span>{{ tileset.name }}<br><span class="muted">Tile {{ index + 1 }} von {{ tileset.tiles.length }}</span></span>
    </div>`,
};

/** Emits: change({ count } or { duration }). Slots: single, several (notes for one tile and for more) */
export const AnimationSettings = {
  components: { RpgButton, TilePicture },
  props: { ...PROPS, count: { type: Number, required: true }, duration: { type: Number, required: true } },
  emits: ['change'],
  setup(props, { emit }) {
    const steps = computed(() => props.tileset.tiles.slice(props.index, props.index + props.count));
    const maxCount = computed(() => Math.min(MAX_COUNT, props.tileset.tiles.length - props.index));
    const scale = computed(() => (steps.value.length > 4 ? scaleIn(props.tileset, 27, 54) : scaleIn(props.tileset, 54, 83)));
    /** Takes a typed duration, within the limits. */
    function setDuration(event) {
      const typed = Math.round(Number(event.target.value));
      const duration = typed ? Math.max(MIN_DURATION, Math.min(MAX_DURATION, typed)) : props.duration;
      event.target.value = String(duration);
      emit('change', { duration });
    }
    return { steps, maxCount, scale, setDuration, MIN_DURATION, MAX_DURATION };
  },
  template: `
    <section>
      <div class="row">
        <h3>Animation</h3>
        <span class="space"></span>
        <RpgButton aria-label="Ein Tile weniger" :disabled="count <= 1" @click="$emit('change', { count: count - 1 })">−</RpgButton>
        <output class="count">{{ count }}</output>
        <RpgButton aria-label="Ein Tile mehr" :disabled="count >= maxCount" @click="$emit('change', { count: count + 1 })">+</RpgButton>
      </div>
      <div class="steps">
        <TilePicture v-for="tile in steps" :key="tile.id" :pixels="tile.pixels" :width="tileset.tileWidth"
          :height="tileset.tileHeight" :palette="palette" :scale="scale"/>
      </div>
      <template v-if="count > 1">
        <label class="row duration">Ein Bild dauert
          <span class="space"></span>
          <input type="number" class="field" :min="MIN_DURATION" :max="MAX_DURATION" :value="duration" @change="setDuration">
          ms
        </label>
        <slot name="several"/>
      </template>
      <slot v-else name="single"/>
    </section>`,
};
