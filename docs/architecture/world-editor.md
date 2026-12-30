# World editor

| File in `app/` | Content |
|---|---|
| `domain/world.js` | worlds, layers, pen, tiles used in worlds; every function returns a new game |
| `domain/animation.js` | which tile a cell shows at a time |
| `domain/camera.js` | limits of the view, zoom around a point |
| `domain/start.js` | flag |
| `ui/world-canvas.js` | `drawWorld`, `drawBlocked`: draw the visible cells, for editor and game |
| `ui/world-state.js` | state and all actions; components get it with `useWorldEditor()` |
| `ui/world-map.js` | pointer, wheel, space bar, grid and frame, marks of objects |
| `ui/map-tools.js` | zoom steps, wheel, grid and frame, shared with the dialog for goals |
| `ui/world-editor.js` | layout; one component per panel beside it; `tile-strip.js` and `cell-settings.js` are shared with the character editor |

## State
- Not stored: chosen world, layer and tile, hidden layers, view per world, fading, animation settings of the pen. A choice that no longer exists falls back to the first entry.
- `brush` is the cell the pen paints, null for "Leer". Every painted cell shares this object.
- Each pointer event paints at once into the working copy; `paintCells` returns the same game if nothing changes.
- `mode` is the view: tiles, walkability or things. The view of objects and characters is described in [objects.md](objects.md); `tab` chooses what a click places, a click on something placed always chooses it.
- `isWalkability` is a view of its own: `layer` is then the layer of the characters and `fade` a separate value, so the choice for tiles waits untouched. The pen paints `World.blocked`.
- `isPlacing`: the next click sets the flag instead of painting.
- The open world is `workspace.worldId`, because the test run needs it.

## Drawing
- `drawWorld` knows nothing of the editor: `opacityOf` hides and fades layers; ground, grid and frame come from `world-map.js`.
- All tiles of a tileset lie on one canvas, cached per tileset object and palette.
- `placeCells` puts cells on whole canvas pixels, also with fractional device pixel ratios. Use it for everything that must fit the cells.
- There is no running loop: a change requests one frame, and `drawWorld` returns the time until the next animation step.
- A layer shifted by `shiftOf` repeats without an edge. Only the game uses it for drift; the editor shows layers where they are painted.
