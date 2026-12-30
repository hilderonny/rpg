# M5: Portals

## 0. Read first
1. `docs/status.md`, `docs/decisions/README.md`; open 0063, 0064, 0058, 0061, 0062.
2. `docs/architecture/`: `objects.md`, `game-view.md`, `data-model.md`, `world-editor.md`.
3. `plans/M5-mockups/`: `block.png`, `ziel.png`, `spiel.png`.
4. Affected files: `app/domain/{game,logic,play,save,file,thing,world,example}.js`, `app/storage/db.js`, `app/art/world.js`, `app/ui/{logic-block,logic-slots,logic-state,logic-editor,game-view,world-dialogs,world-list,texts}.js`, `styles.css`; new `app/ui/goal-dialog.js`.
5. Baseline: working tree clean, `npm run check` green.

## 1. Decisions (binding)
| Topic | Decision |
|---|---|
| Portal | A sixth block "Öffne Welt …", no object kind of its own (0063) |
| Look | As in the mockups. In the supply it may wrap to a second row; all six blocks must be visible without scrolling at 1440x900 |
| Choosing the goal | Dialog "Ziel wählen" with a button per world and its map, in both editors (0063). This replaces the idea in the plan M4a to reuse the target choice of `world-map.js` |
| Rules while playing | 0063; details 0064 |
| Not in M5 | Blocks that mean objects of another world, time passing in worlds the player is not in, other transitions than the fade, creating the way back automatically |

## 2. Target state

### Data
```js
/** worldId: null = no goal yet, then x and y are 0. x, y: counted from World.origin of that world. direction: where the player looks.
 * @typedef {{ id: string, kind: 'goto', worldId: string|null, x: number, y: number, direction: Direction }} GotoBlock */
```
- Places count from `World.origin`, as in saves. So resizing a world changes neither blocks nor stored runs. The cell in the world is `x + origin.x`, `y + origin.y`; shown is that plus 1 ("Haus, Feld 5 / 7").
- `Run` gets `follows: boolean`: the rule has opened a world and goes on where the player is.
- `Play` gets `passage: { worldId, x, y, facing, ticks } | null`, in cells of the world. `ticks` counts up from 0.
- File version 7, database version 6. Migration: `follows: false` for the runs of all saves, one function for file and database. **`onupgradeneeded` clears all saves today; from now on only for `oldVersion < 5`.**

### Rules while playing (`play.js`)
- "goto" waits (`busy`) until the player stands. Without a world, or with a cell outside, it is skipped. `atBeginning` stays unset.
- Otherwise it sets `passage` and `run.follows`. While `passage` is set nothing else happens, in any world: no blocks, movements or steps; `interact` changes nothing; `walk` is not called.
- `PASSAGE_TICKS = 24` (0.4 s). At half of them `worldId`, place and `facing` of the player change, without "leave" or "enter". At the end `passage` becomes null and the blocks go on. A direction held all the time then leads on.
- The goal may be in the same world: same path, same fade.
- A cell that is not free at that moment is taken anyway (0064).
- A run works if it belongs to the world of the player **or** follows. Put this into one function and use it wherever `run.worldId` is compared today: `isActive`, `resume`, `tickThings` (objects only move in the world of the player), and in `save.js` `withPairedMotions`, `withOpenText`.
- Blocks of a following run still mean the objects of the world of their rule. So `Stage` must look up world and objects by `run.worldId` where a block means objects, and by `play.worldId` for the player. A rule that such a block starts follows too.
- "Bewege" with an object of a left world: the run stops following and waits there until the player comes back.

### Save
- `toSave` stores a passage as finished: the player has arrived, `passage` null. No new field besides `follows`.
- A movement of the player by a following run is paired too, in the world of the player.
- A "goto" in a stored run whose world is gone gets an empty goal.

### Editing
- `FRESH.goto`: no goal, direction "down". Slots: `['Öffne Welt', GoalSlot]`, `['Blickrichtung', DirectionSlot]`. Without a goal the slot shows "Ziel wählen" as missing.
- `GoalDialog`: buttons of all worlds as in `picture-dialog.js`, zoom, map with grid, objects, blocked cells darkened as in the mockup. It begins with the goal in the middle; without one with the open world. Dragging and wheel move the view, Ctrl with the wheel zooms, a click (less than 4 pixels of movement) on a free cell chooses it and closes. Cells that `canStartAt` refuses show the red frame and do nothing. Drawing uses `drawWorld`, `drawThings`, `placeCells`, `camera.js`; it must not need `useWorldEditor`.
- Without worlds the dialog says "Dafür braucht das Spiel eine Welt."
- Changes elsewhere, through `changeBlocks`:
  - `removeWorld`: goals in it become empty; the question before deleting names the number of blocks.
  - `resizeWorld`: goals outside become empty; `SizeDialog` counts them with `cutTargets`.
  - `duplicateWorld`: goals in the original itself mean the copy, inside the copy only.

### Example game
- World "Haus" (id `haus`), 10 x 8 cells, like `plans/M5-mockups/house.js`; its rug, bed, table and mat become pictures in `app/art/world.js`. New tiles go to the **end** of the tileset, because ids count positions.
- "Tür 1" gets own logic: the rule of the template plus "Wenn betreten: Öffne Welt Haus, Feld 5 / 7, nach oben".
- New template "Fußmatte" (walkable, picture mat), placed at the exit (Feld 5 / 8): "Wenn betreten: Öffne Welt Quellental, Feld 6 / 7, nach unten".

### Game view
- `world` in `game-view.js` is fixed today; it must follow `play.worldId`, also in the head line and the label of the canvas.
- The fade lies on the canvas, colour `DESK` of `game-scene.js`: opacity rises to 1 at half of the passage and falls again. Buttons stay visible.
- Presses during the passage are settled as during a text; a held direction stays.

## 3. Steps
1. Data, `logic.js`, `file.js`, `db.js`, cleaning in `thing.js` and `world.js`, with tests.
2. `play.js`, `save.js`, with tests.
3. Slot, dialog, supply, texts of the questions.
4. Game view, example game, `npm run precache`.
5. Try it as a hurried user: hold a direction through the door and back; press A during the fade; close the tab during the fade; delete, shrink and duplicate the goal world; two portals onto each other; a chain with text and "Setze" after "Öffne Welt"; a goal that a chest was pushed onto; an old stored game with a save from M4b.
6. Review with a subagent (0007).

## 4. Tests
- `play`: change of world, place, facing; no "enter" and "leave" at arrival; two portals onto each other do not loop; both worlds stand still during the passage; the left world keeps its state; the chain goes on after arrival (text, "Setze", rules started by it, moving the player); moving an object of the left world waits for the return; goal missing, outside, occupied, in the same world; same result for any frame rate.
- `save`: saving at every tick of a passage gives a play that has arrived; following runs with text and movement survive; the goal world is gone or resized.
- `file`: round trip, version 6 becomes 7, `breakages` for "goto" (unknown world, cell outside, wrong direction) and `follows`.
- `thing`, `world`: goals after deleting, resizing, duplicating a world, and the counts for the questions.
- `example`: every goal is a free cell; the way into the house and out again works.

## 5. Docs
- `docs/architecture/`: `objects.md`, `game-view.md`, `data-model.md`. `docs/glossary.md`: Portal; row "Block" gets "Öffne Welt". `README.md`, `docs/status.md`.
- Own assumptions: one new file in `docs/decisions/`.

## 6. Acceptance
- [ ] `npm run check` green
- [ ] Checked in the running app at 1440x900 and 390x844, matches the mockups
- [ ] Example game: open the door, into the house, out by the mat; the door is still open. Close the tab in the house, "Weiterspielen" continues there
- [ ] A save made with M4b still works after the upgrade
- [ ] Docs and `docs/status.md` updated in the same commit
