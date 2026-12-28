# 0041 – No eraser tool

- **Status:** accepted
- **Date:** 2026-12-28

## Context
Transparent is an ordinary palette slot (0038), so the pen can already erase. The owner does not need an eraser.

## Decision
No eraser tool and no erasing with the right mouse button. Choose a transparent slot and paint with any tool. Slot 0 stays the empty colour for new tiles and for areas emptied by moving, cutting or clearing a selection.

## Rationale
One rule less to learn; fill, line and rectangle can erase the same way.

## Alternatives
- Eraser that paints slot 0: redundant.
