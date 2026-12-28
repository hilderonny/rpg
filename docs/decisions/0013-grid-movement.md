# 0013 – All characters move field by field

- **Status:** accepted
- **Date:** 2026-12-28

## Context
The owner wants to let a very simple AI steer an NPC or character one day. Fixed moves make that easier.

## Decision
- Player and NPCs move in real time, one field per step, as in Pokémon. The slide between fields is display only.
- Free movement may be added later; it is not prepared beyond keeping movement rules in one place.

## Rationale
Position is a small discrete state: simple collision, path finding, saving and testing, and a small action set for an AI.

## Alternatives
- Free movement as in Zelda: proposed by Claude, rejected for now.
