# 0023 – Every position has a level

- **Status:** superseded by 0027
- **Date:** 2026-12-28

## Context
Walking over a bridge and also under it needs two walkable heights at the same x and y.

## Decision
- A position is x, y and level; the default level is 0. The data format has the level from the start, editor support comes later.
- Characters move and interact only on their own level. Transition cells such as stairs change it.
- Drawing goes from the lowest level to the highest, ground before characters in each.

## Rationale
One number now avoids migrating all worlds and saves later.

## Alternatives
- Adding levels later: touches every stored position.
