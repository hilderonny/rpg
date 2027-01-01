# 0047 – A world has one fixed cell size

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** largest size now 2000 x 2000 (0096)

## Context
Tilesets have their own tile size (0033), a world needs one grid.

## Decision
- Cell width and height are chosen when a world is created, 16 x 16 by default, and are fixed afterwards.
- A world offers only world tilesets whose tiles have this size.
- The size of a world is entered directly, with 40 x 30 as default, up to 200 x 200. It can be changed later on each side.

## Rationale
No scaling and no overlapping tiles.

## Alternatives
- Tiles of any size in one world: unclear what a cell shows.
