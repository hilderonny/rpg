# 0068 – Dialogues are blocks, the player character remembers the story

- **Status:** accepted
- **Date:** 2026-12-30
- **Note:** texts no longer show a name, see 0073.

## Context
Dialogues need choices, a speaker, and a memory that holds beyond one world. Blocks only reach objects of their own world.

## Decision
- A block "Frage" shows a text with answers; each answer has its own blocks.
- Texts of a character show its name.
- The player character has properties too, and every block in every world can read and set them. They are the memory of the story.
- The answer is chosen by tapping, or with the arrows and A.

## Rationale
Quests, items and levels (M7 to M9) can build on the same properties. Nothing like "global variables" has to be explained.

## Alternatives
- Switches and variables of the game as in the RPG Maker: a further list to manage.
- A dialogue editor with a tree: a second view for what nested blocks already show.
- Blocks that mean objects of other worlds: harder to choose, and they would still need an object for every fact.
