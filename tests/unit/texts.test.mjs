import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  animationText, blocksLossText, changeText, colorUseText, countText, exportText, fileTime, listText, lossText, needsExport, replacedSaveText, saveText,
} from '../../app/ui/texts.js';

const at = (day, hour, minute = 0) => new Date(2026, 11, day, hour, minute).getTime();
const NOW = at(28, 17);

test('last change', () => {
  assert.equal(changeText(at(28, 9, 5), NOW), 'Heute, 09:05');
  assert.equal(changeText(at(27, 23, 59), NOW), 'Gestern, 23:59');
  assert.equal(changeText(at(3, 12), NOW), '3. Dezember 2026');
});

test('time of a save', () => {
  assert.equal(saveText(at(28, 9, 5), NOW), 'Spielstand von heute, 09:05');
  assert.equal(saveText(at(27, 23, 59), NOW), 'Spielstand von gestern, 23:59');
  assert.equal(saveText(at(3, 12), NOW), 'Spielstand vom 3. Dezember 2026');
});

test('replacing a game names both saves', () => {
  assert.equal(replacedSaveText(undefined, undefined, NOW), '');
  assert.equal(replacedSaveText(at(28, 9), at(27, 9), NOW), 'Auf diesem Gerät: Spielstand von heute, 09:00. In der Datei: Spielstand von gestern, 09:00.');
  assert.equal(replacedSaveText(at(28, 9), undefined, NOW), 'Auf diesem Gerät: Spielstand von heute, 09:00. In der Datei: kein Spielstand.');
});

test('last export', () => {
  assert.equal(exportText(null, NOW), 'Noch nie exportiert');
  assert.equal(exportText(at(28, 1), NOW), 'Export heute');
  assert.equal(exportText(at(27, 23), NOW), 'Export gestern');
  assert.equal(exportText(at(25, 23), NOW), 'Export vor 3 Tagen');
});

test('reminder: changed and not exported for 7 days', () => {
  assert.equal(needsExport({ modifiedAt: 0, exportedAt: null }, NOW), false, 'untouched example');
  assert.equal(needsExport({ modifiedAt: at(28, 9), exportedAt: null }, NOW), true, 'never exported');
  assert.equal(needsExport({ modifiedAt: at(28, 9), exportedAt: at(25, 9) }, NOW), false, 'exported recently');
  assert.equal(needsExport({ modifiedAt: at(28, 9), exportedAt: at(20, 9) }, NOW), true, 'export too old');
  assert.equal(needsExport({ modifiedAt: at(10, 9), exportedAt: at(11, 9) }, NOW), false, 'unchanged since export');
});

test('singular and plural', () => {
  assert.deepEqual([1, 2].map((count) => countText(count, 'Tile', 'Tiles')), ['1 Tile', '2 Tiles']);
});

test('tileset editor', () => {
  assert.equal(colorUseText(4), 'Vier Tiles benutzen diese Farbe und ändern sich mit.');
  assert.equal(colorUseText(13), '13 Tiles benutzen diese Farbe und ändern sich mit.');
  assert.equal(colorUseText(0, true), 'Die Dialoge benutzen diese Farbe und ändern sich mit.');
  assert.equal(colorUseText(1, true), 'Ein Tile benutzt diese Farbe und ändert sich mit. Auch die Dialoge benutzen sie.');
  assert.equal(animationText(4), 'Vier Tiles im Wechsel, alle 250 ms');
  assert.deepEqual([['A'], ['A', 'B'], ['A', 'B', 'C']].map(listText), ['„A“', '„A“ und „B“', '„A“, „B“ und „C“']);
});

test('what gets lost with a tile or a tileset', () => {
  const none = { things: [], pictures: 0 };
  const [worlds, actors] = [[{ name: 'Tal' }], [{ name: 'Held' }]];
  assert.equal(lossText({ isTile: true, worlds: [], actors: [], looks: 0, ...none }), '');
  assert.equal(lossText({ isTile: true, worlds, actors: [], looks: 0, ...none }), 'Das Tile liegt in „Tal“. Die Felder dort werden leer.');
  assert.equal(lossText({ isTile: true, worlds: [], actors, looks: 1, ...none }), 'Das Tile gehört zu „Held“. Die Richtung dort wird leer.');
  assert.equal(lossText({ isTile: false, worlds: [], actors, looks: 4, ...none }), 'Seine Tiles gehören zu „Held“. Die Richtungen dort werden leer.');
  const use = { isTile: true, worlds: [], actors: [], looks: 0, things: [{ name: 'Tür' }], pictures: 2 };
  assert.equal(lossText(use), 'Das Tile ist Bild von „Tür“. Die Bilder dort werden leer.');
  const inFrame = { isTile: true, worlds: [], actors: [], looks: 0, ...none };
  assert.equal(lossText({ ...inFrame, fields: 1 }), 'Das Tile gehört zum Rahmen der Dialoge. Das Feld dort wird leer.');
  assert.equal(lossText({ ...inFrame, isTile: false, fields: 9 }), 'Seine Tiles gehören zum Rahmen der Dialoge. Die Felder dort werden leer.');
  assert.equal(lossText({ ...inFrame, buttons: 1 }), 'Das Tile gehört zu den Tasten im Spiel. Die Taste dort bekommt wieder das normale Aussehen.');
  assert.equal(blocksLossText(1, 'Ziel'), 'Ein Block hat danach kein Ziel mehr.');
  assert.equal(blocksLossText(1, 'Gegenstand'), 'Ein Block hat danach keinen Gegenstand mehr.');
  assert.equal(blocksLossText(3, 'Eigenschaft'), 'Drei Blöcke haben danach keine Eigenschaft mehr.');
});

test('time in the file name of an export', () => {
  assert.equal(fileTime(new Date(2027, 0, 5, 9, 7).getTime()), '2027-01-05-09-07');
});
