# 0043 – No stamps, no large motifs

- **Status:** accepted
- **Date:** 2026-12-28

## Context
Stamps (0032) and large motifs (0033) were built in M1b. With the first M2 mockups the owner found them too complicated.

## Decision
- No stamps, neither in tilesets nor in worlds. Stamps in existing games are dropped, their tiles stay.
- No large motifs: the tileset editor paints single tiles only.
- The world editor has no selection tool, so no copying or moving of cells. The tileset editor keeps its selection of pixels.

## Rationale
Fewer concepts to learn. Tiles are placed one by one.

## Alternatives
- Keep large motifs without stamps ("cut into tiles"): rejected by the owner.
- Copy groups of cells with a selection: rejected by the owner.
