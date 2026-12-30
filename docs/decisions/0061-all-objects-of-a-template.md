# 0061 – One block changes all objects of a template

- **Status:** accepted
- **Date:** 2026-12-30

## Context
The owner wants a button to start and stop flowing water. Water covers many cells, and a block meant one object only.

## Decision
- Water that changes is an object, not painted. The target of "Setze" can be "Alle <Vorlage>": every placed object of the template in the same world.
- "Setze" with a picture also sets its animation, so water can stand still or flow.
- Only "Setze" has this target. "Falls" would need a rule for mixed values, "Bewege" for objects in each other's way.
- Assumed: the menu offers every template; without a placed one the block does nothing.

## Rationale
Uses the blocks that exist and serves other groups too, for example all doors.

## Alternatives
- A block that changes painted tiles in an area: more work, and a second way beside objects.
- One block per cell: unusable for a river.
