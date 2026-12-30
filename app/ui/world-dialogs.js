import { computed, reactive } from '../vendor/vue.esm-browser.prod.js';
import { MAX_TILE_SIZE, MAX_WORLD_SIZE, MIN_TILE_SIZE } from '../domain/game.js';
import { countCutTargets } from '../domain/template.js';
import { countCutGoals, countLostCells, losesStart } from '../domain/world.js';
import { RpgButton, RpgDialog } from './base.js';
import { blocksLossText, countText } from './texts.js';

const isWithin = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

/** Asks for a new world. Emits: close, done({ name, width, height, cellWidth, cellHeight }) */
export const WorldDialog = {
  components: { RpgButton, RpgDialog },
  emits: ['close', 'done'],
  setup(props, { emit }) {
    const fields = reactive({ name: '', width: 40, height: 30, cellWidth: 16, cellHeight: 16 });
    const isValid = computed(
      () =>
        fields.name.trim() !== '' &&
        [fields.width, fields.height].every((side) => isWithin(side, 1, MAX_WORLD_SIZE)) &&
        [fields.cellWidth, fields.cellHeight].every((side) => isWithin(side, MIN_TILE_SIZE, MAX_TILE_SIZE)),
    );
    const submit = () => isValid.value && emit('done', { ...fields });
    return { fields, isValid, submit, MAX_WORLD_SIZE, MIN_TILE_SIZE, MAX_TILE_SIZE };
  },
  template: `
    <RpgDialog title="Neue Welt" @close="$emit('close')">
      <form id="world-form" @submit.prevent="submit">
        <label for="world-name"><h3>Name</h3></label>
        <input id="world-name" v-model="fields.name" class="field" maxlength="60" autocomplete="off" autofocus>
        <div class="sizes">
          <div>
            <h3 class="question">Größe in Feldern</h3>
            <div class="row">
              <label><span class="muted">Breite</span><input v-model.number="fields.width" type="number" class="field" min="1" :max="MAX_WORLD_SIZE" required></label>
              <span class="times">×</span>
              <label><span class="muted">Höhe</span><input v-model.number="fields.height" type="number" class="field" min="1" :max="MAX_WORLD_SIZE" required></label>
            </div>
          </div>
          <div>
            <h3 class="question">Ein Feld in Punkten</h3>
            <div class="row">
              <label><span class="muted">Breite</span><input v-model.number="fields.cellWidth" type="number" class="field" :min="MIN_TILE_SIZE" :max="MAX_TILE_SIZE" required></label>
              <span class="times">×</span>
              <label><span class="muted">Höhe</span><input v-model.number="fields.cellHeight" type="number" class="field" :min="MIN_TILE_SIZE" :max="MAX_TILE_SIZE" required></label>
            </div>
          </div>
        </div>
        <p class="muted size-note">Die Welt lässt sich später an jeder Seite vergrößern und verkleinern, höchstens {{ MAX_WORLD_SIZE }} × {{ MAX_WORLD_SIZE }}. Die Feldgröße ({{ MIN_TILE_SIZE }} bis {{ MAX_TILE_SIZE }}) steht danach fest: Zur Auswahl stehen Tilesets mit derselben Größe.</p>
      </form>
      <template #buttons>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton gold type="submit" form="world-form" :disabled="!isValid">Anlegen</RpgButton>
      </template>
    </RpgDialog>`,
};

/** @type {[string, keyof import('../domain/world.js').Sides][]} */
const SIDES = [['Oben', 'top'], ['Unten', 'bottom'], ['Links', 'left'], ['Rechts', 'right']];

/** Adds or removes cells at each side. Emits: close, done(sides) */
export const SizeDialog = {
  components: { RpgButton, RpgDialog },
  props: { world: { type: Object, required: true }, game: { type: Object, required: true } },
  emits: ['close', 'done'],
  setup({ world, game }, { emit }) {
    const sides = reactive({ left: 0, top: 0, right: 0, bottom: 0 });
    const width = computed(() => world.width + sides.left + sides.right);
    const height = computed(() => world.height + sides.top + sides.bottom);
    const isValid = computed(
      () =>
        Object.values(sides).every(Number.isInteger) &&
        [width.value, height.value].every((side) => isWithin(side, 1, MAX_WORLD_SIZE)),
    );
    const lost = computed(() => (isValid.value ? countLostCells(world, sides) : 0));
    const cutTargets = computed(() =>
      isValid.value
        ? countCutTargets(world, sides.left, sides.top, { width: width.value, height: height.value }) + countCutGoals(game, world.id, sides)
        : 0,
    );
    const isFlagLost = computed(() => isValid.value && losesStart(game, world.id, sides));
    const note = computed(() => {
      if (!isValid.value) return `Möglich sind 1 × 1 bis ${MAX_WORLD_SIZE} × ${MAX_WORLD_SIZE} Felder.`;
      return `Neue Größe: ${width.value} × ${height.value} Felder`;
    });
    const isSame = computed(() => Object.values(sides).every((side) => side === 0));
    const submit = () => isValid.value && (isSame.value ? emit('close') : emit('done', { ...sides }));
    return { sides, isValid, lost, cutTargets, isFlagLost, note, submit, SIDES, blocksLossText, countText, MAX_WORLD_SIZE };
  },
  template: `
    <RpgDialog title="Größe ändern" @close="$emit('close')">
      <form id="size-form" @submit.prevent="submit">
        <p>So viele Felder kommen an jeder Seite dazu. Eine Zahl mit Minus nimmt Felder weg.</p>
        <div class="row sides">
          <label v-for="[text, side] in SIDES" :key="side"><span class="muted">{{ text }}</span>
            <input v-model.number="sides[side]" type="number" class="field" :min="-MAX_WORLD_SIZE" :max="MAX_WORLD_SIZE" required></label>
        </div>
        <p class="size-note" role="status">{{ note }}</p>
        <p v-if="lost" class="size-note alarm" role="status">{{ countText(lost, 'benutztes Feld geht', 'benutzte Felder gehen') }} dabei verloren.</p>
        <p v-if="cutTargets" class="size-note alarm" role="status">{{ blocksLossText(cutTargets, 'Ziel') }}</p>
        <p v-if="isFlagLost" class="size-note alarm" role="status">Die Fahne geht dabei verloren.</p>
      </form>
      <template #buttons>
        <RpgButton @click="$emit('close')">Abbrechen</RpgButton>
        <RpgButton gold type="submit" form="size-form" :disabled="!isValid">Übernehmen</RpgButton>
      </template>
    </RpgDialog>`,
};
