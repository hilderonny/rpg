// Right side in the view of walkability: what the pen does to a cell.
import { PixelIcon } from './icons.js';
import { useWorldEditor } from './world-state.js';

/** [blocks, label, note, icon] */
const BRUSHES = [
  [false, 'Begehbar', 'gilt für jedes neue Feld', 'check'],
  [true, 'Gesperrt', 'Figuren kommen nicht hinein', 'cross'],
];

export const WalkabilitySettings = {
  components: { PixelIcon },
  setup: () => ({ editor: useWorldEditor(), BRUSHES }),
  template: `
    <aside class="panel side">
      <section>
        <h3>Begehbarkeit malen</h3>
        <button v-for="[blocks, label, note, icon] in BRUSHES" :key="label" type="button" class="entry walk-brush"
          :class="{ on: editor.isBlocking === blocks }" :aria-pressed="editor.isBlocking === blocks" @click="editor.isBlocking = blocks">
          <span class="mark" :class="{ blocked: blocks }"><PixelIcon :name="icon"/></span>
          <span>{{ label }}<br><span class="muted">{{ note }}</span></span>
        </button>
      </section>
      <p class="muted">Gemalt wird immer auf der Ebene mit den Fußspuren.</p>
    </aside>`,
};
