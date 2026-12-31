# 0077 – Texts and answers lie inside the frame

- **Status:** superseded by 0078
- **Date:** 2026-12-31

## Context
The owner painted a frame whose edge tiles are filled up to their inner side. Texts and the chosen answer lay on top of it, because the distance was made for the thin frame of the mockups.

## Decision
- Text, answers and arrow lie only on the middle tiles, never on corners and edges.
- So a dialogue with its own frame is 4 tiles high instead of 3; two lines need two tiles in the middle.
- On screens up to 440 px high four answers stand in two columns, so that the higher frames fit.

## Rationale
It holds for every frame, and whoever paints one can foresee it.

## Alternatives
- Finding out how far an edge is painted: shading and gaps make that a guess.
- A distance set by the user: one more thing to set up.
