// Page of a game: head line and the editors for worlds, objects, characters, items, sounds, tilesets and the design. They need the width of a PC.
import { onBeforeUnmount, onMounted, provide, ref, shallowRef, watch } from '../vendor/vue.esm-browser.prod.js';
import { startOf } from '../domain/start.js';
import { ActorEditor } from './actor-editor.js';
import { RpgButton } from './base.js';
import { DesignEditor } from './design-editor.js';
import { GameView } from './game-view.js';
import { PixelIcon } from './icons.js';
import { SaveQuestion } from './save-question.js';
import { ItemEditor } from './item-editor.js';
import { SoundEditor } from './sound-editor.js';
import { exportGame } from './store.js';
import { ThingEditor } from './thing-editor.js';
import { TilesetEditor } from './tileset-editor.js';
import { WORKSPACE, createWorkspace } from './workspace.js';
import { WorldEditor } from './world-editor.js';

const WIDE = matchMedia('(min-width: 1100px)');

export const GamePage = {
  components: { ActorEditor, DesignEditor, GameView, ItemEditor, PixelIcon, RpgButton, SaveQuestion, SoundEditor, ThingEditor, TilesetEditor, WorldEditor },
  props: { id: { type: String, required: true } },
  setup(props) {
    const workspace = createWorkspace(props.id);
    provide(WORKSPACE, workspace);
    const isWide = ref(WIDE.matches);
    /** @type {import('vue').Ref<'worlds'|'things'|'actors'|'items'|'sounds'|'tilesets'|'design'>} */
    const place = ref('worlds');
    /** Editors that were shown once stay, so that choice and view are kept. */
    const opened = ref({ worlds: false, things: false, actors: false, items: false, sounds: false, tilesets: false, design: false });
    watch([isWide, place], () => isWide.value && (opened.value[place.value] = true), { immediate: true });

    /** Beginning of the running test run. It shows the working copy and changes nothing in it. */
    const test = shallowRef(null);
    const startTest = () => (test.value = startOf(workspace.game, workspace.worldId));

    /** When storing fails, the file is the only way to keep the changes. */
    function download() {
      if (workspace.isChanged && workspace.hasFailed) exportGame(props.id, workspace.game);
      else workspace.leave(() => exportGame(props.id));
    }
    const onChange = () => (isWide.value = WIDE.matches);
    function onKey(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 's') return;
      event.preventDefault(); // else the browser wants to save the page
      if (event.repeat || document.querySelector('dialog[open]')) return;
      // A field takes over what was typed when it is left
      const field = document.activeElement;
      if (field instanceof HTMLInputElement) {
        field.blur();
        field.focus();
      }
      workspace.save();
    }
    onMounted(() => {
      WIDE.addEventListener('change', onChange);
      addEventListener('keydown', onKey);
    });
    onBeforeUnmount(() => {
      WIDE.removeEventListener('change', onChange);
      removeEventListener('keydown', onKey);
    });
    return { workspace, test, startTest, isWide, place, opened, save: () => workspace.save(), download };
  },
  template: `
    <main v-show="!test" class="desk" :class="{ fixed: workspace.game && isWide }">
      <header class="panel row bar">
        <a class="button" href="#/">‹ Spiele</a>
        <h2>{{ workspace.game ? workspace.game.name : 'Spiel nicht gefunden' }}</h2>
        <nav v-if="workspace.game && isWide" class="tabs" aria-label="Editor">
          <RpgButton :gold="place === 'worlds'" :aria-pressed="place === 'worlds'" @click="place = 'worlds'">Welten</RpgButton>
          <RpgButton :gold="place === 'things'" :aria-pressed="place === 'things'" @click="place = 'things'">Objekte</RpgButton>
          <RpgButton :gold="place === 'actors'" :aria-pressed="place === 'actors'" @click="place = 'actors'">Figuren</RpgButton>
          <RpgButton :gold="place === 'items'" :aria-pressed="place === 'items'" @click="place = 'items'">Gegenstände</RpgButton>
          <RpgButton :gold="place === 'sounds'" :aria-pressed="place === 'sounds'" @click="place = 'sounds'">Klänge</RpgButton>
          <RpgButton :gold="place === 'tilesets'" :aria-pressed="place === 'tilesets'" @click="place = 'tilesets'">Tilesets</RpgButton>
          <RpgButton :gold="place === 'design'" :aria-pressed="place === 'design'" @click="place = 'design'">Design</RpgButton>
        </nav>
        <span class="space"></span>
        <template v-if="workspace.game">
          <RpgButton v-if="isWide || workspace.isChanged" :gold="workspace.isChanged" :disabled="!workspace.isChanged"
            :title="workspace.isChanged ? 'Änderungen speichern (Strg+S)' : 'Alles ist gespeichert'" @click="save">Speichern</RpgButton>
          <RpgButton @click="download">Exportieren</RpgButton>
          <RpgButton v-if="isWide" :disabled="!workspace.game.worlds.length"
            :title="workspace.game.worlds.length ? 'Im Spiel ausprobieren, auch ohne zu speichern' : 'Dafür braucht das Spiel eine Welt'"
            @click="startTest"><PixelIcon name="play"/>Testen</RpgButton>
        </template>
        <a class="button" href="handbuch/" target="_blank" rel="noopener" title="Handbuch" aria-label="Handbuch">?</a>
      </header>
      <template v-if="workspace.game">
        <div v-if="opened.worlds" v-show="isWide && place === 'worlds'" class="editor-room">
          <WorldEditor :active="isWide && !test && place === 'worlds'" @tilesets="place = 'tilesets'" @things="place = 'things'" @actors="place = 'actors'"/>
        </div>
        <div v-if="opened.things" v-show="isWide && place === 'things'" class="editor-room">
          <ThingEditor :active="isWide && !test && place === 'things'" @tilesets="place = 'tilesets'"/>
        </div>
        <div v-if="opened.actors" v-show="isWide && place === 'actors'" class="editor-room">
          <ActorEditor :active="isWide && !test && place === 'actors'" @tilesets="place = 'tilesets'"/>
        </div>
        <div v-if="opened.items" v-show="isWide && place === 'items'" class="editor-room">
          <ItemEditor @tilesets="place = 'tilesets'"/>
        </div>
        <div v-if="opened.sounds" v-show="isWide && place === 'sounds'" class="editor-room">
          <SoundEditor :active="isWide && !test && place === 'sounds'"/>
        </div>
        <div v-if="opened.tilesets" v-show="isWide && place === 'tilesets'" class="editor-room">
          <TilesetEditor :active="isWide && !test && place === 'tilesets'"/>
        </div>
        <div v-if="opened.design" v-show="isWide && place === 'design'" class="editor-room">
          <DesignEditor @tilesets="place = 'tilesets'"/>
        </div>
        <section v-if="!isWide" class="panel first">
          <h2>Zum Malen braucht es mehr Platz</h2>
          <p>Der Editor ist für den PC gemacht, mit Maus und Tastatur. Exportiere das Spiel und importiere die Datei dort, dann geht es weiter.</p>
          <div class="row">
            <a class="button" href="#/">‹ Spiele</a>
            <RpgButton gold @click="download">Exportieren</RpgButton>
          </div>
        </section>
      </template>
      <p v-else class="panel hint">Dieses Spiel liegt nicht auf diesem Gerät.</p>
    </main>
    <GameView v-if="test" :game="workspace.game" :start="test" is-test @leave="test = null"/>
    <SaveQuestion/>`,
};
