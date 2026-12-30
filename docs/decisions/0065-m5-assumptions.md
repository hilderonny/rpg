# 0065 – Details found while building portals

- **Status:** assumption
- **Date:** 2026-12-30

## Context
Building M5 raised details that neither the plan nor 0064 names.

## Decision
- The dialog fades the layers above the characters, because roofs and treetops hide cells.
- It begins with 200 %, small worlds larger if they fit.
- Cells below solid objects count as blocked in the dialog and are darkened too.
- A save on a goal that has been blocked since keeps the player there. Without this, a portal onto such a cell would throw the player back to the start at the next opening.
- If several rules want to open a world at the same moment, the first one counts and the others are dropped. Waiting, they would carry the player off at the next visit.
- The house has two layers, its outer walls a tile of their own.

## Rationale
Choosing a cell needs to see it. Closing the app must never move the player.

## Alternatives
- Buttons for layers in the dialog: more to operate for a single click.
