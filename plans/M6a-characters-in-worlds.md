# M6a: Characters in worlds and their behaviour

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0020, 0052, 0058, 0060, 0061, 0067, 0069.
2. `docs/architecture/`: `objects.md`, `data-model.md`, `game-view.md`, `actor-editor.md`, `world-editor.md`.
3. `plans/M6-mockups/`: `welt.png`, `verhalten.png`; from `dialog.png` only the frame of the view "Logik" and the supply of blocks.
4. Affected files: `app/domain/{game,actor,thing,logic,play,movement,save,file,start,world,example}.js`, `app/storage/db.js`, `app/art/characters.js`, `app/ui/{actor-*,thing-*,placed-settings,logic-*,world-state,world-map,world-editor,game-scene,game-view,goal-dialog,texts}.js`, `styles.css`; new `app/domain/{template,random}.js`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Characters in worlds | Templates with properties and logic, placed like objects (0067) |
| Behaviour | From blocks, no patterns: "Immer wieder", "Warte", "zufällig", "zur Spielfigur" (0067) |
| Look | As in the mockups. World editor: tabs "Objekte", "Figuren", "Blöcke" in the view "Objekte". Character editor: views "Aussehen" (as today) and "Logik" (built like the editor of objects) |
| Supply | Short names, so that all blocks fit in one row at 1440x900 in both template editors: "Wenn …", "Falls …", "Setze …", "Zeige …", "Bewege …", "Warte …", "Öffne …" |
| Details | 0069 |
| Not in M6a | Block "Frage", names at texts, properties of the player character (M6b). Finding ways, blocking cells of large characters, characters that open doors or use portals |

## 2. Target state

### Data (`game.js`)
```js
/** @typedef {{ id, name, looks, facing: Direction, isVisible: boolean, properties: Property[], rules: Rule[] }} Actor */
/** @typedef {Thing|Actor} Template */
/** Trigger: also { kind: 'repeat' } */
/** @typedef {{ id: string, kind: 'wait', duration: number }} WaitBlock  50 to 600,000 ms */
/** MoveBlock.direction: Direction | 'random' | 'toPlayer' */
```
- `Placed.thingId` stays and may name an `Actor`. Ids of things and actors together are unique (checked on import). At most one placed object or character per cell.
- Properties in blocks and in `Placed.values`: `facing` (type "direction") and `visible` (boolean) for actors; `picture` and `walkable` remain for things only. Add both ids to `RESERVED`. `typeOfProperty` takes a template and answers for both kinds.
- "Setze … Blickrichtung" offers the four directions and "zur Spielfigur" (value `'toPlayer'`), "Falls" only the four.
- 'toPlayer' for the target 'player' is not offered; on import it is refused.
- `allOf` works for actors too ("Alle Fischer").
- File version 8, database version 7. One function `addActorLogic` for file and database: actors get `facing: 'down'`, `isVisible: true`, `properties: []`, `rules: []`; runs of saves get `repeats: false`, `ticks: 0`.

### Templates (`template.js`, new)
Everything that `thing.js` does for templates and placed ones works for both kinds: finding, rules, properties, uses, placing, moving, own logic. Move that into `template.js`; `thing.js` keeps pictures and "begehbar", `actor.js` looks, facing, visibility, player. No duplicated functions.
- `removeActor` takes placed ones along and empties targets; the question names both numbers, as for things.
- `solidCells` includes visible characters, with overridden values. So flag and goals avoid them, as with solid objects.
- Naming when placing: 0069.

### Running (`play.js`, `movement.js`)
State of a placed character is a `ThingState` with two more fields: `facing` and `walked` (as in `Mover`). `picture` is null; `isWalkable` is true exactly while it is invisible, so `isFree` needs no second rule. Property "visible" reads and sets the reverse of it.

`Run` gets `repeats: boolean` (its trigger is "repeat") and `ticks: number` (left to wait, else 0); `waitsFor` may be `'time'`.

Order in a tick: passage, player, things, waiting times, hailed one, repeat rules, blocks, walk.
- **Repeat**: every "repeat" rule in the world of the player without a run is started, unless its owner is busy. So a rule that needs time goes on without a pause, one without time runs once per tick.
- **Busy**: `isBusy(id)`: a run that is here and does not repeat belongs to it, or still has a block (also nested), or a movement, that moves or turns it. Meanwhile its repeating runs start no block and their waiting time stands still. A movement that has begun ends.
- **Wait**: `duration` in ticks, rounded, at least 1. Skipped at the beginning.
- **Direction** is settled when the block starts. "random": one of the free neighbouring cells. "toPlayer": the axis with the longer distance to the cell the player stands on or walks to, both equal: horizontal; if that cell is not free, the other axis if it has a distance; else only turn along the longer one, without movement.
- **Moving** sets `facing`. With a fixed direction a character that finds the player or a visible character in the next cell waits: the outcome is `busy`. In the middle of a way the movement ends and a block with the remaining cells and the remaining time (at least `MIN_MOVE_TIME`) goes to the front of its run. Everything else in the way ends the movement as today. Objects keep ending at any obstacle.
- **Speaking**: `interact` finds visible characters like objects. A standing one turns to the player and its rules start. For one that moves through a repeating run: `Play.hailed` gets its id, its movement ends at the next cell (rest back into the run as above), the player does not walk; as soon as it stands it turns and its rules start. One that is moved by a rule that does not repeat does not answer.
- `Play.seed`: whole number, changed by `nextRandom(seed)` in `random.js` (pure, for example mulberry32), given to `beginPlay` and `resumePlay`. `game-view.js` and `play-page.js` pass one from `Math.random`; tests a fixed one.

### Save
- `SavedThing` gets `facing`. `hailed`, `seed` and `walked` are not stored. Runs with `waitsFor: 'time'` are stored with `ticks` and go on.
- A repeating run whose rule is gone or has another trigger is dropped on resuming.
- Two runs may now move different characters at once; `withPairedMotions` stays as it is.

### Drawing
- `drawScene` sorts player, characters and objects together by row; `isInFront` keeps deciding between a walkable object and whoever steps onto it, now for every figure. Same row: the player is in front.
- `drawActor` draws characters; invisible ones not at all. Editor map: characters in their facing, invisible ones at 40 % opacity. `drawCover` shows them too.
- "Begehbarkeit zeigen" includes characters.

### Editors
- World editor: strip tab "Figuren" with all characters except the player character, plus "Entfernen" as for objects. A click on the map chooses objects and characters alike in every tab; placing uses the open tab. Right side as in `welt.png`: picture, name, "Blickrichtung", "sichtbar", own properties, logic. Word "Diese Figur" instead of "Dieses", also in the texts of questions and hints.
- `RuleBlock`: with "repeat" the word "Wenn" is not shown and the menu says "Immer wieder".
- Character editor: view "Logik" with `createLogic`, supply below, properties on the right; property list and dialogs of `thing-settings.js` become a shared component. For the player character this view says "Die Spielfigur steuerst du selbst." and shows no logic and no supply.
- Without a character for the strip: "Lege zuerst unter „Figuren“ eine weitere Figur an."

### Example game
- New characters "Fischer" and "Kind" and side and back views of the "Dorfälteste": the hero in other colours, see `dress` in `plans/M6-mockups/mockup.html`. New tiles go to the **end** of the tileset.
- In "Quellental", on cells that block no way: Fischer wanders by the pond ("Heute beißt nichts an."), Dorfälteste walks four cells to and fro on the path and greets, Kind follows the player once spoken to (own property "folgt", asked with "Falls" inside "Immer wieder").

## 3. Steps
1. `template.js` without a change of behaviour; tests stay green. Commit.
2. Data, `file.js`, `db.js`, cleaning, with tests.
3. `random.js`, `play.js`, `movement.js`, `save.js`, with tests. Commit.
4. Drawing, both editors, supply. Commit.
5. Example game, `npm run precache`.
6. Try it as a hurried user: speak to a walking character from all sides and walk away at once; stand in the way of a path; two characters on one path; get surrounded by followers; go through the door while someone follows and come back; delete, duplicate and star characters that are placed; make a character invisible on the player's cell; close the tab in the middle of everything; an old game with a save from M5.
7. Review with a subagent (0007).

## 4. Tests
- `play`: repeat starts, rests while talking, goes on; a timeless repeat neither freezes nor starves other rules; waiting is independent of the frame rate and stands still during a text and in left worlds; random stays on free cells and is the same for the same seed; toPlayer in all four quadrants, beside the player, with one axis closed; path back and forth ends on its first cell after being stopped by the player in the middle; two characters never share a cell (many ticks, several seeds); speaking to a standing, a walking and an invisible character; turning; a rule of another object moves a repeating character.
- `save`: saving at any tick and resuming leads to a valid play; waiting time, facing, visibility survive; deleted repeat rule.
- `file`: round trip, version 7 becomes 8, `breakages` for the new fields, directions, ids used twice.
- `template`, `actor`: placing, names, removing, counting, properties of characters.
- `start`: flag not on a visible character.
- `example`: every placed character stands on a free cell; house and pond stay reachable.

## 5. Docs
- `docs/architecture/`: new `characters-in-worlds.md` (repeat, busy, hailed, waiting) with a row in the index; `objects.md`, `data-model.md`, `actor-editor.md`, `game-view.md`. `docs/glossary.md`: Vorlage, Gesetzte Figur, Immer wieder, Warte. `README.md`, `docs/status.md`.
- Own assumptions: one new file in `docs/decisions/`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900 and 390x844, matches the mockups
- [ ] Example game: all three behaviours of `verhalten.png` can be seen and built by hand
- [ ] 50 wandering characters in a world of 100 x 100 cells run smoothly
- [ ] A game and a save made with M5 still work after the upgrade
- [ ] Docs and `docs/status.md` updated in the same commit
