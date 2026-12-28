import { computed, onMounted, ref } from '../vendor/vue.esm-browser.prod.js';
import { EXAMPLE_ID } from '../domain/example.js';
import { MoreMenu, RpgButton } from './base.js';
import { createCover } from './landscape.js';
import { changeText, exportText, needsExport } from './texts.js';
import { duplicate, exportGame, now } from './store.js';

/** Card of one game. Emits: rename, delete */
export const GameCard = {
  components: { MoreMenu, RpgButton },
  props: { record: { type: Object, required: true } },
  emits: ['rename', 'delete'],
  setup(props, { emit }) {
    const cover = ref(null);
    onMounted(() => cover.value.getContext('2d').drawImage(createCover(props.record.id), 0, 0));
    return {
      cover,
      exportGame,
      untouched: computed(() => props.record.id === EXAMPLE_ID && props.record.modifiedAt === 0),
      changed: computed(() => changeText(props.record.modifiedAt, now.value)),
      exported: computed(() => exportText(props.record.exportedAt, now.value)),
      remind: computed(() => needsExport(props.record, now.value)),
      entries: [
        ['Umbenennen', () => emit('rename')],
        ['Duplizieren', () => duplicate(props.record)],
        ['Löschen', () => emit('delete')],
      ],
    };
  },
  template: `
    <article class="panel card">
      <canvas ref="cover" class="cover" width="88" height="48" aria-hidden="true"></canvas>
      <h2>{{ record.game.name }}</h2>
      <p v-if="untouched" class="muted">Mitgeliefert, zum Abwandeln</p>
      <p v-else class="muted">{{ changed }} · <span :class="{ remind }">{{ exported }}</span></p>
      <div class="row">
        <a class="button gold" :href="'#/spiel/' + encodeURIComponent(record.id)">Bearbeiten</a>
        <RpgButton @click="exportGame(record.id)">Exportieren</RpgButton>
        <span class="space"></span>
        <MoreMenu up :entries="entries" :label="'Mehr zu ' + record.game.name"/>
      </div>
    </article>`,
};
