# 0026 – Characters may cover several cells, with one anchor cell

- **Status:** accepted
- **Date:** 2026-12-28
- **Note:** the open points are settled in 0029.

## Context
Characters may be larger than one tile, for example a 3x3 dragon.

## Decision
- A character has a footprint in cells. Its position is one defined anchor cell: bottom row, middle.
- The anchor cell decides where the character can move.
- In the data format from the start, used later. Open: even widths, and whether the other cells block (section "Zu klären" in `docs/spec.md`).

## Rationale
One cell per character keeps movement and path finding as simple as for small characters.

## Alternatives
- Checking every covered cell for movement: not chosen by the owner.
