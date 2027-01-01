// The blocks of the logic, with everything they contain.
import { computed, nextTick } from '../vendor/vue.esm-browser.prod.js';
import { isActor } from '../domain/game.js';
import { MAX_ANSWERS, blocksIn, branchesOf } from '../domain/logic.js';
import {
  AmountSlot, AnswerSlot, CompareSlot, CountSlot, DirectionSlot, DurationSlot, GiveSlot, GoalSlot, ItemSlot, MannerSlot, ModeSlot, PropertySlot, SetWord, SlotMenu, SongSlot, SoundSlot, TargetSlot,
  TextSlot, ValueSlot,
} from './logic-slots.js';
import { useLogic } from './logic-state.js';

/** Look of each kind of block: name in the supply, lines with words and slots. isForThings: it makes sense only in the logic of objects. */
export const KINDS = {
  if: { label: 'Falls …', lines: [['Falls', TargetSlot, PropertySlot, CompareSlot, ValueSlot]] },
  set: { label: 'Setze …', lines: [[SetWord, TargetSlot, PropertySlot, ModeSlot, ValueSlot]] },
  give: { label: 'Gib …', lines: [[GiveSlot, 'der Spielfigur', AmountSlot, ItemSlot]] },
  say: { label: 'Zeige …', lines: [['Zeige', TextSlot]] },
  ask: { label: 'Frage …', lines: [['Frage', TextSlot]] },
  move: { label: 'Bewege …', lines: [['Bewege', TargetSlot, DirectionSlot], [CountSlot, DurationSlot, MannerSlot]] },
  admit: { label: 'Lass darauf', lines: [['Lass die Spielfigur darauf']], isForThings: true },
  wait: { label: 'Warte …', lines: [['Warte', DurationSlot]] },
  goto: { label: 'Öffne …', lines: [['Öffne Welt', GoalSlot], ['Blickrichtung', DirectionSlot]] },
  sound: { label: 'Spiele Geräusch …', lines: [['Spiele Geräusch', SoundSlot]] },
  music: { label: 'Spiele Musik …', lines: [['Spiele Musik', SongSlot]] },
};
/** Words above the second and further branches. */
const BETWEEN = { else: 'sonst' };

/** A list of blocks, with the mark where a held one would go. */
const BlockList = {
  name: 'BlockList',
  props: { blocks: { type: Array, required: true }, ruleId: { type: String, required: true }, parentId: { type: String, default: '' }, branch: { type: String, default: '' } },
  setup(props) {
    const logic = useLogic();
    const gap = computed(() => {
      const place = logic.drag?.place;
      return place && place.ruleId === props.ruleId && (place.parentId ?? '') === props.parentId && (place.branch ?? '') === props.branch ? place.index : -1;
    });
    return { gap };
  },
  template: `
    <div class="block-list" data-list :data-rule="ruleId" :data-parent="parentId" :data-branch="branch">
      <template v-for="(block, index) in blocks" :key="index">
        <div v-if="gap === index" class="drop-here"></div>
        <LogicBlock :block="block" :rule-id="ruleId"/>
      </template>
      <div v-if="gap === blocks.length" class="drop-here"></div>
      <div class="block-end"></div>
    </div>`,
};

export const LogicBlock = {
  name: 'LogicBlock',
  components: { AnswerSlot, BlockList },
  props: { block: { type: Object, required: true }, ruleId: { type: String, required: true } },
  setup(props) {
    const logic = useLogic();
    /** The new one is ready to be written. */
    function addAnswer(event) {
      if (logic.wasDragged(event)) return;
      const element = event.currentTarget.closest('.block');
      logic.addAnswer(props.block.id);
      nextTick(() => [...element.querySelectorAll(':scope > .answer-line textarea')].at(-1)?.focus());
    }
    return {
      logic, KINDS, BETWEEN, MAX_ANSWERS, blocksIn, addAnswer,
      branches: computed(() => branchesOf(props.block)),
      isHeld: computed(() => logic.drag?.block?.id === props.block.id),
    };
  },
  template: `
    <div class="block" :class="['is-' + block.kind, { wrap: branches.length, held: isHeld }]" tabindex="0" :data-id="block.id"
      :aria-label="'Block: ' + KINDS[block.kind].label"
      @pointerdown="logic.onPress($event, () => ({ block, isNew: false }))" @keydown="logic.onKey($event, block.id)">
      <div v-for="(line, at) in KINDS[block.kind].lines" :key="at" class="block-line">
        <template v-for="(part, index) in line" :key="index">
          <span v-if="typeof part === 'string'">{{ part }}</span><component :is="part" v-else :block="block"/>
        </template>
      </div>
      <template v-for="(branch, index) in branches" :key="branch">
        <div v-if="block.kind === 'ask'" class="block-line answer-line"><span>Antwort</span><AnswerSlot :block="block" :answer="block.answers[index]"/></div>
        <div v-else-if="BETWEEN[branch]" class="block-line">{{ BETWEEN[branch] }}</div>
        <BlockList :blocks="blocksIn(block, branch)" :rule-id="ruleId" :parent-id="block.id" :branch="branch"/>
      </template>
      <button v-if="block.kind === 'ask' && block.answers.length < MAX_ANSWERS" type="button" class="answer-add" @click="addAnswer">+ Antwort</button>
    </div>`,
};
BlockList.components = { LogicBlock };

/** "Wenn" with its blocks. */
export const RuleBlock = {
  components: { BlockList, SlotMenu },
  props: { rule: { type: Object, required: true } },
  setup(props) {
    const logic = useLogic();
    const options = computed(() => [
      ['talk', 'angesprochen'], ...(logic.owner && isActor(logic.owner.template) ? [] : [['bump', 'angestoßen']]), ['enter', 'betreten'], ['leave', 'verlassen'], ['repeat', 'Immer wieder'],
      ...(logic.owner?.template.properties ?? []).map(({ id, name }) => [`change/${id}`, `„${name}“ sich ändert`]),
    ]);
    const value = computed(() => {
      const { kind, propertyId } = props.rule.trigger;
      return kind === 'change' ? `change/${propertyId}` : kind;
    });
    function choose(key) {
      const [kind, propertyId] = key.split('/');
      logic.setTrigger(props.rule.id, propertyId ? { kind, propertyId } : { kind });
    }
    return { logic, options, value, choose, isHeld: computed(() => logic.drag?.rule?.id === props.rule.id) };
  },
  template: `
    <div class="block wrap is-when" :class="{ held: isHeld }" tabindex="0" data-rule :data-id="rule.id" :aria-label="'Block: ' + (value === 'repeat' ? 'Immer wieder' : 'Wenn')"
      @pointerdown="logic.onPress($event, () => ({ rule, isNew: false }))" @keydown="logic.onKey($event, rule.id)">
      <div class="block-line"><span v-if="value !== 'repeat'">Wenn</span><SlotMenu label="Auslöser" :options="options" :value="value" empty="… sich ändert" @choose="choose"/></div>
      <BlockList :blocks="rule.blocks" :rule-id="rule.id"/>
    </div>`,
};
