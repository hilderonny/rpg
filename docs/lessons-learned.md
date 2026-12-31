# Lessons learned: agenda

Agenda for the last milestone `LL` (decision 0006). Add a point as soon as a process insight comes up: something that slowed down, had to be repeated, was missing or worked well and may help the template `hilderonny/kiprojektvorlage`. One line each, with who raised it and when.

## Agenda
- Ask for the desired look (style, dark mode or not) before drawing the first mockups; `/plan-milestone` drew three rounds for M1 (Claude, 2026-12-28).
- Reloading right after a change and clicking two buttons quickly found data loss that unit tests missed; plans should list such "hurried user" checks (Claude, 2026-12-28).
- The milestone-end review with subagents found six real bugs that unit tests and scripted browser checks missed, mostly from combining two features, for example narrow window plus unsaved motif (Claude, 2026-12-28).
- A red commit reached `main`: `npm run check | tail && git commit` hides the exit code, and the pre-commit hook was off because the session started outside the repository. `/implement-plan` could check `core.hooksPath` first (Claude, 2026-12-28).
- Undo, stamps and autosave were built in M1b and removed one milestone later: mockups should show the simplest version first and name every extra as a question (Claude, 2026-12-28).
- A scripted browser run of the plan's "hurried user" list plus one review found everything in one round in M2a; the review still found a dead end (export after a failed save) that no list named (Claude, 2026-12-28).
- In M2b the review found four real faults in input handling (lost key and pointer releases) and one silent loss that the "hurried user" list missed; such lists should name overlapping inputs: key plus touch, two keys for one direction, Cmd on macOS (Claude, 2026-12-29).
- A plan for saved data should ask what each editor operation does to it: the plan M4b listed deletions but not resizing a world, which shifts all places; the review found it (Claude, 2026-12-30).
- Things that move by themselves break rules that held while the world stood still: in M6a the review found an idle window overwriting saves and followers locking the player in. Plans should ask what a new source of change does to saving and to every "waits until" (Claude, 2026-12-30).
- The owner changed a central part of M11 (two fields per text) while it was being built; keeping the rule in one small pure function (`pagesOf`, `linesOf`) made that a small change. Mockups should also show how a text is entered, not only how it looks (Claude, 2026-12-31).
