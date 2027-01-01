# M16b: Manual, reference and examples

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0095.
2. `docs/architecture/manual.md` (from M16a), `docs/glossary.md`, `README.md` (its text is the raw material).
3. `plans/M16-mockups/` and the pages of M16a for look and tone.
4. Affected files: `app/handbuch/`, `tools/manual.mjs`, `tests/unit/manual.test.mjs`, `README.md`, `docs/images/`.
5. Baseline: M16a done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Form, pictures, README | 0095 |
| Reference | One page per area of the editor, complete but short: what is there, what it does, limits, keys. No step-by-step; it links to the tutorial |
| Limits and defaults | Checked against the code (`app/domain/game.js`, `app/domain/logic.js`), not taken from memory |

## 2. Target state

Group "Nachschlagen":
| File | Title | Content |
|---|---|---|
| `tilesets.html` | Tilesets malen | tools and keys, palette, pasting and copying images, sorting, preview, tile sizes, worlds or characters |
| `welten.html` | Welten | size (up to 2000 x 2000), layers, footprints, animation, walkability, flag, moving and zooming the view |
| `objekte.html` | Objekte | template and placed object, picture, properties, own logic, back to the template |
| `figuren.html` | Figuren | directions, animation, looks, pace, star, large characters |
| `logik.html` | Alle Logikblöcke | every trigger and every block with picture, meaning and fields; dragging, deleting, keys |
| `gegenstaende.html` | Gegenstände | bag, text, granted properties, start amount |
| `design.html` | Design | dialogues, buttons |
| `testen-und-sichern.html` | Testen, spielen, sichern | test run, playing, keys, touch, save, export, import, replacing or copying, install |

Group "Beispiele", `beispiele.html`, "Fertige Logik zum Nachbauen": each with a picture of the finished logic, one sentence what it does and one how to change it: wandering about, walking a path, following, pushing a boulder, cliff to jump down, sign that says something else the second time, lever for several doors ("Alle …"), chest that gives something once.

- The script builds each example in the app, photographs the logic and tries it in the test run.
- Tutorials get links to the reference where a word appears that it explains.
- `README.md`: what the app is, link to app and manual, one picture, starting locally, state, licence. Pictures in `docs/images/` that nothing uses are deleted.

## 3. Steps
1. Reference pages, `logik.html` first. Commit.
2. Examples. Commit.
3. Links, README, docs, `npm run precache`.

## 4. Tests
`tests/unit/manual.test.mjs`: every label of `KINDS` in `app/ui/logic-block.js` (read as text, the file needs a browser) appears in `logik.html`, so a new block cannot be forgotten.

## 5. Docs
`docs/architecture/manual.md`, `docs/status.md`.

## 6. Acceptance
- [x] `npm run check` green
- [x] `node tools/manual.mjs` runs through without error
- [x] Nothing useful of the old README is missing in the manual
- [x] Docs and `docs/status.md` updated in the same commit
