# M16a: Manual, frame and tutorials

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0095, 0040.
2. `docs/architecture/overview.md`, `docs/architecture/testing.md`, `docs/glossary.md` (words of the interface).
3. `plans/M16-mockups/` (approved, binding): `seite.png` and `handbuch/` (sample page, look, tone), `editor-hilfe.png` (button "?"), `render.cjs` (how pictures with numbers are made; takes the steps of the sample page).
4. Affected files: `tools/precache.mjs`, `app/ui/game-page.js`, `app/ui/start-screen.js`, `app/ui/styles.css`, new `app/handbuch/`, `tools/manual.mjs`, `tests/unit/manual.test.mjs`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Form, place, pictures, README | 0095 |
| Look and tone | As in the mockups: "du", short sentences, names of buttons in bold exactly as in the app |
| Split | M16a: frame and the groups "Loslegen" and "Tutorials". M16b: "Nachschlagen", "Beispiele", README |
| Not in M16 | Search, translations, videos, print layout, manual for playing on its own |

## 2. Target state

### Files
```
app/handbuch/index.html            Der Editor im Überblick
app/handbuch/erstes-spiel.html     Dein erstes Spiel
app/handbuch/wegweiser.html        Einen Wegweiser aufstellen (the sample page)
app/handbuch/hebel-und-tuer.html   Ein Hebel öffnet eine Tür
app/handbuch/haus-betreten.html    Ein Haus betreten
app/handbuch/um-hilfe-bitten.html  Jemand bittet um Hilfe
app/handbuch/schluessel-und-truhe.html  Schlüssel und Truhe
app/handbuch/schwimmen-und-springen.html  Schwimmen und springen
app/handbuch/seiten.js             list of groups and pages; draws the navigation and the button "Weiter"
app/handbuch/stil.css              look, fonts from ../fonts/
app/handbuch/bilder/<page>-<n>.png
```
- `seiten.js` is the only place with the order and titles: `export const GROUPS = [{ name, pages: [{ file, title }] }]`. It imports nothing and touches `document` only if there is one, so that the test can import it. Pages that do not exist yet are not listed. Every page has an empty `<nav>` and works without script except for the navigation; `index.html` also links to all pages in its text.
- Every page links back to the app (`../`).

### Content
| Page | The reader does | Learns |
|---|---|---|
| Überblick | looks around | start screen, the six areas, world editor with numbers on its parts, saving |
| Dein erstes Spiel | new game: paint a few tiles, make a world, lay ground, block cells, make a character, set the flag, test, save | the whole way once, without logic |
| Wegweiser | as in the mockup | object, "Wenn", "Zeige", placing |
| Hebel und Tür | a door and a lever that opens it | own property, "Falls … sonst", "Setze", "sich ändert", clicking a target in the world |
| Haus betreten | a room and the way back | second world, "Öffne Welt", choosing a goal, "betreten" |
| Um Hilfe bitten | a villager asks, remembers the answer and reacts | placing a character, "Frage", answers, property of the player character |
| Schlüssel und Truhe | a chest that opens only with a key | item, "Gib", "Nimm", "Falls … mindestens 1" |
| Schwimmen und springen | water and a gap that need fins and boots | "angestoßen", "Lass darauf", jumping, looks, properties granted by items |

Except for "Dein erstes Spiel" all start in the untouched example game, independent of each other. Each ends with a test run and one idea to go on.

### Pictures
- `node tools/manual.mjs [page …]` starts the server itself, performs the steps of the named pages (without names: all) in a fresh browser profile and writes their pictures. One function per page. It fails if a step fails, and checks in the test run that the promised thing happened (text shown, door open, other world).
- Playwright is not a dependency: `createRequire`, with a clear message if it is missing.
- 1440 x 900, two pixels per point; cut to what matters. Numbers as in `render.cjs`, placed so that they hide no text.

### App
- Button "?" with the title "Handbuch" at the right end of the bar, as in `editor-hilfe.png`; on the start screen a button "Handbuch" before "Spiel importieren". Both are links with `target="_blank"` and `rel="noopener"`, relative: `handbuch/`. Nothing may wrap in the editor bar at 1100 px.

### Offline copy
- `expectedPrecache` leaves out `handbuch/`; `appFiles` keeps listing it, so the test for external URLs covers it.

## 3. Steps
1. `seiten.js`, `stil.css`, sample page, precache, tests. Commit.
2. `tools/manual.mjs` with the sample page, then page by page: script first, then the text from what really happened.
3. Overview, buttons in the app.
4. Read every page once at 1280 and 390 px. `npm run precache`, docs.

## 4. Tests
`tests/unit/manual.test.mjs`:
- Pages listed in `seiten.js` and HTML files are the same; `<title>` and `<h1>` equal the listed title.
- Every picture that a page uses exists and has an alt text; every picture is used.
- Relative links between pages lead to existing files.
- The precache holds nothing of `handbuch/`.

## 5. Docs
New `docs/architecture/manual.md` (pages, pictures; changing the interface means running the script for the affected pages and reading their text) with a row in the index; `overview.md` folder table; `testing.md`; glossary row "Handbuch"; `docs/status.md`.

## 6. Acceptance
- [x] `npm run check` green
- [x] `node tools/manual.mjs` runs through without error
- [x] Links in the running app checked, also below 1100 px
- [x] Docs and `docs/status.md` updated in the same commit
