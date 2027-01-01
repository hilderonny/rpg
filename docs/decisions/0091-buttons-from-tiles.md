# 0091 – Each game has its own touch buttons, made of tiles

- **Status:** accepted
- **Date:** 2027-01-01

## Context
The owner wants to change how the buttons on the screen look: up, down, left, right, A. Each takes a tile of a tileset.

## Decision
- The area "Design" switches between "Dialoge" and "Tasten" (variant A of the mockups, `plans/M17-mockups/`).
- Click a button, then a tile of 16x16. The button of the bag has one too.
- The tile replaces the whole button, including its sign. Without a tile a button looks as before.
- A pressed button gets lighter and moves down a little; there is no second tile for it.
- Position and size are fixed.
- The example game gets a tileset "Tasten".

## Rationale
It works like the frame of the dialogues (0073), so there is nothing new to learn.

## Alternatives
- Frame and buttons together on one page: proposed, the owner prefers the switch.
