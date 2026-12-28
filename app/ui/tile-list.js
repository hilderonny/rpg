// The tiles of the open tileset. Dragging changes their order.
import { computed, nextTick, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { stampsWithTile } from '../domain/tileset.js';
import { RpgButton, RpgDialog, TilePicture, scaleToFit } from './base.js';
import { useEditor } from './editor.js';
import { PixelIcon } from './icons.js';
import { countText, listText } from './texts.js';

export const TileList = {
  components: { PixelIcon, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useEditor();
    const list = ref(null);
    const scale = computed(() => scaleToFit(editor.tileset.tileWidth, editor.tileset.tileHeight, 48, 64));
    /** Id of the dragged tile and the gap it would go to. */
    const drag = shallowRef(null);
    /** Names of the stamps that lose the tile, while the question is open. */
    const question = ref('');

    const chosen = computed(() => (editor.motif ? -1 : editor.tileIndex));
    const isStep = (index) => {
      const { start, count } = editor.animated;
      return !editor.motif && count > 1 && index >= start && index < start + count;
    };

    function onOver(event, index) {
      if (!drag.value) return;
      event.preventDefault();
      const { left, width } = event.currentTarget.getBoundingClientRect();
      drag.value = { ...drag.value, gap: index + (event.clientX > left + width / 2 ? 1 : 0) };
    }
    function onDrop(event) {
      event.preventDefault();
      const { id, gap } = drag.value ?? {};
      drag.value = null;
      if (gap !== undefined) editor.sortTile(id, gap);
    }
    function onStart(event, id) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', ''); // Firefox needs data
      drag.value = { id };
    }

    function askDelete() {
      const names = stampsWithTile(editor.game, editor.tileset.id, editor.tile.id).map((stamp) => stamp.name);
      if (names.length) question.value = listText(names);
      else editor.deleteTile();
    }

    watch(
      () => editor.tile?.id,
      () => nextTick(() => list.value?.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' })),
    );
    return { editor, list, scale, drag, question, chosen, isStep, onOver, onDrop, onStart, askDelete, countText };
  },
  template: `
    <section class="panel strip" aria-label="Tiles">
      <div class="row strip-head">
        <h3>{{ editor.tileset.name }}</h3>
        <span class="muted">{{ countText(editor.tileset.tiles.length, 'Tile', 'Tiles') }}, {{ editor.tileset.tileWidth }} × {{ editor.tileset.tileHeight }}</span>
        <span class="space"></span>
        <RpgButton @click="editor.appendTile" title="Leeres Tile anhängen"><PixelIcon name="plus"/>Tile</RpgButton>
        <RpgButton :disabled="chosen < 0" title="Kopie direkt dahinter einfügen" @click="editor.copyTile">Duplizieren</RpgButton>
        <RpgButton :disabled="chosen < 0 || editor.tileset.tiles.length < 2" @click="askDelete">Löschen</RpgButton>
      </div>
      <div ref="list" class="tiles" @dragover="drag && $event.preventDefault()" @drop="onDrop">
        <button v-for="(tile, index) in editor.tileset.tiles" :key="tile.id" type="button" class="tile-button" draggable="true"
          :class="{ chosen: index === chosen, step: isStep(index), before: drag?.gap === index, behind: drag?.gap === index + 1 && index + 1 === editor.tileset.tiles.length }"
          :aria-label="'Tile ' + (index + 1)" :aria-pressed="index === chosen" @click="editor.chooseTile(tile.id)"
          @dragstart="onStart($event, tile.id)" @dragover="onOver($event, index)" @dragend="drag = null">
          <TilePicture :pixels="tile.pixels" :width="editor.tileset.tileWidth" :height="editor.tileset.tileHeight"
            :palette="editor.palette" :scale="scale"/>
        </button>
      </div>
    </section>
    <RpgDialog v-if="question" title="Tile löschen?" @close="question = ''">
      <p>Das Tile gehört zu {{ question }} und verschwindet auch dort. Ein Stempel ohne Tiles wird mit gelöscht.</p>
      <template #buttons>
        <RpgButton @click="question = ''">Abbrechen</RpgButton>
        <RpgButton gold @click="question = ''; editor.deleteTile()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};
