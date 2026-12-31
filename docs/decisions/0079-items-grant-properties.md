# 0079 – Items grant properties of the player character

- **Status:** accepted
- **Date:** 2026-12-31

## Context
Equipment grants abilities (0030). The first mockups offered a fixed choice: none, swimming, jumping.

## Decision
- An item has a picture, a name, two lines of text and a number at the beginning.
- It lists the yes/no properties of the player character. Marked ones are "yes" as long as at least one of the item is in the bag; afterwards their own value counts again. No ability is built in.
- Properties are created only at the player character, not at the item.
- Possession is enough; nothing is put on or taken off. In the bag items can only be looked at for now.
- A block "Gib / Nimm der Spielfigur [number] [item]"; "Falls" asks for the number. For numbers "Setze … um" becomes "Ändere … um".

## Rationale
Any ability can be invented and asked for in blocks, with what the owner knows already (0068).

## Alternatives
- Fixed abilities: rejected by the owner.
- Items as numbers in "Setze … um 1": sounded odd to the owner.
- Slots for equipment: no purpose without combat.
