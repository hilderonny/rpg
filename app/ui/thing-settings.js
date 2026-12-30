// Right side: picture, animation and properties of an object.
import { ref } from '../vendor/vue.esm-browser.prod.js';
import { showsSameTile } from '../domain/thing.js';
import { RpgButton } from './base.js';
import { AnimationSettings, TileFacts } from './cell-settings.js';
import { PictureDialog } from './picture-dialog.js';
import { PropertyList, PropertyValue } from './property-list.js';
import { useThingEditor } from './thing-state.js';

export const ThingSettings = {
  components: { AnimationSettings, PictureDialog, PropertyList, PropertyValue, RpgButton, TileFacts },
  setup() {
    const editor = useThingEditor();
    const isChoosing = ref(false);
    function choosePicture(picture) {
      isChoosing.value = false;
      if (!showsSameTile(picture, editor.thing.picture)) editor.edit({ picture });
    }
    return { editor, isChoosing, choosePicture };
  },
  template: `
    <aside class="panel side">
      <section>
        <h3>Bild</h3>
        <TileFacts v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"/>
        <p v-else class="muted start-note">Noch ohne Bild. Im Spiel ist das Objekt so nicht zu sehen.</p>
        <RpgButton class="picture-button" @click="isChoosing = true">Bild wählen</RpgButton>
      </section>
      <AnimationSettings v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"
        :count="editor.shown.count" :duration="editor.shown.picture.duration" @change="editor.animate"/>
      <PropertyList :template="editor.thing" :actions="editor.properties">
        <div class="property"><span>begehbar</span>
          <PropertyValue :value="editor.thing.isWalkable" label="begehbar" @choose="(isWalkable) => editor.edit({ isWalkable })"/></div>
      </PropertyList>
    </aside>

    <PictureDialog v-if="isChoosing" :tilesets="editor.tilesets" :palette="editor.palette" :cell="editor.thing.picture"
      @close="isChoosing = false" @done="choosePicture"/>`,
};
