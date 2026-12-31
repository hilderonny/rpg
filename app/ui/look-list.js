// Above the cross: the looks of the character. The first one counts at the beginning, blocks switch.
import { computed, shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { useActorEditor } from './actor-state.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog } from './base.js';
import { blocksLossText, countText } from './texts.js';

export const LookList = {
  components: { MoreMenu, NameDialog, RpgButton, RpgDialog },
  setup() {
    const editor = useActorEditor();
    /** The open dialog: { kind: 'new' | 'rename' | 'delete', actorId, look?, uses?, first? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);
    const open = (kind, fields = {}) => (dialog.value = { kind, actorId: editor.actor.id, ...fields });
    /** Asks only if something is lost with it. */
    function remove(look) {
      const { id, looks } = editor.actor;
      const uses = editor.usesOfLook(id, look.id);
      const isDrawn = Object.values(look.directions).some((cell) => cell !== null);
      if (uses.blocks || uses.placed || isDrawn) open('delete', { look, uses, first: looks.find((entry) => entry.id !== look.id) });
      else editor.deleteLook(id, look.id);
    }
    const menu = computed(() => {
      const { look, actor } = editor;
      return [
        ['Umbenennen', () => open('rename', { look })], ['Duplizieren', () => editor.copyLook(look.id)],
        ...(actor.looks.length > 1 ? [['Löschen', () => remove(look)]] : []),
      ];
    });
    return { editor, dialog, close, open, menu, blocksLossText, countText };
  },
  template: `
    <div class="row look-list" role="group" aria-label="Welches Aussehen">
      <span v-for="look in editor.actor.looks" :key="look.id" class="look-choice" :class="{ on: look.id === editor.look.id }">
        <RpgButton :gold="look.id === editor.look.id" :aria-pressed="look.id === editor.look.id" @click="editor.chooseLook(look.id)">{{ look.name }}</RpgButton>
        <MoreMenu v-if="look.id === editor.look.id" dots :entries="menu" :label="'Mehr zu ' + look.name"/>
      </span>
      <RpgButton @click="open('new')">+ Aussehen</RpgButton>
      <span class="space"></span>
      <span class="muted">{{ editor.look.id === editor.actor.looks[0].id ? 'Gilt am Anfang, Blöcke schalten um' : 'Leer: sieht aus wie „' + editor.actor.looks[0].name + '“' }}</span>
    </div>

    <NameDialog v-if="dialog?.kind === 'new'" title="Neues Aussehen" action="Anlegen" @close="close" @done="(name) => { close(); editor.newLook(name); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Aussehen umbenennen" action="Übernehmen" :start="dialog.look.name"
      @close="close" @done="(name) => { editor.editLook(dialog.actorId, dialog.look.id, { name }); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Aussehen löschen?" @close="close">
      <p>„{{ dialog.look.name }}“ wird gelöscht. Die Tiles bleiben.</p>
      <p v-if="dialog.uses.blocks">{{ blocksLossText(dialog.uses.blocks, 'Aussehen') }}</p>
      <p v-if="dialog.uses.placed">{{ countText(dialog.uses.placed, 'gesetzte Figur beginnt', 'gesetzte Figuren beginnen') }} dann mit „{{ dialog.first.name }}“.</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="editor.deleteLook(dialog.actorId, dialog.look.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>`,
};
