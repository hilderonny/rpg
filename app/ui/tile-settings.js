// Right side: what the pen paints, its animation, the start point and the music of the world.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { DIRECTION_NAMES } from './actor-state.js';
import { RpgButton } from './base.js';
import { AnimationSettings, TileFacts } from './cell-settings.js';
import { PixelIcon } from './icons.js';
import { SlotMenu } from './logic-slots.js';
import { useWorldEditor } from './world-state.js';

const SIGNS = { up: '↑', left: '←', right: '→', down: '↓' };

export const TileSettings = {
  components: { AnimationSettings, PixelIcon, RpgButton, SlotMenu, TileFacts },
  setup() {
    const editor = useWorldEditor();
    const songs = computed(() => [[null, 'keine'], ...editor.songs.map(({ id, name }) => [id, name])]);
    return { editor, songs, DIRECTION_NAMES, SIGNS };
  },
  template: `
    <aside class="panel side">
      <template v-if="editor.brush">
        <section>
          <h3>Tile</h3>
          <TileFacts :tileset="editor.tileset" :palette="editor.palette" :index="editor.tileIndex"/>
        </section>
        <AnimationSettings :tileset="editor.tileset" :palette="editor.palette" :index="editor.tileIndex" :count="editor.brush.count"
          :duration="editor.brush.duration" @change="editor.animate">
          <template #single><p class="muted">Ab 2 wechselt sich das Tile mit seinen Nachfolgern ab.</p></template>
        </AnimationSettings>
      </template>
      <section v-else-if="editor.tileset">
        <h3>Leer</h3>
        <p class="brush">Der Stift leert Felder auf der gewählten Ebene.</p>
      </section>
      <section>
        <h3>Startpunkt</h3>
        <p class="muted start-note">{{ editor.isPlacing ? 'Klicke auf ein freies Feld. Esc bricht ab.' : 'Hier beginnt das Spiel, auch mit „Von vorn“ im Testlauf.' }}</p>
        <RpgButton :gold="editor.isPlacing" :aria-pressed="editor.isPlacing" @click="editor.isPlacing = !editor.isPlacing">
          <PixelIcon name="flag"/>Fahne setzen</RpgButton>
        <div v-if="editor.game.start" class="row start-facing" role="group" aria-label="Blickrichtung am Startpunkt">
          <span class="muted">Blickrichtung</span>
          <RpgButton v-for="(sign, direction) in SIGNS" :key="direction" :gold="editor.facing === direction"
            :aria-pressed="editor.facing === direction" :title="DIRECTION_NAMES[direction]" :aria-label="DIRECTION_NAMES[direction]"
            @click="editor.turnFlag(direction)">{{ sign }}</RpgButton>
        </div>
      </section>
      <section class="world-song">
        <h3>Musik dieser Welt</h3>
        <SlotMenu label="Musik dieser Welt" icon="music" :options="songs" :value="editor.world.songId" @choose="editor.setSong"/>
        <p class="muted">{{ editor.songs.length ? 'Läuft, solange die Spielfigur hier ist.' : 'Importiere zuerst ein Stück im Bereich „Klänge“.' }}</p>
      </section>
    </aside>`,
};
