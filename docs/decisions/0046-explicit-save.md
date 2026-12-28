# 0046 – Saving with a button, no undo

- **Status:** accepted
- **Date:** 2026-12-28

## Context
M1 saved every change automatically and offered undo in the tileset editor.

## Decision
- The editors work on a copy of the game. "Speichern" stores it; the button is highlighted while there are unsaved changes. It covers worlds and tilesets together.
- No undo and redo. Going back means discarding everything since the last save.
- Leaving or exporting with unsaved changes asks first: save, discard or go on editing.
- Actions on the start screen (create, rename, duplicate, import, delete) still store at once.

## Rationale
The owner decides what is kept. The saved state is the way back.

## Alternatives
- Autosave with undo (M1): rejected by the owner.
