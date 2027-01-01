# 0103 – A part of a song can be chosen, the file stays whole

- **Status:** accepted
- **Date:** 2027-01-01

## Context
The owner wants to play and repeat only a part of a MIDI file, or to cut parts out.

## Decision
- Two grips in the picture of the notes mark one part. Only that is played, in a loop, in editor and game.
- Grips snap to beats, with Alt they move freely. A change is heard at once.
- "Ganzes Stück" takes the choice back. For several parts the song is duplicated.
- Nothing is cut out of the middle.

## Rationale
Marking covers what is needed and loses nothing.

## Alternatives
- Real cutting: changes the file, needs more controls and a way back.
