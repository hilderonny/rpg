import { shallowRef } from '../vendor/vue.esm-browser.prod.js';
import { latestSave } from '../domain/save.js';
import { pickText } from '../storage/files.js';
import { LandscapeBackdrop } from './backdrop.js';
import { MoreMenu, NameDialog, RpgButton, RpgDialog } from './base.js';
import { GameCard } from './game-card.js';
import { replacedSaveText } from './texts.js';
import {
  addGame, endSave, exportGame, findGame, findSave, games, importCopy, importGame, now, problem, readGameFile, ready, remove, rename,
  restoreExample,
} from './store.js';

export const StartScreen = {
  components: { GameCard, LandscapeBackdrop, MoreMenu, NameDialog, RpgButton, RpgDialog },
  setup() {
    /** The open dialog: { kind: 'new' | 'restart' | 'rename' | 'delete' | 'known', record?, content? } */
    const dialog = shallowRef(null);
    const close = () => (dialog.value = null);

    async function chooseFile() {
      try {
        const text = await pickText();
        if (text === null) return;
        const content = readGameFile(text);
        const record = findGame(content.game.id);
        if (record) dialog.value = { kind: 'known', record, content };
        else await importGame(content);
      } catch (error) {
        problem.value = error.message;
      }
    }

    async function restart(id) {
      if (await endSave(id)) location.hash = `#/spielen/${encodeURIComponent(id)}`;
    }
    /** Of the game on this device and that in the file. */
    const savesText = ({ record, content }) =>
      replacedSaveText(findSave(record.id)?.savedAt, latestSave(content.saves)?.savedAt, now.value);

    return {
      restart, savesText, dialog, close, chooseFile, games, ready, addGame, exportGame, importCopy, importGame, remove, rename,
      entries: [['Beispielspiel wiederherstellen', restoreExample]],
    };
  },
  template: `
    <LandscapeBackdrop/>
    <main class="start">
      <header class="start-head">
        <h1 class="logo">Meine Spiele</h1>
        <span class="space"></span>
        <div class="row">
          <a class="button" href="handbuch/" target="_blank" rel="noopener">Handbuch</a>
          <RpgButton @click="chooseFile">Spiel importieren</RpgButton>
          <MoreMenu :entries="entries" label="Mehr"/>
        </div>
      </header>
      <div v-if="ready" class="cards">
        <GameCard v-for="record in games" :key="record.id" :record="record"
          @restart="dialog = { kind: 'restart', record }" @rename="dialog = { kind: 'rename', record }" @delete="dialog = { kind: 'delete', record }"/>
        <button type="button" class="new-card" @click="dialog = { kind: 'new' }">
          <span class="plus" aria-hidden="true"></span>
          <h2>Neues Spiel</h2>
          <span>Deine nächste Geschichte</span>
        </button>
      </div>
      <p class="panel hint">Alles liegt nur auf diesem Gerät. Der Export nimmt das ganze Spiel samt Spielstand mit.</p>
    </main>

    <NameDialog v-if="dialog?.kind === 'new'" title="Neues Spiel" action="Anlegen"
      @close="close" @done="(name) => { addGame(name); close(); }"/>
    <NameDialog v-if="dialog?.kind === 'rename'" title="Umbenennen" action="Übernehmen" :start="dialog.record.game.name"
      @close="close" @done="(name) => { rename(dialog.record.id, name); close(); }"/>
    <RpgDialog v-if="dialog?.kind === 'restart'" title="Von vorn beginnen?" @close="close">
      <p>Dein bisheriger Spielstand bleibt als Merkpunkt erhalten. Du findest ihn im Editor unter „Testen“.</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton gold @click="restart(dialog.record.id); close()">Von vorn beginnen</RpgButton>
      </template>
    </RpgDialog>
    <RpgDialog v-if="dialog?.kind === 'delete'" title="Spiel löschen?" @close="close">
      <p>„{{ dialog.record.game.name }}“ wird samt Spielstand von diesem Gerät gelöscht. Nur eine exportierte Datei bringt es zurück.</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton @click="exportGame(dialog.record.id)">Exportieren</RpgButton>
        <RpgButton gold @click="remove(dialog.record.id); close()">Löschen</RpgButton>
      </template>
    </RpgDialog>
    <RpgDialog v-if="dialog?.kind === 'known'" title="Schon vorhanden" @close="close">
      <p>„{{ dialog.record.game.name }}“ gibt es auf diesem Gerät schon. Ersetzen überschreibt das Spiel samt Spielstand und Merkpunkten mit der Datei.</p>
      <p v-if="savesText(dialog)">{{ savesText(dialog) }}</p>
      <template #buttons>
        <RpgButton @click="close">Abbrechen</RpgButton>
        <RpgButton @click="importCopy(dialog.content); close()">Als Kopie</RpgButton>
        <RpgButton gold @click="importGame(dialog.content); close()">Ersetzen</RpgButton>
      </template>
    </RpgDialog>`,
};
