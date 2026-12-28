# 0033 – A tileset is an ordered list of tiles

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** no large motifs and stamps since 0043.

## Context
Rows and columns are a habit from drawn tileset images. The owner asked whether one row of any width would do.

## Decision
- A tileset stores an ordered list of tiles, no rows or columns and no wide image. The editor wraps the list for display only.
- Every tile has a stable id; cells refer to it. The successors for an animation (0031) are the next tiles in the list, so animation tiles must stay together.
- Tile size is set per tileset: default 16x16, a character tileset may use 16x32.
- Large motifs are painted on a canvas of several tiles, for example 3x4. The editor splits them into tiles and creates a stamp (0032).

## Rationale
A list can grow without limit, while browsers limit image width. Stable ids keep worlds intact when tiles are reordered. With 16x32 tiles a character frame is one tile, so the tile count works unchanged.

## Alternatives
- One very wide image, 16 pixels high: hits browser size limits.
- Grid of rows and columns: not needed technically.
