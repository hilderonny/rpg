// The tileset editor: puts its parts together. State: editor.js
import { computed, provide, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton } from './base.js';
import { ColorPanel } from './color-panel.js';
import { EDITOR, createEditor } from './editor.js';
import { PixelIcon } from './icons.js';
import { PaintArea } from './paint-area.js';
import { TilePreview } from './preview.js';
import { useShortcuts } from './shortcuts.js';
import { TileList } from './tile-list.js';
import { TilesetDialog } from './tileset-dialog.js';
import { TilesetList } from './tileset-list.js';
import { ToolBar } from './tool-bar.js';
import { useWorkspace } from './workspace.js';

export const TilesetEditor = {
  components: {
    ColorPanel, PaintArea, PixelIcon, RpgButton, TileList, TilePreview, TilesetDialog, TilesetList, ToolBar,
  },
  props: { active: Boolean },
  setup(props) {
    const editor = createEditor(useWorkspace());
    provide(EDITOR, editor);
    useShortcuts(editor, () => props.active);
    const creating = shallowRef(false);
    const area = computed(() => (editor.selection ? 'Auswahl' : 'Tile'));
    return { editor, creating, area };
  },
  template: `
    <div v-if="editor.tileset" class="editor">
      <TilesetList/>
      <ToolBar/>
      <section class="bench" aria-label="Malen">
        <div class="row bench-bar">
          <span class="space"></span>
          <RpgButton :title="area + ' spiegeln'" :aria-label="area + ' spiegeln'" @click="editor.mirror"><PixelIcon name="mirror"/></RpgButton>
          <RpgButton :title="editor.canRotate ? area + ' drehen' : 'Drehen geht nur, wenn die Fläche quadratisch ist'" :aria-label="area + ' drehen'"
            :disabled="!editor.canRotate" @click="editor.rotate"><PixelIcon name="rotate"/></RpgButton>
        </div>
        <PaintArea v-if="editor.image"/>
      </section>
      <TileList/>
      <aside class="panel side">
        <ColorPanel/>
        <TilePreview v-if="editor.tile"/>
      </aside>
    </div>
    <div v-else class="panel first">
      <h2>Womit fängt deine Welt an?</h2>
      <p>Ein Tileset ist dein Malkasten: Gras, Wege, Häuser oder die Figuren deiner Geschichte.</p>
      <RpgButton gold @click="creating = true">Neues Tileset</RpgButton>
    </div>
    <TilesetDialog v-if="creating" @close="creating = false" @done="(fields) => { creating = false; editor.newTileset(fields); }"/>`,
};
