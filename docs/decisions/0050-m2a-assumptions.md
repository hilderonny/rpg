# 0050 – Details of saving and the world editor

- **Status:** assumption
- **Date:** 2026-12-28

## Context
The plan M2a left these details open.

## Decision
- The menu of a layer has "Bearbeiten" and "Löschen". Deleting a painted layer asks first.
- A new layer and a new world ask for a name.
- The pen remembers count and duration per tile until the page is closed.
- Duplicating a tile inside a used animation asks too, because it changes the animation as sorting does.
- The space bar moves the view only while the pointer is above the map; elsewhere it presses buttons.
- After a failed save "Exportieren" writes the unsaved state to the file, without a question.
- A game deleted in another window is created again by "Überschreiben".
- The clouds of the example are tiles of "Dorf und Wald".

## Rationale
Without undo, whatever destroys painted work asks once. The rest is the smallest step that keeps painting quick.

## Alternatives
- Count back to 1 with every tile chosen: water and grass in turn would need three clicks each time.
