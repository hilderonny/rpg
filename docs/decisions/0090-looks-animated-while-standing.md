# 0090 – Looks start at the first tile and can move while standing

- **Status:** accepted
- **Date:** 2027-01-01

## Context
Jumps are painted as looks (0087). Their animation began at any tile, and on the spot only the first tile showed.

## Decision
- When the look changes, its animation begins with the first tile. Setting the same look again changes nothing.
- Each look has a check box "auch im Stehen animieren", off for all existing and new ones.

Details by Claude: while a text is open this animation pauses like every movement. "Warte" does not hold the player, so a jump on the spot can be left by walking.

## Rationale
A painted jump shows from take-off to landing, and idle characters can breathe or blink.

## Alternatives
- One look per picture with "Warte" in between: many blocks for one jump.
