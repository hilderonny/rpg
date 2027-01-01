# 0096 – Worlds have up to 2000 x 2000 cells

- **Status:** accepted
- **Date:** 2027-01-01

## Context
The owner wants larger worlds than 1000 x 1000 (0093).

## Decision
- A world has at most 2000 cells per side (`MAX_WORLD_SIZE`).
- The file format stays as it is.

## Rationale
Painting and playing stay fluid on a PC, because only the visible part is drawn. With five layers the file has about 60 MB; importing it takes about 4 s on a PC, 20 s with a quarter of the computing power.

## Alternatives
- No limit: a typing error could crash the browser, and devices would fail at different sizes.
