# 0034 – The UI is a pleasure to use; each game can get its own design later

- **Status:** accepted
- **Date:** 2026-12-28

## Context
The owner wants everything pretty from the start, not only pragmatic: designing games and playing them must be fun. Later the owner wants to edit the UI, so that each game can look different.

## Decision
- Every milestone delivers a finished look, not a plain first version. Mockups (0010) are judged by this.
- The editor of game designs is a later milestone, not built now.
- Until then the design of the game mode (colours, frames, fonts) is kept as data of the game with a default, separate from the look of the editor.

## Rationale
Design values in one place make later editing an addition instead of a rewrite.

## Alternatives
- Function first, look later: rejected by the owner.
