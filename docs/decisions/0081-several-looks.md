# 0081 – Characters have several looks with their own pace

- **Status:** accepted
- **Date:** 2026-12-31

## Context
A swimming character looks different, and the owner wants to use the same for running.

## Decision
- A character has any number of looks with names of the owner's choice, for example "Gehen", "Schwimmen", "Rennen". Each has the four directions of 0052. The first one counts at the beginning.
- Blocks switch: "Setze Spielfigur Aussehen auf Schwimmen".
- Each look has the time that a step of the player takes, so one block changes picture and speed.
- Running with a key or button is left out for now.

## Rationale
One mechanism for swimming, running and disguises; no block for speed.

## Alternatives
- A fixed second set for swimming: only one purpose.
- Speed as a property of its own: two blocks for every change.
