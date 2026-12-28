# M1b: Tileset editor

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0028, 0031, 0032, 0033, 0034, 0037, 0038.
2. `docs/architecture/overview.md`, `docs/architecture/data-model.md` (written in M1a).
3. `plans/M1-mockups/editor.png`, `motiv.png`, `neu.png`, `farbe.png`.
4. Baseline: M1a done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Look | The four mockups are binding. Finished look, not a plain first version (0034) |
| Colours | 64 RGBA palette slots per game; editing a slot recolours all tiles; slot 0 is the empty colour (0038) |
| Usage | Worlds and characters only (0037) |
| Tile list | One list, wrapped for display; new tiles at the end (0033) |
| Animation | Preview only. The tile count belongs to the cell and is not stored in the tileset (0031) |
| Stamps | Made from a large motif, tiles only. Cell properties and layers come with the world editor (M2) |
| Device | PC with mouse and keyboard. Below 1100 px width a friendly hint offers export and the way back |
| Not in M1b | Image import, zooming, brush sizes, stamps from existing tiles |

## 2. Target state
The owner creates tilesets, paints tiles and large motifs, tries out animations and edits the palette. Everything is saved and undone reliably.

### Tools
| Tool | Key | Behaviour |
|---|---|---|
| Stift | B | paints the chosen colour, without gaps on fast strokes |
| Radierer | E | paints slot 0; the right mouse button erases with the pen too |
| Füllen | F | fills connected pixels of the same colour |
| Linie | L | preview while dragging |
| Rechteck | R | filled; with Shift only the outline |
| Pipette | I | takes the slot of a pixel; Alt does so in every tool |
| Auswahl | M | choose a rectangle, drag to move, Entf clears, Strg+C, Strg+X and Strg+V also between tiles |

- Spiegeln mirrors left to right, Drehen turns by 90° clockwise; both act on the selection, else on the whole area. Drehen is off when the area is not square.
- Rückgängig and Wiederholen (Strg+Z, Strg+Y): 100 steps per tileset for painting, tile list, stamps and palette. A stroke is one step.
- Tooltips name tool and key.

### Tilesets and tiles
- "Neues Tileset": name, usage, tile size. Choosing a usage suggests 16 × 16 or 16 × 32. Own size: 8 to 64 per side. The size is fixed afterwards. A new tileset starts with one empty tile.
- Rename and delete a tileset through a menu on its entry. Delete asks first and names the stamps that go with it.
- Tile: "+ Tile" appends, "Duplizieren" inserts right behind the original (handy for animation steps), "Löschen" removes; dragging reorders. Stamps refer to tile ids, so reordering never breaks them. Deleting a tile used in a stamp asks first and removes it from the stamp.

### Colours
- 8 × 8 slots. A click chooses, "Ändern" opens the dialog of `farbe.png`: sliders and number fields for R, G, B and A, a hex field for `#rrggbb` or `#rrggbbaa`, old and new side by side. A line says in how many tiles the colour is used; they change live and return on "Abbrechen".
- Transparent and half-transparent slots show a checkerboard behind the colour.

### Preview
- World tileset: small scene with grass, path, tree and characters from `app/art/`, the tile in the middle. Character tileset: the tile stands on the path. Drawn with the art's own colours, only the tile uses the game's palette.
- Animation: count 1 to 16, limited by the tiles that follow; 250 ms per tile. Following tiles are marked in the list.

### Large motif
- 1 to 8 tiles per side. "Als Stempel übernehmen" cuts it into tiles, appends them and creates the stamp. Parts that contain only slot 0 give no tile and no stamp cell.
- A click on a saved stamp opens it; saving updates its tiles in place. Rename and delete through its menu; deleting a stamp keeps its tiles.
- Leaving an unsaved motif asks first.

## 3. Steps
1. `app/domain/paint.js`: pen line, fill, line, rectangle, mirror, rotate, copy and paste on `{ width, height, pixels }`; returns new pixel arrays. Tests first.
2. `app/domain/tileset.js`: tileset, tile and stamp operations, motif cut and join, colour usage. `app/domain/history.js`: undo and redo.
3. `app/ui/`: tile renderer (pixels + palette → canvas, cached per tile), painting area with pointer events, tool bar with the pixel icons of `art.js`.
4. Tile list, palette, preview, dialogs, large motif.
5. Replace the read-only game page of M1a. Extend `precache.json`.
6. Try it in the browser: paint a four-step animation and a 3 × 4 motif, edit a colour, reload, export, import.

## 4. Tests
- `paint`: each function incl. borders, fast strokes without gaps, fill stops at other slots (compares slots, not colours), rotating four times and mirroring twice give the original.
- `tileset`: order and ids after insert, duplicate, delete and reorder; motif cut → join is identical; empty parts skipped; deleting a used tile cleans the stamp.
- `history`: undo and redo restore the exact state; limit of 100; a new step clears redo.
- `file`: a game with every new element survives export and import.

## 5. Docs
- `docs/architecture/`: new `editor.md` (tools, history, rendering), `data-model.md` if fields change.
- `README.md`: picture of the editor. `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900 and 1920x1080, matches the mockups
- [ ] Painting stays fluid on an 8 × 8 motif of 16 × 16 tiles
- [ ] Nothing is lost when the page is closed right after a stroke
- [ ] Docs and `docs/status.md` updated in the same commit
