// The world editor: puts its parts together. State: world-state.js
import { computed, provide, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { RpgButton } from './base.js';
import { PixelIcon } from './icons.js';
import { LOGIC } from './logic-state.js';
import { ZOOMS } from './map-tools.js';
import { LayerList } from './layer-list.js';
import { PlacedSettings } from './placed-settings.js';
import { ThingStrip } from './thing-strip.js';
import { TileChoice } from './tile-choice.js';
import { TileSettings } from './tile-settings.js';
import { useWorkspace } from './workspace.js';
import { WalkabilitySettings } from './walkability-settings.js';
import { WorldDialog } from './world-dialogs.js';
import { WorldList } from './world-list.js';
import { WorldMap } from './world-map.js';
import { WORLD_EDITOR, createWorldEditor } from './world-state.js';

/** Emits: tilesets, things, actors (the user wants to go to that editor) */
export const WorldEditor = {
  components: { LayerList, PixelIcon, PlacedSettings, RpgButton, ThingStrip, TileChoice, TileSettings, WalkabilitySettings, WorldDialog, WorldList, WorldMap },
  props: { active: Boolean },
  emits: ['tilesets', 'things', 'actors'],
  setup() {
    const editor = createWorldEditor(useWorkspace());
    provide(WORLD_EDITOR, editor);
    provide(LOGIC, editor.logic);
    const creating = shallowRef(false);
    const hasTiles = computed(() => editor.tilesets.some((tileset) => tileset.usage === 'world'));
    return { editor, creating, hasTiles, ZOOMS };
  },
  template: `
    <div v-if="editor.world" class="editor world-editor" :class="{ tall: editor.isWalkability, 'with-logic': editor.mode === 'things' }">
      <nav class="panel tilesets" aria-label="Welten und Ebenen">
        <WorldList/>
        <LayerList/>
      </nav>
      <section class="bench" aria-label="Welt malen">
        <div class="row bench-bar">
          <RpgButton :gold="editor.mode === 'tiles'" :aria-pressed="editor.mode === 'tiles'" @click="editor.showMode('tiles')">Tiles</RpgButton>
          <RpgButton :gold="editor.isWalkability" :aria-pressed="editor.isWalkability" title="Festlegen, wo Figuren laufen können"
            @click="editor.showMode('walkability')">Begehbarkeit</RpgButton>
          <RpgButton :gold="editor.mode === 'things'" :aria-pressed="editor.mode === 'things'" title="Türen, Knöpfe und Figuren setzen"
            @click="editor.showMode('things')">Objekte</RpgButton>
          <span class="space"></span>
          <RpgButton title="Verkleinern (Strg und Mausrad)" aria-label="Verkleinern" :disabled="editor.view.zoom === ZOOMS[0]" @click="editor.zoom(-1)">−</RpgButton>
          <output class="count zoom">{{ editor.view.zoom * 100 }} %</output>
          <RpgButton title="Vergrößern (Strg und Mausrad)" aria-label="Vergrößern" :disabled="editor.view.zoom === ZOOMS.at(-1)" @click="editor.zoom(1)">+</RpgButton>
          <RpgButton :gold="editor.grid" :aria-pressed="editor.grid" :title="editor.grid ? 'Raster ausblenden' : 'Raster zeigen'"
            aria-label="Raster" @click="editor.grid = !editor.grid"><PixelIcon name="grid"/></RpgButton>
          <RpgButton :gold="editor.fade" :aria-pressed="editor.fade" :title="editor.fade ? 'Andere Ebenen wieder voll zeigen' : 'Andere Ebenen abblenden'"
            aria-label="Andere Ebenen abblenden" @click="editor.fade = !editor.fade"><PixelIcon name="layers"/></RpgButton>
        </div>
        <WorldMap :active="active"/>
      </section>
      <TileChoice v-show="editor.mode === 'tiles'"/>
      <ThingStrip v-if="editor.mode === 'things'" @things="$emit('things')" @actors="$emit('actors')"/>
      <PlacedSettings v-if="editor.mode === 'things'"/>
      <WalkabilitySettings v-else-if="editor.isWalkability"/>
      <TileSettings v-else/>
    </div>
    <div v-else-if="hasTiles" class="panel first">
      <h2>Wo spielt deine Geschichte?</h2>
      <p>Eine Welt ist eine Karte aus Feldern: ein Tal, ein Dorf, eine Höhle oder ein einzelnes Zimmer.</p>
      <RpgButton gold @click="creating = true">Neue Welt</RpgButton>
    </div>
    <div v-else class="panel first">
      <h2>Zuerst brauchst du Farbe und Tiles</h2>
      <p>Welten entstehen aus Tiles. Male in einem Tileset für Welten zum Beispiel Gras und Wege, dann geht es hier weiter.</p>
      <RpgButton gold @click="$emit('tilesets')">Zu den Tilesets</RpgButton>
    </div>
    <WorldDialog v-if="creating" @close="creating = false" @done="(fields) => { creating = false; editor.newWorld(fields); }"/>`,
};
