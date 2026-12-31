# Character editor

| File in `app/` | Content |
|---|---|
| `domain/actor.js` | characters, looks, fallback of empty directions, shown tile, anchor and footprint |
| `ui/actor-state.js` | state and all actions; components get it with `useActorEditor()` |
| `ui/actor-editor.js` | layout and clock; one component per panel beside it |
| `ui/look-list.js` | row of looks above the cross: new, rename, duplicate, delete |
| `ui/actor-cross.js` | cards of the directions, character walking in the middle |
| `ui/tile-strip.js`, `ui/cell-settings.js` | tilesets with tiles, tile and animation; shared with the world editor |

## State
- `mode` is the view: looks or logic. The logic uses `createLogic` and the panels of [objects.md](objects.md). The player character has none, unless it was placed before (`hasLogic`).
- Not stored: chosen character, look, direction, tileset opened by hand. A choice that no longer exists falls back to the first entry.
- The open tileset is the one opened by hand, else that of the look shown, else the first. Another direction, look or character forgets the one opened by hand.
- `show(look)` adds tileset, index and the number of tiles that are really there. `shown` belongs to the chosen direction itself and is null if it is empty; the stage uses `lookOf`, which falls back.
- `time` runs only while the editor is `active` and shows the looks. The cards depend on a computed index, so Vue renders them only when a tile changes; the stage draws every frame, because its ground moves.

## Drawing
- The ground of the stage passes one cell per `stepTime`, so the pace can be seen. It repeats after `STAGE_PERIOD`; for up and down there is a second one with an upright path.
- Stage and game share `drawActor` in `ui/game-scene.js`.
- The stage zooms by whole numbers and shows tall characters smaller and lower, by the painted rows of their tiles.
