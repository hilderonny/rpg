# 0076 – Details found while building the dialogue design

- **Status:** assumption
- **Date:** 2026-12-31

## Context
0074 was written before 0075, and building M11 left some details open.

## Decision
- "Frage" has the same two fields as "Zeige"; answers keep one.
- A line that is too long for the screen is wrapped. What then exceeds two lines appears as the next part (0073), so nothing gets lost on narrow phones.
- Texts written before M11 stand in the first field unchanged and are wrapped and split as described.
- Each line holds 200 characters, as a whole text did before. The second one may stay empty, and so may the first.
- Enter leads from the first field to the second.
- "Leer" empties a field of the frame and stays there; only choosing a tile goes on to the next.
- If the colour of the chosen answer is mostly transparent, its text looks like the others.
- The preview shows the beginning of the first world, standing still.
- The colour dialog of the tilesets also says when the dialogues use a colour.

## Rationale
Lines are exact where there is room for them, and readable where there is not.

## Alternatives
- A smaller font on narrow phones: hard to read.
- Splitting old texts into two fields automatically: would guess at line breaks that depend on the font.
