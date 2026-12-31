# 0078 – Dialogues are three tiles high, each line of a choice one tile

- **Status:** accepted
- **Date:** 2026-12-31

## Context
0077 kept texts off all edges of the frame, which made dialogues four tiles high. The owner wants them lower.

## Decision
With a frame of own tiles:
- A dialogue is 3 tiles high. Its two lines may reach into the edges above and below, never into those at the sides.
- In a choice each line is exactly one tile high. Answers lie on the middle tiles only.
- An answer too long for the screen takes one tile per wrapped line.

The standard frame keeps its larger answers.

## Rationale
Low dialogues leave more of the world visible, and choices line up with the tiles of the frame.

## Alternatives
- 0077: free of all edges, but too high.
- Larger answers for fingers: 32 px are less than the usual 44, but the owner prefers the grid.
