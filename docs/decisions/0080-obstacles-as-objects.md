# 0080 – Water, gaps and cliffs are objects with logic

- **Status:** accepted
- **Date:** 2026-12-31

## Context
0053 planned a kind of ground per cell, so that only swimmers enter water.

## Decision
- Walkability stays "walkable" or "blocked" (0048). There is no kind of ground.
- Water, gaps and cliffs are objects that are not walkable. A trigger "angestoßen" starts when the player tries to step onto one.
- Their logic decides: a block "Lass die Spielfigur darauf" allows the step, "Bewege … springend" jumps, or anything else happens.
- "Bewege" gets the direction "in Blickrichtung" and the choice "gehend" or "springend".

## Rationale
The owner decides freely what an obstacle asks for and does. It is the event system of 0015, nothing beside it.

## Alternatives
- "Wasser" and "Graben" as kinds of walkability with a chosen property: rejected by the owner.
