import { computed, onMounted, ref } from '../vendor/vue.esm-browser.prod.js';
import { MAX_TILE_SIZE, MIN_TILE_SIZE } from '../domain/game.js';
import { SUGGESTED_SIZE } from '../domain/tileset.js';
import { RpgButton, RpgDialog } from './base.js';
import { characterSign, worldSign } from './pictures.js';

/** @type {Record<import('../domain/game.js').TilesetUsage, string>} */
export const USAGE_NAMES = { world: 'Welten', character: 'Figuren' };
const SIZES = Object.values(SUGGESTED_SIZE);

/** Asks for a new tileset. Emits: close, done({ name, usage, tileWidth, tileHeight }) */
export const TilesetDialog = {
  components: { RpgButton, RpgDialog },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const name = ref('');
    const usage = ref('world');
    const size = ref([...SUGGESTED_SIZE.world]);
    const isOwn = ref(false);
    const pictures = ref([]);
    onMounted(() =>
      pictures.value.forEach((canvas, index) => {
        const sign = [worldSign, characterSign][index];
        Object.assign(canvas, { width: sign.width, height: sign.height });
        canvas.getContext('2d').drawImage(sign, 0, 0);
      }),
    );
    const isValid = computed(
      () =>
        name.value.trim() !== '' &&
        size.value.every((side) => Number.isInteger(side) && side >= MIN_TILE_SIZE && side <= MAX_TILE_SIZE),
    );
    return {
      name, usage, size, isOwn, pictures, isValid, SIZES, USAGE_NAMES, MIN_TILE_SIZE, MAX_TILE_SIZE,
      isChosen: ([width, height]) => !isOwn.value && size.value[0] === width && size.value[1] === height,
      chooseUsage(next) {
        usage.value = next;
        if (!isOwn.value) size.value = [...SUGGESTED_SIZE[next]];
      },
      chooseSize(next) {
        isOwn.value = false;
        size.value = [...next];
      },
      submit() {
        const [tileWidth, tileHeight] = size.value;
        if (isValid.value) emit('done', { name: name.value, usage: usage.value, tileWidth, tileHeight });
      },
    };
  },
  template: `
    <RpgDialog title="Neues Tileset" @close="$emit('close')">
      <form id="tileset-form" @submit.prevent="submit">
        <label for="tileset-name"><h3>Name</h3></label>
        <input id="tileset-name" v-model="name" class="field" maxlength="60" autocomplete="off" autofocus>
        <h3 class="question">Wofür?</h3>
        <div class="choices">
          <button v-for="(text, key) in USAGE_NAMES" :key="key" type="button" class="choice" :class="{ on: usage === key }"
            :aria-pressed="usage === key" @click="chooseUsage(key)"><canvas ref="pictures"></canvas>{{ text }}</button>
        </div>
        <h3 class="question">Wie groß ist ein Tile?</h3>
        <div class="choices">
          <button v-for="entry in SIZES" :key="entry.join()" type="button" class="choice" :class="{ on: isChosen(entry) }"
            :aria-pressed="isChosen(entry)" @click="chooseSize(entry)">{{ entry[0] }} × {{ entry[1] }}</button>
          <button type="button" class="choice" :class="{ on: isOwn }" :aria-pressed="isOwn" @click="isOwn = true">Eigene Größe</button>
        </div>
        <div v-if="isOwn" class="row own-size">
          <input v-model.number="size[0]" type="number" class="field" :min="MIN_TILE_SIZE" :max="MAX_TILE_SIZE" required aria-label="Breite">
          ×
          <input v-model.number="size[1]" type="number" class="field" :min="MIN_TILE_SIZE" :max="MAX_TILE_SIZE" required aria-label="Höhe">
          <span class="muted">Punkte, je {{ MIN_TILE_SIZE }} bis {{ MAX_TILE_SIZE }}</span>
        </div>
        <p class="muted size-note">Die Größe steht danach fest.</p>
      </form>
      <template #buttons>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton gold type="submit" form="tileset-form" :disabled="!isValid">Anlegen</RpgButton>
      </template>
    </RpgDialog>`,
};
