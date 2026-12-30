# 0067 – Characters are placed like objects, behaviour comes from blocks

- **Status:** accepted
- **Date:** 2026-12-30

## Context
0053 left placing characters to M6. Behaviour could be a fixed list of patterns (stand, wander, walk a path, follow) or logic.

## Decision
- A character is a template with properties and logic, exactly like an object, and is placed in worlds in the same view. A placed one may override values and have its own logic (0058).
- Fixed properties: "Blickrichtung" and "sichtbar", both also per placed character. An invisible one blocks nobody and cannot be spoken to.
- No patterns. New are the trigger "Immer wieder", the block "Warte" and for "Bewege" the directions "zufällig" and "zur Spielfigur". Wandering, paths and following are built from these.
- "Immer wieder" rests while the character does something else, for example talks.
- Characters do not pass through each other or the player. On a fixed way they wait until the cell is free.
- Who is spoken to turns to the player.
- Not yet: finding a way around obstacles; blocking cells of large characters (0029), only the anchor cell blocks.

## Rationale
No new concept: whoever built a door can build a villager. Objects profit too, for example a moving platform.

## Alternatives
- A menu of patterns with settings: quicker for wandering, but a second system beside the logic, and every wish needs a new pattern.
- Ending a way at the first obstacle, as objects do: a path back and forth would shift for good after one meeting.
