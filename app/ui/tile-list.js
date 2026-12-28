// The tiles of the open tileset. Dragging changes their order.
import { computed, nextTick, ref, watch } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, RpgDialog, TilePicture, scaleToFit } from './base.js';
import { useEditor } from './editor.js';
import { PixelIcon } from './icons.js';
import { useSorting } from './sorting.js';
import { countText } from './texts.js';

export const TileList = {
  components: { PixelIcon, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useEditor();
    const list = ref(null);
    const scale = computed(() => scaleToFit(editor.tileset.tileWidth, editor.tileset.tileHeight, 48, 64));
    const isStep = (index) => {
      const { start, count } = editor.animated;
      return count > 1 && index >= start && index < start + count;
    };
    watch(
      () => editor.tile?.id,
      () => nextTick(() => list.value?.querySelector('.chosen')?.scrollIntoView({ block: 'nearest' })),
    );
    return { editor, list, scale, isStep, countText, ...useSorting(editor.sortTile, 'x') };
  },
  template: `
    <section class="panel strip" aria-label="Tiles">
      <div class="row strip-head">
        <h3>{{ editor.tileset.name }}</h3>
        <span class="muted">{{ countText(editor.tileset.tiles.length, 'Tile', 'Tiles') }}, {{ editor.tileset.tileWidth }} × {{ editor.tileset.tileHeight }}</span>
        <span class="space"></span>
        <RpgButton @click="editor.appendTile" title="Leeres Tile anhängen"><PixelIcon name="plus"/>Tile</RpgButton>
        <RpgButton title="Kopie direkt dahinter einfügen" @click="editor.copyTile">Duplizieren</RpgButton>
        <RpgButton :disabled="editor.tileset.tiles.length < 2" @click="editor.deleteTile">Löschen</RpgButton>
      </div>
      <div ref="list" class="tiles" @dragover="drag && $event.preventDefault()" @drop="onDrop">
        <button v-for="(tile, index) in editor.tileset.tiles" :key="tile.id" type="button" class="tile-button" draggable="true"
          :class="{ chosen: index === editor.tileIndex, step: isStep(index), ...gapAt(index, editor.tileset.tiles.length) }"
          :aria-label="'Tile ' + (index + 1)" :aria-pressed="index === editor.tileIndex" @click="editor.chooseTile(tile.id)"
          @dragstart="onStart($event, tile.id)" @dragover="onOver($event, index)" @dragend="drag = null">
          <TilePicture :pixels="tile.pixels" :width="editor.tileset.tileWidth" :height="editor.tileset.tileHeight"
            :palette="editor.palette" :scale="scale"/>
        </button>
      </div>
    </section>
    <RpgDialog v-if="editor.question" :title="editor.question.title" @close="editor.question = null">
      <p v-for="line in editor.question.lines" :key="line">{{ line }}</p>
      <template #buttons>
        <RpgButton @click="editor.question = null">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.question.go">{{ editor.question.action }}</RpgButton>
      </template>
    </RpgDialog>`,
};
