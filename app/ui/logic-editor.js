// The logic of an object or a character and the supply of blocks. State: logic-state.js
import { computed, onBeforeUnmount, ref } from '../vendor/vue.esm-browser.prod.js';
import { isActor } from '../domain/game.js';
import { MAX_BLOCKS } from '../domain/logic.js';
import { isSamePicture, showsSameTile } from '../domain/thing.js';
import { RpgButton, RpgDialog } from './base.js';
import { GoalDialog } from './goal-dialog.js';
import { KINDS, LogicBlock, RuleBlock } from './logic-block.js';
import { newItem, useLogic } from './logic-state.js';
import { PictureDialog } from './picture-dialog.js';

/** All rules of the object. */
export const LogicEditor = {
  components: { GoalDialog, LogicBlock, PictureDialog, RpgButton, RpgDialog, RuleBlock },
  setup() {
    const logic = useLogic();
    const element = ref(null);
    const setRoot = (now) => {
      if (now) logic.root = now;
    };
    onBeforeUnmount(() => logic.cancel());
    /** Picture of the object that the block means. */
    const own = computed(() => (logic.picking && logic.meantBy(logic.picking.target)?.picture) ?? null);
    function choosePicture(cell) {
      const block = logic.picking;
      logic.pick('');
      if (!block) return;
      // "Falls" compares only the tile
      if (block.kind === 'set' ? !isSamePicture(cell, block.value) : !showsSameTile(cell, block.value)) logic.change(block.id, { value: cell });
    }
    function setGoal(place) {
      const block = logic.choosingGoal;
      logic.chooseGoal('');
      if (block) logic.change(block.id, place);
    }
    const gap = computed(() => (logic.drag?.rule || !logic.rules.length ? (logic.drag?.gap ?? -1) : -1));
    return { logic, element, setRoot, choosePicture, setGoal, gap, own };
  },
  template: `
    <div :ref="setRoot" class="logic">
      <template v-for="(rule, index) in logic.rules" :key="index">
        <div v-if="gap === index" class="drop-here"></div>
        <RuleBlock :rule="rule"/>
      </template>
      <div v-if="gap === logic.rules.length" class="drop-here"></div>
      <div v-if="!logic.rules.length" class="block-end big">Ziehe einen Block hierher</div>
    </div>
    <Teleport to="body">
      <div v-if="logic.drag" class="held-block" inert :class="{ out: logic.drag.isOut && !logic.drag.isNew }"
        :style="{ left: logic.drag.x + 'px', top: logic.drag.y + 'px', maxWidth: Math.max(logic.drag.width, 440) + 'px' }">
        <RuleBlock v-if="logic.drag.rule" :rule="logic.drag.rule"/>
        <LogicBlock v-else :block="logic.drag.block" rule-id=""/>
      </div>
    </Teleport>
    <PictureDialog v-if="logic.picking" :tilesets="logic.tilesets" :palette="logic.palette" :cell="logic.picking.value"
      :animated="logic.picking.kind === 'set'" :own="own"
      @close="logic.pick('')" @done="choosePicture"/>
    <GoalDialog v-if="logic.choosingGoal" :game="logic.game" :goal="logic.choosingGoal" :open-world-id="logic.openWorldId()"
      @close="logic.chooseGoal('')" @done="setGoal"/>
    <RpgDialog v-if="logic.losing" title="Antwort löschen?" @close="logic.closeLosing(false)">
      <p>Die Blöcke darunter werden mit gelöscht.</p>
      <template #buttons>
        <RpgButton @click="logic.closeLosing(false)">Abbrechen</RpgButton>
        <RpgButton gold @click="logic.closeLosing(true)">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};

/** @param {boolean} isCharacter whose logic it is */
const supplyFor = (isCharacter) => [
  ['when', 'Wenn …'], ...Object.entries(KINDS).flatMap(([kind, { label, isForThings }]) => (isForThings && isCharacter ? [] : [[kind, label]])),
];

/** The kinds of blocks, to drag from or to click. The panel around it carries data-supply: what is dropped there is removed. */
export const BlockSupply = {
  setup() {
    const logic = useLogic();
    const itemOf = (kind) => newItem(kind, logic);
    const onClick = (event, kind) => logic.wasDragged(event) || logic.append(itemOf(kind));
    const supply = computed(() => supplyFor(Boolean(logic.owner && isActor(logic.owner.template))));
    return { logic, onClick, itemOf, supply, MAX_BLOCKS };
  },
  template: `
    <div class="supply">
      <button v-for="[kind, label] in supply" :key="kind" type="button" class="block" :class="'is-' + kind"
        :disabled="!logic.owner || logic.isFull" @pointerdown="logic.onPress($event, () => itemOf(kind))" @click="onClick($event, kind)">{{ label }}</button>
      <p v-if="logic.isFull" class="muted">Mehr als {{ MAX_BLOCKS }} Blöcke passen nicht hinein.</p>
    </div>`,
};

/** Hint beside the supply while a block is held. */
export const useSupplyHint = (logic, text) => computed(() => (logic.drag && !logic.drag.isNew ? 'Hier loslassen löscht den Block.' : text));
