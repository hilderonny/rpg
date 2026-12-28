# 0031 – Animation is a tile count on the cell

- **Status:** accepted
- **Date:** 2026-12-28

## Context
Claude proposed defining animations once in the tileset.

## Decision
- A cell has a tile and a tile count. Count 1 draws the tile without animation.
- Count n draws the tile and its n-1 successors in the tileset one after the other, 250 ms each.
- The tileset knows nothing about animations.

## Rationale
Fits 0028: tiles are only pictures. Water in four steps is four neighbouring tiles and a count of 4.

## Alternatives
- Picture sequences defined in the tileset: rejected by the owner.
