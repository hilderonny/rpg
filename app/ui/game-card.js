import { computed, onMounted, ref, watchEffect } from '../vendor/vue.esm-browser.prod.js';
import { EXAMPLE_ID } from '../domain/example.js';
import { beginPlay } from '../domain/play.js';
import { resumePlay } from '../domain/save.js';
import { startOf } from '../domain/start.js';
import { MoreMenu, RpgButton } from './base.js';
import { drawCover } from './game-scene.js';
import { PixelIcon } from './icons.js';
import { createCover } from './landscape.js';
import { changeText, exportText, needsExport, saveText } from './texts.js';
import { duplicate, exportGame, findSave, now } from './store.js';

/** Card of one game. Emits: restart, rename, delete */
export const GameCard = {
  components: { MoreMenu, PixelIcon, RpgButton },
  props: { record: { type: Object, required: true } },
  emits: ['restart', 'rename', 'delete'],
  setup(props, { emit }) {
    const cover = ref(null);
    const game = computed(() => props.record.game);
    const start = computed(() => startOf(game.value));
    /** Without a world it cannot be used. */
    const save = computed(() => (start.value ? findSave(props.record.id) : undefined));
    /** The surroundings of the player, where the game goes on or begins; without a world a landscape. */
    onMounted(() =>
      watchEffect(() => {
        if (start.value) {
          const resumed = save.value && resumePlay(game.value, save.value);
          drawCover(cover.value, game.value, resumed ?? beginPlay(game.value, start.value));
          return;
        }
        const picture = createCover(props.record.id);
        Object.assign(cover.value, { width: picture.width, height: picture.height });
        cover.value.getContext('2d').drawImage(picture, 0, 0);
      }),
    );
    return {
      cover,
      hasWorld: computed(() => start.value !== null),
      untouched: computed(() => props.record.id === EXAMPLE_ID && props.record.modifiedAt === 0),
      changed: computed(() => changeText(props.record.modifiedAt, now.value)),
      exported: computed(() => exportText(props.record.exportedAt, now.value)),
      remind: computed(() => needsExport(props.record, now.value)),
      saved: computed(() => save.value && saveText(save.value.savedAt, now.value)),
      entries: computed(() => [
        ...(save.value ? [['Von vorn beginnen', () => emit('restart')]] : []),
        ['Exportieren', () => exportGame(props.record.id)],
        ['Umbenennen', () => emit('rename')],
        ['Duplizieren', () => duplicate(props.record)],
        ['Löschen', () => emit('delete')],
      ]),
    };
  },
  template: `
    <article class="panel card">
      <canvas ref="cover" class="cover" width="88" height="48" aria-hidden="true"></canvas>
      <h2>{{ record.game.name }}</h2>
      <p v-if="untouched" class="muted">Mitgeliefert, zum Abwandeln<template v-if="saved"> · {{ saved }}</template></p>
      <p v-else class="muted">{{ changed }}<template v-if="saved"> · {{ saved }}</template><template v-if="!saved || remind"> · <span :class="{ remind }">{{ exported }}</span></template><template v-if="!hasWorld"> · Noch ohne Welt</template></p>
      <div class="row">
        <a v-if="hasWorld" class="button gold" :href="'#/spielen/' + encodeURIComponent(record.id)"><PixelIcon name="play" active/>{{ saved ? 'Weiterspielen' : 'Spielen' }}</a>
        <RpgButton v-else gold disabled title="Zum Spielen braucht es eine Welt"><PixelIcon name="play" active/>Spielen</RpgButton>
        <a class="button" :href="'#/spiel/' + encodeURIComponent(record.id)">Bearbeiten</a>
        <span class="space"></span>
        <MoreMenu up :entries="entries" :label="'Mehr zu ' + record.game.name"/>
      </div>
    </article>`,
};
