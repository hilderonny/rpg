// Left side: the characters of the game.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { lookOf } from '../domain/actor.js';
import { useActorEditor } from './actor-state.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog, TilePicture, signOfTile } from './base.js';
import { PixelIcon } from './icons.js';

export const ActorList = {
  components: { MoreMenu, NameDialog, PixelIcon, RpgButton, RpgDialog, TilePicture },
  setup() {
    const editor = useActorEditor();
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', actor? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const menuOf = (actor) => [
      ['Umbenennen', () => (dialog.value = { kind: 'rename', actor })],
      ['Duplizieren', () => editor.copyActor(actor.id)],
      ['Löschen', () => (dialog.value = { kind: 'delete', actor })],
    ];
    const entries = computed(() =>
      editor.actors.map((actor) => {
        const shown = editor.show(lookOf(actor, 'down'));
        return { actor, sign: shown && signOfTile(shown.tileset.tiles[shown.index], shown.tileset) };
      }),
    );
    /** Who is played after deleting the player. */
    const heir = computed(() => {
      const { id } = dialog.value.actor;
      return id === editor.player?.id ? editor.actors.find((actor) => actor.id !== id) : undefined;
    });
    return { editor, dialog, close, menuOf, entries, heir };
  },
  template: `
    <nav class="panel tilesets" aria-label="Figuren">
      <h3>Figuren</h3>
      <div v-for="{ actor, sign } in entries" :key="actor.id" class="entry" :class="{ on: actor.id === editor.actor.id }">
        <button type="button" class="entry-button" :aria-current="actor.id === editor.actor.id" :title="actor.name"
          @click="editor.chooseActor(actor.id)">
          <span class="sign"><TilePicture v-if="sign" v-bind="sign" :palette="editor.palette"/></span>
          <span class="entry-name">{{ actor.name }}</span>
          <PixelIcon v-if="actor.id === editor.player?.id" name="star" class="small" role="img" :aria-hidden="false" aria-label="Spielfigur"/>
        </button>
        <MoreMenu v-if="actor.id === editor.actor.id" dots :entries="menuOf(actor)" :label="'Mehr zu ' + actor.name"/>
      </div>
      <RpgButton @click="dialog = { kind: 'new' }"><PixelIcon name="plus"/>Neue Figur</RpgButton>
      <p class="muted layer-note">Die Figur mit dem Stern spielst du selbst.</p>
    </nav>

    <NameDialog v-if="dialog?.kind === 'new'" title="Neue Figur" action="Anlegen"
      @close="close" @done="(name) => { close(); editor.newActor(name); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Figur umbenennen" action="Übernehmen" :start="dialog.actor.name"
      @close="close" @done="(name) => { editor.renameActor(dialog.actor.id, name); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Figur löschen?" @close="close">
      <p>„{{ dialog.actor.name }}“ wird gelöscht. Die Tiles bleiben.<template v-if="heir"> Danach spielst du „{{ heir.name }}“.</template></p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteActor(dialog.actor.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};
