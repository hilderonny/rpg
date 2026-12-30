// Chooses a tile as the picture of an object. The same dialog for objects and for blocks.
import { computed, ref } from '../vendor/vue.esm-browser.prod.js';
import { DEFAULT_DURATION } from '../domain/game.js';
import { RpgButton, RpgDialog, TilePicture, scaleToFit } from './base.js';

/** Emits: close, done(cell or null) */
export const PictureDialog = {
  components: { RpgButton, RpgDialog, TilePicture },
  props: { tilesets: { type: Array, required: true }, palette: { type: Array, required: true }, cell: { type: Object, default: null } },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const sets = computed(() => props.tilesets.filter(({ usage }) => usage === 'world'));
    const chosenId = ref(props.cell?.tilesetId ?? lastId);
    const tileset = computed(() => sets.value.find(({ id }) => id === chosenId.value) ?? sets.value[0]);
    const scale = computed(() => scaleToFit(tileset.value.tileWidth, tileset.value.tileHeight, 64, 64));
    const isChosen = (tileId) => props.cell?.tileId === tileId && props.cell.tilesetId === tileset.value.id;
    function open(id) {
      chosenId.value = id;
      lastId = id;
    }
    function choose(tileId) {
      lastId = tileset.value.id;
      emit('done', { tilesetId: tileset.value.id, tileId, count: 1, duration: DEFAULT_DURATION });
    }
    return { sets, tileset, scale, isChosen, open, choose };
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
          <button type="button" class="tile-button nothing" :class="{ chosen: !cell }" @click="$emit('done', null)">Leer</button>
          <button v-for="(tile, at) in tileset.tiles" :key="tile.id" type="button" class="tile-button" :class="{ chosen: isChosen(tile.id) }"
            :aria-label="'Tile ' + (at + 1)" :aria-pressed="isChosen(tile.id)" @click="choose(tile.id)">
            <TilePicture :pixels="tile.pixels" :width="tileset.tileWidth" :height="tileset.tileHeight" :palette="palette" :scale="scale"/>
          </button>
        </div>
      </template>
      <p v-else>Dafür braucht das Spiel ein Tileset für Welten.</p>
      <template #buttons><RpgButton @click="$emit('close')">Abbrechen</RpgButton></template>
    </RpgDialog>`,
};
/** Tileset opened last, for the next empty picture. */
let lastId = '';
