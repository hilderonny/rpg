# 0064 – Details of portals

- **Status:** assumption
- **Date:** 2026-12-30

## Context
Planning M5 left these details, which the mockups do not show.

## Decision
- Blocks after "Öffne Welt" go on after the arrival, for example a text. They still mean the objects of the world where the rule belongs.
- Moving an object of the world that was left waits until the player is back there.
- Changing the world does not count as leaving the cell.
- If an object stands on the goal, the player arrives there anyway and can walk off. Refusing could lock the player in for good, with the automatic save.
- A goal that was deleted or cut off makes the slot empty; the block then does nothing.
- In a copy of a world, portals within that world stay within the copy.

## Rationale
The player never gets stuck, and a chain does what can be read from top to bottom.

## Alternatives
- Ending the chain at the change of world: a text about the new place would need a second object there.
- Moving to the nearest free cell: could lead through a wall.
