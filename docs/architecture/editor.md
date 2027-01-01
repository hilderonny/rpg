# Tileset editor

| File in `app/` | Content |
|---|---|
| `domain/paint.js` | tools on `{ width, height, pixels }`; every function returns a new image |
| `domain/tileset.js` | tilesets, tiles, palette; every function returns a new game |
| `ui/editor.js` | state and all actions; components get it with `useEditor()` |
| `ui/paint-area.js` | pointer strokes, scale, grid and selection frame |
| `ui/tileset-editor.js` | layout; one component per panel beside it |
| `ui/sorting.js` | dragging entries of a list, also for layers |

## Changes
- Every change goes to the working copy through `change(edit)` of the workspace (`overview.md`).
- `changeCarefully` asks first if worlds or characters use a tile that is deleted, or show an animation that the change alters.
- A stroke paints on a copy of the image in `paint-area.js` and becomes one change on release. `drawing` blocks shortcuts meanwhile.

## Selection
Pixel arrays are never modified, so `===` tells whether something changed: a moved or pasted selection floats (`piece` above `base`) while the image still shows its `result`; moving it again does not damage the ground. Another tile ends the selection.

## Clipboard
`shortcuts.js` handles the browser events `copy`, `cut` and `paste`. Selections stay in `editor.clipboard`; copying also writes them to the system clipboard as a PNG, preceded by a text that replaces an older image at once. A pasted image equal to the one copied last is taken from `editor.clipboard` (0094). `toSlots` in `domain/palette.js` turns an image into slots, and it floats as a `piece` that may be larger than the tile (0066).

## Drawing
Canvases have the size of the image and are scaled by CSS. `putPicture` writes slots through a colour table cached per palette. While the colour dialog is open, `palette` is a trial copy.
