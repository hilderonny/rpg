# 0066 – Details of pasting images

- **Status:** accepted
- **Date:** 2026-12-30
- **Note:** confirmed by the owner.

## Context
The owner confirmed for M14: Ctrl+V pastes an image in original size as a movable selection, starting at its top left corner; every pixel gets the closest colour of the palette, which stays unchanged (`docs/spec.md`). These details were open.

## Decision
- Closest means the smallest difference in front of black and in front of white, so half transparent colours count too. Opaque pixels get an opaque colour if there is one; fully transparent pixels leave the ground visible.
- Pasting gives what was copied last: copying a selection replaces an image in the system clipboard.
- Mirroring, rotating and copying act on the part shown, if the image is larger than the tile. The rest of the image is dropped then.
- A moved selection keeps at least one pixel on the tile.
- Another tile ends the selection; pasting again starts at the top left.
- Images are cut to 2048 × 2048 pixels. Clipboard content that the browser cannot read as an image is ignored.
- There is no button, only Ctrl+V; the hint of the tool "Auswahl" names it.

## Rationale
What is shown is what gets changed, and a selection never gets lost outside the tile.

## Alternatives
- Mirror the whole image around its own centre: another part would jump onto the tile.
