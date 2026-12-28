// The 64 colours of the game and the dialog that changes one.
import { computed, onBeforeUnmount, ref } from '../vendor/vue.esm-browser.prod.js';
import { colorText, fromRgba, parseColor, toRgba } from '../domain/palette.js';
import { countTilesWithSlot } from '../domain/tileset.js';
import { RpgButton, RpgDialog } from './base.js';
import { useEditor } from './editor.js';
import { colorUseText } from './texts.js';

const PARTS = ['Rot', 'Grün', 'Blau', 'Deckkraft'];

export const ColorPanel = {
  components: { RpgButton, ColorDialog: createColorDialog() },
  setup() {
    const editor = useEditor();
    const open = ref(false);
    const color = computed(() => editor.palette[editor.slot]);
    return { editor, open, color, colorText };
  },
  template: `
    <section>
      <h3>Farbe</h3>
      <div class="row color-row">
        <span class="swatch checked" :style="{ '--color': color }"></span>
        <output class="field color-code">{{ colorText(color) }}</output>
        <RpgButton @click="open = true">Ändern</RpgButton>
      </div>
      <div class="palette" role="group" aria-label="Palette">
        <button v-for="(entry, index) in editor.palette" :key="index" type="button" class="checked"
          :class="{ on: index === editor.slot }" :style="{ '--color': entry }" :title="colorText(entry)"
          :aria-label="'Farbe ' + (index + 1) + ', ' + colorText(entry)" :aria-pressed="index === editor.slot"
          @click="editor.slot = index" @dblclick="open = true"></button>
      </div>
      <ColorDialog v-if="open" @close="open = false"/>
    </section>`,
};

/** Changes the chosen colour; all tiles show it at once. Emits: close */
function createColorDialog() {
  return {
    components: { RpgButton, RpgDialog },
    emits: ['close'],
    setup(props, { emit }) {
      const editor = useEditor();
      const slot = editor.slot;
      const before = editor.game.palette[slot];
      const color = ref(before);
      const code = ref(colorText(before));
      const rgba = computed(() => toRgba(color.value));

      function choose(next) {
        color.value = next;
        editor.trialPalette = editor.game.palette.with(slot, next);
      }
      function setPart(index, event) {
        const value = Math.round(Number(event.target.value));
        if (event.target.value === '' || !Number.isFinite(value)) return;
        choose(fromRgba(rgba.value.with(index, Math.max(0, Math.min(255, value)))));
        code.value = colorText(color.value);
      }
      /** Shows the value in use again, for example 255 after typing 300. */
      const tidyPart = (index, event) => (event.target.value = String(rgba.value[index]));
      function setCode() {
        const next = parseColor(code.value);
        if (next) choose(next);
      }
      function close() {
        editor.trialPalette = null;
        emit('close');
      }
      function submit() {
        if (color.value !== before) editor.changeColor(color.value);
        close();
      }
      onBeforeUnmount(() => (editor.trialPalette = null));

      /** Slider ground: the colours it leads to. */
      const range = (index) => {
        const solid = index === 3 ? rgba.value : rgba.value.with(3, 255);
        return { '--from': fromRgba(solid.with(index, 0)), '--to': fromRgba(solid.with(index, 255)) };
      };
      return {
        before, color, code, rgba, PARTS, range, setPart, tidyPart, setCode, close, submit,
        isValid: computed(() => parseColor(code.value) !== null),
        tidyCode: () => (code.value = colorText(color.value)),
        use: computed(() => colorUseText(countTilesWithSlot(editor.game, slot))),
      };
    },
    template: `
      <RpgDialog title="Farbe ändern" wide @close="close">
        <form id="color-form" @submit.prevent="submit">
          <div class="compare">
            <div><span class="checked" :style="{ '--color': before }"></span><p class="muted">Vorher</p></div>
            <div><span class="checked" :style="{ '--color': color }"></span><p class="muted">Nachher</p></div>
          </div>
          <div v-for="(name, index) in PARTS" :key="name" class="part">
            <label :for="'part-' + index"><h3>{{ name }}</h3></label>
            <input :id="'part-' + index" type="range" class="slider" min="0" max="255" :value="rgba[index]" :style="range(index)"
              @input="setPart(index, $event)">
            <input type="number" class="field" min="0" max="255" :value="rgba[index]" :aria-label="name + ' als Zahl'"
              @input="setPart(index, $event)" @change="tidyPart(index, $event)">
          </div>
          <div class="part">
            <label for="color-code"><h3>Farbcode</h3></label>
            <input id="color-code" v-model="code" class="field code" maxlength="9" autocomplete="off" spellcheck="false"
              :aria-invalid="!isValid" @input="setCode" @change="tidyCode">
          </div>
          <p class="muted">{{ use }}</p>
        </form>
        <template #buttons>
          <RpgButton @click="close">Abbrechen</RpgButton>
          <RpgButton gold type="submit" form="color-form">Übernehmen</RpgButton>
        </template>
      </RpgDialog>`,
  };
}
