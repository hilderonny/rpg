# M11: Dialogue design per game

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0034, 0068, 0073, 0074.
2. `docs/architecture/`: `data-model.md`, `game-view.md`, `editor.md`, `actor-editor.md`.
3. `plans/M11-mockups/`: `design.png`, `spiel.png` (approved, binding), `mockup.html` for sizes and the pixels of both frames.
4. Affected files: `app/domain/{game,file,tileset,play,example}.js`, `app/storage/db.js`, `app/ui/{game-page,game-view,color-panel,editor,texts,tile-strip}.js`, `styles.css`. New: `app/domain/{design,pages}.js`, `app/art/frames.js`, `app/ui/{design-editor,speech-box}.js`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Frame, colours, font, two lines, no name | 0073 |
| Details | 0074 |
| Two fields per text (added while building) | 0075, 0076 |
| Look | As in the mockups |
| Not in M11 | Design of cross, button A, "‹ Spiele"; several frames per game; animated frames; portraits; letters one by one |

## 2. Target state

### Data
```js
/** @typedef {{ tilesetId: string, tileId: string }} FrameTile */
/** frame: nine, row by row. Colours: palette slot, null = standard. @typedef {{ frame: (FrameTile|null)[], textSlot: number|null, markSlot: number|null, font: 'round'|'pixel' }} Design */
// Game.design: Design
```
- `design.js`: `createDesign()` (all null, 'round'), `setFrameTile`, `clearFrame`, `editDesign`, `hasFrame`, `framesWithTile`, `emptyFrame(game, tilesetId, tileId)`, `readableOn(color)` (black or white).
- Rules: exactly nine fields; tiles belong to a world tileset of 16x16; slots 0 to 63.
- `emptyEverywhere` in `tileset.js` also empties the frame. `lossOf` and `lossText` say so before a tile or tileset is deleted.
- File version 11, database version 10: `addDesign` as shared step. Saves stay as they are.

### Splitting texts
- `pages.js`: `pagesOf(text, fits)` is pure; `fits(part)` is injected and says whether the part needs at most two lines. It breaks at spaces, and a word that is too long alone inside the word. Joined parts give the text again, without the spaces at the breaks. An empty text gives one empty part. Search by halves, `MAX_TEXT` must not cost a frame.
- `pageAt(pages, offset)`: part with that character, for turning the phone.

### Game view
- `speech-box.js` shows a `speech` with a `design`, for the game and for the preview. It measures with an invisible element of the same width and font, again after resizing and once fonts are loaded.
- `Play` knows nothing about parts: the view calls `interact` only on the last one. `speechOf` loses `name`. A text holds at most one line break, `linesOf` and `withLine` in `logic.js` (0075).
- An arrow shows that more follows, on every part but the last. The last part of a text without answers has none.
- `READING` counts from the moment the answers appear. A held key does not turn parts; one press is one part.
- Own frame: a canvas behind the text, 2 CSS pixels per tile pixel, width and height in whole tiles. Dialogue: 3 tiles high, as wide as fits, at most 20 tiles. Choice: as many tiles as its answers need, answers stay at least 44 px high. Low phones keep two answers beside each other.
- Without own frame the CSS frame stays, also two lines high.
- `role="status"` announces each part.

### Area "Design"
- Fifth tab after "Tilesets". Left the nine fields and "Standardrahmen", in the middle the preview (scene of the first world, else plain ground, with question and answers), right colours and fonts, below `TileStrip` with world tilesets of 16x16.
- `TileStrip` without animation: `count` 1; "Leer" empties the field.
- A colour opens the 64 colours and "Standard". Take the palette grid out of `color-panel.js` as a component of its own, used by both.
- The preview follows changes at once, also of tiles and palette. "Speichern" works as everywhere.
- Without a fitting tileset the strip leads to the tilesets, as in the character editor.

### Example game
- Tileset "Rahmen" (16x16, 18 tiles) from `app/art/frames.js`, in colours of the palette; design: wooden frame, dark brown text, orange mark.
- Texts name the speaker. One text of the "Dorfälteste" is long enough for two parts on a phone.

## 3. Steps
1. Data, `design.js`, `file.js`, `db.js`, `tileset.js`, with tests. Commit.
2. `pages.js` with tests; `speechOf` without name.
3. `speech-box.js`, game view. Commit.
4. Area "Design", palette grid, texts before deleting.
5. Example game, `npm run precache`.
6. Try it as a hurried user: tap wildly through a long question; hold A; turn the phone in the middle of a text; words of 60 letters; four answers of 40 characters at 390x844 and 844x390; delete a used tile and its tileset; change a palette colour in use; light text on a light frame; leave without saving.
7. Review with a subagent (0007).

## 4. Tests
- `design`: nine fields, setting and emptying, deleting tile and tileset, `readableOn`.
- `pages`: short, exact, long, one long word, many spaces, empty; joining gives the text; `pageAt`.
- `file`: round trip, version 10 becomes 11, `breakages` for number of fields, dead tile, tile of another size or usage, slot, font.
- `play`, `save`, `example`: adapted to `speechOf` without name.

## 5. Docs
- `docs/architecture/`: `data-model.md`, `game-view.md`, a short `design.md` with index row. `docs/glossary.md`: Design, Rahmen, Hervorhebung. `README.md`, `docs/status.md`.
- Own assumptions: one new file in `docs/decisions/`.

## 6. Acceptance
- [x] `npm run check` green
- [x] Checked in the running app at 1440x900, 390x844 and 844x390, matches the mockups
- [x] A frame can be painted, chosen and seen in the test run, with touch and with keys alone
- [x] A game from before M11 looks the same, except for two lines and the missing name
- [x] Docs and `docs/status.md` updated in the same commit
