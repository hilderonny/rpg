// The bookmarks of a game, to return to one of them (decision 0101).
import { onMounted, ref } from '../vendor/vue.esm-browser.prod.js';
import { resumePlay } from '../domain/save.js';
import { RpgButton, RpgDialog } from './base.js';
import { drawCover } from './game-scene.js';
import { now } from './store.js';
import { changeText } from './texts.js';

/** The surroundings of the player. */
const MarkPicture = {
  props: { game: { type: Object, required: true }, mark: { type: Object, required: true } },
  setup(props) {
    const canvas = ref(null);
    onMounted(() => drawCover(canvas.value, props.game, resumePlay(props.game, props.mark)));
    return { canvas };
  },
  template: '<canvas ref="canvas" class="mark-picture" width="88" height="48" aria-hidden="true"></canvas>',
};

/** Emits: close, choose(mark), remove(mark) */
export const MarksDialog = {
  components: { MarkPicture, RpgButton, RpgDialog },
  props: { game: { type: Object, required: true }, marks: { type: Array, required: true } },
  emits: ['close', 'choose', 'remove'],
  setup(props) {
    /** Id of the bookmark whose deletion waits for a second click. */
    const doomed = ref('');
    return {
      doomed,
      nameOf: ({ worldId }) => props.game.worlds.find(({ id }) => id === worldId)?.name ?? 'Gelöschte Welt',
      timeOf: ({ savedAt, mark }) => changeText(savedAt, now.value) + (mark === 'auto' ? ' · automatisch' : ''),
    };
  },
  template: `
    <RpgDialog title="Merkpunkte" broad @close="$emit('close')">
      <p>Hol einen Stand zurück und spiele dort weiter. Dein jetziger bleibt als automatischer Merkpunkt erhalten.</p>
      <ul class="marks">
        <li v-for="mark in marks" :key="mark.id">
          <MarkPicture :game="game" :mark="mark"/>
          <div><b>{{ nameOf(mark) }}</b><span class="muted">{{ timeOf(mark) }}</span></div>
          <template v-if="doomed === mark.id">
            <RpgButton @click="doomed = ''">Behalten</RpgButton>
            <RpgButton gold @click="$emit('remove', mark)">Wirklich löschen</RpgButton>
          </template>
          <template v-else>
            <RpgButton @click="doomed = mark.id">Löschen</RpgButton>
            <RpgButton gold @click="$emit('choose', mark)">Zurückholen</RpgButton>
          </template>
        </li>
      </ul>
      <template #buttons><RpgButton @click="$emit('close')">Schließen</RpgButton></template>
    </RpgDialog>`,
};
