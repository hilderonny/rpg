import { computed, ref } from '../vendor/vue.esm-browser.prod.js';
import { MAX_DRIFT } from '../domain/game.js';
import { RpgButton, RpgDialog } from './base.js';
import { PixelIcon } from './icons.js';

/** Sign on the button, name, direction. @type {[string, string, number, number][]} */
const DIRECTIONS = [['↑', 'oben', 0, -1], ['↓', 'unten', 0, 1], ['←', 'links', -1, 0], ['→', 'rechts', 1, 0]];

/** Properties of a layer. Emits: close, delete, done({ name, opacity, driftX, driftY, carriesCharacters }) */
export const LayerDialog = {
  components: { PixelIcon, RpgButton, RpgDialog },
  props: { layer: { type: Object, required: true }, world: { type: Object, required: true } },
  emits: ['close', 'delete', 'done'],
  setup({ layer, world }, { emit }) {
    const isCarrier = layer.id === world.characterLayerId;
    const name = ref(layer.name);
    const carries = ref(isCarrier);
    const opacity = ref(layer.opacity);
    const speed = ref(Math.max(Math.abs(layer.driftX), Math.abs(layer.driftY)));
    const known = DIRECTIONS.findIndex(([, , x, y]) => x === Math.sign(layer.driftX) && y === Math.sign(layer.driftY));
    const direction = ref(known < 0 ? DIRECTIONS.length - 1 : known);
    const isWithin = (value, max) => Number.isInteger(value) && value >= 0 && value <= max;
    const isValid = computed(
      () => name.value.trim() !== '' && isWithin(opacity.value, 100) && (carries.value || isWithin(speed.value, MAX_DRIFT)),
    );
    function submit() {
      if (!isValid.value) return;
      const [, , x, y] = DIRECTIONS[direction.value];
      emit('done', {
        name: name.value,
        opacity: opacity.value,
        driftX: carries.value || !x ? 0 : x * speed.value,
        driftY: carries.value || !y ? 0 : y * speed.value,
        carriesCharacters: carries.value,
      });
    }
    return {
      name, carries, opacity, speed, direction, isCarrier, isValid, submit, DIRECTIONS, MAX_DRIFT,
      carrier: world.layers.find((entry) => entry.id === world.characterLayerId),
    };
  },
  template: `
    <RpgDialog title="Ebene bearbeiten" @close="$emit('close')">
      <form id="layer-form" @submit.prevent="submit">
        <label for="layer-name"><h3>Name</h3></label>
        <input id="layer-name" v-model="name" class="field" maxlength="60" autocomplete="off" autofocus>
        <label class="row check" :class="{ fixed: isCarrier }">
          <input v-model="carries" type="checkbox" :disabled="isCarrier"><PixelIcon name="walk"/>
          <span><b>Figuren bewegen sich auf dieser Ebene</b><br>
            <span class="muted">{{ isCarrier ? 'Zum Wechseln schalte es bei einer anderen Ebene ein.' : 'Genau eine je Welt, zurzeit „' + carrier.name + '“. Einschalten wechselt hierher.' }}</span></span>
        </label>
        <label for="layer-opacity"><h3 class="question">Deckkraft</h3></label>
        <div class="part">
          <input id="layer-opacity" v-model.number="opacity" type="range" class="slider" min="0" max="100" :style="{ '--from': '#fff0', '--to': '#fff' }">
          <input v-model.number="opacity" type="number" class="field" min="0" max="100" required aria-label="Deckkraft in Prozent"> %
        </div>
        <h3 class="question">Zieht von selbst</h3>
        <p v-if="carries" class="muted size-note">Die Ebene der Figuren steht immer still.</p>
        <template v-else>
          <div class="row drift">
            <input v-model.number="speed" type="number" class="field" min="0" :max="MAX_DRIFT" required aria-label="Punkte pro Sekunde">
            Punkte pro Sekunde nach
            <span class="space"></span>
            <RpgButton v-for="([sign, text], index) in DIRECTIONS" :key="sign" :gold="direction === index" :aria-pressed="direction === index"
              :title="'Nach ' + text" :aria-label="'Nach ' + text" @click="direction = index">{{ sign }}</RpgButton>
          </div>
          <p class="muted size-note">0 heißt: Die Ebene steht still. Ziehende Ebenen wiederholen sich ohne Rand, im Editor stehen sie.</p>
        </template>
      </form>
      <template #buttons>
        <RpgButton :disabled="isCarrier" :title="isCarrier ? 'Die Ebene der Figuren bleibt' : ''" @click="$emit('delete')">Löschen</RpgButton>
        <span class="space"></span>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton gold type="submit" form="layer-form" :disabled="!isValid">Übernehmen</RpgButton>
      </template>
    </RpgDialog>`,
};
