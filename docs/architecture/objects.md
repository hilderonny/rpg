# Objects and logic

| File in `app/` | Content |
|---|---|
| `domain/template.js` | for objects and characters: templates, properties, placed ones, what a deletion takes with it |
| `domain/thing.js` | only objects: pictures, "begehbar" |
| `domain/logic.js` | rules and nested blocks: insert, move, limits, choosing target and property |
| `domain/play.js` | the running game: `beginPlay`, `advancePlay`, `interact` |
| `ui/logic-state.js` | `createLogic`: dragging, keys, what slots show; `useLogic()` |
| `ui/logic-block.js`, `logic-slots.js` | look of the blocks; `KINDS` lists their lines and slots |
| `ui/property-list.js` | properties of a template with their dialogs, for both template editors |
| `ui/logic-editor.js` | all rules of an object, supply of blocks, dialogs for picture and goal |
| `ui/goal-dialog.js` | where "Öffne Welt" leads: all worlds with their maps, for all editors |
| `ui/thing-state.js`, `thing-editor.js` | editor "Objekte", one component per panel beside it |
| `ui/thing-strip.js`, `placed-settings.js` | panels of the world editor, also for characters; its state is in `world-state.js` |

## Editing
- `createLogic` serves the editors of objects, characters and worlds. `owner` says whose rules are shown, `edit` stores them. Only the world editor passes `aim`: there a target is clicked on the map.
- `Placed.rules` is null while the template counts (0058). The first edit copies the rules **with new ids**, so an id read before an edit may be gone after it: `focus` and `afterTyping` work by position.
- `branchesOf`, `blocksIn` and `withBlocks` are the only access to lists inside blocks: "then", "else", or ids of answers, which are unique only within their block.
- What the player character lacks is in `typeFor` and `fixedIdsFor`; use them for blocks instead of `typeOfProperty`.
- Blocks are keyed by index for the same reason; otherwise a field would lose the focus at the first edit.
- `allBlocks` walks with places, `mapBlocks` changes. Everything that deletes a target, property or tile goes through `changeBlocks`, which leaves empty slots.

A new kind of block: type in `game.js`, `FRESH` in `logic.js`, `BLOCKS` in `file.js`, the running in `play.js`, `KINDS` in `logic-block.js`, its colour `.block.is-…` in `styles.css`. If it refers to something, also its cleaning in `template.js` and `usable` in `save.js`. Its heading in the manual.

## Running
- `Play` is plain data. `Stage` works on copies for one call and is thrown away.
- `Run` is a rule at work: `rest` are the blocks still to do, a branch is put in front of them. `waitsFor` names a text, a movement or time. An open text or question stays the first block of `rest`; `speechOf` reads it for the view, `interact` replaces it by the blocks of the answer. A rule never runs twice at once for an object.
- `beginPlay` runs the change rules of properties that differ from the template, without texts, movements and changes of the player; so an open door is open in the first picture.
- Order in a tick: movements end, leave before enter, waiting ends, "repeat" rules start, then the blocks, at last the step of the player. `MAX_BLOCKS_PER_TICK` ends endless chains until the next tick.
- A text pauses everything and ends the time of the frame, so results do not depend on the frame rate.
- Entering and leaving count only for the player. Blocks with an empty or missing target are skipped.
- Who stands on a cell that closes may leave it.

## Portals (0063)
- `Play.passage` is set by "goto"; meanwhile nothing else happens. At half of `PASSAGE_TICKS` world, place and facing change, without "enter" or "leave".
- `Run.follows`: the rule goes on where the player is. `isHere` decides which runs work; all others wait in their world.
- In `Stage`, `world` is that of the player. What a block means is looked up by `run.worldId`: a following rule still means the objects of its own world. Copies of a world have equal ids, so always compare the world too.
- Rules that also want to open a world when a passage begins are dropped (`dropRivals`).
- "Bewege" with an object of a left world ends `follows`; the run waits there.
- Goals count from `World.origin`: `cellOfGoal`, `goalAt`. `emptyGoals` in `template.js` cleans them.

## Traps
- The held block is a copy in `body` with the same id: look up elements inside `root` only.
- The click after a drag must do nothing, but one from the keyboard must: `wasDragged(event)`.
