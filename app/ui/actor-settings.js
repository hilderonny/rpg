// Right side: tile and animation of the chosen direction, and who is played.
import { computed } from '../vendor/vue.esm-browser.prod.js';
import { DIRECTION_NAMES, useActorEditor } from './actor-state.js';
import { RpgButton } from './base.js';
import { AnimationSettings, TileFacts } from './cell-settings.js';
import { PixelIcon } from './icons.js';

export const ActorSettings = {
  components: { AnimationSettings, PixelIcon, RpgButton, TileFacts },
  setup() {
    const editor = useActorEditor();
    const hint = computed(() => {
      if (editor.actor.looks.down) {
        return 'Diese Richtung ist leer und sieht aus wie „Nach unten“. Ein Tile unten in der Leiste gibt ihr ein eigenes Bild.';
      }
      return editor.direction === 'down'
        ? 'Wähle unten in der Leiste ein Tile. Für den Anfang reicht dieses eine: Leere Richtungen sehen genauso aus.'
        : 'Diese Richtung ist noch leer. Am besten beginnst du mit „Nach unten“: Leere Richtungen sehen dann genauso aus.';
    });
    return { editor, hint, DIRECTION_NAMES };
  },
  template: `
    <aside class="panel side">
      <section>
        <h3>{{ DIRECTION_NAMES[editor.direction] }}</h3>
        <TileFacts v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"/>
        <p v-else class="muted start-note">{{ hint }}</p>
      </section>
      <AnimationSettings v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"
        :count="editor.shown.count" :duration="editor.shown.look.duration" @change="editor.animate">
        <template #single><p class="muted">Ab 2 wechselt sich das Tile beim Gehen mit seinen Nachfolgern ab.</p></template>
        <template #several><p class="muted">Läuft beim Gehen. Im Stehen ist das erste Tile zu sehen.</p></template>
      </AnimationSettings>
      <section>
        <h3>Spielfigur</h3>
        <p v-if="editor.actor.id === editor.player?.id" class="muted start-note">Diese Figur spielst du selbst.</p>
        <template v-else>
          <p class="muted start-note">Zurzeit spielst du „{{ editor.player?.name }}“.</p>
          <RpgButton @click="editor.setPlayer(editor.actor.id)"><PixelIcon name="star"/>Als Spielfigur</RpgButton>
        </template>
      </section>
    </aside>`,
};
