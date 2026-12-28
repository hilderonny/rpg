// Questions before unsaved changes are lost or overwrite those of another window.
import { RpgButton, RpgDialog } from './base.js';
import { useWorkspace } from './workspace.js';

export const SaveQuestion = {
  components: { RpgButton, RpgDialog },
  setup: () => ({ workspace: useWorkspace() }),
  template: `
    <RpgDialog v-if="workspace.question?.kind === 'leave'" title="Änderungen speichern?" @close="workspace.answer('stay')">
      <p>In „{{ workspace.game.name }}“ gibt es Änderungen, die noch nicht gespeichert sind.</p>
      <template #buttons>
        <RpgButton @click="workspace.answer('stay')">Weiter bearbeiten</RpgButton>
        <RpgButton @click="workspace.answer('discard')">Verwerfen</RpgButton>
        <RpgButton gold @click="workspace.answer('save')">Speichern</RpgButton>
      </template>
    </RpgDialog>
    <RpgDialog v-if="workspace.question?.kind === 'outdated'" title="In einem anderen Fenster geändert" @close="workspace.answer('stay')">
      <p v-if="workspace.isGone">„{{ workspace.game.name }}“ wurde inzwischen gelöscht. Überschreiben legt das Spiel mit deinem Stand wieder an.</p>
      <p v-else>„{{ workspace.game.name }}“ wurde dort inzwischen gespeichert. Überschreiben ersetzt es durch deinen Stand, Verwerfen übernimmt den anderen.</p>
      <template #buttons>
        <RpgButton @click="workspace.answer('stay')">Weiter bearbeiten</RpgButton>
        <RpgButton @click="workspace.answer('discard')">Verwerfen</RpgButton>
        <RpgButton gold @click="workspace.answer('overwrite')">Überschreiben</RpgButton>
      </template>
    </RpgDialog>`,
};
