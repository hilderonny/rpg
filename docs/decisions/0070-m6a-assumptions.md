# 0070 – Details found while building characters in worlds

- **Status:** accepted
- **Date:** 2026-12-30
- **Note:** confirmed by the owner.

## Context
Building M6a raised details that neither the plan nor 0069 names.

## Decision
- A character with "zur Spielfigur" never takes the last free cell beside the player. If the player keeps walking against it for a moment, it steps aside. Nobody else gives way, so guards stay possible.
- Two characters that meet head-on on one path wait for each other, as 0067 says; there is no way out by itself.
- Who is spoken to in the middle of a slow step hurries to the next cell.
- "Setze … Blickrichtung" waits until a walking character stands.
- If a character stands on an object, the character answers.
- In the logic of a character a new "Bewege" means "Diese Figur"; for objects still the player (0060).
- Placed characters stay when their template becomes the player character, with their logic; only then its logic can still be edited.
- An idle window does not overwrite a save that another window has written since.
- A character placed since on the cell where the player saved does not move the player away.

## Rationale
The save is written by itself, so nobody may get locked in. A new character should do something with the first block.

## Alternatives
- Followers and player change places: they would pass through each other, against 0067.
- Removing placed characters when they become the player: loses logic by a single click on the star.
