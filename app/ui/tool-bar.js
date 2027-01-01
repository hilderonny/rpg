import { useEditor } from './editor.js';
import { PixelIcon } from './icons.js';

/** @type {[import('./editor.js').Tool, string, string, string][]} tool, name, key, hint */
export const TOOLS = [
  ['pen', 'Stift', 'B', ''],
  ['fill', 'Füllen', 'F', ''],
  ['line', 'Linie', 'L', ''],
  ['rectangle', 'Rechteck', 'R', ', mit Umschalt nur der Rand'],
  ['picker', 'Pipette', 'I', ', mit Alt in jedem Werkzeug'],
  ['select', 'Auswahl', 'M', ': verschieben, Entf, Strg+C, Strg+X, Strg+V (auch als Bild, für andere Fenster)'],
];

export const ToolBar = {
  components: { PixelIcon },
  setup: () => ({ editor: useEditor(), TOOLS }),
  template: `
    <div class="panel tools" role="toolbar" aria-label="Werkzeuge" aria-orientation="vertical">
      <button v-for="[tool, name, key, hint] in TOOLS" :key="tool" type="button" class="tool"
        :class="{ on: editor.tool === tool }" :aria-pressed="editor.tool === tool" :title="name + ' (' + key + ')' + hint"
        @click="editor.chooseTool(tool)">
        <PixelIcon :name="tool" :active="editor.tool === tool"/><span>{{ name }}</span>
      </button>
    </div>`,
};
