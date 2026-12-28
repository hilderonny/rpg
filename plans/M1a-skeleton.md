# M1a: Skeleton

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0014, 0016, 0019, 0033, 0034, 0036, 0037, 0038.
2. `plans/M1-mockups/spiele.png` and its code (`mockup.html`, `art.js`), `docs/meta/github-pages.md`.
3. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Look | `plans/M1-mockups/spiele.png` is binding: pixel landscape, game cards, chunky buttons, fonts Jersey 15 (titles) and Nunito (text). Lively: drifting clouds, flickering campfire, buttons that press down; still with `prefers-reduced-motion` |
| Dark mode | none (0036) |
| Technology | Vue 3 as one vendored file, no build (0019). Types in JSDoc. No runtime dependency besides Vue |
| Games | Several games side by side, one file per game, export contains game and saves (0014) |
| Example game | Supplied, appears on the first start, can be changed and deleted, can be restored under "Mehr" of the start screen |
| Import of a known game | Ask: "Ersetzen", "Als Kopie", "Abbrechen". Replace overwrites game and saves: the last import wins |
| Not in M1a | Painting tiles. "Bearbeiten" opens a page with the game's name and its tilesets as read-only pictures; M1b replaces it |

## 2. Target state
The app runs at `https://hilderonny.github.io/rpg/`, can be installed and works offline. The owner creates, renames, duplicates, deletes, exports and imports games on PC, tablet and phone.

### Folders
```
app/index.html, main.js, sw.js, precache.json, manifest.webmanifest, icons/
app/domain/     pure logic: game.js, palette.js, file.js, example.js
app/storage/    db.js (IndexedDB), files.js (download, file picker)
app/ui/         Vue components (template strings), styles.css, landscape.js
app/art/        tile art as code: pixel arrays with palette slots
app/vendor/     vue.esm-browser.prod.js with its licence and version
app/fonts/      woff2 files with licences (from plans/M1-mockups/fonts)
tools/serve.mjs static server for development
```
`app/domain/` and `app/art/` import nothing from the browser, `storage/` or `ui/`.

### Data
```js
/** @typedef {{ id: string, pixels: Uint8Array }} Tile                 width*height bytes, each a palette slot 0..63 */
/** @typedef {{ id: string, name: string, usage: 'world'|'character', tileWidth: number, tileHeight: number, tiles: Tile[] }} Tileset */
/** @typedef {{ x: number, y: number, tileId: string }} StampCell */
/** @typedef {{ id: string, name: string, tilesetId: string, width: number, height: number, cells: StampCell[] }} Stamp */
/** @typedef {{ id: string, name: string, palette: string[], tilesets: Tileset[], stamps: Stamp[] }} Game      palette: 64 x '#rrggbbaa' */
/** @typedef {{ id: string, gameId: string }} Save                      filled from M4 on */
/** @typedef {{ format: 'rpg-game', version: 1, game: object, saves: object[] }} GameFile   pixels as base64 */
/** @typedef {{ id: string, game: Game, modifiedAt: number, exportedAt: number|null }} GameRecord  local only */
```
- Default palette: the 64 colours in `plans/M1-mockups/mockup.html` (`PAL`), in that order; slot 0 is `#00000000`, all others are opaque (append `ff`).
- IndexedDB `hilderonny-rpg`, version 1, stores `games` (key `id`) and `saves` (key `id`, index `gameId`). The origin is shared with the owner's other Pages projects: database and cache names start with `hilderonny-rpg`, and only such caches are ever deleted.
- File name `<game name>.rpg.json`. `file.js` has `encodeGame`, `decodeGame` and a list of migrations by version. Decoding validates everything and returns German messages for: not a game file, damaged, newer version.
- Ids and the time are passed in (`createGame(name, newId)`), never read inside `domain/`.
- "Als Kopie" gives game and saves new ids; ids inside the game stay.

### Behaviour
- The app saves by itself: 500 ms after a change and on `pagehide`/`visibilitychange`. It asks for persistent storage (`navigator.storage.persist`) after the first change.
- A card shows a cover, name, last change and last export. Not exported for 7 days although changed: the export line is highlighted.
- The cover is a small landscape; mood (day, evening, night) and shape follow from the game's id. Later the first world replaces it.
- "Mehr" on a card: rename, duplicate, delete. Delete asks first and offers an export.
- Phone and tablet: cards in one or two columns, no horizontal scrolling at 360 px width.
- `sw.js`: network first with `cache: 'no-cache'`, cached copy when offline; `precache.json` lists all app files.

## 3. Steps
1. `tools/serve.mjs` (serves `app/`, correct MIME types, no caching), script `npm start`; `test:unit` (`node --test tests/unit/`) in `npm run check`. Add `npm start` to "Commands" in `CLAUDE.md` and stay within the limit.
2. `domain/`: palette, game, file with migrations. Tests first.
3. `art/` and `example.js`: port the tiles, campfire, tree, both characters from `art.js` to pure pixel arrays with palette slots. Colours not in the palette take the nearest opaque slot, empty pixels slot 0. The example game "Beispielspiel" has the tilesets "Dorf und Wald" (world, 16x16) and "Dorfbewohner" (character, 16x32) and the stamp "Großer Baum".
4. `storage/`.
5. `ui/`: styles and basic components (button, panel, dialog, text field), landscape, start screen, dialogs, read-only game page.
6. PWA: manifest with relative URLs, icons drawn from the campfire tile (192, 512, maskable), service worker.
7. Deploy job in `.github/workflows/check.yml` with `path: app` (0016).
8. Check in the browser at 1440x900, 820x1180 and 390x844, also offline and through one export and import.

## 4. Tests
- `file`: game → file → game is identical, including pixels; every broken input gives its message; a newer version is refused.
- `palette`: 64 valid, distinct RGBA values; slot 0 fully transparent.
- `example`: passes validation; tile sizes and slots are valid; stamp cells refer to existing tiles.
- `game`: create, rename, duplicate with new ids.
- `structure`: `domain/` and `art/` import nothing outside themselves; `precache.json` equals the files in `app/` (without `sw.js` and itself); no absolute or external URL in `app/` outside `vendor/`.

## 5. Docs
- `docs/architecture/`: `overview.md`, `data-model.md`, `testing.md`; replace the placeholders in the index. The data model moves there; later plans refer to it.
- `README.md`: link to the app, picture of the start screen, how to export and import.
- `docs/status.md`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at all three sizes, matches the mockup
- [ ] A game exported in one browser profile opens unchanged in another
- [ ] Works offline after the first visit
- [ ] The page is live on GitHub Pages, or the owner knows which setting is missing
- [ ] Docs and `docs/status.md` updated in the same commit
