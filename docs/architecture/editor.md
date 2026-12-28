# Tileset editor

| File in `app/` | Content |
|---|---|
| `domain/paint.js` | tools on `{ width, height, pixels }`; every function returns a new image |
| `domain/tileset.js` | tilesets, tiles, stamps, palette; every function returns a new game |
| `domain/history.js` | undo and redo lists, content up to the caller |
| `ui/editor.js` | state and all actions; components get it with `useEditor()` |
| `ui/paint-area.js` | pointer strokes, scale, grid and selection frame |
| `ui/tileset-editor.js` | layout; one component per panel beside it |

## Changes
- `change(edit, view)` in `editor.js` is one undoable step: it writes the game and stores the moment before and after. `write` changes the game without a step (tilesets: create, rename, delete).
- A moment is the part of the game that belongs to the tileset (`partOf`: tiles, stamps, palette) plus what is open (tile, motif). Undo therefore also shows the place of the change.
- `replacePart` leaves alone what does not belong to the step: names of tilesets, other tilesets, colours changed since then.
- There is one history per tileset, in memory only. It is dropped when the game changes from outside (another window).
- A stroke paints on a working copy in `paint-area.js` and becomes one step on release. `drawing` blocks shortcuts meanwhile.

## Comparing by reference
Pixel arrays are never modified, so `===` tells whether something changed:
- A motif is unsaved while `pixels !== base`.
- A moved or pasted selection floats (`piece` above `base`) while the image still shows its `result`; moving it again does not damage the ground.
- `keepKnown` in `store.js` keeps unchanged records after reloading.

## Large motif
The motif exists only in the editor until it is saved as a stamp. `leaveMotif(action)` asks first; `ui/leaving.js` extends the question to other addresses and to closing the page.

## Drawing
Canvases have the size of the image and are scaled by CSS. `putPicture` writes slots through a colour table cached per palette. While the colour dialog is open, `palette` is a trial copy.

Below 1100 px the editor is hidden, not removed, so nothing is lost. Dialogs that must appear anyway are teleported to `body`.
