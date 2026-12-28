# 0028 – Properties belong to cells, tiles are only pictures

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** walkability exists once per world since 0044, without directions (0048).

## Context
Claude proposed solid tiles that block across several layers. The owner wants tiles without meaning.

## Decision
- A tile from a tileset is only a picture.
- Each cell of a layer holds independent properties: tile, animation, interaction, walkability including direction (jumping down a cliff), more later.
- Only the cell on the character's own layer decides whether it can move there; no blocking across layers.

## Rationale
The same tile can behave differently per place, and the rule for movement is trivial.

## Alternatives
- Properties on the tile with overrides per cell.
- Solid tiles blocking up to the next walkable layer.
