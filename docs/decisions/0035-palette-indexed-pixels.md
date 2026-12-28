# 0035 – Pixels refer to a palette of 64 colours per game

- **Status:** superseded by 0038
- **Date:** 2026-12-28

## Context
Tiles could store RGB images or indices into a palette. The owner wants a fixed palette of at most 64 editable colours and prefers indices.

## Decision
- Each game has one palette with 64 slots, shared by all its tilesets. Every slot can be edited; slots are not added, removed or reordered.
- A pixel stores one byte: 0 = transparent, 1 to 64 = palette slot. Transparency is not one of the 64 colours.
- Changing a slot recolours every tile that uses it.
- No half-transparent pixels; translucency comes from layers (0027).

## Rationale
Recolouring a whole game takes one click, files stay small, all tiles match in style. Later palette swaps (night, seasons) need no new tiles.

## Alternatives
- RGB pixels with a palette as colour picker: painted tiles would not follow a palette change.
- One palette per tileset: tilesets of one game would drift apart.
