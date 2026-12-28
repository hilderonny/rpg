# 0014 – Local data, one export file, game and save separated

- **Status:** accepted
- **Date:** 2026-12-28

## Context
All data is stored locally. The owner requires export and import of the save together with the whole game and its tilesets from the start.

## Decision
- The data model, local storage, export and import come first.
- Game (tilesets, worlds, characters, events) and save (progress) are separate inside the data but exported together.

## Rationale
Retrofitting the format is expensive. Separation lets the owner change a game without losing saves. The file also carries a game from PC to phone.

## Alternatives
- Server sync: needs accounts and a backend.
