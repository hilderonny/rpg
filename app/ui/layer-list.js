// Left side, lower part: the layers of the open world, the uppermost first.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog } from './base.js';
import { PixelIcon } from './icons.js';
import { LayerDialog } from './layer-dialog.js';
import { useSorting } from './sorting.js';
import { useWorldEditor } from './world-state.js';

export const LayerList = {
  components: { LayerDialog, MoreMenu, NameDialog, PixelIcon, RpgButton, RpgDialog },
  setup() {
    const editor = useWorldEditor();
    /** The open dialog: { kind: 'new' | 'edit' | 'delete', layer? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const layers = computed(() => editor.world.layers.toReversed());
    const carries = (layer) => layer.id === editor.world.characterLayerId;

    /** Objects and characters have no layer to choose. */
    const isOn = (layer) => editor.mode !== 'things' && layer.id === editor.layer.id;

    /** Painted layers only after a question. */
    function askDelete(layer) {
      if (layer.cells.some((cell) => cell !== null)) dialog.value = { kind: 'delete', layer };
      else {
        close();
        editor.deleteLayer(layer.id);
      }
    }
    const menuOf = (layer) => [
      ['Bearbeiten', () => (dialog.value = { kind: 'edit', layer })],
      ...(carries(layer) ? [] : [['Löschen', () => askDelete(layer)]]),
    ];
    // Shown from top to bottom, stored from bottom to top
    const sorting = useSorting((id, gap) => editor.moveLayer(id, layers.value.length - gap), 'y');
    return { editor, dialog, close, layers, carries, isOn, askDelete, menuOf, ...sorting };
  },
  template: `
    <h3>Ebenen</h3>
    <div @dragover="drag && $event.preventDefault()" @drop="onDrop">
      <div v-for="(layer, index) in layers" :key="layer.id" class="entry layer" draggable="true"
        :class="{ on: isOn(layer), ...gapAt(index, layers.length) }"
        @dragstart="onStart($event, layer.id)" @dragover="onOver($event, index)" @dragend="drag = null">
        <button type="button" class="eye" :aria-pressed="!editor.isHidden(layer.id)"
          :title="editor.isHidden(layer.id) ? 'Ebene im Editor zeigen' : 'Ebene im Editor ausblenden'"
          :aria-label="layer.name + (editor.isHidden(layer.id) ? ' zeigen' : ' ausblenden')" @click="editor.toggleLayer(layer.id)">
          <PixelIcon :name="editor.isHidden(layer.id) ? 'closed' : 'eye'"/>
        </button>
        <button type="button" class="entry-button" :aria-current="isOn(layer)" :title="layer.name"
          @click="editor.chooseLayer(layer.id)">
          <span class="entry-name">{{ layer.name }}</span>
          <span v-if="layer.opacity < 100" class="muted">{{ layer.opacity }} %</span>
          <span v-if="carries(layer)" title="Auf dieser Ebene bewegen sich die Figuren"><PixelIcon name="walk"/></span>
        </button>
        <MoreMenu v-if="isOn(layer)" dots :entries="menuOf(layer)" :label="'Mehr zu ' + layer.name"/>
      </div>
    </div>
    <RpgButton title="Neue Ebene über der gewählten" @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Ebene</RpgButton>
    <p v-if="editor.mode === 'things'" class="muted layer-note">Objekte und Figuren sind immer auf der Ebene mit den Fußspuren.</p>
    <p v-else class="muted layer-note">Oben in der Liste liegt auch im Spiel oben. Auf der Ebene mit den Fußspuren laufen die Figuren.</p>

    <NameDialog v-if="dialog?.kind === 'new'" title="Neue Ebene" action="Anlegen"
      @close="close" @done="(name) => { editor.newLayer(name); close(); }"/>
    <LayerDialog v-if="dialog?.kind === 'edit'" :layer="dialog.layer" :world="editor.world"
      @close="close" @done="(fields) => { editor.editLayer(dialog.layer.id, fields); close(); }" @delete="askDelete(dialog.layer)"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Ebene löschen?" @close="close">
      <p>„{{ dialog.layer.name }}“ wird mit allem gelöscht, was darauf gemalt ist.</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteLayer(dialog.layer.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};
