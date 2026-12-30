# 0060 – Details of objects and logic blocks

- **Status:** assumption
- **Date:** 2026-12-30

## Context
The plan M4a and its mockups left these details open.

## Decision
Editing:
- A new block means "Dieses", a new "Bewege" the player.
- Objects are placed, moved and removed only in the tab "Objekte" below the world. In the tab "Blöcke" a click only chooses.
- Removing a placed object asks only if it has its own logic or other objects mean it. Deleting a property asks only if blocks use it or placed objects have their own value.
- A property is renamed by clicking its name.
- If the target of a block is deleted, its property and value become empty too.
- "Setze" chooses the animation together with the picture (the owner's wish, 2026-12-30); the tile of the object's own picture brings its animation along. "Falls" compares only the tile.
- The world editor shows objects as they are at the beginning.
- "Wenn" counts for the limit of blocks per object.

Playing:
- A changed property starts its rules at once, before the next block of the rule that changed it.
- A rule that runs its last block still counts as running, so it does not start itself again.
- A press of A during a step is ignored.
- "Begehbarkeit zeigen" includes objects.
- The game never begins inside an object that is not walkable, and the flag cannot be set there.

The example world contains a sign and a chest with short texts of our own.

## Rationale
The smallest step that keeps the editor clear and the running game predictable.

## Alternatives
- Asking before every removal: slows down building.
- Placing objects while the blocks are open: a click meant for choosing would place one.
