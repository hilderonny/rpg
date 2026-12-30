# 0057 – Objects have properties, not states

- **Status:** accepted
- **Date:** 2026-12-30

## Context
A door is open or closed, a button pressed or not.

## Decision
- An object has a picture, "begehbar" and any number of own properties, each yes/no or a number.
- The same block sets all of them: a button switches by exchanging its tile, a door opens by exchanging its tile and becoming walkable.
- A change of an own property is a trigger. So the door itself reacts to "offen", and buttons only set "offen".

## Rationale
One concept instead of states, flags and links; the owner's proposal.

## Alternatives
- Fixed states with picture and walkability each: an extra concept, combinations need a state each.
