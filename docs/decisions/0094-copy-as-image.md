# 0094 – Selections are copied as images

- **Status:** accepted
- **Date:** 2027-01-01
- **Note:** confirmed by the owner.

## Context
The owner wants to select an area of a tile and paste it into another game in a second browser window; the clipboard must hold it as an image. Pasting images exists (0066). The details below were open.

## Decision
- Ctrl+C and Ctrl+X on a selection write a PNG in original size; transparent pixels stay transparent. There is no button, as for pasting. Without a selection nothing is copied.
- The other game shows the closest colours of its own palette, as with every pasted image (0066).
- In the same game an own selection keeps its exact palette slots and its place.
- If the browser refuses to write images, copying still works within the window.

## Rationale
One pair of shortcuts serves both cases, and nothing gets worse within one game.

## Alternatives
- Carry the palette slots along: meaningless in a game with another palette.
