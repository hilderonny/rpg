// The character editor: puts its parts together. State: actor-state.js
import { onBeforeUnmount, provide, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { ActorCross } from './actor-cross.js';
import { ActorList } from './actor-list.js';
import { ActorSettings } from './actor-settings.js';
import { ACTOR_EDITOR, createActorEditor } from './actor-state.js';
import { NameDialog, RpgButton } from './base.js';
import { TileStrip } from './tile-strip.js';
import { useWorkspace } from './workspace.js';

/** Emits: tilesets (the user wants to go to the tileset editor) */
export const ActorEditor = {
  components: { ActorCross, ActorList, ActorSettings, NameDialog, RpgButton, TileStrip },
  props: { active: Boolean },
  emits: ['tilesets'],
  setup(props) {
    const editor = createActorEditor(useWorkspace());
    provide(ACTOR_EDITOR, editor);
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
      () => props.active,
      (isActive) => {
        stop();
        last = 0;
        if (isActive) frame = requestAnimationFrame(run);
      },
      { immediate: true },
    );
    onBeforeUnmount(stop);
    return { editor, creating };
  },
  template: `
    <div v-if="editor.actor" class="editor world-editor">
      <ActorList/>
      <ActorCross/>
      <TileStrip :tilesets="editor.tilesets" :tileset="editor.tileset" :palette="editor.palette"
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
