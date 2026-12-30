// Chooses a tile as the picture of an object. The same dialog for objects and for blocks; for "Setze" with its animation.
import { computed, ref, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { DEFAULT_DURATION, MAX_COUNT } from '../domain/game.js';
import { showsSameTile } from '../domain/thing.js';
import { RpgButton, RpgDialog, TilePicture, scaleToFit } from './base.js';
import { AnimationSettings } from './cell-settings.js';

/** Emits: close, done(cell or null) */
export const PictureDialog = {
  components: { AnimationSettings, RpgButton, RpgDialog, TilePicture },
  props: { tilesets: { type: Array, required: true }, palette: { type: Array, required: true }, cell: { type: Object, default: null },
    /** Asks for the animation too: a tile is then only marked until "Übernehmen". */
    animated: Boolean,
    /** Picture of the object itself: its tile comes with its animation. */
    own: { type: Object, default: null },
  },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const sets = computed(() => props.tilesets.filter(({ usage }) => usage === 'world'));
    const chosenId = ref(props.cell?.tilesetId ?? lastId);
    const tileset = computed(() => sets.value.find(({ id }) => id === chosenId.value) ?? sets.value[0]);
    const scale = computed(() => scaleToFit(tileset.value.tileWidth, tileset.value.tileHeight, 64, 64));
    /** Shallow, because it goes into the game: a proxy of Vue cannot be stored. */
    const marked = shallowRef(props.cell);
    const isChosen = (tileId) => marked.value?.tileId === tileId && marked.value.tilesetId === tileset.value.id;
    /** The marked picture with what its animation needs. */
    const shown = computed(() => {
      const set = props.animated && marked.value && sets.value.find(({ id }) => id === marked.value.tilesetId);
      const index = set ? set.tiles.findIndex(({ id }) => id === marked.value.tileId) : -1;
      return index < 0 ? null : { set, index, count: Math.min(marked.value.count, set.tiles.length - index, MAX_COUNT) };
    });
    const animate = (fields) => (marked.value = { ...marked.value, count: shown.value.count, ...fields });
    const mark = (cell) => (props.animated ? (marked.value = cell) : emit('done', cell));
    function open(id) {
      chosenId.value = id;
      lastId = id;
    }
    function choose(tileId) {
      lastId = tileset.value.id;
      if (props.animated && isChosen(tileId)) return;
      const cell = { tilesetId: tileset.value.id, tileId, count: 1, duration: DEFAULT_DURATION };
      mark(showsSameTile(cell, props.own) ? props.own : cell);
    }
    return { sets, tileset, scale, isChosen, open, choose, marked, mark, shown, animate };
  },
  template: `
    <RpgDialog title="Bild wählen" wide @close="$emit('close')">
      <template v-if="tileset">
        <div class="row picture-sets"><span>Tileset</span>
          <div class="set-buttons">
            <RpgButton v-for="set in sets" :key="set.id" :gold="set.id === tileset.id" :aria-pressed="set.id === tileset.id" @click="open(set.id)">{{ set.name }}</RpgButton>
          </div>
        </div>
        <div class="tiles picture-tiles">
          <button type="button" class="tile-button nothing" :class="{ chosen: !marked }" @click="mark(null)">Leer</button>
          <button v-for="(tile, at) in tileset.tiles" :key="tile.id" type="button" class="tile-button" :class="{ chosen: isChosen(tile.id) }"
            :aria-label="'Tile ' + (at + 1)" :aria-pressed="isChosen(tile.id)" @click="choose(tile.id)">
            <TilePicture :pixels="tile.pixels" :width="tileset.tileWidth" :height="tileset.tileHeight" :palette="palette" :scale="scale"/>
          </button>
        </div>
        <AnimationSettings v-if="shown" class="picture-animation" :tileset="shown.set" :palette="palette" :index="shown.index" :count="shown.count"
          :duration="marked.duration" @change="animate">
          <template #single><p class="muted">Ab 2 wechselt sich das Tile mit seinen Nachfolgern ab.</p></template>
        </AnimationSettings>
      </template>
      <p v-else>Dafür braucht das Spiel ein Tileset für Welten.</p>
      <template #buttons>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton v-if="animated && tileset" gold @click="$emit('done', marked)">Übernehmen</RpgButton>
      </template>
    </RpgDialog>`,
};
/** Tileset opened last, for the next empty picture. */
let lastId = '';
