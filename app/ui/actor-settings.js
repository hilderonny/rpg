// Right side: tile and animation of the chosen direction, and who is played; beside the logic the properties.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { MAX_STEP_TIME, MIN_STEP_TIME } from '../domain/game.js';
import { DIRECTION_NAMES, useActorEditor } from './actor-state.js';
import { RpgButton, RpgDialog } from './base.js';
import { AnimationSettings, TileFacts } from './cell-settings.js';
import { PixelIcon } from './icons.js';
import { PropertyList, PropertyValue } from './property-list.js';
import { blocksLossText } from './texts.js';

export const ActorSettings = {
  components: { AnimationSettings, PixelIcon, PropertyList, PropertyValue, RpgButton, RpgDialog, TileFacts },
  setup() {
    const editor = useActorEditor();
    const hint = computed(() => {
      const [first] = editor.actor.looks;
      if (editor.look.directions.down) {
        return 'Diese Richtung ist leer und sieht aus wie „Nach unten“. Ein Tile unten in der Leiste gibt ihr ein eigenes Bild.';
      }
      if (editor.look.id !== first.id) return `Diese Richtung ist leer und sieht aus wie „${first.name}“. Ein Tile unten in der Leiste gibt ihr ein eigenes Bild.`;
      return editor.direction === 'down'
        ? 'Wähle unten in der Leiste ein Tile. Für den Anfang reicht dieses eine: Leere Richtungen sehen genauso aus.'
        : 'Diese Richtung ist noch leer. Am besten beginnst du mit „Nach unten“: Leere Richtungen sehen dann genauso aus.';
    });
    /** For example „Schwimmen nach unten“. */
    const title = computed(() => `${editor.look.name} ${DIRECTION_NAMES[editor.direction].toLowerCase()}`);
    /** Takes a typed time, within the limits. */
    function setStepTime(event) {
      const { look } = editor;
      const typed = Math.round(Number(event.target.value));
      const stepTime = typed ? Math.max(MIN_STEP_TIME, Math.min(MAX_STEP_TIME, typed)) : look.stepTime;
      event.target.value = String(stepTime);
      editor.editLook(editor.actor.id, look.id, { stepTime });
    }
    /** The question before another one is played: { actor, lost: number of blocks } */
    const question = shallowRef(null);
    /** Asks only if something is lost with it. */
    function play() {
      const { actor } = editor;
      const lost = editor.lostLooks(actor.id);
      if (lost) question.value = { actor, lost };
      else editor.setPlayer(actor.id);
    }
    return { editor, hint, title, question, play, blocksLossText, setStepTime, MIN_STEP_TIME, MAX_STEP_TIME };
  },
  template: `
    <aside class="panel side">
      <PropertyList v-if="editor.mode === 'logic'" :template="editor.actor" :actions="editor.properties" is-character>
        <div v-if="!editor.isPlayer || !editor.game.start" class="property"><span>Blickrichtung</span>
          <PropertyValue :value="editor.actor.facing" label="Blickrichtung" @choose="(facing) => editor.edit({ facing })"/></div>
        <div v-if="editor.hasLogic" class="property"><span>sichtbar</span>
          <PropertyValue :value="editor.actor.isVisible" label="sichtbar" @choose="(isVisible) => editor.edit({ isVisible })"/></div>
      </PropertyList>
      <template v-if="editor.mode === 'looks'">
      <section>
        <h3>{{ title }}</h3>
        <TileFacts v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"/>
        <p v-else class="muted start-note">{{ hint }}</p>
      </section>
      <AnimationSettings v-if="editor.shown" :tileset="editor.shown.tileset" :palette="editor.palette" :index="editor.shown.index"
        :count="editor.shown.count" :duration="editor.shown.look.duration" @change="editor.animate">
        <template #single><p class="muted">Ab 2 wechselt sich das Tile beim Gehen mit seinen Nachfolgern ab.</p></template>
        <template #several><p class="muted">{{ editor.look.movesStanding ? 'Läuft beim Gehen und im Stehen.' : 'Läuft beim Gehen. Im Stehen ist das erste Tile zu sehen.' }}</p></template>
      </AnimationSettings>
      <section class="pace">
        <h3>Tempo</h3>
        <label class="row duration">Ein Schritt dauert
          <span class="space"></span>
          <input :key="editor.look.id" type="number" class="field" :min="MIN_STEP_TIME" :max="MAX_STEP_TIME" :value="editor.look.stepTime" @change="setStepTime">
          ms
        </label>
        <label class="row check"><input type="checkbox" :checked="editor.look.movesStanding"
          @change="editor.editLook(editor.actor.id, editor.look.id, { movesStanding: $event.target.checked })"><span>auch im Stehen animieren</span></label>
        <p class="muted">Beides gilt für das ganze Aussehen „{{ editor.look.name }}“, das Tempo nur, wenn du die Figur selbst steuerst.</p>
        <p class="muted">Welche Aussehen es gibt und wie sie heißen, legst du selbst fest. Das erste gilt am Anfang, Blöcke schalten um.</p>
      </section>
      </template>
      <section v-if="editor.mode === 'looks' || editor.isPlayer">
        <h3>Spielfigur</h3>
        <p v-if="editor.isPlayer" class="muted start-note">Diese Figur spielst du selbst.{{ editor.game.start ? ' Wohin sie am Anfang blickt, stellst du in der Welt am Startpunkt ein.' : '' }}</p>
        <template v-else>
          <p class="muted start-note">Zurzeit spielst du „{{ editor.player?.name }}“.</p>
          <RpgButton @click="play"><PixelIcon name="star"/>Als Spielfigur</RpgButton>
        </template>
      </section>
      <RpgDialog v-if="question" title="Als Spielfigur?" @close="question = null">
        <p>„{{ question.actor.name }}“ fehlen Aussehen, die Blöcke verwenden.</p>
        <p>{{ blocksLossText(question.lost, 'Aussehen') }}</p>
        <template #buttons>
          <RpgButton @click="question = null">Abbrechen</RpgButton>
          <RpgButton gold @click="editor.setPlayer(question.actor.id); question = null">Als Spielfigur</RpgButton>
        </template>
      </RpgDialog>
    </aside>`,
};
