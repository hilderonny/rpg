# M2a: Saving by button, simpler tileset editor, world editor

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0025, 0028, 0031, 0033, 0034, 0039, 0043, 0044, 0046, 0047.
2. `docs/architecture/overview.md`, `data-model.md`, `editor.md`.
3. `plans/M2-mockups/`: `welt.png`, `neu.png`, `ebene.png`, `verlassen.png`. Icons and example world are drawn in `scene.js` there.
4. Baseline: `git config core.hooksPath` gives `.githooks`, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Look | The mockups are binding, in the style of the app. Without "Begehbarkeit", "Startpunkt" and "Testen": these come with M2b |
| Tileset editor | Looks as before, minus "1 Tile", "Großes Motiv", stamps, undo and redo (0043, 0046). Its selection tool stays |
| Saving | Button "Speichern", gold while there are unsaved changes, also Strg+S. One button for worlds and tilesets together (0046) |
| Layers | Any number; exactly one carries the characters (0044) |
| Cell | Tile and animation: count and duration, 250 ms by default (0031) |
| World size | Number fields with defaults 40 × 30 and 16 × 16, no presets (0047) |
| World tools | Stift, Füllen, Rechteck, Pipette. No selection, no undo. "Leer" in the tile list empties cells |
| Device | PC from 1100 px width, as before |

## 2. Target state

### Data (`app/domain/game.js`)
```js
/** @typedef {{ tilesetId: string, tileId: string, count: number, duration: number }} Cell  count 1..16, duration 50..5000 ms */
/** @typedef {{ id: string, name: string, opacity: number, driftX: number, driftY: number, cells: (Cell|null)[] }} Layer  opacity 0..100, drift -200..200 pixels per second, cells row by row */
/** @typedef {{ id: string, name: string, width: number, height: number, cellWidth: number, cellHeight: number, layers: Layer[], characterLayerId: string, passage: Uint8Array }} World  layers bottom first */
/** @typedef {{ worldId: string, x: number, y: number }} Start */
// Game: { id, name, palette, tilesets, worlds: World[], start: Start|null }; stamps are gone
```
- `passage` has one byte per cell: 1 blocked, 2 closed upwards, 4 right, 8 down, 16 left; 0 = free. `passage` and `start` are part of the format now and only used from M2b on, so that M2b needs no migration.
- Cells are never modified, equal neighbours may share one object. A cell is valid if its tileset is for worlds and has the cell size of the world.
- The file stores per layer the list of different cells and an index per position (0 = empty) as base64 of 16 bits little endian; `passage` as base64. `toBase64` must work for 40,000 cells (no spread of long arrays).
- File version 2: migration drops `stamps`, adds `worlds: []` and `start: null`. IndexedDB version 2 does the same with stored games in `onupgradeneeded`; an untouched example game (`modifiedAt` 0) is replaced by the new one.

### Saving
- `ui/workspace.js` holds the working copy of the open game, shared by both editors: `game`, `change(edit)`, `isChanged`, `save()`, `discard()`. `isChanged` compares by reference with the saved game.
- The status text "Gespeichert" goes. Without changes the button is plain and disabled.
- Leaving the page of the game, "Exportieren" and closing the window with unsaved changes ask (`verlassen.png`; the browser's own question when closing). After "Speichern" or "Verwerfen" the wanted action goes on; a failed save stays on the page with the working copy intact.
- Changing between worlds, tilesets and the two editors never asks.
- Another window saved the same game: without own changes take it over; with own changes keep them, and "Speichern" asks before overwriting.
- `storage/autosave.js` goes. Actions on the start screen write at once.
- Below 1100 px the working copy stays, as before.

### World editor
- "Welten" and "Tilesets" in the head line switch the editor. "Welten" is first; without a tileset for worlds it leads to "Tilesets" with a friendly hint. Without a world: a panel like the first start of the tileset editor, with "Neue Welt".
- Worlds: create, and in the menu rename, change size, duplicate, delete (asks). Changing size: four number fields, fields to add or remove at each side (negative removes); layers, `passage` and `start` move along, a start outside is dropped. The dialog says when painted cells are lost.
- A new world has the layers "Boden", "Objekte" (characters) and "Wipfel".
- Layers: listed top first. Eye hides in the editor only, not stored. Dragging sorts. "+ Ebene" adds above the chosen one. Dialog `ebene.png` through the menu: name, characters move here, opacity, own movement. The character layer has no own movement and cannot be deleted; choosing another moves the mark, and that layer stands still from then on.
- Painting acts on the chosen layer. Painting on a hidden layer shows it.
- Pen without gaps on fast strokes; fill replaces connected equal cells; rectangle is filled, with preview while dragging; picker takes tile and animation from the topmost visible cell and chooses its layer, also with Alt in every tool. Keys B, F, R, I as in the tileset editor.
- Tile list: buttons for all fitting tilesets, "Leer" first, chosen tile and animation steps marked. No fitting tileset: hint with the needed size.
- Right side: tile, count (limited by the tiles that follow), duration. The setting is used for the next cells painted; painting with another count over a cell replaces it.
- View: zoom 100, 200, 300, 400 % with buttons and Strg+wheel around the pointer; move with wheel, Shift+wheel, middle mouse button or space and dragging. Grid on or off. "Andere Ebenen abblenden" shows the others at 30 %. Every icon button has a tooltip that says what it does.
- Animations run in the editor in a common beat; drifting layers stand still there.

### Tileset editor
- Deleting a tile or tileset used in worlds asks and says in which; the cells become empty. Sorting or deleting that changes a used animation asks too.

### Example game
A world like `scene.js` (house, trees, pond, cliff, campfire, path, clouds that drift) with the tiles door and cliff added, `passage` and `start` filled in, so that M2b has something to walk on. Cliff per 0045.

## 3. Steps
1. Remove stamps, motifs, undo (`domain/history.js`, `ui/motif-panel.js`, parts of `domain/tileset.js`, `ui/editor.js`, `ui/leaving.js` use, tests). Data types, file version 2, database version 2. Tests first.
2. `ui/workspace.js`, save button, question, conflict with another window; remove autosave.
3. `domain/world.js`: worlds, layers, resize, pen, fill, rectangle, used tiles. `domain/animation.js`: tile of a cell at a time.
4. `ui/world-canvas.js`: draws visible cells only, tiles cached per tileset and palette; also used by the game later, so no editor parts in it (grid and frames in an overlay).
5. `ui/world-editor.js` with panels for worlds, layers, tile list, tile settings; dialogs. Share list, tool bar and dialogs with the tileset editor where they are equal.
6. Example world. `npm run precache`.
7. Try it as a hurried user: reload with unsaved changes, back button, two windows, save twice quickly, delete the open world, narrow window with unsaved changes, import a version 1 file, start with a version 1 database.

## 4. Tests
- `file`: version 1 with stamps opens without them; everything new survives export and import; `breakages` for cells with unknown tile, wrong size, bad index, missing character layer, start outside.
- `world`: pen without gaps, fill stops at other cells and at the border, resize on each side keeps the content in place and moves start and passage, exactly one character layer after every operation, order of layers.
- `world`: deleting a tile or tileset empties its cells in all worlds; affected animations are found.
- `animation`: common beat, count 1, count beyond the end of the tileset.
- `workspace` logic without Vue where possible: changed, saved, discarded, conflict.
- `example`: valid game, round trip.

## 5. Docs
- `docs/architecture/`: `data-model.md`, `overview.md` (state, saving), `editor.md` (without undo and motifs), new `world-editor.md`, index row, `testing.md` (autosave).
- `README.md`: section on worlds with a picture, saving, no large motifs. `docs/glossary.md`, `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900 and 1920x1080, matches the mockups
- [ ] Painting and moving stay fluid in a world of 200 × 200 with five layers
- [ ] No word about stamps, motifs or undo left in app and current docs
- [ ] Nothing is lost or saved without the user's decision in the cases of step 7
- [ ] Docs and `docs/status.md` updated in the same commit
