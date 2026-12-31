# 0069 – Details of characters in worlds and dialogues

- **Status:** accepted
- **Date:** 2026-12-30
- **Note:** confirmed by the owner.

## Context
Planning M6 left these details, which the mockups do not show.

## Decision
Behaviour:
- "zufällig" chooses among the free neighbouring cells; without one the character stays.
- "zur Spielfigur" goes along the longer distance, else along the other one. Beside the player it only turns.
- Such a direction is chosen once per block and ends at any obstacle. Only the four fixed directions wait, and only for the player and characters.
- Who is spoken to while walking finishes the step to the next cell, then turns and talks.
- "Immer wieder" also rests while a rule of someone else still has to move or turn this character.
- Characters do not trigger "betreten" and "verlassen"; only the player does.
- The first placed one has the plain name "Fischer", the next is "Fischer 2", because players see it.

Player character:
- Its own logic does not run; the editor shows only its properties.
- Choosing another player character gives it the properties that blocks already use, so the story keeps working.
- It has no "sichtbar".

Dialogues:
- One to four answers. A new "Frage" has "Ja" and "Nein". Answers without a text are not shown; without any answer the question is a plain text.
- A tap beside the answers does nothing.

## Rationale
Nobody gets stuck by accident, and every block does what can be read.

## Alternatives
- Talking at once in the middle of a step: the character would stand between two cells.
