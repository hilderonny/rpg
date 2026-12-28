# 0038 – The palette has 64 RGBA slots, transparent is one of them

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** there is no eraser (0041).

## Context
0035 kept transparency outside the 64 colours and excluded half-transparent pixels. The owner wants to set R, G, B and A per slot and transparent to be one of the 64.

## Decision
- Each game has one palette with 64 slots, shared by all its tilesets. Every slot has R, G, B and A (0 to 255 each) and can be edited; slots are not added, removed or reordered.
- A pixel stores one byte, the slot 0 to 63. Changing a slot changes every tile that uses it.
- Slot 0 is the empty colour: new tiles are filled with it and the eraser paints it. By default it is fully transparent; it can be edited like any other (assumption by Claude: some slot has to be the empty one).
- Painting replaces a pixel, colours do not mix within a tile. Half-transparent pixels blend with the layers below when drawn.

## Rationale
One rule for all colours. Glass, shadows, water and fog are possible inside a tile.

## Alternatives
- Transparency as a separate 65th value, opaque colours only (0035).
- Eraser uses any slot with A = 0: unclear when there are several or none.
