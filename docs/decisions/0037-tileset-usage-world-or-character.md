# 0037 – Tilesets are for worlds or for characters

- **Status:** accepted
- **Date:** 2026-12-28

## Context
The first mockups separated worlds and dungeons. The owner pointed out that both are the same, only interpreted differently.

## Decision
Tileset usage is `world` or `character`. A dungeon is a world. Usage sorts the list, sets the suggested tile size (16x16 or 16x32) and lets later editors offer fitting tilesets only.

## Rationale
World and dungeon tiles behave alike; the name of a tileset tells them apart.

## Alternatives
- Separate usage for dungeons: no difference in behaviour.
