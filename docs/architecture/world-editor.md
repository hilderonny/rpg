# World editor

| File in `app/` | Content |
|---|---|
| `domain/world.js` | worlds, layers, pen, tiles used in worlds; every function returns a new game |
| `domain/animation.js` | which tile a cell shows at a time |
| `domain/camera.js` | limits of the view, zoom around a point |
| `ui/world-canvas.js` | `drawWorld`: draws the visible cells, for editor and game |
| `ui/world-state.js` | state and all actions; components get it with `useWorldEditor()` |
| `ui/world-map.js` | pointer, wheel, space bar, grid and frame |
| `ui/world-editor.js` | layout; one component per panel beside it |

## State
- Not stored: chosen world, layer and tile, hidden layers, view per world, fading, animation settings of the pen. A choice that no longer exists falls back to the first entry.
- `brush` is the cell the pen paints, null for "Leer". Every painted cell shares this object.
- Each pointer event paints at once into the working copy; `paintCells` returns the same game if nothing changes.

## Drawing
- `drawWorld` knows nothing of the editor: `opacityOf` hides and fades layers; ground, grid and frame come from `world-map.js`.
- All tiles of a tileset lie on one canvas, cached per tileset object and palette.
- `placeCells` puts cells on whole canvas pixels, also with fractional device pixel ratios. Use it for everything that must fit the cells.
- There is no running loop: a change requests one frame, and `drawWorld` returns the time until the next animation step.
- Drift of layers is stored but not drawn yet (M2b).
