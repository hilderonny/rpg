# M6b: Dialogues

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0022, 0067, 0068, 0069.
2. `docs/architecture/`: `objects.md`, `characters-in-worlds.md` (from M6a), `data-model.md`, `game-view.md`.
3. `plans/M6-mockups/`: `dialog.png`, `spiel.png`.
4. Affected files: `app/domain/{game,logic,template,actor,play,save,file,example}.js`, `app/storage/db.js`, `app/ui/{logic-block,logic-slots,logic-state,logic-editor,actor-*,world-map,game-view}.js`, `styles.css`.
5. Baseline: M6a done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Question | Block "Frage" with one to four answers, each with its own blocks (0068) |
| Speaker | The name of the placed character whose rule shows the text; objects show none (0068) |
| Memory | Properties of the player character, known in every world (0068) |
| Look | As in the mockups; supply with "Frage …" after "Zeige …" |
| Details | 0069 |
| Not in M6b | Portraits, a speaking player character, letters appearing one by one, texts with values in them, quests, items |

## 2. Target state

### Data
```js
/** @typedef {{ id: string, text: string, blocks: Block[] }} Answer  id unique within its block */
/** @typedef {{ id: string, kind: 'ask', text: string, answers: Answer[] }} AskBlock */
// Save.party: { actorId: string, values: Record<string, boolean|number> }[]
```
- `MAX_ANSWERS = 4`, `MAX_ANSWER = 40` characters.
- Branches of a block get a common access: `branchesOf(block)` gives keys ("then", "else", or ids of answers), `blocksIn(block, key)` and `withBlocks(block, key, blocks)` read and replace. Nothing else reads `block[branch]`. `Place.branch` becomes `string|null`.
- Target `'player'` also in "if" and "set". It has `facing` and its own properties, not `visible`. `thingOfTarget` finds the player character for it, so it needs the game instead of `things`.
- File version 9, database version 8: party members get `values: {}`.

### Player character (`actor.js`, `template.js`)
- `setPlayer` and `removeActor`: properties of the old player character that blocks with the target 'player' use, and that the new one lacks, are added to the new one with the same id, name and beginning. Without any character left these blocks lose their property.
- Deleting such a property counts and cleans the blocks of all worlds, as for objects.

### Running
- `Play.values`: values of the player character. At the beginning those of its template.
- "Setze" with 'player' starts no rules, because its own logic does not run. `facing` turns the player if it stands, else `busy`.
- "say" and "ask" stay the first block of `rest` while they are open; `waitsFor` is `'text'`. `interact(game, play, answerId)` drops the block, for "ask" it puts the blocks of the answer in its place. `Play.text` stays the text of the open one.
- `speechOf(game, play)` gives `{ name: string|null, text, answers: { id, text }[] }|null` for the view; answers without a text are left out.
- "ask" without a text and without visible answers is skipped. With visible answers `interact` without a valid `answerId` changes nothing.

### Save
- The open run goes to the front with `waitsFor: null`; its block is still there, so `withText` no longer builds one. Resuming opens "say" and "ask" before the first picture.
- `party[0].values` holds only what differs from the template; unknown or wrong ones are ignored on resuming.

### Editing
- `FRESH.ask`: empty text, answers "Ja" and "Nein". Lines "Frage [Text]", per answer "Antwort [Text]" with ✕ (not for the last one) and its list, at the end "+ Antwort" while there are fewer than four.
- Target menu in template editors: "Dieses" or "Diese Figur", "Spielfigur", groups. In the world editor the button "Spielfigur" beside the aim also for "Falls" and "Setze". If the player character has no properties of its own, the menu of properties shows only "Blickrichtung".
- Dragging: `placeAt` finds lists of any key; between two answers the nearest list counts.
- The view "Logik" of the player character shows its properties with the hint from `dialog.png`.

### Game view
- Name tag on the text box, answers above it on the right, as in `spiel.png`. At 390x844 long answers wrap and nothing covers the text.
- Answers are buttons. The arrows and W/S move the choice (starting with the first), A, Space and Enter take it; a tap takes an answer directly. While answers are open the cross stays visible for touch only if it does not cover them; otherwise tapping is enough.
- A press that chose an answer must not steer, speak or close the next text. Held keys do not choose: only a fresh press counts, and only after the question was visible for 200 ms, so that nobody answers by accident when closing texts quickly.
- The text box keeps `role="status"`; the answers get the focus ring of the app.

### Example game
- The dialogue of `dialog.png`: property "hilft" of the hero, "Dorfälteste" asks, the chest at the fence answers differently once the hero helps, and then she thanks (second property "Truhe gefunden").

## 3. Steps
1. Branch access, `ask`, data, `file.js`, `db.js`, with tests. Commit.
2. Player properties: `actor.js`, `template.js`, `play.js`, `save.js`, with tests.
3. `ask` while playing, `speechOf`, with tests. Commit.
4. Editors: block, answers, targets.
5. Game view, example game, `npm run precache`.
6. Try it as a hurried user: tap wildly through a dialogue; hold a direction and A during a question; close the tab with an open question; nested questions; delete an answer with blocks; delete a used property; star another character; undo by not saving; play the dialogue on the phone in both orientations.
7. Review with a subagent (0007).

## 4. Tests
- `logic`: insert, move, remove, `nextPlace`, copy and limits inside answers; a block cannot move into its own answer.
- `play`: each answer runs its blocks, then the chain goes on; invalid answer; skipped questions; values of the player seen from two worlds; name of character, renamed character and object.
- `save`: open question survives; player values, unknown property, other player character.
- `file`: round trip, version 8 becomes 9, `breakages` for `ask`, answers and party values.
- `actor`: changing and deleting the player character keeps or cleans properties.
- `example`: the story can be played to its end by a test.

## 5. Docs
- `docs/architecture/`: `objects.md`, `characters-in-worlds.md`, `data-model.md`, `game-view.md`. `docs/glossary.md`: Frage, Antwort, Eigenschaft der Spielfigur. `README.md`, `docs/status.md`.
- Own assumptions: one new file in `docs/decisions/`.

## 6. Acceptance
- [x] `npm run check` green
- [x] Checked in the running app at 1440x900, 390x844 and 844x390, matches the mockups
- [x] The dialogue of `dialog.png` can be built by hand and played with touch and with keys alone
- [x] A save made with M6a still works after the upgrade
- [x] Docs and `docs/status.md` updated in the same commit
