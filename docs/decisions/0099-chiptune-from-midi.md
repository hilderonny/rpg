# 0099 – Music from MIDI files, sounds from recipes, both made by an own synthesizer

- **Status:** accepted
- **Date:** 2027-01-01

## Context
The owner wants sounds and music without large files; MP3 is too big to store.

## Decision
- Music is imported as MIDI and played with simple waves in 8-bit style, without samples. It loops.
- A sound is a recipe of a few numbers: pitch, length, slide, noise, volume. Presets are the start.
- An area "Klänge" holds both. Each world can have a song; the same song goes on across worlds.
- Block "Spiele Geräusch": nothing waits for it. Block "Spiele Musik": counts until the player leaves the world; "keine Musik" is a choice.
- No automatic sounds, no footsteps for now.
- A button in the game switches all sound off and on.

## Rationale
A song has a few kilobytes and travels inside the game file. The sound fits the pixels.

## Alternatives
- MP3 or Opus: large, or not readable everywhere.
- MIDI with a sound font: real instruments, but about 30 MB.
- An own score editor: much work; any MIDI program does it.
