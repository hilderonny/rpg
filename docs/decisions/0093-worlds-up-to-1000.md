# 0093 – Worlds have up to 1000 x 1000 cells

- **Status:** superseded by 0096
- **Date:** 2027-01-01

## Context
200 x 200 (0047) was a cautious limit without a technical reason.

## Decision
- A world has at most 1000 cells per side (`MAX_WORLD_SIZE`).
- The file format stays as it is.

## Rationale
Only the visible part is drawn, so painting and playing stay as fluid as before. Storing and the file grow with the number of cells: about 13 MB per world with five layers.

## Alternatives
- 500 x 500: less to store; the owner chose 1000.
