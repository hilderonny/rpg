# 0087 – Jumps are drawn flat, looks show the height

- **Status:** accepted
- **Date:** 2027-01-01

## Context
M7b drew a "Bewege" that is "springend" in an arc.

## Decision
The arc is gone. "springend" still crosses everything below and needs only a free goal. How a jump looks is painted by the owner as a look of the character.

## Rationale
Tiles of 16 x 32 have room above the character, so an animation can show any jump, also upwards on the spot.

## Alternatives
- Removing "springend" too: the player would stop in front of a gap.
