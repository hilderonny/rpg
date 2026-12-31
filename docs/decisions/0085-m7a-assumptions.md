# 0085 – Details of building the bag

- **Status:** assumption
- **Date:** 2026-12-31

## Context
Building M7a needed these details, which neither the mockups nor 0082 show.

## Decision
- An item without a text shows its name in the bag, one without a picture its first letter.
- The bag belongs to the game: it works without a character and stays when another one is played.
- While something grants a property, "Setze" on "nein" shows no effect until the item is gone.
- A small arrow in the bag shows that more items follow below.
- Escape closes the bag first, then the test run.
- The menu of properties shows the picture of an item only at the chosen one, because native menus hold no pictures.
- Example game: the chest at the fence gives the key for the door. The lever still opens the door too, so that nobody with an older save is locked out. The fisherman gives a lantern; with it a second chest in the house can be seen.
- In narrow windows the buttons of the head line get closer, so that six areas fit from 1100 px on.

## Rationale
Nothing looks broken when it is only half filled in, and older saves stay playable.

## Alternatives
- Own menus with pictures: more code than the gain, and worse on tablets.
