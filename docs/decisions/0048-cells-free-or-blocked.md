# 0048 – Cells are walkable or blocked, cliffs are events

- **Status:** accepted
- **Date:** 2026-12-28

## Context
0045 closed single sides of a cell for leaving. Its only purpose was jumping down cliffs, which needed two rows of settings.

## Decision
- A cell is walkable or blocked, nothing else. No directions.
- Cliffs come with the event system (M4, 0015): trigger "enter the cell", action "move the character" by a given number of cells in a given direction.

## Rationale
The simplest walkability, and one general action that also serves ice, conveyor belts or currents.

## Alternatives
- Closed sides for leaving (0045): replaced by the owner.
