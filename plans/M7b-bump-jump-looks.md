# M7b: Bumping, jumping, looks

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0048, 0052, 0060, 0080, 0081, 0082.
2. `docs/architecture/`: `objects.md`, `characters-in-worlds.md`, `game-view.md`, `actor-editor.md`, `data-model.md`.
3. `plans/M7-mockups/`: `anstossen.png`, `welt.png`, `figur.png`, `spiel.png` 3 and 4 (approved, binding); `items.js` for crevice and swimmers.
4. Affected files: `app/domain/{game,logic,template,actor,movement,play,save,file,tileset,example}.js`, `app/storage/db.js`, `app/ui/{actor-*,logic-block,logic-slots,logic-state,game-scene,game-view,placed-settings}.js`.
5. Baseline: M7a done, working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Water, gaps, cliffs are objects; walkability stays as it is | 0080 |
| Several named looks with their own step time | 0081 |
| Details | 0082 |
| Look | As in the mockups |
| Not in M7b | Running with a key or button; kinds of ground; pictures for jumping; characters that bump; automatic shadow |

## 2. Target state

### Data
```js
/** stepTime: ms per cell when the player steers. @typedef {{ id: string, name: string, stepTime: number, directions: Record<Direction, Cell|null> }} Look */
/** @typedef {{ id: string, kind: 'admit' }} AdmitBlock */
// Actor.looks: Look[], at least one, the first counts at the beginning
// Trigger.kind also 'bump'   MoveBlock.direction also 'ahead'   MoveBlock.manner: 'walk'|'jump'
```
- `stepTime` 50 to 2000, new ones 250. A new look begins empty, with the name typed.
- "Aussehen" is a fixed property `look` of characters, player included: type 'look', value the id of a look. "Setze … auf", "Falls … ist". Placed characters can begin with another one.
- Deleting a look empties the values of blocks that use it and removes it from placed ones; the last one cannot be deleted. `playWith`: values that the new player character lacks become empty; an empty value is skipped.
- `lookOf(actor, lookId, direction)`: the direction, else "down" of the same look, else the direction of the first look, else as 0052.
- File version 13, database version 12: `addLooks` as shared step: old `looks` become one look "Gehen" with 250 ms; "move" gets `manner: 'walk'`. Tiles in all looks count for deletion and animation warnings.

### Bumping
- `walk` finds the wanted cell closed: if an object there that is not walkable has rules with "bump", they start and `work` runs in the same tick, so swimming from cell to cell does not stutter. The world blocking the cell (0048) wins: then nothing starts.
- Once per push: the same object starts again only after the direction was released, or after the player has changed its cell. So a text does not reopen while the key is held.
- An "admit" block counts only in a run started by "bump", while the player stands beside the object looking at it: it starts a step onto its cell, past this object only. Otherwise it is skipped. "enter" and "leave" then come as always, "leave" of the old cell first.
- Leaving an object that is not walkable works already.

### Moving
- 'ahead': where the player looks; for a character with target other than the player: where it looks itself; for objects the direction of the player, so that a boulder can be pushed. Settled once, at the start.
- 'jump': cells between are not checked, only the goal must lie in the world and be free when it begins; otherwise it only turns. The goal is taken from the start on (`cellsOf`). No "enter" or "leave" in between. Drawn in an arc of `0.9 * cellHeight * sin`; in the air in front of everything on the layer of the characters. A saved jump goes on.
- The step of the player uses `stepTime` of its look; "Bewege" keeps its duration. The look changes at once, the time from the next step on.

### Save
- Looks of player and characters are stored when they differ from the beginning; unknown ones are ignored.
- The player on an object that is not walkable resumes there (`isAtPlayer` in `save.js` covers it; prove it by a test).

### Editor
- Character editor: a row with the looks and "+ Aussehen" above the cross; menu of the chosen one: rename, duplicate, delete. Right side: "Tempo" for the whole look. The cross in the middle walks with this time.
- Trigger "angestoßen" after "angesprochen"; block "Lass die Spielfigur darauf" after "Bewege …"; "Bewege" with "in Blickrichtung" and "gehend | springend". Objects can already be placed by dragging; the hint in the strip says so.

### Example game
- The pond of the example world becomes objects "Wasser", a crevice "Graben" crosses a side path that leads to a small extra. Flossen and Sprungstiefel can be found. Nothing needed before lies behind them. The hero gets the look "Schwimmen" with 400 ms.

## 3. Steps
1. Looks: data, migration, cleaning, with tests. Commit.
2. Bump, admit, ahead, jump, step time, save, with tests. Commit.
3. Editors.
4. Drawing, example game, `npm run precache`.
5. Try it as a hurried user: hold a direction against water with and without fins; swim across, turn, speak while swimming; reload in the water and in the air; lose the fins in the water (the player can still get out); jump against a wall, a character, the border; push a boulder into a wall; portal out of the water; delete a used look.
6. Measure: 400 water objects in view keep 60 frames per second on a throttled phone profile.
7. Review with a subagent (0007).

## 4. Tests
- `play`: bump once per push, again after release; not on cells blocked by the world; admit outside of bump; swimming three cells without a pause; leave before enter, so the look stays "Schwimmen"; jump over an object, a character, onto a taken cell, out of the world; ahead for player, character, object; step time per look.
- `actor`: fallback of looks, deleting, other player character.
- `save`: in the water, in the air, look of the player.
- `file`: round trip, version 12 becomes 13, `breakages` for looks, manner, direction, admit.
- `example`: fins and boots can be reached and used.

## 5. Docs
- `docs/architecture/`: `objects.md`, `characters-in-worlds.md`, `actor-editor.md`, `game-view.md`, `data-model.md`. `docs/glossary.md`: Aussehen, Tempo, anstoßen, springen. `README.md`, `docs/status.md`.
- Own assumptions: one new file in `docs/decisions/`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900, 390x844 and 844x390, matches the mockups
- [ ] Water, gap, cliff and a boulder can be built by hand
- [ ] A look "Rennen" with 125 ms makes the player faster through one block
- [ ] A save and a game file from M7a still work
- [ ] Docs and `docs/status.md` updated in the same commit
