# 0024 – Game time runs on its own and can pause per world

- **Status:** superseded by 0083
- **Date:** 2026-12-28

## Context
Times of day shall change how a world looks and reacts.

## Decision
- The game has its own clock. It can be paused per world, for example in dungeons.
- Look: a translucent colour layer over the picture with cut-outs for light sources; single tiles may have a night variant.
- The time is a condition in the event system (0015).

## Rationale
Separate night tilesets would double the painting; a CSS filter would tint lamps as well.

## Alternatives
- Real time of day, or changes by events only.
- Separate tilesets or CSS filters.
