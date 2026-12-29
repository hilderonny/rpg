// Right side: what the pen paints, its animation, and the start point.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { MAX_DURATION, MIN_DURATION } from '../domain/game.js';
import { RpgButton, TilePicture } from './base.js';
import { PixelIcon } from './icons.js';
import { useWorldEditor } from './world-state.js';

export const TileSettings = {
  components: { PixelIcon, RpgButton, TilePicture },
  setup() {
    const editor = useWorldEditor();
    const steps = computed(() => editor.tileset.tiles.slice(editor.tileIndex, editor.tileIndex + editor.brush.count));
    const scaleFor = (side) => Math.min(side / editor.tileset.tileWidth, side / editor.tileset.tileHeight);
    /** Takes a typed duration, within the limits. */
    function setDuration(event) {
      const typed = Math.round(Number(event.target.value));
      const duration = typed ? Math.max(MIN_DURATION, Math.min(MAX_DURATION, typed)) : editor.brush.duration;
      event.target.value = String(duration);
      editor.animate({ duration });
    }
    return { editor, steps, scaleFor, setDuration, MIN_DURATION, MAX_DURATION };
  },
  template: `
    <aside class="panel side">
      <section v-if="editor.brush">
        <h3>Tile</h3>
        <div class="row brush">
          <TilePicture :pixels="steps[0].pixels" :width="editor.tileset.tileWidth" :height="editor.tileset.tileHeight"
            :palette="editor.palette" :scale="scaleFor(80)"/>
          <span>{{ editor.tileset.name }}<br><span class="muted">Tile {{ editor.tileIndex + 1 }} von {{ editor.tileset.tiles.length }}</span></span>
        </div>
      </section>
      <section v-if="editor.brush">
        <div class="row">
          <h3>Animation</h3>
          <span class="space"></span>
          <RpgButton aria-label="Ein Tile weniger" :disabled="editor.brush.count <= 1" @click="editor.animate({ count: editor.brush.count - 1 })">−</RpgButton>
          <output class="count">{{ editor.brush.count }}</output>
          <RpgButton aria-label="Ein Tile mehr" :disabled="editor.brush.count >= editor.maxCount" @click="editor.animate({ count: editor.brush.count + 1 })">+</RpgButton>
        </div>
        <div class="steps">
          <TilePicture v-for="tile in steps" :key="tile.id" :pixels="tile.pixels" :width="editor.tileset.tileWidth"
            :height="editor.tileset.tileHeight" :palette="editor.palette" :scale="scaleFor(steps.length > 4 ? 27 : 54)"/>
        </div>
        <label v-if="editor.brush.count > 1" class="row duration">Ein Bild dauert
          <span class="space"></span>
          <input type="number" class="field" :min="MIN_DURATION" :max="MAX_DURATION" :value="editor.brush.duration" @change="setDuration">
          ms
        </label>
        <p v-else class="muted">Ab 2 wechselt sich das Tile mit seinen Nachfolgern ab.</p>
      </section>
      <section v-else-if="editor.tileset">
        <h3>Leer</h3>
        <p class="brush">Der Stift leert Felder auf der gewählten Ebene.</p>
      </section>
      <section>
        <h3>Startpunkt</h3>
        <p class="muted start-note">{{ editor.isPlacing ? 'Klicke auf ein freies Feld. Esc bricht ab.' : 'Hier beginnen Spiel und Testlauf.' }}</p>
        <RpgButton :gold="editor.isPlacing" :aria-pressed="editor.isPlacing" @click="editor.isPlacing = !editor.isPlacing">
          <PixelIcon name="flag"/>Fahne setzen</RpgButton>
      </section>
    </aside>`,
};
