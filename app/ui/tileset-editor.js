// The tileset editor: puts its parts together. State: editor.js
import { computed, provide, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton, RpgDialog } from './base.js';
import { ColorPanel } from './color-panel.js';
import { EDITOR, createEditor } from './editor.js';
import { PixelIcon } from './icons.js';
import { MotifPanel } from './motif-panel.js';
import { PaintArea } from './paint-area.js';
import { TilePreview } from './preview.js';
import { useShortcuts } from './shortcuts.js';
import { TileList } from './tile-list.js';
import { TilesetDialog } from './tileset-dialog.js';
import { TilesetList } from './tileset-list.js';
import { ToolBar } from './tool-bar.js';

export const TilesetEditor = {
  components: {
    ColorPanel, MotifPanel, PaintArea, PixelIcon, RpgButton, RpgDialog, TileList, TilePreview, TilesetDialog, TilesetList,
    ToolBar,
  },
  props: { id: { type: String, required: true }, active: Boolean },
  setup(props) {
    const editor = createEditor(props.id);
    provide(EDITOR, editor);
    useShortcuts(editor, () => props.active);
    const creating = shallowRef(false);
    const area = computed(() => (editor.selection ? 'Auswahl' : editor.motif ? 'Motiv' : 'Tile'));
    /** Answers the question about an unsaved motif. */
    function leave(save) {
      const go = editor.pending;
      editor.pending = null;
      if (save) editor.saveMotif();
      go();
    }
    return { editor, creating, area, leave };
  },
  template: `
    <div v-if="editor.tileset" class="editor">
      <TilesetList/>
      <ToolBar/>
      <section class="bench" aria-label="Malen">
        <div class="row bench-bar">
          <RpgButton :gold="!editor.motif" :aria-pressed="!editor.motif" @click="editor.motif && editor.leaveMotif(() => {})">1 Tile</RpgButton>
          <RpgButton :gold="!!editor.motif" :aria-pressed="!!editor.motif" @click="editor.motif || editor.newMotif()">Großes Motiv</RpgButton>
          <span class="space"></span>
          <RpgButton :title="area + ' spiegeln'" :aria-label="area + ' spiegeln'" @click="editor.mirror"><PixelIcon name="mirror"/></RpgButton>
          <RpgButton :title="editor.canRotate ? area + ' drehen' : 'Drehen geht nur, wenn die Fläche quadratisch ist'" :aria-label="area + ' drehen'"
            :disabled="!editor.canRotate" @click="editor.rotate"><PixelIcon name="rotate"/></RpgButton>
          <RpgButton title="Rückgängig (Strg+Z)" aria-label="Rückgängig" :disabled="!editor.canUndo" @click="editor.undo"><PixelIcon name="undo"/></RpgButton>
          <RpgButton title="Wiederholen (Strg+Y)" aria-label="Wiederholen" :disabled="!editor.canRedo" @click="editor.redo"><PixelIcon name="redo"/></RpgButton>
        </div>
        <PaintArea v-if="editor.image"/>
      </section>
      <TileList/>
      <aside class="panel side">
        <ColorPanel/>
        <MotifPanel v-if="editor.motif"/>
        <TilePreview v-else-if="editor.tile"/>
      </aside>
    </div>
    <div v-else class="panel first">
      <h2>Womit fängt deine Welt an?</h2>
      <p>Ein Tileset ist dein Malkasten: Gras, Wege, Häuser oder die Figuren deiner Geschichte.</p>
      <RpgButton gold @click="creating = true">Neues Tileset</RpgButton>
    </div>
    <TilesetDialog v-if="creating" @close="creating = false" @done="(fields) => { creating = false; editor.newTileset(fields); }"/>
    <Teleport to="body"><!-- also visible while a narrow window hides the editor -->
    <RpgDialog v-if="editor.pending" title="Motiv noch nicht gespeichert" @close="editor.pending = null">
      <p>Dein großes Motiv hat Änderungen, die noch in keinem Stempel stecken.</p>
      <template #buttons>
        <RpgButton @click="editor.pending = null">Weiter malen</RpgButton>
        <RpgButton @click="leave(false)">Verwerfen</RpgButton>
        <RpgButton v-if="editor.motifParts" gold @click="leave(true)">Als Stempel speichern</RpgButton>
      </template>
    </RpgDialog>
    </Teleport>`,
};
