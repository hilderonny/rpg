// Right side while a large motif is open: its size, saving it as a stamp, all stamps of the tileset.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MAX_MOTIF_SIZE } from '../domain/game.js';
import { joinStamp } from '../domain/tileset.js';
import { MoreMenu, NameDialog, RpgButton, TilePicture } from './base.js';
import { useEditor } from './editor.js';
import { countText } from './texts.js';

export const MotifPanel = {
  components: { MoreMenu, NameDialog, RpgButton, TilePicture },
  setup() {
    const editor = useEditor();
    const renaming = shallowRef(null);
    const pictures = computed(() =>
      editor.stamps.map((stamp) => {
        const picture = joinStamp(stamp, editor.tileset);
        return { stamp, picture: { ...picture, scale: Math.min(80 / picture.width, 60 / picture.height) } };
      }),
    );
    /** Takes a typed size, within the limits. */
    function resize(side, event) {
      const typed = Math.round(Number(event.target.value));
      const value = typed ? Math.max(1, Math.min(MAX_MOTIF_SIZE, typed)) : editor.motif[side];
      event.target.value = String(value);
      const { width, height } = { ...editor.motif, [side]: value };
      editor.resizeMotif(width, height);
    }
    const menuOf = (stamp) => [
      ['Umbenennen', () => (renaming.value = stamp)],
      ['Löschen', () => editor.deleteStamp(stamp.id)],
    ];
    const note = computed(() => {
      if (editor.motifParts === 0) return 'Male zuerst etwas. Leere Teile ergeben kein Tile.';
      if (editor.openStampEntry) return 'Speichern ändert die Tiles dieses Stempels.';
      return `Wird in ${countText(editor.motifParts, 'Tile', 'Tiles')} zerlegt und später in einem Klick in die Welt gesetzt.`;
    });
    return { editor, renaming, pictures, resize, menuOf, note, MAX_MOTIF_SIZE };
  },
  template: `
    <section>
      <div class="row">
        <h3>Großes Motiv</h3>
        <span class="space"></span>
        <RpgButton v-if="editor.openStampEntry" class="small" title="Ein neues Motiv beginnen" @click="editor.newMotif">Neu</RpgButton>
      </div>
      <div class="row motif-size">
        <input type="number" class="field" min="1" :max="MAX_MOTIF_SIZE" :value="editor.motif.width" aria-label="Breite in Tiles" @change="resize('width', $event)">
        ×
        <input type="number" class="field" min="1" :max="MAX_MOTIF_SIZE" :value="editor.motif.height" aria-label="Höhe in Tiles" @change="resize('height', $event)">
        Tiles
      </div>
      <label for="motif-name"><h3>Stempel</h3></label>
      <input id="motif-name" v-model="editor.motifName" class="field" maxlength="60" autocomplete="off" placeholder="Neuer Stempel">
      <p class="muted motif-note">{{ note }}</p>
      <RpgButton gold :disabled="!editor.motifParts || !editor.unsavedMotif" @click="editor.saveMotif">{{ editor.openStampEntry ? 'Stempel speichern' : 'Als Stempel übernehmen' }}</RpgButton>
      <template v-if="pictures.length">
        <h3 class="stamps-head">Gespeicherte Stempel</h3>
        <div class="stamps">
          <div v-for="{ stamp, picture } in pictures" :key="stamp.id" class="stamp" :class="{ on: stamp.id === editor.motif.stampId }">
            <button type="button" class="stamp-button" :title="stamp.name" :aria-label="stamp.name + ' öffnen'" @click="editor.openStamp(stamp.id)">
              <TilePicture v-bind="picture" :palette="editor.palette"/>
            </button>
            <MoreMenu dots :entries="menuOf(stamp)" :label="'Mehr zu ' + stamp.name"/>
          </div>
        </div>
      </template>
      <NameDialog v-if="renaming" title="Stempel umbenennen" action="Übernehmen" :start="renaming.name"
        @close="renaming = null" @done="(name) => { editor.renameStamp(renaming.id, name); renaming = null; }"/>
    </section>`,
};
