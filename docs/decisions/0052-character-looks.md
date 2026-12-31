# 0052 – A character has one animation per direction

- **Status:** accepted
- **Date:** 2026-12-29
- **Note:** several looks per character, see 0081.

## Context
Characters need pictures for four directions, standing and walking.

## Decision
- Per direction a character has one tile and a tile count, as cells do (0031).
- Walking plays the animation, standing shows its first tile.
- An empty direction looks like "down", so one tile is enough for a start.
- The size follows from the tile size; there is no size setting.
- One character per game is the player character, marked with a star.

## Rationale
Known from the world editor, and the smallest number of settings. Left can be made from right by duplicating and mirroring tiles.

## Alternatives
- Separate tiles for standing and walking: twice the settings.
