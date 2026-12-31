// The 64 colours of a game as buttons.
import { colorText } from '../domain/palette.js';

/** Emits: choose(slot), open(slot) on a double click */
export const PaletteGrid = {
  props: {
    palette: { type: Array, required: true },
    /** The chosen one, null: none. */
    chosen: { type: Number, default: null },
  },
  emits: ['choose', 'open'],
  setup: () => ({ colorText }),
  template: `
    <div class="palette" role="group" aria-label="Palette">
      <button v-for="(entry, index) in palette" :key="index" type="button" class="checked"
        :class="{ on: index === chosen }" :style="{ '--color': entry }" :title="colorText(entry)"
        :aria-label="'Farbe ' + (index + 1) + ', ' + colorText(entry)" :aria-pressed="index === chosen"
        @click="$emit('choose', index)" @dblclick="$emit('open', index)"></button>
    </div>`,
};
