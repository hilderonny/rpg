# 0072 – The flag has a direction

- **Status:** assumption
- **Date:** 2026-12-31

## Context
The owner wants to choose where the player looks when setting the start point. Until now the "Blickrichtung" of the player character decided (0071).

## Decision
- Decided by the owner: the start point has a direction.
- Four arrows below "Fahne setzen" choose it, as soon as there is a flag. An arrow at the flag shows it on the map.
- Moving the flag keeps the direction. A new flag begins with that of the player character.
- With a flag, the player character has no "Blickrichtung" of its own in the character editor; a sentence there says where it is set. Without a flag nothing changes.
- Older games take over the direction of their player character, so they begin as before.

## Rationale
One place for one fact: the direction belongs to the place where the game begins.

## Alternatives
- Choosing the direction by dragging while setting the flag: quick, but nobody finds it.
