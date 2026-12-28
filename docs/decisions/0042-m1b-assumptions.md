# 0042 – Details of painting, undo and stamps

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** confirmed by the owner; undo is replaced by 0046, stamps and motifs by 0043.

## Context
The plan M1b left these details open.

## Decision
- Moving and pasting: pixels in slot 0 leave the ground visible instead of overwriting it.
- Undo also returns to the tile or motif where the change was made. Creating, renaming and deleting a tileset cannot be undone; deleting asks first.
- Undoing a colour is skipped if the colour was changed again from another tileset.
- The history lives until the page is closed or another window changes the game.
- Saving a stamp again: tiles of parts that became empty stay in the tileset. A stamp that loses its last tile is deleted.
- An unsaved motif is not stored; the app asks before leaving it or closing the page.
- The last tile of a tileset cannot be deleted.
- Choosing a tile inside the previewed animation keeps the animation; any other tile starts at count 1.
- Stamps have at most 8 × 8 tiles, also in game files.
- The preview has no light around the tile, because it would look odd around grass.

## Rationale
Each choice avoids silent loss of painted pixels or keeps the screen calm.

## Alternatives
- Moving overwrites the ground with empty pixels: holes around round shapes.
- Delete tiles of emptied parts: they may be used in a world later.
