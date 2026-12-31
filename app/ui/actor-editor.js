// The character editor: puts its parts together. State: actor-state.js
import { onBeforeUnmount, provide, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { ActorCross } from './actor-cross.js';
import { ActorList } from './actor-list.js';
import { LookList } from './look-list.js';
import { ActorSettings } from './actor-settings.js';
import { ACTOR_EDITOR, createActorEditor } from './actor-state.js';
import { NameDialog, RpgButton } from './base.js';
import { BlockSupply, LogicEditor, useSupplyHint } from './logic-editor.js';
import { LOGIC } from './logic-state.js';
import { TileStrip } from './tile-strip.js';
import { useWorkspace } from './workspace.js';

/** Emits: tilesets (the user wants to go to the tileset editor) */
export const ActorEditor = {
  components: { ActorCross, ActorList, ActorSettings, BlockSupply, LogicEditor, LookList, NameDialog, RpgButton, TileStrip },
  props: { active: Boolean },
  emits: ['tilesets'],
  setup(props) {
    const editor = createActorEditor(useWorkspace());
    provide(ACTOR_EDITOR, editor);
    provide(LOGIC, editor.logic);
    watch(() => [props.active, editor.mode], () => editor.logic.cancel());
    const hint = useSupplyHint(editor.logic, 'In die Logik ziehen. Hierher zurückziehen löscht.');
    const creating = shallowRef(false);

    // The clock of the preview runs only while the editor is seen
    let frame = 0;
    let last = 0;
    function run(now) {
      frame = requestAnimationFrame(run);
      if (last) editor.time += now - last;
      last = now;
    }
    const stop = () => cancelAnimationFrame(frame);
    watch(
      () => props.active && editor.mode === 'looks',
      (isActive) => {
        stop();
        last = 0;
        if (isActive) frame = requestAnimationFrame(run);
      },
      { immediate: true },
    );
    onBeforeUnmount(stop);
    return { editor, creating, hint };
  },
  template: `
    <div v-if="editor.actor" class="editor world-editor" :class="{ 'thing-editor': editor.mode === 'logic', tall: editor.mode === 'logic' && !editor.hasLogic }">
      <ActorList/>
      <section class="bench" :aria-label="editor.mode === 'looks' ? 'Aussehen' : 'Logik'">
        <div class="row bench-bar">
          <RpgButton :gold="editor.mode === 'looks'" :aria-pressed="editor.mode === 'looks'" @click="editor.mode = 'looks'">Aussehen</RpgButton>
          <RpgButton :gold="editor.mode === 'logic'" :aria-pressed="editor.mode === 'logic'" @click="editor.mode = 'logic'">Logik</RpgButton>
          <span class="space"></span>
          <span v-if="editor.mode === 'logic' && editor.hasLogic" class="muted">Gilt für jede gesetzte Figur „{{ editor.actor.name }}“</span>
        </div>
        <template v-if="editor.mode === 'looks'">
          <LookList/>
          <ActorCross/>
        </template>
        <div v-else class="panel logic-panel scrolls">
          <p v-if="!editor.hasLogic" class="muted">Die Spielfigur steuerst du selbst, sie braucht keine Logik. Ihre Eigenschaften können alle Objekte und Figuren mit „Falls“ und „Setze“ lesen und ändern.</p>
          <LogicEditor v-else :key="editor.actor.id"/>
        </div>
      </section>
      <section v-if="editor.mode === 'logic' && editor.hasLogic" class="panel strip" aria-label="Blöcke" data-supply>
        <div class="row strip-head"><h3>Blöcke</h3><span class="space"></span><span class="muted">{{ hint }}</span></div>
        <BlockSupply/>
      </section>
      <TileStrip v-else-if="editor.mode === 'looks'" :tilesets="editor.tilesets" :tileset="editor.tileset" :palette="editor.palette"
        :index="editor.shown?.tileset.id === editor.tileset?.id ? editor.shown?.index ?? -1 : -1" :count="editor.shown?.count ?? 0"
        :is-empty="!editor.shown" empty-title="Die Richtung leeren"
        @tileset="editor.chooseTileset" @tile="editor.chooseTile" @empty="editor.clearLook">
        <h3>Hier fehlt ein Tileset für Figuren</h3>
        <p>Male darin zum Beispiel deinen Helden, dann geht es hier weiter.</p>
        <p><RpgButton gold @click="$emit('tilesets')">Zu den Tilesets</RpgButton></p>
      </TileStrip>
      <ActorSettings/>
    </div>
    <div v-else-if="editor.tilesets.length" class="panel first">
      <h2>Wer erlebt deine Geschichte?</h2>
      <p>Eine Figur bekommt für jede Blickrichtung ein Bild. Die erste spielst du selbst, für den Anfang reicht ein einziges Tile.</p>
      <RpgButton gold @click="creating = true">Neue Figur</RpgButton>
    </div>
    <div v-else class="panel first">
      <h2>Zuerst brauchst du Farbe und Tiles</h2>
      <p>Figuren entstehen aus Tiles. Male in einem Tileset für Figuren zum Beispiel deinen Helden, dann geht es hier weiter.</p>
      <RpgButton gold @click="$emit('tilesets')">Zu den Tilesets</RpgButton>
    </div>
    <NameDialog v-if="creating" title="Neue Figur" action="Anlegen" @close="creating = false"
      @done="(name) => { creating = false; editor.newActor(name); }"/>`,
};
